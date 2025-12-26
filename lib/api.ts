/**
 * API utility functions for making requests to the new lightweight external API for video processing
 */

// API endpoint from environment variables - Updated for new API
const API_ENDPOINT = process.env.NEXT_PUBLIC_API_ENDPOIN || 'http://localhost:4444';

// Helper function to ensure URLs are properly formatted with the API endpoint
const formatApiUrl = (url: string): string => {
  if (!url) return '';

  // If the URL already starts with http:// or https://, return it as is
  if (url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }

  // For relative paths, append to API_ENDPOINT
  return `${API_ENDPOINT}/${url.startsWith('/') ? url.substring(1) : url}`;
};

/**
 * Create a new video processing job with the new API
 * @param file - The video file to process
 * @param numClips - Number of clips to generate (default: 3)
 * @param aspectRatio - Aspect ratio for clips (9:16, 16:9, 1:1)
 * @returns The API response with processing_id and status
 */
export async function createVideoProcessingJob(
  file: File,
  numClips: number = 3,
  aspectRatio: string = "9:16",
  noiseReduction: boolean = false,
  nrMethod: string = "afftdn",
  onProgress?: (progress: number) => void,
  duration?: number,
  resolution?: string,
  qualityPreset?: string,
  targetFps?: string,
  targetRes?: string
): Promise<Response> {
  console.log('🚀 createVideoProcessingJob (Internal):', { fileName: file.name, numClips, aspectRatio, duration, resolution, qualityPreset, targetFps, targetRes });

  const formData = new FormData();
  formData.append("file", file);
  formData.append("num_clips", numClips.toString());
  formData.append("aspect_ratio", aspectRatio);
  formData.append("noise_reduction", String(noiseReduction));
  formData.append("nr_method", nrMethod);
  if (duration) formData.append("duration", duration.toString());
  if (resolution) formData.append("resolution", resolution);
  // New Params
  if (qualityPreset) formData.append("quality_preset", qualityPreset);
  if (targetFps) formData.append("target_fps", targetFps);
  if (targetRes) formData.append("target_res", targetRes);

  // Use the internal API route which handles auth, credits, and forwarding
  const url = '/api/v1/videos/process';
  console.log('📤 Uploading to:', url);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          const percentComplete = (event.loaded / event.total) * 100;
          onProgress(percentComplete);
        }
      };
    }

    xhr.onload = () => {
      // Create a Response object to maintain interface compatibility
      const body = xhr.response;
      const options = {
        status: xhr.status,
        statusText: xhr.statusText,
        headers: new Headers(xhr
          .getAllResponseHeaders()
          .trim()
          .split(/[\r\n]+/)
          .map(line => {
            const parts = line.split(': ');
            return [parts[0], parts.slice(1).join(': ')] as [string, string];
          })
        )
      };
      resolve(new Response(body, options));
    };

    xhr.onerror = () => {
      reject(new TypeError('Network request failed'));
    };

    xhr.send(formData);
  });
}

/**
 * Upload video for storage only (No AI Processing)
 */
export async function uploadVideoOnly(
  file: File,
  onProgress?: (progress: number) => void,
  metadata?: { duration?: number; width?: number; height?: number; aspectRatio?: string }
): Promise<Response> {
  const formData = new FormData();
  formData.append("file", file);
  if (metadata?.duration) formData.append("duration", metadata.duration.toString());
  if (metadata?.width) formData.append("width", metadata.width.toString());
  if (metadata?.height) formData.append("height", metadata.height.toString());
  if (metadata?.aspectRatio) formData.append("aspect_ratio", metadata.aspectRatio);

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/v1/videos/upload');

    if (onProgress) {
      xhr.upload.onprogress = (event) => {
        if (event.lengthComputable) {
          onProgress((event.loaded / event.total) * 100);
        }
      };
    }

    xhr.onload = () => {
      resolve(new Response(xhr.response, {
        status: xhr.status,
        statusText: xhr.statusText
      }));
    };
    xhr.onerror = () => reject(new TypeError('Network request failed'));
    xhr.send(formData);
  });
}

/**
 * Save video info to database after upload with new API response
 * @param file - The uploaded video file
 * @param processingId - Processing ID returned from the new API
 * @param aspectRatio - Selected aspect ratio
 * @param numClips - Number of clips requested
 * @param exactDuration - Exact video duration in seconds (if available)
 * @returns Response with the created video record
 */
