# Long-to-Short (Clips Generation) Pipeline Report

## Overview
The Long-to-Short feature converts long-form videos into viral short-form clips suitable for TikTok, Reels, and Shorts.

---

## Architecture Flow

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           USER INTERFACE                                     │
│  components/repurpose/ClipsGenerator.tsx                                     │
│  - Video upload or library selection                                         │
│  - Settings: numClips, aspectRatio, duration range, captions                │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │ POST /api/v1/videos/process
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                           API ROUTE                                          │
│  app/api/v1/videos/process/route.ts                                          │
│  - Authentication (session or API key)                                       │
│  - File upload to storage                                                    │
│  - Create Video record in DB (QUEUED status)                                 │
│  - Fire background pipeline (IIFE)                                           │
│  - Return processingId immediately (HTTP 202)                                │
└────────────────────────────────────┬────────────────────────────────────────┘
                                     │ Background (async)
                                     ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                         PIPELINE ORCHESTRATOR                                │
│  lib/pipelines/orchestrator.ts                                               │
│                                                                              │
│  Phase 1: TRANSCRIPTION                                                      │
│  └─► executePipelineStep('LONG_TO_SHORT', 'transcription', {audioUrl})      │
│      └─► Fal.ai WhisperX → word-level timestamps                             │
│                                                                              │
│  Phase 2: CLIP SELECTION (LLM)                                               │
│  └─► executePipelineStep('LONG_TO_SHORT', 'clip_selection', {                │
│          transcript, minDuration, maxDuration                                │
│      })                                                                      │
│      └─► Replicate openai/gpt-5 or OpenRouter → JSON clips array            │
│                                                                              │
│  Phase 3: VIDEO CUTTING (Python/FFmpeg)                                      │
│  └─► spawn('python3', ['scripts/process_clips.py', ...])                     │
│      └─► FFmpeg cuts clips, resizes, adds captions                          │
│                                                                              │
│  Phase 4: DATABASE UPDATE                                                    │
│  └─► Create Clip records, update Video status to COMPLETED                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Key Files

| File | Purpose |
|------|---------|
| `components/repurpose/ClipsGenerator.tsx` | UI component with video upload, settings |
| `app/api/v1/videos/process/route.ts` | API endpoint, validation, background trigger |
| `lib/pipelines/orchestrator.ts` | Pipeline coordination, status polling, LLM→FFmpeg flow |
| `lib/pipelines/runner.ts` | AI provider routing (Fal, Replicate, OpenRouter) |
| `scripts/process_clips.py` | FFmpeg-based clip cutting/resizing |

---

## Data Flow

### 1. User submits video
```
ClipsGenerator.tsx
  ├─ File or Library selection
  ├─ Settings: numClips, aspectRatio, minDuration, maxDuration
  └─ XHR POST → /api/v1/videos/process
```

### 2. API creates job
```
route.ts POST()
  ├─ Authenticate user
  ├─ Parse form data
  ├─ Upload video to storage
  ├─ Create Video record {status: 'QUEUED', minClipDuration, maxClipDuration}
  └─ Background IIFE triggers pipeline
```

### 3. Pipeline executes
```
orchestrator.ts advancePipeline(videoId, transcriptData)
  │
  ├─► executePipelineStep('transcription')
  │     └─ Fal.ai WhisperX
  │        Input:  { audioUrl: "https://..." }
  │        Output: { segments: [{start, end, text, words}...] }
  │
  ├─► executePipelineStep('clip_selection')
  │     └─ Replicate openai/gpt-5 or OpenRouter
  │        Input:  { transcript, minDuration: 15, maxDuration: 60 }
  │        Output: { clips: [{start, end, title, filename, reason, score}...] }
  │
  └─► spawn('python3 process_clips.py')
        Input:  clips.json, video path
        Output: cut video files in /public/outputs/{videoId}/
```

### 4. Result stored
```
Database:
  Video.status = 'COMPLETED'
  Clip[] created with urls to cut videos
```

---

## Clip Duration Feature

**Location:** Advanced Settings (hidden by default)

**UI Controls:**
- Minimum Duration: 10s, 15s (default), 20s, 30s
- Maximum Duration: 30s, 45s, 60s (default), 90s, 2min

**Data Flow:**
```
ClipsGenerator.tsx
  └─ minClipDuration, maxClipDuration (state)
       └─ form.append('min_clip_duration', ...)
            └─ route.ts parses → Video.minClipDuration
                 └─ orchestrator.ts → { minDuration, maxDuration }
                      └─ runner.ts → LLM prompt: "clips (15-60s)"
```

---

## Status Polling

The frontend polls `/api/v1/videos/{id}/status` which calls:
```
orchestrator.ts checkVideoStatus(videoId)
  ├─ Check Fal.ai or Replicate job status
  ├─ If TRANSCRIBED → triggers advancePipeline()
  └─ Returns { status, clips, transcript }
```

---

## AI Providers Used

| Step | Provider | Model |
|------|----------|-------|
| Transcription | Fal.ai | fal-ai/fast-whisper, fal-ai/wizper |
| Clip Selection | Replicate | openai/gpt-5 |
| Clip Selection | OpenRouter | anthropic/claude-3-sonnet (alternative) |

---

## Output

Final clips are stored in:
```
/public/outputs/{videoId}/
  ├─ clip_0_catchy_title.mp4
  ├─ clip_1_another_title.mp4
  └─ ...
```

Database `Clip` records contain:
- `url`: Public path to the clip
- `startTime`, `endTime`: Original video timestamps
- `title`, `reason`, `viralityScore`: LLM-generated metadata
