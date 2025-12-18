# System Context & Architecture Documentation

## 1. System Overview

Editur is a hybrid AI video platform consisting of two main components:
1.  **Frontend Application (`Editur`)**: A Next.js 14 full-stack application handling UI, Authentication, Billing, Simple Video Processing, and the Editor.

2.  **AI Backend (`Video Clip Generator`)**: A dedicated Python/FastAPI service for heavy-duty AI processing (Auto-cropping, Viral Clip detection, Faceless Video generation).

### Architecture Diagram

```mermaid
graph TD
    User[User / Client] -->|HTTPS| Frontend[Editur Frontend (Next.js)]
    
    subgraph "Editur Frontend (Next.js)"
        Auth[NextAuth.js]
        API[Internal API Routes]
        Prisma[Prisma ORM]
        FFmpegLocal[Local FFmpeg (Burning)]
    end

    subgraph "External Services"
        DB[(PostgreSQL)]
        Redis[(Redis Queue)]
        S3[(Object Storage)]
        Stripe[Stripe Billing]
        Replicate[Replicate AI (Whisper/Flux)]
    end

    subgraph "AI Backend (Python/FastAPI)"
        FastAPI
        Celery[Celery Workers]
        YOLO[YOLO v8 (Cropping)]
        ClipsAI[ClipsAI (Selection)]
        WhisperX[WhisperX (Transcription)]
    end

    Frontend -->|Queries| DB
    Frontend -->|Uploads| S3
    Frontend -->|Payments| Stripe
    
    %% New Transcription Flow
    API -->|Direct Call| Replicate
    
    %% Legacy/Heavy Job Flow
    API -->|Proxy Request| FastAPI
    FastAPI -->|Jobs| Celery
    Celery -->|Processing| YOLO
    Celery -->|Status| Redis
    Celery -->|Results| DB
```

---

## 2. Frontend Application (`Editur`)

### Core Technology
-   **Framework**: Next.js 14 (App Router)
-   **Language**: TypeScript
-   **Styling**: Tailwind CSS + Shadcn UI
-   **Database**: PostgreSQL (via Prisma ORM)
-   **Auth**: NextAuth.js v5 (Google, Credentials)
-   **State**: Server Components + Client Hooks (React Query pattern)

### Folder Structure
-   `/app`: App Router pages and API routes.
    -   `/api`: Backend logic for the frontend.
    -   `/dashboard`: User-protected routes (Core application).
    -   `/(marketing)`: Public landing pages.
-   `/components`: Reusable UI components.
-   `/lib`: Core utilities (Auth, Prisma, Storage, Stripe).
-   `/prisma`: Database schema.

### Key Features & Implementation

#### A. Authentication
-   **Hybrid Model**: Supports both OAuth (Google) and Credential-based login.
-   **Role-Based**: Users can be `USER` or `ADMIN`.
-   **Middleware**: Protected routes (`/dashboard`) are guarded by `middleware.ts`.

#### B. Video Processing (New Hybrid Flow)
Previously solely reliant on the Python Backend, the system now supports a **Direct Transcription Pipeline** using Replicate for reliability.

1.  **Upload**: User uploads file via `POST /api/v1/videos/process`.
2.  **Storage**: File is saved to S3/GCS or Local Storage (abstracted by `StorageService`).
3.  **Job Start**: 
    -   If **Transcription Only**: Calls generic `transcription` task via Replicate (OpenAI Whisper).
    -   If **Clips/Cropping**: Proxies request to Python Backend (`EXTERNAL_API_BASE_URL`).
4.  **Polling**: The client polls `GET /api/videos`. The route checks Replicate status or Backend status accordingly.
5.  **Result Handling**: 
    -   **Replicate**: Downloads JSON/VTT, saves to storage, updates `Video` record (`subtitleUrl`, `wordTimestampUrl`).
    -   **Backend**: Syncs status from Python API.

#### C. Video Editor
-   **Timeline**: Canvas-based or HTML-based timeline for cutting/trimming.
-   **Captions**: modification of subtitles via `CaptionSection`.
-   **Burning**: `POST /api/burn-captions` uses a **Local FFmpeg** instance (spawning a child process) to burn captions into the video using `libass`. It requires the `wordTimestampUrl` JSON to generate the `.ass` subtitle file first.

#### D. Billing
-   **Stripe Integration**: Webhooks listen for subscription events to update `User.subscription` status and credit balances.
-   **Credits System**: Usage is metered by generic "Credits" used for minutes of processing or AI generation.

---

## 3. Storage & Infrastructure

### Storage Strategy
The system uses an **Abstracted Storage Layer** (`lib/storage/storage.service.ts`) capable of switching providers via `STORAGE_PROVIDER` env var:
-   **Local**: `/public/uploads` (Dev/Testing).
-   **S3**: AWS S3 compatible (Production).
-   **GCS**: Google Cloud Storage.

### Prerequisite Environment
-   `DATABASE_URL`: Postgres connection string.
-   `NEXTAUTH_SECRET`: Session encryption.
-   `REPLICATE_API_TOKEN`: For direct AI calls (Transcription, Image Gen).
-   `EXTERNAL_API_BASE_URL`: URL of the Python Backend.
-   `STRIPE_SECRET_KEY`: Billing.

---

## 4. AI Backend (`Video Clip Generator`)

This is the heavy-lifting service for advanced computer vision and long-running tasks.

### Core Technology
-   **Framework**: FastAPI (Python)
-   **Task Queue**: Celery + Redis
-   **AI Models**: 
    -   **YOLOv8**: For subject detection and 9:16 auto-cropping.
    -   **ClipsAI**: For analyzing "viral" segments in long videos.
    -   **WhisperX**: Used for extremely precise timestamping (backend-side).

### Key Workflows

#### A. Viral Clip Generation
1.  **Input**: Long Youtube Video / Upload.
2.  **Analysis**: Backend transcribes and scores segments based on "interestingness".
3.  **Cropping**: YOLO tracks the active speaker to keep them centered in 9:16 frame.
4.  **Output**: Returns multiple short video files (Clips).

#### B. Faceless Video Generation
1.  **Input**: Text Script / Subject.
2.  **Generation**: 
    -   GPT-4 generates storyboard.
    -   Replicate (Flux) generates scenes.
    -   OpenAI TTS generates voiceover.
3.  **Composition**: MoviePy combines assets into a video.

---

## 5. Database Schema (Prisma)

The `schema.prisma` is the source of truth. Key models:

-   **User**: Central entity. Relation to Videos, Subscription, Social Accounts.
-   **Video**: Represents a sophisticated media asset. Contains:
    -   `originalUrl`: Source file.
    -   `subtitleUrl`: VTT file.
    -   `wordTimestampUrl`: JSON with word-level timing (Critical for burning).
    -   `externalJobId`: Link to Replicate or Python Backend job.
-   **Clip**: Child of Video, representing generated short segments.
-   **Subscription**: Stripe plan details.

---

## 6. How It All Connects

1.  **User logs in** (Next.js).
2.  **User uploads video** for "Repurposing".
3.  **Next.js** authenticates, checks credits, uploads file to Storage.
4.  **Next.js** sends job to **Python Backend** (`POST /api/upload-video`).
5.  **User polls** dashboard. **Next.js** checks Python Backend status.
6.  **Job Completes**: Python Backend stores results in Storage. Next.js syncs DB record.
7.  **User edits clip**: Loads Editor (Next.js). Timestamps fetched from Storage.
8.  **User burns captions**: **Next.js** (backend route) runs FFmpeg locally to bake text into pixels.
