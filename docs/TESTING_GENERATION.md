# Generation System Test Checklist

## Quick Start

Run the master test suite:
```bash
npx ts-node scripts/test-generation-system.ts
```

Run individual processor tests:
```bash
# UGC Processor (dry run by default)
npx ts-node scripts/test-ugc-processor.ts

# Video Ad Processor (dry run by default)
npx ts-node scripts/test-video-ad-processor.ts
```

---

## Manual Testing Checklist

### Database Layer ✅

| Test | Command/Action | Expected Result |
|------|----------------|-----------------|
| Schema exists | Run test-generation-system.ts | GeneratedVideo and VideoTemplate models work |
| Draft creation | Test creates and deletes draft | No errors |
| Status transitions | DRAFT → QUEUED → PROCESSING → COMPLETED | All transitions work |
| Progress updates | Simulate 0-100% progress | Updates persist |

### Autosave Hook ✅

| Test | How to Test | Expected Result |
|------|-------------|-----------------|
| Draft auto-creates | Go to /dashboard/generate/ugc-ad, enter product name | URL updates with ?draft=xxx |
| Save indicator | Make changes in wizard | "Saving..." then "Draft saved [time]" |
| Resume draft | Reload page with ?draft=xxx | Form state restored |
| Delete draft | Click delete on /dashboard/generate | Draft removed from list |

### UGC Wizard ✅

| Test | How to Test | Expected Result |
|------|-------------|-----------------|
| Form loads | Navigate to /dashboard/generate/ugc-ad | Wizard displays |
| Autosave works | Enter product info | Save indicator appears |
| Credit estimate | Go to step 4 (Generate) | CreditEstimate component shows costs |
| Draft URL | Check URL bar | ?draft=xxx appended |

### Video Ad Wizard ✅

| Test | How to Test | Expected Result |
|------|-------------|-----------------|
| Form loads | Navigate to /dashboard/generate/video-ad | Wizard displays |
| Autosave works | Enter product name | Save indicator appears |
| Script sync | Edit scenes | Auto-saved to draft |
| Credit estimate | Go to step 5 (Generate) | CreditEstimate shows costs |

### Faceless Wizard ✅

| Test | How to Test | Expected Result |
|------|-------------|-----------------|
| Form loads | Navigate to /dashboard/generate/faceless | Wizard displays |
| Autosave works | Enter topic | Save indicator appears |
| Beats sync | Add/edit beats | Auto-saved to draft |

### Creation Studio Page ✅

| Test | How to Test | Expected Result |
|------|-------------|-----------------|
| Recent drafts | Create drafts, visit /dashboard/generate | Shows draft cards |
| Type badges | Create UGC and Video Ad drafts | Different color badges |
| Continue editing | Click "Continue Editing" | Opens correct wizard with draft |
| Delete draft | Click delete button | Draft removed after confirmation |

---

## Processor Tests (Live API)

⚠️ **WARNING**: These use real API credits!

### UGC Processor

1. Set `DRY_RUN = false` in `scripts/test-ugc-processor.ts`
2. Ensure you have:
   - Valid Replicate API token
   - At least one Face ID trained
3. Run: `npx ts-node scripts/test-ugc-processor.ts`
4. Expected: Video generated and URL returned

### Video Ad Processor

1. Set `DRY_RUN = false` in `scripts/test-video-ad-processor.ts`
2. Ensure you have:
   - Valid Replicate API token
   - Face ID for talking head mode
3. Run: `npx ts-node scripts/test-video-ad-processor.ts`
4. Expected: Video generated and URL returned

---

## Troubleshooting

### "Module has no exported member 'GenerationType'"

This is a VS Code TypeScript server cache issue. The code compiles fine.

**Fix:**
```
Cmd + Shift + P → "TypeScript: Restart TS Server"
```

### "Property 'generatedVideo' does not exist"

Same as above - restart TS server.

### "Replicate API token not configured"

Add token in Admin > AI Providers or set `REPLICATE_API_TOKEN` env var.

### Autosave not working

1. Check browser console for errors
2. Verify server actions are exported in `app/actions/generation.ts`
3. Check that GeneratedVideo model exists (run migration)

---

## Test Results Log

| Date | Test Suite | Result | Notes |
|------|------------|--------|-------|
| YYYY-MM-DD | test-generation-system.ts | ✅/❌ | |
| YYYY-MM-DD | test-ugc-processor.ts | ✅/❌ | |
| YYYY-MM-DD | test-video-ad-processor.ts | ✅/❌ | |
| YYYY-MM-DD | Manual wizard tests | ✅/❌ | |

---

## Files Created

| File | Purpose |
|------|---------|
| `scripts/test-generation-system.ts` | Database layer tests |
| `scripts/test-ugc-processor.ts` | UGC processor tests (dry run) |
| `scripts/test-video-ad-processor.ts` | Video Ad processor tests (dry run) |
| `scripts/test-autosave-browser.ts` | Browser console tests |
| `docs/TESTING_GENERATION.md` | This checklist |