export async function saveVideoToDatabase(
  file: File,
  processingId: string,
  aspectRatio: string,
  numClips: number,
  exactDuration?: number
): Promise<Response> {
  // Use exact duration if provided, otherwise estimate based on file size
  const duration = exactDuration !== undefined
    ? exactDuration
    : Math.round(file.size / (1024 * 1024) * 10); // ~10 seconds per MB

  console.log('📝 saveVideoToDatabase called with:', {
    fileName: file.name,
    fileSize: file.size,
    processingId,
    aspectRatio,
    numClips,
    duration,
    exactDuration
  });

  const videoData = {
    // Don't send userId - API will use authenticated session user ID
    title: file.name,
    description: `Uploaded on ${new Date().toLocaleDateString()} - ${numClips} clips, ${aspectRatio} ratio`,
    originalUrl: `${API_ENDPOINT}/api/download/video/${processingId}/${file.name}`,
    duration: duration,
    fileSize: file.size,
    status: 'processing',
    uploadPath: `/uploads/${processingId}/${file.name}`,
    externalJobId: processingId, // Store processing_id for tracking
    aspectRatio: aspectRatio,
    numClipsRequested: numClips
  };

  console.log('📤 Sending video data to /api/videos:', videoData);

  return fetch('/api/videos', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    credentials: 'include', // Include authentication cookies
    body: JSON.stringify(videoData)
  });
}

/**
 * Get the status of a processing job using the new API
 * @param processingId - The processing ID to check
 * @returns The API response with job status and progress
 */
export async function getJobStatus(processingId: string): Promise<Response> {
  // Use internal route which proxies to external or handles mocks
  return fetch(`/api/jobs/status/${processingId}`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

/**
 * Cancel a processing job (delete job and files)
 * @param processingId - The processing ID to cancel
 * @returns The API response
 */
export async function cancelJob(processingId: string): Promise<Response> {
  return fetch(`${API_ENDPOINT}/api/jobs/${processingId}`, {
    method: 'DELETE',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

/**
 * Get a clip download URL from the new API
 * @param processingId - The processing ID
 * @param filename - The clip filename
 * @returns The complete clip download URL
 */
export function getClipUrl(processingId: string, filename: string): string {
  return `${API_ENDPOINT}/api/download/clips/${processingId}/${filename}`;
}

/**
 * Get a captions download URL from the new API
 * @param processingId - The processing ID
 * @param filename - The captions filename (without .json extension)
 * @returns The complete captions download URL
 */
export function getCaptionsUrl(processingId: string, filename: string): string {
  // Ensure filename has .json extension for captions
  const captionsFilename = filename.endsWith('.json') ? filename : `${filename}.json`;
  return `${API_ENDPOINT}/api/download/captions/${processingId}/${captionsFilename}`;
}

/**
 * Save processed clips to database with new API response format
 * @param videoId - The parent video ID in our database
 * @param processingId - The processing ID from external API
 * @param clips - Array of processed clips from new API response
 * @returns Response from the API
 */
export async function saveClipsToDatabase(
  videoId: string,
  processingId: string,
  clips: any[]
): Promise<Response> {
  // Transform clips to match our database structure
  const transformedClips = clips.map(clip => ({
    videoId: videoId,
    title: clip.preview_text || `Clip ${clip.clip_id}`,
    url: clip.download_url,
    startTime: clip.start_time,
    endTime: clip.end_time,
    duration: clip.duration,
    filename: clip.filename,
    fileSize: clip.file_size,
    captionsUrl: clip.captions_url,
    clipId: clip.clip_id,
    previewText: clip.preview_text
  }));

  return fetch('/api/clips', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    credentials: 'include', // Include authentication cookies
    body: JSON.stringify({
      videoId,
      processingId,
      clips: transformedClips
    })
  });
}

/**
 * Save edited video to database
 * @param userId - User ID
 * @param videoData - Information about the edited video
 * @returns Response from the API
 */
export async function saveEditedVideoToDatabase(
  userId: string,
  videoData: {
    title: string;
    sourceType: string;
    sourceId: string;
    fileSize: number;
    duration: number;
    filePath: string;
    captionStyle?: any;
  }
): Promise<Response> {
  const editedVideoData = {
    userId,
    ...videoData
  };

  return fetch('/api/videos/edited', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(editedVideoData)
  });
}

/**
 * Check health of the new external API
 * @returns The API health response
 */
export async function checkApiHealth(): Promise<Response> {
  return fetch(`${API_ENDPOINT}/api/health`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}

/**
 * Get all processing jobs from the new API
 * @returns The API response with all jobs
 */
export async function getAllJobs(): Promise<Response> {
  return fetch(`${API_ENDPOINT}/api/jobs`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json'
    }
  });
}
