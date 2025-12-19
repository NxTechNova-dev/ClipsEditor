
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
    cmd = [
        "ffprobe", "-v", "error", "-show_entries", "format=duration", 
        "-of", "default=noprint_wrappers=1:nokey=1", file_path
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return float(result.stdout.strip())
    except ValueError:
        return 0.0

def stitch_ad(manifest_path, output_path, logo_path=None, product_path=None, bg_music_path=None):
    """
    Stitch Video Ad with Overlays.
    """
    with open(manifest_path, 'r') as f:
        data = json.load(f)
    
    scenes = data.get('scenes', [])
    if not scenes:
        raise ValueError("No scenes found")

    temp_dir = os.path.dirname(output_path)
    segment_files = []
    
    # Pre-process Product Shot (Optimize/Resize once if needed, or do per segment)
    # We will overlay it dynamically.
    
    for i, scene in enumerate(scenes):
        visual = scene['visual']
        audio = scene.get('audio')
        duration = 0
        
        if audio and os.path.exists(audio):
            duration = get_duration(audio)
        else:
            duration = 4.0 
        
        if duration < 2.0: duration = 2.0
        
        segment_out = os.path.join(temp_dir, f"ad_seg_{i:03d}.mp4")
        
        cmd = ["ffmpeg", "-y"]
        
        # INPUTS
        # 0: Visual (Stock/BG)
        is_image = visual.lower().endswith(('.png', '.jpg', '.jpeg', '.webp'))
        if is_image:
            cmd.extend(["-loop", "1", "-i", visual])
        else:
            cmd.extend(["-i", visual])
            
        # 1: Audio
        has_audio = False
        if audio and os.path.exists(audio):
            cmd.extend(["-i", audio])
            has_audio = True
        else:
            cmd.extend(["-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100"])

        # 2: Logo (Optional) - Global overlay usually, but per segment allows cleaner filter chain
        # Actually easier to overlay Logo on Final Concat. 
        # But Product Shot might be scene specific (e.g. only in 'Solution' scene).
        # For simplicity in this v1, IF product shot exists, we overlay it in the "Solution" or "Hook" scenes?
        # Or just global PIP for the whole ad? 
        # Let's do: If product_path provided, overlay it in the bottom-right corner for ALL scenes (Brand Recall).
        
        input_count = 2
        
        # BASE FILTER CHAIN
        filters = []
        
        # Scaling BG to 1080x1920
        vf_chain = [
            "scale=1080:1920:force_original_aspect_ratio=decrease",
            "pad=1080:1920:(ow-iw)/2:(oh-ih)/2:black",
            "setsar=1"
        ]
        
        filters.append(f"[0:v]{','.join(vf_chain)},format=yuv420p[bg]")
        
        last_vid_node = "[bg]"
        
        # Audio
        if has_audio:
            filters.append(f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo[a0]")
        else:
             filters.append(f"[1:a]aformat=sample_rates=44100:channel_layouts=stereo[a0]")
             
        cmd.extend(["-filter_complex", ";".join(filters)])
        cmd.extend(["-map", last_vid_node, "-map", "[a0]"])
        cmd.extend(["-t", str(duration)])
        
        cmd.extend(["-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-b:a", "128k"])
        cmd.extend([segment_out])
        
        run_ffmpeg(cmd)
        segment_files.append(segment_out)
        
    # CONCAT
    list_path = os.path.join(temp_dir, "ad_list.txt")
    with open(list_path, "w") as f:
        for seg in segment_files:
            f.write(f"file '{os.path.abspath(seg)}'\n")
            
    # FINAL MIX CMD (Add Logo/Overlays here on the full stitched stream)
    final_mix_cmd = ["ffmpeg", "-y", "-f", "concat", "-safe", "0", "-i", list_path]
    
    input_idx = 1
    
    # Add Music Loop
    if bg_music_path and os.path.exists(bg_music_path):
        final_mix_cmd.extend(["-stream_loop", "-1", "-i", bg_music_path])
        input_idx += 1
        
    # Add Logo Overlay
    has_logo = logo_path and os.path.exists(logo_path)
    if has_logo:
        final_mix_cmd.extend(["-i", logo_path])
        input_idx += 1
        
    # Add Product PIP (Global)
    has_product = product_path and os.path.exists(product_path)
    if has_product:
        final_mix_cmd.extend(["-i", product_path])
        input_idx += 1

    # Complex Filter for Final Mix
    filters = []
    
    # 1. Music Mix
    audio_map = "0:a"
    if bg_music_path:
        # 1:a is music
        filters.append(f"[1:a]volume=0.15[music];[0:a][music]amix=inputs=2:duration=first[a_out]")
        audio_map = "[a_out]"
        
    # 2. Video Overlays
    video_map = "0:v"
    
    last_v = "0:v"
    
    logo_idx = 2 if bg_music_path else 1
    prod_idx = logo_idx + (1 if has_logo else 0)
    
    if has_logo:
        # Scale Logo to 200px wide, 20px padding from top right
        filters.append(f"[{logo_idx}:v]scale=200:-1[logo];[{last_v}][logo]overlay=main_w-overlay_w-40:40[v_logo]")
        last_v = "v_logo"
        
    if has_product:
        # Scale Product to 300px wide, bottom center? Or bottom right?
        # Let's do Bottom Center with some padding
        filters.append(f"[{prod_idx}:v]scale=350:-1[prod];[{last_v}][prod]overlay=(main_w-overlay_w)/2:main_h-overlay_h-150[v_final]")
        last_v = "v_final"
        
    # Apply filter complex
    if filters:
        final_mix_cmd.extend(["-filter_complex", ";".join(filters)])
        final_mix_cmd.extend(["-map", f"[{last_v}]", "-map", audio_map])
    else:
        final_mix_cmd.extend(["-c", "copy"]) # No overlays/music
    
    if filters:
         final_mix_cmd.extend(["-c:v", "libx264", "-c:a", "aac"])
    
    final_mix_cmd.extend([output_path])
    run_ffmpeg(final_mix_cmd)
    
    # Cleanup
    try:
        os.remove(list_path)
        for seg in segment_files:
            os.remove(seg)
    except: pass

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--manifest", required=True)
    parser.add_argument("--output", required=True)
    parser.add_argument("--logo")
    parser.add_argument("--product")
    parser.add_argument("--music")
    args = parser.parse_args()
    
    stitch_ad(args.manifest, args.output, args.logo, args.product, args.music)
