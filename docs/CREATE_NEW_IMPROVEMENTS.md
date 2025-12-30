# Create New Modules - Analysis & Improvement Plan

## ✅ PHASE 1 COMPLETED: Database Foundation

### New Database Models

#### `GeneratedVideo` Model
Dedicated model for AI-generated content (separate from uploaded videos):

```prisma
model GeneratedVideo {
  id              String           @id
  userId          String
  type            GenerationType   // FACELESS, VIDEO_AD, UGC_AD, TALKING_HEAD, CUSTOM
  status          GenerationStatus // DRAFT, QUEUED, PROCESSING, COMPLETED, FAILED
  
  // Content
  title           String
  script          Json?            // Full script with sections/scenes
  
  // AI Persona References
  faceId          String?          // Face ID
  voiceId         String?          // Voice ID
  personaId       String?          // Speech Persona
  
  // Configuration
  productInfo     Json?            // { name, description, benefits, url }
  adType          String?          // promotional, testimonial, etc.
  templateCode    String?          // UGC pattern code
  visualStyle     String?          // cinematic, illustration, etc.
  voiceStyle      String?          // energetic, calm, etc.
  musicStyle      String?          // upbeat, corporate, etc.
  aspectRatio     String           // 9:16, 16:9, 1:1
  
  // Assets
  logoUrl         String?
  productImageUrl String?
  generatedAssets Json?            // AI-generated files
  
  // Output
  outputUrl       String?          // Final video
  thumbnailUrl    String?
  
  // Job Processing
  progress        Int              // 0-100
  currentStep     String?          // Human-readable step
  error           String?
  externalJobId   String?          // Replicate ID
  webhookSecret   String?          // For webhook validation
  
  // Credits
  estimatedCredits Int?
  creditsUsed      Int
  
  // Timestamps
  createdAt       DateTime
  queuedAt        DateTime?
  startedAt       DateTime?
  completedAt     DateTime?
}
```

#### `VideoTemplate` Model
Reusable templates from past generations:

```prisma
model VideoTemplate {
  id              String
  type            GenerationType
  name            String
  config          Json             // All settings to replicate
  isPublic        Boolean
  usageCount      Int
}
```

### Generation Service (`lib/generation/service.ts`)

Unified service for all generation types:

**Methods:**
- `saveDraft()` - Autosave wizard state
- `getDrafts()` - List user's drafts
- `get()` - Get specific draft/job
- `estimateCost()` - Pre-flight credit estimation
- `submit()` - Submit for generation
- `getStatus()` - Get job progress
- `getHistory()` - Generation history
- `cancel()` - Cancel job
- `retry()` - Retry failed job
- `delete()` - Delete draft/job

### Server Actions (`app/actions/generation.ts`)

Frontend-accessible actions:
- `saveDraft()`, `getDrafts()`, `getGeneration()`, `deleteDraft()`
- `estimateGenerationCost()`
- `submitGeneration()`, `createAndSubmit()`
- `getGenerationStatus()`, `getGenerationHistory()`
- `cancelGeneration()`, `retryGeneration()`
- `getRecentGenerations()`, `getActiveGenerations()`

### Webhook Handler Updated

`/api/webhooks/replicate` now handles both:
- Legacy `Video` model (uploads/transcription)
- New `GeneratedVideo` model (AI content)

---

## ✅ PHASE 2 COMPLETED: UGC Processor & Autosave

### UGC Ad Processor (`lib/generation/processors/ugc.ts`)

Full TTS + Talking Head generation pipeline:
- Get Face ID from persona
- Generate TTS audio via Replicate  
- Generate talking head with LivePortrait (SadTalker fallback)
- Progress updates during processing
- Upload to storage with remote fallback
- Persona usage tracking integration

### Autosave Hook (`hooks/useAutosave.ts`)

React hook for automatic draft saving:
- Debounced save (2s default)
- Load existing drafts
- Force immediate save
- TypeScript typed config

### UGC Wizard Integration

Updated `/dashboard/generate/ugc-ad`:
- Automatic draft saving as user fills form
- Draft ID preserved in URL (`?draft=xxx`)
- Visual save indicator (saving/saved timestamp)
- Resume drafts by navigating to URL with draft param

### Creation Studio Page

Updated `/dashboard/generate`:
- Shows recent drafts from database
- Grid layout with type badges
- Delete draft with confirmation
- "Continue Editing" links to appropriate wizard

---

