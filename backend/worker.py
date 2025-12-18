import os
import sys
import logging

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def main():
    logger.info("🎬 Editur Worker Started")
    
    # 1. Parse Envs (Job Args)
    video_gcs_uri = os.environ.get("VIDEO_URI")
    project_id = os.environ.get("PROJECT_ID")
    
    if not video_gcs_uri:
        logger.warning("No VIDEO_URI provided. Exiting.")
        # We don't exit with error to avoid endless retries if it's a configuration issue
        return

    logger.info(f"Processing Video: {video_gcs_uri}")
    
    # TODO: Add logic to download video, transcribe, and burn captions
    
    logger.info("✅ Job Complete")

if __name__ == "__main__":
    main()
