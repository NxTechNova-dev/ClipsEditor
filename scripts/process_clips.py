#!/usr/bin/env python3
"""
Local Video Processor (The "Do" Muscle)
=======================================
Executes the cutting and cropping decisions made by the AI.

Usage:
    python3 process_clips.py --video input.mp4 --clips-json clips_plan.json --output-dir ./out
"""

import os
import sys
import json
import argparse
import subprocess
import shutil
import gc
from pathlib import Path
import cv2
import numpy as np

# Try importing dependencies
try:
    from ultralytics import YOLO
    YOLO_AVAILABLE = True
except ImportError:
    print("⚠️  YOLO not installed. Install with: pip install ultralytics")
    YOLO_AVAILABLE = False

class VideoProcessor:
    def __init__(self, output_dir: str):
        self.output_dir = Path(output_dir)
        self.output_dir.mkdir(parents=True, exist_ok=True)
        self.yolo_model = None
        self._yolo_initialized = False

    def _init_yolo(self):
        """Lazy load YOLO"""
        if YOLO_AVAILABLE and not self._yolo_initialized:
            try:
                # Use nano model for speed/memory
                self.yolo_model = YOLO("yolov8n.pt") 
                self._yolo_initialized = True
            except Exception as e:
                print(f"⚠️  Failed to load YOLO: {e}")
                self.yolo_model = None

    def cleanup_memory(self):
        gc.collect()

    def get_video_dims(self, input_file):
        cap = cv2.VideoCapture(input_file)
        if not cap.isOpened():
            return None, None
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
        cap.release()
        return w, h

    def process(self, video_path, clips_data, target_height=None, target_fps=None, crf=18, preset='slow', target_ratio=(9, 16), save_intermediates=False):
        results = []
        
        # Get source dims first
        src_w, src_h = self.get_video_dims(video_path)
        if not src_w:
            print("❌ Could not read video dimensions")
            return []

        print(f"📹 Source: {src_w}x{src_h}")

        for i, clip in enumerate(clips_data):
            try:
                start = clip.get('start')
                end = clip.get('end')
                clip_id = clip.get('id', i)
                
                if start is None or end is None: continue

                # 1. Extract Raw Clip (High quality cut) - Keeping original resolution/fps for intermediate
                # We do NOT scale here to preserve max data for YOLO
                temp_filename = f"trimmed_{clip_id}.mp4"
                temp_path = self.output_dir / temp_filename
                
                trim_cmd = [
                    'ffmpeg', '-y',
                    '-ss', str(start),
                    '-to', str(end), # Use -to instead of -t for precise end time if start is set
                    '-i', video_path,
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', # Intermediate high quality
                    '-c:a', 'aac',
                    str(temp_path)
                ]
                subprocess.run(trim_cmd, check=True, capture_output=True)

                # 2. Smart Crop & Transcode to Target
                import re
                base_name = clip.get('filename')
                if not base_name and clip.get('title'):
                    # Sanitize title
                    slug = re.sub(r'[^a-zA-Z0-9]', '_', clip.get('title'))
                    slug = re.sub(r'_+', '_', slug).lower().strip('_')
                    # Keep suffix clean, maybe without ratio hardcoding in name
                    base_name = f"{slug}.mp4"
                
                final_filename = base_name or f"clip_{clip_id}.mp4"
                if not final_filename.endswith('.mp4'): final_filename += '.mp4'
                
                final_path = self.output_dir / final_filename
                
                # Determine final scale
                # If target_height is provided, we scale output. 
                # If not, we keep the crop height equal to source height (or however auto_crop decides)
                
                success = self.auto_crop_with_yolo(
                    str(temp_path), 
                    str(final_path), 
                    target_ratio=target_ratio,
                    target_height=target_height, 
                    target_fps=target_fps,
                    crf=crf,
                    preset=preset
                )
                
                trimmed_path_str = None
                
                # Cleanup Temp if not saving intermediates
                if save_intermediates:
                     trimmed_path_str = str(temp_path.absolute())
                elif temp_path.exists(): 
                     temp_path.unlink()

                if success:
                    res_obj = {
                        "id": clip_id,
                        "path": str(final_path.absolute()),
                        "filename": final_filename
                    }
                    if trimmed_path_str:
                        res_obj["trimmed_path"] = trimmed_path_str
                        res_obj["trimmed_filename"] = temp_filename

                    results.append(res_obj)
                    print(f"✅ Processed Clip {clip_id}")
                else:
                    print(f"❌ Failed Clip {clip_id}")

            except Exception as e:
                print(f"❌ Error processing clip {i}: {e}")

        return results

    def auto_crop_with_yolo(self, input_file, output_file, target_ratio=(9, 16), target_height=None, target_fps=None, crf=18, preset='slow'):
        """Smart crop using YOLO optimization with quality controls"""
        self._init_yolo()
        
        # If YOLO fails/missing, use center crop but pass through quality params
        if not self.yolo_model:
            return self.simple_center_crop(input_file, output_file, target_ratio, target_height, target_fps, crf, preset)

        try:
            cap = cv2.VideoCapture(input_file)
            if not cap.isOpened(): raise Exception("Cannot open video")

            w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            
            # Smart Crop Logic
            # We want to crop a 9:16 area from the source.
            # Crop Width = Height * (9/16). 
            # If Source is wider than it is tall (Landscape), Height = h.
            # If Source is Taller (Portrait), Width = w.
            
            target_aspect = target_ratio[0]/target_ratio[1]
            
            if (w/h) > target_aspect:
                # Landscape/Wide: Crop height is full height, Width is calculated
                crop_h = h
                crop_w = int(h * target_aspect)
            else:
                # Vertical/Square: Crop width is full width, Height is calculated
                crop_w = w
                crop_h = int(w / target_aspect)

            # Sample frames to find "center of interest"
            centers = []
            sample_rate = max(1, total_frames // 15)

            for i in range(0, total_frames, sample_rate):
                cap.set(cv2.CAP_PROP_POS_FRAMES, i)
                ret, frame = cap.read()
                if not ret: break

                results = self.yolo_model(frame, verbose=False, conf=0.3)
                
                # Logic: Find People (Class 0)
                frame_centers = []
                for box in results[0].boxes:
                    cls = int(box.cls[0])
                    if cls == 0: # Person
                        x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                        frame_centers.append((x1 + x2) / 2)
                
                if frame_centers:
                    centers.append(np.mean(frame_centers))
                
                del frame, results
            
            cap.release()
            self.cleanup_memory()

            # Calculate final x_offset (Median smoothing)
            if centers:
                avg_center = np.median(centers)
                x_offset = int(avg_center - crop_w / 2)
                x_offset = max(0, min(w - crop_w, x_offset))
            else:
                x_offset = (w - crop_w) // 2
            
            # Determine Y offset (Center vertically if needed, usually 0 for landscape->portrait)
            y_offset = (h - crop_h) // 2

            # Construct Filter Chain
            # 1. Crop
            vf_chain = f"crop={crop_w}:{crop_h}:{x_offset}:{y_offset}"
            
            # 2. Scale (Resolution Control)
            if target_height:
                # Calculate new width maintaining 9:16 (or target ratio)
                new_w = int(target_height * target_aspect)
                # Ensure even numbers for codecs
                if new_w % 2 != 0: new_w -= 1
                vf_chain += f",scale={new_w}:{target_height}"
            
            cmd = [
                'ffmpeg', '-y',
                '-i', input_file,
                '-vf', vf_chain,
                '-c:v', 'libx264', 
                '-preset', preset, 
                '-crf', str(crf),
                '-c:a', 'aac', '-b:a', '192k'
            ]

            # FPS Control
            if target_fps:
                cmd.extend(['-r', str(target_fps)])

            cmd.append(output_file)
            
            subprocess.run(cmd, check=True, capture_output=True)
            return True

        except Exception as e:
            print(f"⚠️ YOLO Crop failed ({e}), falling back...")
            return self.simple_center_crop(input_file, output_file, target_ratio, target_height, target_fps, crf, preset)

    def simple_center_crop(self, input_file, output_file, target_ratio=(9, 16), target_height=None, target_fps=None, crf=18, preset='slow'):
        """Fallback center crop using FFmpeg"""
        w, h = self.get_video_dims(input_file)
        if not w: return False

        target_aspect = target_ratio[0] / target_ratio[1]
        current_aspect = w / h

        if current_aspect > target_aspect:
            crop_h = h
            crop_w = int(h * target_aspect)
            x = (w - crop_w) // 2
            y = 0
        else:
            crop_w = w
            crop_h = int(w / target_aspect)
            x = 0
            y = (h - crop_h) // 2

        vf_chain = f"crop={crop_w}:{crop_h}:{x}:{y}"
        
        if target_height:
             new_w = int(target_height * target_aspect)
             if new_w % 2 != 0: new_w -= 1
             vf_chain += f",scale={new_w}:{target_height}"

        cmd = [
            'ffmpeg', '-y',
            '-i', input_file,
            '-vf', vf_chain,
            '-c:v', 'libx264', '-preset', preset, '-crf', str(crf),
            '-c:a', 'aac', '-b:a', '192k'
        ]

        if target_fps:
             cmd.extend(['-r', str(target_fps)])

        cmd.append(output_file)
        
        res = subprocess.run(cmd, capture_output=True)
        return res.returncode == 0

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--video", required=True)
    parser.add_argument("--clips-json", required=True)
    parser.add_argument("--output-dir", required=True)
    # Quality Controls
    parser.add_argument("--fps", type=int, help="Target FPS (e.g. 60)")
    parser.add_argument("--height", type=int, help="Target Height (e.g. 1920)")
    parser.add_argument("--crf", type=int, default=18, help="Quality (Lower is better, 18=Visual Lossless)")
    parser.add_argument("--preset", default="slow", help="FFmpeg preset (ultrafast, fast, medium, slow, veryslow)")
    parser.add_argument("--aspect-ratio", default="9:16", help="Target Aspect Ratio (e.g. 9:16, 1:1)")
    parser.add_argument("--save-intermediates", action="store_true", help="Keep trimmed clips before cropping")
    
    args = parser.parse_args()

    with open(args.clips_json) as f:
        data = json.load(f)
        clips = data.get('clips', data) if isinstance(data, dict) else data

    # Parse Ratio
    try:
        w, h = map(int, args.aspect_ratio.split(':'))
        target_ratio = (w, h)
    except:
        print(f"⚠️ Invalid aspect ratio {args.aspect_ratio}, using 9:16")
        target_ratio = (9, 16)

    processor = VideoProcessor(args.output_dir)
    results = processor.process(
        args.video, 
        clips, 
        target_height=args.height,
        target_fps=args.fps,
        crf=args.crf,
        preset=args.preset,
        target_ratio=target_ratio,
        save_intermediates=args.save_intermediates
    )
    
    print(json.dumps(results))