## ✅ PHASE 3 COMPLETED: All Wizards + Credit Estimation

### Autosave Now Active in All Generation Wizards

| Wizard | Features Added |
|--------|----------------|
| UGC Ad | Autosave, draft URL, save indicator, credit estimate |
| Video Ad | Autosave, draft URL, save indicator |
| Faceless | Autosave, draft URL, save indicator |

### CreditEstimate Component (`components/generate/CreditEstimate.tsx`)

Pre-generation cost estimation:
- TTS credit cost
- Video generation cost (varies by type)
- Script generation (if not provided)
- Music (if selected)
- Total credits with breakdown
- Estimated duration

### Technical Details

All wizards now:
- Save drafts automatically every 2 seconds (debounced)
- Preserve draft ID in URL for resumption
- Show save status indicator
- Sync form state to GeneratedVideo model

---

## ✅ PHASE 4 COMPLETED: Video Ad Processor

### Video Ad Processor (`lib/generation/processors/video-ad.ts`)

Full Video Ad generation pipeline:
- Talking Head mode (with Face ID)
- Faceless mode (product imagery)
- TTS audio generation
- LivePortrait with SadTalker fallback
- Progress tracking
- Storage integration
- Persona usage tracking

### Both Processors Now Active

| Processor | Path | Status |
|-----------|------|--------|
| UGC Ad | `lib/generation/processors/ugc.ts` | ✅ Implemented |
| Video Ad | `lib/generation/processors/video-ad.ts` | ✅ Implemented |
| Faceless | (TODO) | 🔲 Pending |
| Talking Head | (TODO) | 🔲 Pending |

### Credit Estimation Active in All Wizards

| Wizard | CreditEstimate Component |
|--------|--------------------------|
| UGC Ad | ✅ Added |
| Video Ad | ✅ Added |
| Faceless | ✅ Added |

---

## ✅ PHASE 5 COMPLETED: Faceless Processor & History Page

### Faceless Processor (`lib/generation/processors/faceless.ts`)

Complete faceless/documentary video pipeline:
- TTS narration generation (Replicate XTTS)
- AI image generation per scene (Flux Schnell)
- Multiple scene support
- Progress tracking
- Asset storage integration

### Generation History Page (`/dashboard/generate/history`)

Full history view with:
- Filter by type (UGC, Video Ad, Faceless)
- Filter by status (Completed, Processing, Failed, Draft)
- View/play completed videos
- Retry failed jobs
- Delete generations
- Refresh button
- Stats (completed count, credits used)

### All 3 Processors Now Active

| Processor | Path | Status |
|-----------|------|--------|
| UGC Ad | `lib/generation/processors/ugc.ts` | ✅ Complete |
| Video Ad | `lib/generation/processors/video-ad.ts` | ✅ Complete |
| Faceless | `lib/generation/processors/faceless.ts` | ✅ Complete |

---

## 📋 CORE MODULES INVENTORY

### 1. AI Training Studio (`/dashboard/generate/training`)
**Purpose**: Train personalized AI models (digital twin)

**Sub-features**:
- **Face ID**: Upload/train face for AI video avatars
- **Voice ID**: Clone voice for TTS
- **Speech Persona**: Define speaking style/personality

**Database**: `AIPersona` model
**Status**: ✅ Recently improved (usage tracking, templates, etc.)

---

### 2. Faceless Video (`/dashboard/generate/faceless`)
**Purpose**: Create videos with AI voiceover + stock footage/AI scenes

**Sub-features**:
- Topic/concept input
- Auto-generate narration beats
- Visual style selection (cinematic, illustration, etc.)
- Voice style selection
- Background music

**Database**: Uses generic `Video` model
**Backend**: `/api/v1/generate/faceless/route.ts`

---

### 3. Video Ad (`/dashboard/generate/video-ad`)
**Purpose**: Create product advertisement videos with talking head

**Sub-features**:
- Product info input (name, description, benefits)
- Ad type (promotional, testimonial, explainer)
- Character/avatar picker (trained Face IDs or stock)
- Multi-scene script generation
- Logo & product shot upload
- Voice selection

**Database**: Uses generic `Video` model
**Backend**: `/api/v1/generate/video-ad/route.ts`

---

### 4. UGC Ad (`/dashboard/generate/ugc-ad`)
**Purpose**: Create authentic influencer-style videos

