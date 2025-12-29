# Multi-Model Video Generation + Voice Cloning

## Overview
Enable admin to configure video generation models via pipeline, and allow users to optionally use their cloned voice.

## Models to Integrate

### Video Generation
| Model | Provider | Quality | Use Case |
|-------|----------|---------|----------|
| SadTalker | Replicate | ⭐⭐ | Legacy/Free |
| LivePortrait | Replicate | ⭐⭐⭐⭐ | Default |
| Hedra | Hedra API | ⭐⭐⭐⭐⭐ | Premium |
| Veo 3.1 | Google | ⭐⭐⭐⭐⭐ | Premium + Native Audio |

### TTS/Voice
| Model | Provider | Voice Cloning | Notes |
|-------|----------|---------------|-------|
| XTTS | Replicate | ❌ | Current default |
| ElevenLabs | ElevenLabs | ✅ | Best quality cloning |
| Veo Native | Google | ❌ | Built-in with Veo |
| User Clone | ElevenLabs | ✅ | User's trained voice |

---

## Tasks Checklist

### Phase 1: Foundation
- [ ] 1.1 Add AIVoice model to Prisma schema
- [ ] 1.2 Create voice clone actions (create, list, delete)
- [ ] 1.3 Update pipeline config schema for video/tts models

### Phase 2: Model Integrations  
- [ ] 2.1 Create video model orchestrator (selects model based on config)
- [ ] 2.2 Integrate LivePortrait (Replicate)
- [ ] 2.3 Integrate ElevenLabs TTS
- [ ] 2.4 Integrate Hedra API
- [ ] 2.5 Integrate Veo 3.1 (Google)

### Phase 3: UI
- [ ] 3.1 Update Video Ad wizard - voice selection step
- [ ] 3.2 Update UGC Ad wizard - voice selection step  
- [ ] 3.3 Update Admin Pipeline page - model dropdowns
- [ ] 3.4 Create Voice Training page (if not exists)

### Phase 4: Testing
- [ ] 4.1 Test LivePortrait quality
- [ ] 4.2 Test ElevenLabs voice clone
- [ ] 4.3 Test full pipeline with different model combos
