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

    def get_video_fps(self, input_file):
        cap = cv2.VideoCapture(input_file)
        if not cap.isOpened():
            return 30.0
        fps = cap.get(cv2.CAP_PROP_FPS)
        cap.release()
        return fps if fps > 0 else 30.0

    def preserve_frame_render(self, input_file, output_file, target_width, target_height, target_fps=None, crf=18, preset='slow', bg_color='black', framing_config=None, clip_metadata=None):
        """Scale video to fit inside target canvas (no crop), then pad to reach target dimensions.
           Supports split top/bottom colors, text overlays with dynamic placeholders via framing_config."""
        w, h = self.get_video_dims(input_file)
        if not w:
            print("❌ Could not read video dimensions for preserve frame")
            return False

        # Calculate scaled dimensions (fit inside target while preserving aspect)
        src_aspect = w / h
        target_aspect = target_width / target_height
        
        if src_aspect > target_aspect:
            # Video is wider - fit by width, pad top/bottom
            scaled_w = target_width
            scaled_h = int(target_width / src_aspect)
        else:
            # Video is taller - fit by height, pad left/right
            scaled_w = int(target_height * src_aspect)
            scaled_h = target_height
        
        # Make even
        scaled_w = scaled_w - (scaled_w % 2)
        scaled_h = scaled_h - (scaled_h % 2)
        
        # Calculate padding amounts
        pad_x = (target_width - scaled_w) // 2
        pad_y = (target_height - scaled_h) // 2
        
        print(f"🖼️ Preserve Frame: {w}x{h} → scale to {scaled_w}x{scaled_h} → pad to {target_width}x{target_height}")
        
        # Parse framing config
        top_color = bg_color
        bottom_color = bg_color
        overlays = []
        
        if framing_config:
            try:
                config = framing_config if isinstance(framing_config, dict) else json.loads(framing_config)
                top_color = config.get('topColor', config.get('background', {}).get('value', 'black'))
                bottom_color = config.get('bottomColor', top_color)
                overlays = config.get('overlays', [])
                print(f"🎨 Colors: top={top_color}, bottom={bottom_color}, overlays={len(overlays)}")
            except Exception as e:
                print(f"⚠️ Error parsing framing config: {e}")
        
        # If top and bottom colors are the same, use simple pad filter
        if top_color == bottom_color:
            vf_chain = f"scale={scaled_w}:{scaled_h},pad={target_width}:{target_height}:{pad_x}:{pad_y}:{top_color}"
        else:
            # Split colors: Use drawbox to draw top and bottom regions separately
            # 1. Scale video
            # 2. Pad with black (placeholder)
            # 3. Draw top colored box
            # 4. Draw bottom colored box 
            # Note: The video is in the center, so top padding is from 0 to pad_y
            # and bottom padding is from (pad_y + scaled_h) to target_height
            
            vf_chain = f"scale={scaled_w}:{scaled_h}"
            vf_chain += f",pad={target_width}:{target_height}:{pad_x}:{pad_y}:black"
            
            # Draw top region (full width, height = pad_y)
            if pad_y > 0:
                vf_chain += f",drawbox=x=0:y=0:w={target_width}:h={pad_y}:color={top_color}:t=fill"
                # Draw bottom region
                bottom_start_y = pad_y + scaled_h
                bottom_height = target_height - bottom_start_y
                if bottom_height > 0:
                    vf_chain += f",drawbox=x=0:y={bottom_start_y}:w={target_width}:h={bottom_height}:color={bottom_color}:t=fill"
            
            # Handle horizontal padding (if video is taller than wide)
            if pad_x > 0:
                # Left side
                vf_chain += f",drawbox=x=0:y={pad_y}:w={pad_x}:h={scaled_h}:color={top_color}:t=fill"
                # Right side
                right_start_x = pad_x + scaled_w
                vf_chain += f",drawbox=x={right_start_x}:y={pad_y}:w={pad_x}:h={scaled_h}:color={bottom_color}:t=fill"
        
        # Add text overlays
        for overlay in overlays:
            text_content = overlay.get('text', '')
            if not text_content:
                continue
            
            # Replace dynamic placeholders with clip metadata
            if clip_metadata:
                text_content = text_content.replace('{{title}}', clip_metadata.get('title', ''))
                text_content = text_content.replace('{{hook}}', clip_metadata.get('hook', ''))
                text_content = text_content.replace('{{highlights}}', clip_metadata.get('highlights', ''))
            
            # Sanitize text for FFmpeg
            text_content = text_content.replace(":", "\\:").replace("'", "").replace('"', '').replace('%', '')
            
            pos = overlay.get('position', 'top')
            fontsize = 48
            fontcolor = 'white'
            
            if pos == 'top':
                # Center in top padding area
                x_expr = "(w-text_w)/2"
                y_expr = str(max(10, pad_y // 2 - 24))  # Roughly center in top pad
            elif pos == 'bottom':
                # Center in bottom padding area
                x_expr = "(w-text_w)/2"
                bottom_pad_center = pad_y + scaled_h + (target_height - pad_y - scaled_h) // 2
                y_expr = str(bottom_pad_center - 24)
            else:
                x_expr = "(w-text_w)/2"
                y_expr = "(h-text_h)/2"
            
            vf_chain += f",drawtext=text='{text_content}':fontcolor={fontcolor}:fontsize={fontsize}:x={x_expr}:y={y_expr}"
            print(f"✍️ Adding Text: '{text_content}' at {pos}")
        
        cmd = [
            'ffmpeg', '-y',
            '-i', input_file,
            '-vf', vf_chain,
            '-c:v', 'libx264',
            '-preset', preset,
            '-crf', str(crf),
            '-c:a', 'aac', '-b:a', '192k'
        ]

        if target_fps:
            cmd.extend(['-r', str(target_fps)])

        cmd.append(output_file)

        try:
            result = subprocess.run(cmd, check=True, capture_output=True)
            return True
        except subprocess.CalledProcessError as e:
            print(f"❌ Preserve frame render failed: {e.stderr.decode() if e.stderr else str(e)}")
            return False
        except Exception as e:
            print(f"❌ Preserve frame render error: {e}")
            return False

    def smart_detection(self, input_file, smart_fps=1.0):
        """Analyze video to decide between AUTO_CROP and PRESERVE_FRAME.
        
        Returns:
            str: 'AUTO_CROP' if faces detected, 'PRESERVE_FRAME' otherwise
        """
        if not YOLO_AVAILABLE:
            print("⚠️ YOLO not available, defaulting to PRESERVE_FRAME")
            return 'PRESERVE_FRAME'

        self._init_yolo()
        if not self.yolo_model:
            return 'PRESERVE_FRAME'

        cap = cv2.VideoCapture(input_file)
        if not cap.isOpened():
            return 'PRESERVE_FRAME'

        fps = cap.get(cv2.CAP_PROP_FPS) or 30
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
        h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

        # Calculate frame interval based on smart_fps (e.g., 0.2 fps = 1 frame per 5 seconds)
        if smart_fps > 0:
            frame_step = max(1, int(fps / smart_fps))
        else:
            frame_step = int(fps)  # Default to 1 fps

        print(f"🔍 Smart detection: analyzing every {frame_step} frames (~{smart_fps} fps)")

        frames_with_faces = 0
        total_sampled = 0
        total_face_area = 0

        frame_idx = 0
        while True:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_idx % frame_step == 0:
                total_sampled += 1
                try:
                    # Run YOLO face detection (class 0 is typically 'person' in yolov8)
                    results = self.yolo_model(frame, verbose=False, classes=[0])
                    
                    for result in results:
                        if result.boxes is not None and len(result.boxes) > 0:
                            frames_with_faces += 1
                            # Calculate face area ratio
                            for box in result.boxes:
                                x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                                box_area = (x2 - x1) * (y2 - y1)
                                total_face_area += box_area / (w * h)
                            break  # Count frame only once
                except Exception as e:
                    print(f"⚠️ YOLO detection error: {e}")

            frame_idx += 1

        cap.release()
        self.cleanup_memory()

        if total_sampled == 0:
            return 'PRESERVE_FRAME'

        face_presence_ratio = frames_with_faces / total_sampled
        avg_face_size = total_face_area / total_sampled if total_sampled > 0 else 0

        print(f"📊 Smart detection results: face_presence={face_presence_ratio:.2%}, avg_face_size={avg_face_size:.2%}")

        # Decision: if faces present in >=25% of frames AND faces are reasonably sized (>=5% of frame)
        if face_presence_ratio >= 0.25 and avg_face_size >= 0.05:
            print("✂️ Smart decision: AUTO_CROP (faces detected)")
            return 'AUTO_CROP'
        else:
            print("🖼️ Smart decision: PRESERVE_FRAME (screen/slides detected)")
            return 'PRESERVE_FRAME'

    def process(self, video_path, clips_data, target_height=None, target_fps=None, crf=18, preset='slow', target_ratio=(9, 16), save_intermediates=False, crop_mode='dynamic', crop_alignment='center', frame_interval=0.0, framing_mode='AUTO_CROP', framing_config=None, smart_fps=1.0, target_width=None):
        results = []
        
        # Get source dims first
        src_w, src_h = self.get_video_dims(video_path)
        if not src_w:
            print("❌ Could not read video dimensions")
            return []

        print(f"📹 Source: {src_w}x{src_h}")
        print(f"🎬 Framing mode: {framing_mode}")
        
        # Calculate target dimensions from ratio
        if not target_width and target_height:
            target_width = int(target_height * (target_ratio[0] / target_ratio[1]))
        elif not target_height and target_width:
            target_height = int(target_width * (target_ratio[1] / target_ratio[0]))
        elif not target_width and not target_height:
            # Default to 1080 wide for 9:16
            target_height = 1920
            target_width = int(target_height * (target_ratio[0] / target_ratio[1]))
        
        print(f"📐 Target canvas: {target_width}x{target_height}")

        # Parse framing config
        bg_color = 'black'
        if framing_config:
            try:
                config = framing_config if isinstance(framing_config, dict) else json.loads(framing_config)
                bg = config.get('background', {})
                if bg.get('type') == 'color':
                    bg_color = bg.get('value', 'black')
            except:
                pass

        for i, clip in enumerate(clips_data):
            try:
                start = clip.get('start')
                end = clip.get('end')
                clip_id = clip.get('id', i)
                
                if start is None or end is None: continue

                # 1. Extract Raw Clip (BASE_TRIM) - original resolution, no framing
                base_filename = f"base_{clip_id}.mp4"
                base_path = self.output_dir / base_filename
                
                trim_cmd = [
                    'ffmpeg', '-y',
                    '-ss', str(start),
                    '-to', str(end),
                    '-i', video_path,
                    '-c:v', 'libx264', '-preset', 'medium', '-crf', '18',
                    '-c:a', 'aac',
                    str(base_path)
                ]
                subprocess.run(trim_cmd, check=True, capture_output=True)
                print(f"📦 Base trim saved: {base_filename}")

                # 2. Determine actual framing mode (for SMART, detect per clip)
                actual_mode = framing_mode
                if framing_mode == 'SMART_FRAMING':
                    actual_mode = self.smart_detection(str(base_path), smart_fps)
                    print(f"🧠 Smart detected: {actual_mode} for clip {clip_id}")

                # 3. Generate framed output filename
                import re
                base_name = clip.get('filename')
                if not base_name and clip.get('title'):
                    slug = re.sub(r'[^a-zA-Z0-9]', '_', clip.get('title'))
                    slug = re.sub(r'_+', '_', slug).lower().strip('_')
                    base_name = f"{slug}.mp4"
                
                final_filename = base_name or f"clip_{clip_id}.mp4"
                if not final_filename.endswith('.mp4'): final_filename += '.mp4'
                
                final_path = self.output_dir / final_filename

                # 4. Apply framing based on mode
                if actual_mode == 'PRESERVE_FRAME':
                    # Build clip metadata for placeholder replacement
                    clip_metadata = {
                        'title': clip.get('title', ''),
                        'hook': clip.get('hook', ''),
                        'highlights': clip.get('highlights', '')
                    }
                    # Scale to fit + pad (no crop)
                    success = self.preserve_frame_render(
                        str(base_path),
                        str(final_path),
                        target_width=target_width,
                        target_height=target_height,
                        target_fps=target_fps,
                        crf=crf,
                        preset=preset,
                        bg_color=bg_color,
                        framing_config=framing_config,
                        clip_metadata=clip_metadata
                    )
                else:  # AUTO_CROP (default)
                    # Use existing YOLO crop logic
                    success = self.auto_crop_with_yolo(
                        str(base_path), 
                        str(final_path), 
                        target_ratio=target_ratio,
                        target_height=target_height, 
                        target_fps=target_fps,
                        crf=crf,
                        preset=preset,
                        crop_mode=crop_mode,
                        crop_alignment=crop_alignment,
                        frame_interval=frame_interval
                    )

                # Always keep base trim for re-rendering later
                base_path_str = str(base_path.absolute())

                if success:
                    res_obj = {
                        "id": clip_id,
                        "path": str(final_path.absolute()),
                        "filename": final_filename,
                        "base_path": base_path_str,
                        "base_filename": base_filename,
                        "framing_mode": framing_mode,
                        "detected_mode": actual_mode if framing_mode == 'SMART_FRAMING' else None,
                        "width": target_width,
                        "height": target_height
                    }
                    results.append(res_obj)
                    print(f"✅ Processed Clip {clip_id} ({actual_mode})")
                else:
                    print(f"❌ Failed Clip {clip_id}")

            except Exception as e:
                print(f"❌ Error processing clip {i}: {e}")

        return results

    def auto_crop_with_yolo(self, input_file, output_file, target_ratio=(9, 16), target_height=None, target_fps=None, crf=18, preset='slow', crop_mode='dynamic', crop_alignment='center', frame_interval=0.0):
        """Smart crop with configurable modes: static (fixed position) or dynamic (face tracking)"""
        
        # Static mode: Skip YOLO entirely, use alignment-based crop
        if crop_mode == 'static':
            print(f"📦 Static crop mode: alignment={crop_alignment}")
            return self.static_crop_with_alignment(input_file, output_file, target_ratio, target_height, target_fps, crf, preset, crop_alignment)
        
        # Dynamic mode: Use YOLO for face tracking
        self._init_yolo()
        
        # If YOLO fails/missing, fall back to center crop
        if not self.yolo_model:
            print("⚠️ YOLO not available, using center crop")
            return self.simple_center_crop(input_file, output_file, target_ratio, target_height, target_fps, crf, preset)

        try:
            cap = cv2.VideoCapture(input_file)
            if not cap.isOpened(): raise Exception("Cannot open video")

            w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
            h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
            fps = cap.get(cv2.CAP_PROP_FPS) or 30
            total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
            duration = total_frames / fps
            
            # Calculate crop dimensions
            target_aspect = target_ratio[0]/target_ratio[1]
            
            if (w/h) > target_aspect:
                crop_h = h
                crop_w = int(h * target_aspect)
            else:
                crop_w = w
                crop_h = int(w / target_aspect)

            # Determine sample rate based on frame_interval
            if frame_interval > 0:
                # Sample at specified interval (e.g., every 4 seconds)
                frames_per_sample = int(fps * frame_interval)
                sample_rate = max(1, frames_per_sample)
                print(f"🔍 Dynamic crop: analyzing every {frame_interval}s ({sample_rate} frames)")
            else:
                # Default: sample ~15 frames across the video
                sample_rate = max(1, total_frames // 15)
                print(f"🔍 Dynamic crop: analyzing ~15 keyframes")

            # Sample frames to find "center of interest"
            centers = []
            for i in range(0, total_frames, sample_rate):
                cap.set(cv2.CAP_PROP_POS_FRAMES, i)
                ret, frame = cap.read()
                if not ret: break

                results = self.yolo_model(frame, verbose=False, conf=0.3)
                
                # Find People (Class 0) - get their x-center positions
                frame_centers = []
                for box in results[0].boxes:
                    cls = int(box.cls[0])
                    if cls == 0:  # Person
                        x1, y1, x2, y2 = box.xyxy[0].cpu().numpy()
                        frame_centers.append((x1 + x2) / 2)
                
                if frame_centers:
                    centers.append(np.mean(frame_centers))
                
                del frame, results
            
            cap.release()
            self.cleanup_memory()

            # Calculate final x_offset using median (more stable)
            if centers:
                avg_center = np.median(centers)
                x_offset = int(avg_center - crop_w / 2)
                x_offset = max(0, min(w - crop_w, x_offset))
                print(f"📍 Face detected: x_offset={x_offset}")
            else:
                x_offset = (w - crop_w) // 2
                print("⚠️ No faces detected, using center")
            
            y_offset = (h - crop_h) // 2

            # Build FFmpeg filter chain
            vf_chain = f"crop={crop_w}:{crop_h}:{x_offset}:{y_offset}"
            
            if target_height:
                new_w = int(target_height * target_aspect)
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

            if target_fps:
                cmd.extend(['-r', str(target_fps)])

            cmd.append(output_file)
            
            subprocess.run(cmd, check=True, capture_output=True)
            return True

        except Exception as e:
            print(f"⚠️ YOLO Crop failed ({e}), falling back...")
            return self.simple_center_crop(input_file, output_file, target_ratio, target_height, target_fps, crf, preset)

    def static_crop_with_alignment(self, input_file, output_file, target_ratio=(9, 16), target_height=None, target_fps=None, crf=18, preset='slow', alignment='center'):
        """Static crop with left/center/right alignment"""
        w, h = self.get_video_dims(input_file)
        if not w: return False

        target_aspect = target_ratio[0] / target_ratio[1]
        current_aspect = w / h

        if current_aspect > target_aspect:
            # Landscape: crop width
            crop_h = h
            crop_w = int(h * target_aspect)
            y = 0
            
            # Alignment determines x position
            if alignment == 'left':
                x = 0
            elif alignment == 'right':
                x = w - crop_w
            else:  # center
                x = (w - crop_w) // 2
        else:
            # Portrait: crop height
            crop_w = w
            crop_h = int(w / target_aspect)
            x = 0
            y = (h - crop_h) // 2  # Always center vertically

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
    
    # Cropping Options
    parser.add_argument("--crop-mode", default="dynamic", choices=["static", "dynamic"], 
                        help="Cropping mode: static (fixed position) or dynamic (face tracking)")
    parser.add_argument("--crop-alignment", default="center", choices=["left", "center", "right"],
                        help="Alignment for static crop mode")
    parser.add_argument("--frame-interval", type=float, default=0.0,
                        help="Seconds between YOLO analyses for dynamic mode (0 = every sample frame)")
    
    # Framing Options (new)
    parser.add_argument("--framing-mode", default="AUTO_CROP", 
                        choices=["AUTO_CROP", "PRESERVE_FRAME", "SMART_FRAMING"],
                        help="Framing mode: AUTO_CROP (crop to speaker), PRESERVE_FRAME (no crop, pad), SMART_FRAMING (auto detect)")
    parser.add_argument("--framing-config", type=str, default=None,
                        help="JSON string with framing config (background, overlays)")
    parser.add_argument("--smart-fps", type=float, default=1.0,
                        help="Analysis FPS for Smart framing (e.g., 0.2 = 1 frame per 5 seconds)")
    parser.add_argument("--target-width", type=int, help="Target output width (e.g. 1080)")
    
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

    # Parse framing config JSON
    framing_config = None
    if args.framing_config:
        try:
            framing_config = json.loads(args.framing_config)
        except:
            print(f"⚠️ Invalid framing config JSON, using defaults")

    processor = VideoProcessor(args.output_dir)
    results = processor.process(
        args.video, 
        clips, 
        target_height=args.height,
        target_fps=args.fps,
        crf=args.crf,
        preset=args.preset,
        target_ratio=target_ratio,
        save_intermediates=args.save_intermediates,
        crop_mode=args.crop_mode,
        crop_alignment=args.crop_alignment,
        frame_interval=args.frame_interval,
        framing_mode=args.framing_mode,
        framing_config=framing_config,
        smart_fps=args.smart_fps,
        target_width=args.target_width
    )
    
    print(json.dumps(results))

