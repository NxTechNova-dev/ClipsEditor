# AI Training Studio - Analysis & Improvement Plan

## Current State Analysis

### 1. DATABASE (AIPersona Model)
**Current Schema:**
```prisma
model AIPersona {
  id          String        @id @default(cuid())
  userId      String
  type        PersonaType   // FACE, VOICE, TEXT
  name        String
  data        Json          // Unstructured - stores everything
  status      PersonaStatus // READY, TRAINING, FAILED
  createdAt   DateTime
  updatedAt   DateTime
}
```

**Issues Identified:**
1. ❌ **Generic JSON `data` field** - No type safety, hard to query
2. ❌ **No provider tracking** for voice clones (ElevenLabs vs local)
3. ❌ **No training job tracking** - Can't resume failed trainings
4. ❌ **No usage statistics** - How many times used in videos
5. ❌ **No expiration/quota tracking** for external providers
6. ❌ **No preview/thumbnail** field for quick loading

**Improvements:**
```prisma
model AIPersona {
  id              String          @id @default(cuid())
  userId          String
  type            PersonaType
  name            String
  status          PersonaStatus   @default(READY)
  
  // Type-specific fields (nullable based on type)
  // Face-specific
  mainImageUrl    String?
  thumbnailUrl    String?         // Small version for quick loading
  
  // Voice-specific
  provider        String?         // 'local', 'elevenlabs', etc.
  providerVoiceId String?         // External voice ID
  sampleAudioUrl  String?
  
  // Text/Speech Persona specific
  systemPrompt    String?         @db.Text
  styleKeywords   String[]
  
  // Common metadata
  metadata        Json?           // For additional extensible data
  usageCount      Int             @default(0)
  lastUsedAt      DateTime?
  
  createdAt       DateTime        @default(now())
  updatedAt       DateTime        @updatedAt
  expiresAt       DateTime?       // For trial/limited voices
  
  user            User            @relation(...)
  @@index([userId, type])
  @@index([provider])
}

// Optional: Separate table for training jobs
model TrainingJob {
  id              String          @id @default(cuid())
  personaId       String?
  persona         AIPersona?      @relation(fields: [personaId], references: [id])
  userId          String
  type            PersonaType
  status          JobStatus       // PENDING, PROCESSING, COMPLETED, FAILED
  progress        Int             @default(0)
  error           String?
  inputFiles      Json            // Original uploaded files
  outputData      Json?           // Results
  startedAt       DateTime?
  completedAt     DateTime?
  createdAt       DateTime        @default(now())
}
```

---

### 2. BACKEND (Actions)

**Current Files:**
- `app/actions/ai-training.ts` - Basic CRUD for all persona types
- `app/actions/voice-clone.ts` - ElevenLabs integration (duplicate of ai-training)

**Issues Identified:**
1. ❌ **Duplicate code** - getVoiceClones exists in both files
2. ❌ **No real voice cloning** - Just stores local audio sample
3. ❌ **Face training is mock** - No actual AI enhancement happening
4. ❌ **No validation** for uploaded files (size, format, duration)
5. ❌ **No preview generation** for voices (short TTS sample)
6. ❌ **No caching** - Every call queries DB

**Files to Review:**
- `app/actions/generate/enhance-face.ts` - Does AI face enhancement

**Improvements:**

#### 2.1 Consolidate Voice Clone Code
```typescript
// app/actions/voice-clone.ts - Single source of truth
export interface VoiceClone {
  id: string;
  name: string;
  provider: 'local' | 'elevenlabs' | 'replicate';
  providerVoiceId?: string;
  sampleUrl: string;
  previewUrl?: string; // Short TTS sample
  status: 'ready' | 'training' | 'failed';
}

export async function createVoiceClone(name: string, audioFile: File): Promise<VoiceClone> {
  // 1. Validate file (5s-5min, audio format)
  // 2. Upload to storage
  // 3. Get provider from pipeline config
  // 4. If ElevenLabs: Call API to create voice
  // 5. Generate preview sample
  // 6. Save to DB with provider info
}
```

#### 2.2 Real Face Enhancement Integration
Currently `enhanceFaceWithAI` should be doing:
1. Face detection
2. Alignment/cropping
3. Quality enhancement
4. Background removal (optional)