**Sub-features**:
- Product info input
- UGC pattern templates (e.g., "Day in my life", "Get ready with me")
- Character picker
- Script generation
- Scenario/setting

**Database**: 
- Uses generic `Video` model
- `UGCTemplate` for patterns
**Backend**: `/api/v1/generate/ugc-ad/route.ts`

---

## 🗄️ DATABASE ANALYSIS

### Current Issues

#### 1. Generic Video Model Used for Everything
```prisma
model Video {
  id          String @id
  userId      String
  title       String
  status      String  // PROCESSING, COMPLETED, FAILED
  originalUrl String
  duration    Int
  // ... many fields for clip extraction
  // NO fields specific to generated content type!
}
```

**Problem**: The `Video` model is designed for uploaded videos (clip extraction), not AI-generated content. We're overloading it.

**Missing Fields**:
- `generationType`: 'faceless' | 'video_ad' | 'ugc_ad' | 'talking_head'
- `faceId`: Reference to Face ID used
- `voiceId`: Reference to Voice ID used  
- `personaId`: Reference to Speech Persona used
- `productInfo`: JSON with product details
- `scriptSections`: JSON with scene scripts
- `assets`: JSON with logo/product URLs
- `generationConfig`: All generation settings

#### 2. No Generation Job Tracking
Currently, generations are fire-and-forget. No way to:
- Track job progress server-side
- Resume failed jobs
- See generation history with parameters
- Re-generate with same settings

#### 3. No Draft/Template System
Users can't:
- Save work-in-progress
- Create reusable templates from past generations
- Clone previous generations with modifications

---

### Proposed Schema Improvements

```prisma
// New dedicated model for AI-generated content
model GeneratedVideo {
  id              String    @id @default(cuid())
  userId          String
  type            GenerationType // FACELESS, VIDEO_AD, UGC_AD, TALKING_HEAD
  status          JobStatus      // DRAFT, QUEUED, PROCESSING, COMPLETED, FAILED
  
  // Content
  title           String
  script          Json          // Full script with sections/scenes
  
  // References to AI personas used
  faceId          String?       // Foreign key to AIPersona (FACE)
  voiceId         String?       // Foreign key to AIPersona (VOICE)
  personaId       String?       // Foreign key to AIPersona (TEXT)
  
  // Configuration
  productInfo     Json?         // { name, description, benefits, url }
  adType          String?       // promotional, testimonial, explainer
  templateCode    String?       // UGC template code
  visualStyle     String?       // cinematic, illustration, etc
  voiceStyle      String?       // energetic, calm, professional
  musicStyle      String?       // upbeat, corporate, none
  
  // Assets
  logoUrl         String?
  productImageUrl String?
  generatedAssets Json?         // { audioUrl, imageUrls[], clips[] }
  
  // Output
  outputUrl       String?       // Final video URL
  thumbnailUrl    String?
  duration        Float?
  
  // Progress tracking
  progress        Int           @default(0)  // 0-100
  currentStep     String?       // "Generating TTS", "Creating visuals", etc
  error           String?
  
  // Timestamps
  createdAt       DateTime      @default(now())
  updatedAt       DateTime      @updatedAt
  queuedAt        DateTime?
  startedAt       DateTime?
  completedAt     DateTime?
  
  // Relations
  user            User          @relation(...)
  face            AIPersona?    @relation("FacePersona", ...)
  voice           AIPersona?    @relation("VoicePersona", ...)
  persona         AIPersona?    @relation("TextPersona", ...)
  
  @@index([userId, type])
  @@index([status])
  @@index([createdAt])
}

enum GenerationType {
  FACELESS
  VIDEO_AD
  UGC_AD
  TALKING_HEAD
  CUSTOM
}

enum JobStatus {
  DRAFT          // Not yet submitted
  QUEUED         // In queue
  PROCESSING     // Being generated
  COMPLETED      // Done
  FAILED         // Error
}

// Template for quick-start
model VideoTemplate {
  id              String    @id @default(cuid())
  userId          String?   // null = system template
  type            GenerationType
  name            String
  description     String?
  thumbnail       String?
  config          Json      // All settings to replicate
  isPublic        Boolean   @default(false)
  usageCount      Int       @default(0)
  createdAt       DateTime  @default(now())
  
  @@index([type, isPublic])
}
```

---

## ⚙️ BACKEND ANALYSIS

### Current Architecture

