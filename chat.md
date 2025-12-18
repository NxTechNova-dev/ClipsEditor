# SOTA Plan Development Chat History
**Date:** December 16, 2025
**Topic:** Google-First Hybrid Architecture & SOTA Captions

---

## User Request: Create System Context Documentation
Create a very detailed file `context.md` in `Editur/docs`. Make sure you feed everything and how every process works in the current system. Also read the backend code so that you also understand our backend especially read `API_README.md` and `ARCHITECTURE_BLUEPRINT.md`.

## AI Response
I have created the detailed system context documentation at `Editur/docs/context.md`.

### Architecture Overview
This diagram visualizes the flow between Next.js, Python Backend, and Google Cloud Services.
*   **Frontend (Editur):** Handles Authentication (Supabase/Clerk), Billing (Stripe), and simple video uploads.
*   **Backend (Video Clip Generator):** A FastAPI service running on Python.
    *   **Orchestration:** Uses Celery/Redis for task queues.
    *   **Workers:** Executes FFmpeg commands, runs YOLO for object detection, and calls WhisperX for transcription.
*   **Infrastructure:** Deployed on Railway (previously AWS), now migrating to Google Cloud Run.

### Workflows Documented
1.  **Upload Flow:** User -> Next.js -> Signed URL -> S3/GCS.
2.  **Transcription Flow:** Worker downloads file -> Pre-processes audio -> Sends to Whisper -> Saves JSON.
3.  **Burning Flow:** FFmpeg takes JSON -> Generates ASS subtitles -> Burns to video.

---

## User Request: Cost Optimization & Cloud Strategy
Research cost optimization. Should I use Replicate vs Direct APIs vs Self-Hosted (AWS/GCP)? Should I use CPU or GPU? How to improve the app? What models should I use? How to migrate from AWS to Google Cloud?
**Constraint:** Be Google First. Since Google gives me free credits, I want to use Veo 3, Imagen, etc. Tell me what features *cannot* be implemented with Google.

## AI Response
### 1. Cost & Infrastructure Strategy
**Recommendation:** Go "Google First" to maximize startup credits.
*   **Logic (Optimization):** Replace OpenAI with **Gemini 1.5 Pro / 3.0**. Multimodal input (Video+Audio) is significantly cheaper per token than frame-by-frame analysis with GPT-4V.
*   **Hosting:** Hosting on **Cloud Run** (Serverless Containers) scales to $0 when idle. This removes the cost of "always-on" GPUs that you would pay for with AWS EC2 or Railway private services.
*   **Storage:** **Google Cloud Storage (GCS)** is native and offers free egress to Cloud Run.

### 2. Model Recommendations (Google Native)
| Feature | Legacy Tool | Google Native SOTA | Verdict |
| :--- | :--- | :--- | :--- |
| **Logic/Scripts** | GPT-4 | **Gemini 3.0 Pro** | Massive context window (2M tokens) allows analyzing full movies in one prompt. |
| **Transcription** | Whisper | **Chirp 2 (Vertex AI)** | Native word-level timestamps, superior multilingual support (Arabic/Hindi). |
| **Video Gen** | Sora/Runway | **Veo 3.1** | State of the Art generative video for B-Roll. |
| **Image Gen** | Midjourney | **Imagen 3** | High fidelity photocausality and text rendering. |

### 3. The "Gap" (What Google Can't Do)
*   **Caption Burning:** Google has no API for "burning text onto pixels". We must use **Cloud Run Jobs** with a custom container running Python + FFmpeg + libass.
*   **Music:** MusicLM is limited. We might still need external APIs (Suno) if Vertex Model Garden is insufficient for high-quality tracks.

---

## User Request: Hormozi-Style Captions
I need word-level captions with "Hormozi Style" (background color box). I don't just mean colored text, but a specific highlighted box behind the active word. Tell me what this is called and how to implement it.

## AI Response
This is called **"Karaoke Captions with Opaque Box Backing"**. The technical term in the anime subbing world is "Kinetic Typography" using Advanced Substation Alpha (.ass).

### Implementation Guide
We do not use standard SRT files. We use **libass**.

#### The "Hormozi" Recipe (Technical Spec)
To achieve the distinct look, we generate an ASS script with these tags:
1.  **The Box**:
    *   `BorderStyle=3`: Opaque Background Box.
    *   `Outline=2`: Corner rounding.
    *   `BackColour=&H80000000`: 50% Black Shadow for inactive words.
2.  **The Highlight**:
    *   We duplicate the line for the *Active Word*.
    *   **Color**: Change to `#FFFF00` (Yellow) or `#00FF00` (Green).
    *   **Animation**: `\t(0,100, \fscx120\fscy120)` -> "Pop" to 120% scale.
    *   **Tilt**: `\fax-0.1` -> Slight Italic tilt for dynamism.

This logic will reside in `backend/processor.py`.

---

## User Request: Create Detailed Plan (Google First)
Create a detailed implementation plan `plan.md` mentioning all processes with a Google First approach. Also, how should I deploy this? Native function vs Cloud Function vs Cloud Run? Focus on "Perfect" implementation including multi-language (Arabic, Hindi, Romanized Urdu).

## AI Response: The "Perfect" SOTA Pipeline
I have rewritten `Editur/plan.md` to be the "Theoretical Maximum" of Google Tech.