#### 2.3 Add Voice Cloning Workflow
```typescript
// Based on provider selection
export async function cloneVoice(options: {
  name: string;
  audioUrl: string;
  provider?: 'elevenlabs' | 'replicate' | 'local';
}) {
  switch(provider) {
    case 'elevenlabs':
      // Full voice clone via ElevenLabs API
      return cloneWithElevenLabs(options);
    case 'replicate':
      // Use Replicate VITS/XTTS for voice training
      return cloneWithReplicate(options);
    default:
      // Just store reference for XTTS speaker reference
      return storeLocalSample(options);
  }
}
```

---

### 3. FRONTEND/UX

**Current Pages:**
- `/dashboard/generate/training` - Main tab interface
- Tabs: Face ID | Voice ID | Speech Persona

**Issues Identified:**

#### Face ID Tab:
1. ⚠️ **Complex multi-step wizard** - Good but long
2. ⚠️ **No webcam capture** - Desktop users need camera option
3. ⚠️ **No face detection validation** - User can upload non-face images
4. ❌ **No usage info** - "Used in X videos"
5. ❌ **No edit functionality** - Can't update name/add images

#### Voice ID Tab:
1. ❌ **Play button doesn't work** - Mock implementation
2. ❌ **No recording option** - Only file upload
3. ❌ **No waveform visualization** - Better audio feedback
4. ❌ **No quality indicators** - Audio length, sample quality
5. ❌ **No preview generation** - Can't hear what it sounds like

#### Speech Persona Tab:
1. ⚠️ **Missing templates** - Need preset personas
2. ⚠️ **No test/preview** - Can't test the persona output
3. ❌ **No tone selection UI** - Just text input

**Improvements:**

#### 3.1 Face ID Improvements
- Add webcam capture option
- Client-side face detection before upload (face-api.js)
- Show usage statistics
- Quick actions: Use in Video, Use in UGC

#### 3.2 Voice ID Improvements
```tsx
// New features for VoiceCloneList:
1. Browser recording with visualizer
2. Real audio playback with waveform
3. Voice preview (generate short sample)
4. Provider badge (ElevenLabs, Local)
5. Quality indicator (sample length, clarity score)
```

#### 3.3 Speech Persona Improvements
```tsx
// Add preset templates:
const PERSONA_TEMPLATES = [
  { name: 'Sales Pro', style: 'Persuasive, Confident', prompt: '...' },
  { name: 'Casual Friend', style: 'Friendly, Relatable', prompt: '...' },
  { name: 'Expert Teacher', style: 'Clear, Educational', prompt: '...' },
];

// Add preview feature:
<Button onClick={testPersona}>Test Persona</Button>
// Generates sample script with the persona
```

---

## Implementation Priority

### Phase 1: Quick Wins (Backend Focus)
1. [ ] Fix duplicate voice clone functions
2. [ ] Add real audio playback to Voice ID
3. [ ] Add usage tracking to all personas
4. [ ] Add file validation (size, format, duration)

### Phase 2: Voice Cloning Enhancement
1. [ ] Implement ElevenLabs voice cloning properly
2. [ ] Add voice preview generation
3. [ ] Add browser recording option
4. [ ] Add waveform visualization

### Phase 3: Face ID Enhancement
1. [ ] Add webcam capture
2. [ ] Add client-side face detection
3. [ ] Show usage statistics
4. [ ] Add quick "Use in Video" action

### Phase 4: Speech Persona Enhancement
1. [ ] Add persona templates
2. [ ] Add preview/test feature
3. [ ] Add tone slider (formal ↔ casual)

### Phase 5: Database Migration
1. [ ] Create migration for new schema fields
2. [ ] Migrate existing data
3. [ ] Add training job tracking

---

## Questions for User

1. **Voice Cloning Priority**: Should we prioritize ElevenLabs integration (paid, high quality) or free Replicate-based cloning?

2. **Face Enhancement**: Is the current AI enhancement working or do we need to implement real face processing?

3. **Database Changes**: Should I create the migration now or focus on UI/backend fixes first?

4. **Which tab to improve first?** Face ID, Voice ID, or Speech Persona?