```
Frontend (Wizard) 
    ↓ FormData or JSON
API Route (/api/v1/generate/*)
    ↓ Direct Replicate/AI calls
    ↓ Polling for completion
    ↓ Download result
Database (Video record)
```

### Current Issues

1. **No Queue System**: Requests hit API directly, causing timeouts for long generations
2. **No Job Management**: Can't pause, retry, or prioritize jobs
3. **Duplicate Code**: Each route (faceless, video-ad, ugc-ad) has similar patterns
4. **No Progress Updates**: Progress stored in `description` field (hacky)
5. **No Rate Limiting**: Users could spam expensive AI calls
6. **No Cost Calculation**: No pre-generation cost estimate

### Proposed Backend Improvements

#### 1. Unified Generation Service
```typescript
// lib/generation/service.ts
export class GenerationService {
  async createJob(type: GenerationType, config: GenerationConfig): Promise<Job>
  async getJobStatus(jobId: string): Promise<JobStatus>
  async processJob(job: Job): Promise<void>
  async retryJob(jobId: string): Promise<void>
  async cancelJob(jobId: string): Promise<void>
}
```

#### 2. Job Queue (Optional - for scale)
- Use database-backed queue initially
- Consider BullMQ/Redis for higher scale later

#### 3. Webhook/SSE for Real-time Updates
Instead of polling, use:
- Server-Sent Events (SSE) for progress
- Or WebSocket for bidirectional

#### 4. Pre-flight Cost Estimation
```typescript
async function estimateCost(config: GenerationConfig): Promise<{
  credits: number;
  breakdown: { step: string; cost: number }[];
  estimatedDuration: string;
}>
```

---

## 🎨 UX/FRONTEND ANALYSIS

### Current UX Flow

All modules use a **wizard pattern**:
1. Enter content/product info
2. Auto-generate or write script
3. Choose voice/character
4. Submit → Loading → Done

### Current Issues

#### Faceless Video
- ⚠️ No preview before generation
- ⚠️ Visual style selection is basic (dropdown)
- ⚠️ No music browser/preview
- ❌ No storyboard view
- ❌ Can't customize per-scene visuals

#### Video Ad  
- ⚠️ Character picker doesn't show Face ID previews
- ⚠️ No scene-by-scene preview
- ⚠️ Upload logo/product is optional but hidden
- ❌ No A/B variant generation
- ❌ No estimated duration before generation

#### UGC Ad
- ⚠️ Templates are just text labels, no previews
- ⚠️ No scenario/setting customization
- ⚠️ Limited to predefined patterns
- ❌ No "mix and match" hooks/body/CTAs

#### General Issues
- ❌ No draft saving
- ❌ No generation history with settings
- ❌ No "regenerate with same settings"
- ❌ No progress visualization during generation
- ❌ No cost/credit preview before generation

---

## 📋 IMPROVEMENT PRIORITY

### Phase 1: Database Foundation ⭐
1. Create `GeneratedVideo` model (separate from Video)
2. Add proper relations to AIPersona
3. Add job status/progress tracking
4. Migrate existing generations (if needed)

### Phase 2: Backend Consolidation
1. Create unified `GenerationService`
2. Implement proper job queue
3. Add SSE/WebSocket for real-time updates
4. Add pre-flight cost estimation
5. Add generation retry logic

### Phase 3: UX Enhancements
1. Add draft saving (auto-save wizard state)
2. Add generation history page
3. Add storyboard preview
4. Improve character/template pickers with previews
5. Add progress visualization during generation
6. Add credit cost preview

### Phase 4: Advanced Features
1. A/B variant generation
2. Scene-by-scene customization
3. Music browser with preview
4. Template creation from past generations
5. Batch generation

---

## ❓ QUESTIONS FOR YOU

Before proceeding, I'd like to confirm:

1. **Priority**: Which module should we focus on first?
   - Database foundation for all modules?
   - Or one specific module end-to-end (e.g., UGC Ad)?

2. **Data Migration**: There may be existing generated videos stored as `Video` records. Should we:
   - Migrate them to new `GeneratedVideo` model?
   - Keep Video for uploads, new model for generations only?

3. **Real-time Updates**: For progress during generation:
   - SSE (simpler, one-way)?
   - WebSocket (bidirectional, more complex)?
   - Keep polling (simplest, more load)?

4. **Draft System**: For work-in-progress:
   - Auto-save every change?
   - Manual "Save Draft" button?
   - Both?

Please let me know your preferences and I'll create a detailed implementation plan!
