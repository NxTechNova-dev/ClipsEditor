
import os
import sys
import json
import argparse
import subprocess
import logging

# Configure Logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

def run_ffmpeg(cmd):
    """Run ffmpeg command and check for errors"""
    logger.info(f"Running FFmpeg: {' '.join(cmd)}")
    try:
        subprocess.run(cmd, check=True, stderr=subprocess.PIPE, text=True)
    except subprocess.CalledProcessError as e:
        logger.error(f"FFmpeg failed: {e.stderr}")
        raise

def get_duration(file_path):
    """Get duration of a media file using ffprobe"""
    cmd = [
        "ffprobe", "-v", "error", "-show_entries", "format=duration", 
        "-of", "default=noprint_wrappers=1:nokey=1", file_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except ValueError:
        return 0.0

def stitch_video(manifest_path, output_path, bg_music_path=None):
    """
    Stitch video/images based on manifest.
    Manifest Format: { "scenes": [ { "visual": "path/to/img_or_vid", "audio": "path/to/voice.mp3", "text": "subtitle" } ] }
    """
    with open(manifest_path, 'r') as f:
        data = json.load(f)
    
    scenes = data.get('scenes', [])
    if not scenes:
        raise ValueError("No scenes found in manifest")

    # 1. Prepare Inputs
    # We will build a complex filter_complex chain or use the concat demuxer if formats align.
    # Since inputs might be Mixed (Image vs Video), filter_complex is safest.
    
    inputs = []
    filter_chain = []
    
    # Track stream indices
    # We need to loop through scenes to create [v][a] streams for each
    
    # HARD MODE: doing transitions in one go is complex. 
    # SIMPLE MODE: Render each scene to a temp .ts or .mp4, then concat. 
    # Approach: Generate "Scene Segments" first.
    
    temp_dir = os.path.dirname(output_path)
    segment_files = []
    
    for i, scene in enumerate(scenes):
        visual = scene['visual']
        audio = scene.get('audio')
        duration = 0
        
        if audio and os.path.exists(audio):
            duration = get_duration(audio)
        else:
            duration = 5.0 # Default if no audio
            
        # Ensure minimum duration
        if duration < 2.0: duration = 2.0
        
        segment_out = os.path.join(temp_dir, f"seg_{i:03d}.mp4")
        
        # Build command to create this segment
        # 1. Visual (Image needs looping, Video needs scaling/trimming)
        # 2. Audio (If present, map it. If not, silent audio)
        
        cmd = ["ffmpeg", "-y"]
        
        # Input 0: Visual
        is_image = visual.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))
        
        if is_image:
            cmd.extend(["-loop", "1", "-i", visual])
        else:
            cmd.extend(["-i", visual])
            
        # Input 1: Audio (Optional)
        has_audio = False
        if audio and os.path.exists(audio):
            cmd.extend(["-i", audio])
            has_audio = True
        else:
            # Generate silence
            cmd.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"])

        # Filter Chain for this segment
        # Scale to 1080x1920 (9:16)
        filters = []
        
        # Video Filters
        vf_chain = [
            "scale=1080:1920:force_original_aspect_ratio=decrease",
            "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black",
            "setsar=1"
        ]
        
        if is_image:
            # Zoom effect for static images
            # zoompan=z='min(zoom+0.0015,1.5)':d=700:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'
            # Simplified: just ensure it lasts 'duration'
            # vf_chain.append(f"format=yuv420p") 
            filters.append(f"[0:v]{','.join(vf_chain)},format=yuv420p[v0]")
        else:
            filters.append(f"[0:v]{','.join(vf_chain)},format=yuv420p[v0]")

        # Audio Filters
        if has_audio:
            filters.append("[1:a]aformat=sample_rates=44100:channel_layouts=stereo[a0]")
        else:
             filters.append("[1:a]aformat=sample_rates=44100:channel_layouts=stereo[a0]")
             
        cmd.extend(["-filter_complex", ";".join(filters)])
        cmd.extend(["-map", "[v0]", "-map", "[a0]"])
        
        # Trimming
        # For image: -t duration
        # For video: -t duration (loops if short? No, complex. Just cut.)
        cmd.extend(["-t", str(duration)])
        
        # Encoding
        cmd.extend(["-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-b:a", "128k", "-movflags", "+faststart"])
        cmd.extend([segment_out])
        
        run_ffmpeg(cmd)
        segment_files.append(segment_out)
        
    # 2. Concat Segments
    # Create file list
    list_path = os.path.join(temp_dir, "list.txt")
    with open(list_path, "w") as f:
        for seg in segment_files:
            f.write(f"file '{os.path.abspath(seg)}'\n")
            
    # Concat Command
    # ffmpeg -f concat -safe 0 -i list.txt -c copy output.mp4
    # If bg_music, we need to mix it.
    
    final_mix_cmd = ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", list_path]
    
    if bg_music_path and os.path.exists(bg_music_path):
        final_mix_cmd.extend(["-stream_loop", "-1", "-i", bg_music_path])
        # Mix audio: Main audio (vols 1.0) + Music (vol 0.1)
        # [0:a] is the concat audio
        # [1:a] is music
        filter_complex = "[1:a]volume=0.1[music];[0:a][music]amix=inputs=2:duration=first[a_out]"
        final_mix_cmd.extend(["-filter_complex", filter_complex])
        final_mix_cmd.extend(["-map", "0:v", "-map", "[a_out]"])
    else:
        # Just copy if no music
        final_mix_cmd.extend(["-c", "copy"])
        
    if bg_music_path:
        # Re-encode audio, copy video
        final_mix_cmd.extend(["-c:v", "copy", "-c:a", "aac", output_path])
    else:
        final_mix_cmd.extend([output_path])
        
    run_ffmpeg(final_mix_cmd)
    
    # Cleanup
    try:
        os.remove(list_path)
        for seg in segment_files:
            os.remove(seg)
    except Exception as e:
        logger.warning(f"Cleanup failed: {e}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True, help="JSON manifest file")
    parser.add_argument("--output", required=True, help="Output MP4 file")
    parser.add_argument("--music", help="Background music file")
    args = parser.parse_args()
    
    stitch_video(args.manifest, args.output, args.music)
