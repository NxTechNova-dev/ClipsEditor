# Editur AI: The Google Master Plan (SOTA 2025)

**Version:** 1.0 (State of the Art - Dec 16, 2025)
**Status:** **Google-First Architecture**

---

## 1. Executive Vision: The "Serverless AI Factory"
We are building a platform that behaves like a factory.
*   **The Storefront (Frontend):** Always open, fast, beautiful (Next.js).
*   **The Factory Floor (Backend):** Only turns on when an order comes in, scales instantly to thousands of workers, and turns off when the job is done (Cloud Run Jobs).
*   **The Brain (AI):** Uses the smartest models available (Gemini 3.0, Veo 3.1) via API, keeping our codebase light.

**Why Google Cloud?**
*   **Integration:** Gemini/Veo are native. No latency.
*   **Cost:** "Scale to Zero" means you pay $0 when no one is editing.
*   **Speed:** Google's internal network is the fastest backbone on earth.

---

## 2. Architecture & Tech Stack

### A. The "Storefront" (Frontend)
**Technology:** Next.js 14 (App Router)
**Deployment Target:** **Google Cloud Run (Service)**
*   **Why:** While Railway is easier, Cloud Run Service is the "Google Way". It gives us:
    *   **Global Load Balancing:** Instant access from anywhere.
    *   **Identity Aware Proxy (IAP):** Enterprise-grade security.
    *   **Container Native:** Exactly the same environment as dev.
*   **Discussion:** 
    *   *Option A (Railway/Vercel):* Good for DX, expensive at scale.
    *   *Option B (Google Cloud Run):* **Recommended.** Cheaper at scale, total control, keeps latency near zero (same region as backend).

### B. The "Factory" (Backend)
**Technology:** Python 3.12 + FFmpeg + SOTA AI SDKs
**Deployment Target:** **Google Cloud Run (Jobs)**
*   **Why Jobs vs Services?**
    *   **Services** (like an API) expect a response in <60 seconds. Video rendering takes 5-10 minutes.
    *   **Jobs** are designed for "Fire and Forget". You trigger it, it runs for 15 mins, renders the video, uploads it, and dies.
    *   **Parallelism:** If 100 users hit "Render" at once, Google launches 100 independent Jobs instantly.

### C. The "Brain" (Intelligence)
**Vertex AI Model Garden:**
*   **Video Understanding:** Gemini 3.0 Pro (Visual/Multimodal)
*   **Transcription:** Chirp 2 (Word-level timestamps)
*   **Generative B-Roll:** Veo 3.1
*   **Images/Transitions:** Imagen 3

### D. The "Warehouse" (Storage & Data)
*   **Files:** Google Cloud Storage (GCS)
    *   buckets: `uploads` (30-day lifecycle), `processing` (temp), `results` (permanent/coldline).
*   **Data:** Cloud SQL (PostgreSQL)
    *   Stores `User`, `Project`, `Subscription`, `SystemConfig`.

---

## 3. Deployment Strategy: "Google First" (Best of the Best)

We do not use messy VMs (Compute Engine) or complex clusters (Kubernetes/GKE) unless we have 100+ engineers.
We use **Serverless Containers**.

### Step 1: Containerize the Factory (`backend/Dockerfile`)
We use a highly optimized Docker image.
*   **Base:** `python:3.11-slim` (Lightweight)
*   **Core:** `ffmpeg` (with `libass` for Hormozi Captions), `fonts-noto` (for Arabic/Hindi).
*   **Code:** `backend/worker.py` (The logic).

### Step 2: Push to Artifact Registry
Google needs a place to keep your "Factory Blueprint" (Image).
```bash
gcloud builds submit --tag us-central1-docker.pkg.dev/editur-480116/editur-repo/worker:latest backend/
```

### Step 3: Deploy the Worker (Cloud Run Job)
We define the job template. This doesn't run it; it just teaches Google *how* to run it.
```bash
gcloud run jobs create editur-processor \
  --image us-central1-docker.pkg.dev/editur-480116/editur-repo/worker:latest \
  --region us-central1 \
  --memory 4Gi \
  --cpu 2 \
  --max-retries 0 \
  --task-timeout 15m
```

### Step 4: Deploy the Storefront (Cloud Run Service)
We deploy the Next.js app.
*   *Note:* Requires a `Dockerfile` for the frontend (standard Next.js output 'standalone').
```bash
gcloud run deploy editur-web \
  --image us-central1-docker.pkg.dev/editur-480116/editur-repo/web:latest \
  --region us-central1 \
  --allow-unauthenticated \
  --port 3000
```

---

## 4. The "SOTA" Implementation Details

### 1. The "Hormozi" Caption Engine
**Location:** `backend/processor.py` (inside **Phase F**)
*   **Input:** High-Precision JSON from Chirp 2 via Vertex AI.
*   **Processing:**
    1.  **Isolate:** Extract Vocals using `Demucs` (runs on CPU in container).
    2.  **Transcribe:** Send clean vocals to Chirp 2 (API).
    3.  **Style:** Generate `.ass` file with `\t` (transform) tags for "Pop" animation.
    4.  **Burn:** FFmpeg `libass` filter burns it onto the video.
*   **Why best?** No hallucinations (clean audio), perfect sync (Chirp 2), premium look (ASS), zero server maintenance (Cloud Run).

### 2. The "Vitality" Discovery Engine
**Location:** `backend/processor.py` (inside **Phase B**)
*   **Input:** Raw Video Frames (1 fps).
*   **Processing:**
    1.  Send frame grid + audio to **Gemini 3.0 Pro**.
    2.  Prompt: "Identify the 3 most viral 30s clips. Focus on high emotion and hook."
    3.  Output: JSON Timecodes.
*   **Why best?** Multimodal analysis understands *visual* humor and *audio* tone simultaneously.

---

## 5. Comparison: Why NOT other options?
| Solution | Verdict | Reason |
| :--- | :--- | :--- |
| **Google Kubernetes Engine (GKE)** | **Overkill** | Requires managing nodes, pods, and upgrades. Too complex for this team size. |
| **Compute Engine (VMs)** | **Obsolete** | You have to pay for idle time, patch OS, and handle scaling manually. |
| **App Engine** | **Legacy** | Good for web, but Cloud Run is the modern standard (more flexible with containers). |
| **Cloud Functions** | **Too Small** | Timeouts and memory limits make it hard to render 4K video. |
| **Cloud Run Jobs** | **PERFECT** | Scales to zero, handles batch work, supports binaries (FFmpeg), no maintenance. |

---

## 6. Implementation Checklist (Next Steps)
1.  [x] **GCP Setup:** Project, Bucket, Repo created (`setup_gcp_sota.sh`).
2.  [x] **Backend Code:** `worker.py` and `SystemConfig` created.
3.  [ ] **Build Backend Image:** Run `gcloud builds submit`.
4.  [ ] **Create Job Definition:** Run `gcloud run jobs create`.
5.  [ ] **Frontend Environment:** Configure `Editur/.env` with GCP Project ID.
6.  [ ] **Test Run:** Trigger the job manually to verify video generation.

**Recommendation:** Proceed immediately with building the Backend Image to verify the Docker pipeline works.
