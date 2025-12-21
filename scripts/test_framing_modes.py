import sys
import os
import shutil
from pathlib import Path

# Add current dir to path to import process_clips
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from process_clips import VideoProcessor

def test_framing():
    # Setup
    input_video = "testing-assets/cities.mp4"
    if not os.path.exists(input_video):
        print(f"❌ Input video {input_video} not found")
        # Try finding any mp4
        found = list(Path("testing-assets").glob("*.mp4"))
        if found:
            input_video = str(found[0])
            print(f"Using {input_video} instead")
        else:
            return

    output_dir = "testing-assets/output_framing_test"
    if os.path.exists(output_dir):
        shutil.rmtree(output_dir)
    os.makedirs(output_dir, exist_ok=True)
    
    processor = VideoProcessor(output_dir)
    
    # 1. Test PRESERVE_FRAME
    print("\n--- Testing PRESERVE_FRAME ---")
    output_preserve = f"{output_dir}/preserve_test.mp4"
    # Target 9:16 (e.g. 1080x1920)
    success = processor.preserve_frame_render(
        input_video, 
        output_preserve, 
        target_width=1080, 
        target_height=1920, 
        bg_color="purple" # Test custom color
    )
    if success and os.path.exists(output_preserve):
        print("✅ PRESERVE_FRAME render successful")
    else:
        print("❌ PRESERVE_FRAME render failed")

    # 2. Test SMART_DETECTION
    print("\n--- Testing SMART_DETECTION ---")
    # This video (cities) likely has no faces, so it should return PRESERVE_FRAME
    detected_mode = processor.smart_detection(input_video, smart_fps=1.0)
    print(f"Detected Mode for {input_video}: {detected_mode}")
    
    processor.cleanup_memory()

if __name__ == "__main__":
    test_framing()