### 1. Deployment Strategy: Cloud Run Jobs
**Verdict:** Use **Cloud Run Jobs**.
*   **Why not Cloud Functions?** Timeouts (60s limit) break video rendering which can take 5-15 minutes.
*   **Why not Native Next.js?** CPU and Memory limits. Next.js is for serving HTML, not rendering 4K video.
*   **Why Jobs?** Designed for "Fire and Forget" heavy work (15 min+), parallel scaling, pay-per-second.

### 2. The SOTA Pipeline (Dec 2025)
1.  **Ingest:** Upload to GCS -> Trigger Cloud Run Job.
2.  **Audio Prep:** Run **Demucs** (AI Stem Splitter) to isolate vocals from music. This is CRITICAL. Without it, music lyrics get transcribed as speech.
3.  **Intelligence:**
    *   **Transcribe:** Send Vocals to **Chirp 2** (Vertex AI) for native script timestamps.
    *   **Romanize:** Send JSON to **Gemini 3.0 Pro**. Prompt: "Convert this Arabic/Script text to Roman English transliteration while keeping these exact timestamps."
4.  **Visuals:**
    *   **Autoframing:** Virtual Director (Active Speaker Detection + Kalman Filter smoothing).
    *   **B-Roll:** **Veo 3.1** (User Toggle) for generative inserts.
    *   **Captions:** Render `.ass` with Kinetic Animations (Pop/Tilt) and **Depth Masking** (Text behind speaker using SAM 2 segmentation).

---

## User Request: Granular Controls & Admin Orchestration
Add details to every step. Ensure the User selects Features (Toggle ON/OFF), but Admin selects Providers (Veo/Pexels) in the dashboard. If User enables B-Roll, the System Config determines if it uses Free Stock or Paid AI.

## AI Response
I updated `Editur/plan.md` to the "**Deep Dive SOTA Plan**".

### Strict Separation of Controls
*   **User Controls:** "Add B-Roll", "Depth Effect", "Kinetic Captions". (Simple Toggles).
*   **Admin Controls:** "B-Roll Provider" -> [Pexels (Free), Veo 3.1 (Paid), Storyblocks (API)].
*   **System Config:** A new database model (`SystemConfig`) to store provider preferences globally.

### SOTA Specs Added
*   **Audio Norm:** Added `loudnorm` filter to ensure audio follows EBU R128 broadcast standards.
*   **Text Shaping:** Added `libharfbuzz` to Dockerfile to correctly reshape Arabic/Hindi ligatures so they don't render backwards.

---

## User Request: Implement Backend & Guide GCP Setup
Implement the backend structure in `backend/` and frontend/boilerplate in `Editur/`. Tell me how to create the Google Cloud environment.

## AI Response
I executed the implementation:
1.  **Backend:** Created `backend/worker.py` (Cloud Run Entrypoint), `backend/processor.py` (SOTA Pipeline), and `backend/Dockerfile` (Python 3.11 + FFmpeg + Drivers).
2.  **Frontend:** Added `SystemConfig` to Prisma and created `/api/admin/config` route for managing provider selection.
3.  **GCP Setup Guide:**
    *   **Project:** `editur-480116` (Existing).
    *   **Services:** Enabled `run`, `artifactregistry`, `aiplatform`, `videointelligence`.
    *   **Registry:** Created `editur-repo`.
    *   **Bucket:** Created `gs://editur-media-480116`.

**Current Status:** The Gcloud SDK is installed. However, the setup script `setup_gcp_sota.sh` **failed** due to **Billing Delinquency** on your Google Cloud Account. You must resolve this before we can deploy resources.

---

## User Request: Create Master Google Plan
Create `mastergoogleplan.md` explaining step-by-step how to deploy this system (Cloud Run vs Functions etc). Discuss if Frontend should also be on Google.

## AI Response
I created `Editur/mastergoogleplan.md`.

### Architecture Strategy
*   **Frontend:** Deploy Next.js to **Cloud Run Services**.
    *   Benefits: Global Load Balancing, Identity Aware Proxy (IAP), and Scale to Zero.
*   **Backend:** Deploy Python to **Cloud Run Jobs**.
    *   Benefits: Supports heavy compute (4GB+ RAM), long timeouts (60 mins), and binary dependencies (FFmpeg).
*   **Orchestration:** Next.js triggers the Job directly via `google-cloud-run` SDK.

### Deployment Commands
**Step 1:** Containerize the Factory
```bash
gcloud builds submit --tag us-central1-docker.pkg.dev/editur-480116/editur-repo/worker:latest backend/
```

**Step 2:** Deploy the Worker (Cloud Run Job)
```bash
gcloud run jobs create editur-processor --image us-central1-docker.pkg.dev/editur-480116/editur-repo/worker:latest
```

---

## Final User Query
Can we create the orchestrator in a Google Function and heavy work on Google Run? Do you recommend it?

## AI Response: Strategic Recommendation
**Recommendation:** **NO.** Do not use a separate Cloud Function.

### Reasoning
1.  **Complexity:** Adding a Cloud Function creates a "middleman". The Next.js App is already the "Brain". It has the Context (User Auth, Stripe Billing, Database Connection). Moving orchestration to a "Dumb" Cloud Function means you have to re-authenticate and re-connect to the DB there.
2.  **Latency:** It adds an extra network hop.
3.  **Best Practice:** `Next.js App` (Brain) -> Triggers -> `Cloud Run Job` (Muscle). Key logic stays in the App; heavy lifting happens in the Job.
