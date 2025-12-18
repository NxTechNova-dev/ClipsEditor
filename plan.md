# SOTA Implementation Plan: Hybrid AI Video Platform (Railway + GCP)

## 1. Executive Summary
**Objective:** Architect the world's most advanced **Hybrid** AI Video Editor.
**Architecture:** 
*   **Boilerplate/Web:** Railway (Next.js, Postgres, Redis).
*   **Heavy AI/Compute:** Google Cloud (Cloud Run Jobs, Vertex AI, GCS).
**Core Strategy:** Railway handles the *Business*. Google Cloud handles the *Work*.

---

## 2. The Hybrid Architecture Breakdown

### A. Railway (The Headquarters)
Hosted on Railway for ease of use, persistent database connection, and web serving.
1.  **Service: `editur-web`**
    *   **Stack:** Next.js 14, Node 20.
    *   **Function:** UI, Auth, Billing, Admin Dashboard, Webhooks.
    *   **Database:** `PostgreSQL` (Managed by Railway).
    *   **Queue:** `Redis` (Managed by Railway) - Stores "Job Pending" states.
2.  **Role**: The Orchestrator. It tells Google Cloud *what* to do, but doesn't do the heavy lifting itself.

### B. Google Cloud Platform (The Factory)
Hosted on GCP for massive scale, GPU access, and "pay-per-second" batch processing.
1.  **Service: `editur-worker` (Cloud Run Job)**
    *   **Stack:** Python 3.12, FFmpeg, Torch, Gemini SDK.
    *   **Function:** Rendering, Transcoding, AI Analysis.
    *   **Trigger:** Triggered via HTTP/Eventarc from Railway.
2.  **Service: `Vertex AI`**
    *   **Models:** Gemini 3.0 Pro, Veo 3.1, Chirp 2.
3.  **Storage: `Google Cloud Storage`**
    *   **Function:** Stores raw uploads and final rendered videos.

---

## 3. Cost Analysis: Auto-Captions (Direct vs. Isolated)

Why we **MUST** isolate audio before transcription.

| Metric | Option A: Direct Video (Legacy) | Option B: Audio Isolation (SOTA) |
| :--- | :--- | :--- |
| **Input Size** | 200 MB (10min 1080p) | 10 MB (10min MP3) |
| **Upload Time** | ~60 seconds (5G) | ~3 seconds |
| **Storage Cost** | High (storing junk video data in RAM) | Negligible |
| **Processing** | API processes 200MB file (Slow) | API processes 10MB file (Fast) |
| **Accuracy** | Lower (Confused by Music/SFX) | **Perfect (Vocals Only via Demucs)** |
| **Cost** | $$$ (Bandwidth + API "Heavy" rates) | **$ (Minimal Bandwidth)** |

**Verdict:** We use **Option B**.
1.  **Railway** receives the file (or Signed URL to GCS).
2.  **GCP Worker** downloads video -> Runs `demucs` (extract vocals) -> Saves 5MB `.wav`.
3.  **Vertex AI (Chirp)** processes the 5MB `.wav`.
    *   *Result:* 95% Bandwidth saving, 100% better accuracy.

---

## 4. The "Feature-Provider" Pipeline

### Phase A: Ingest (Railway -> GCS)
1.  **Frontend**: User uploads file.
2.  **Railway**: Generates Signed Upload URL for **Google Cloud Storage**.
3.  **Browser**: Uploads directly to GCS `uploads/` bucket. (Bypassing Railway bandwidth limits).
4.  **Trigger**: GCS Event -> Triggers **Cloud Run Job**.

### Phase B: Processing (GCP Worker)
The Worker starts up (cold boot < 5s):
1.  **Ingest**: Downloads `video.mp4` from GCS.
2.  **Prep**: Runs `Demucs` to split `vocals.wav` and `music.wav`.
3.  **AI Analysis (Gemini + Chirp)**: 
    *   Sends `vocals.wav` to Chirp 2 for Timestamped JSON.
    *   Sends `video` frames to Gemini 3.0 for "Viral Score".
4.  **Reframing**: Runs YOLO on frames to determine 9:16 crop.
5.  **Composition**:
    *   If **B-Roll [ON]**: Fetches clips from Pexels/Veo.
    *   If **Captions [ON]**: Renders **Hormozi Style** (Depth-Aware) using `libass`.
6.  **Render**: FFmpeg burns everything into `final_output.mp4`.
7.  **Upload**: Pushes `final_output.mp4` to GCS `results/`.

### Phase C: Notification (GCP -> Railway)
1.  **Worker**: Calls Railway Webhook `POST https://editur.app/api/webhooks/job-complete`.
2.  **Railway**: Updates DB status to `COMPLETED`, deducts credits, emails user.

---

## 5. Infrastructure & Infrastructure Steps 

### 1. Admin Dashboard (Railway)
*   **Config**: `SystemConfig` table stores keys for Google Vertex, Pexels, etc.

### 2. Docker "Factory" (GCP Artifact Registry)
The `editur-worker` image lives here.
```dockerfile
FROM python:3.12-slim
# SOTA Toolchain
RUN apt-get install -y ffmpeg libass-dev libharfbuzz-dev fonts-noto-color-emoji
# AI Drivers
RUN pip install google-cloud-aiplatform vertexai torchaudio demucs pytube
```

### 3. Deployment Command
```bash
# Push Code to Google
gcloud builds submit --tag gcr.io/editur-480116/worker

# Create Job
gcloud run jobs create editur-processor \
  --image gcr.io/editur-480116/worker \
  --tasks 1 --max-retries 0 --memory 4Gi --cpu 2
```

This plan is the **Blueprint** for the Hybrid System. It leverages the strengths of both platforms (Railway for Web/DB, GCP for AI/Compute).
