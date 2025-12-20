# The idea

I want a framing option for clip generation that **never trims important pixels** (screen recordings, slides, tutorials, dashboards). Instead of cropping, we **preserve the entire source frame** and, when the output aspect ratio differs, we **center the video** and fill the extra space with a configurable background.

I also want an upgraded “Smart” mode that automatically chooses:

* **Crop-to-speaker (9:16)** when a face is present
* **Preserve frame (no crop)** when it looks like a screen recording / slides
* **branding + dynamic text** placed in the **padded areas** (top/bottom)

Captions are **not** burned at this stage; clips must remain **caption-free** so the editor can burn and reposition captions later.

---

## 1 Key requirements 

### Framing modes 

1. **Auto-Crop (Default)**
   Existing YOLO/Virtual Director crop to target ratio (typically 9:16).
2. **Preserve Frame (No Crop / Fit)**
   Skip YOLO cropping. Keep original aspect ratio and **center it** inside the output canvas, adding padded area as needed.
3. **Smart Framing (Auto-switch)**
   Analyze content; if face/talking-head → crop speaker; if screen/slides → preserve frame.

### Output behavior

* Works for **all target aspect ratios** (9:16, 1:1, 16:9, etc.).
* In Preserve Frame: keep original (e.g., 16:9) centered; never trim.
* No captions burned during clip making.
* B-roll is out of scope.

### Branding/background

* Default padded background: **black**
* Optional choices: solid color, image, logo, color+logo, and dynamic text like:

  * `color + {{clip_title}}`
  * `logo + {{clip_title}}`
  * `black + {{clip_title}} + bottom highlights`
* Defaults set in **Settings/Branding**
* Can override **per run** (per project)

### UI/Access control

* On Long → Short page: **Advanced Settings** visible only to users on plans enabled by admin
* Under Advanced Settings: a user-friendly name for “Don’t Crop”

---

## 2 Naming (user-facing + internal)

### Recommended user-facing label

**Framing**

* **Auto (Speaker Focus)** — crops to keep the speaker centered (best for talking head)
* **Preserve Frame (No Crop)** — keeps the full screen visible (best for screen recordings)
* **Smart (Auto Detect)** — switches between the two

This is simple, obvious, and reduces “Don’t crop” ambiguity.

### Internal enum names

* `AUTO_CROP`
* `PRESERVE_FRAME`
* `SMART_FRAMING`

---

## 3 UX flow (Long → Short)

### Entry point

On the Long → Short upload page:

1. User uploads video
2. User optionally opens **Advanced Settings** (gated by plan)
3. User selects:

   * **Framing mode**
   * **Target aspect ratio** (already exists or add)
   * **Background/branding preset**
   * (If Smart) “Accuracy vs Cost” preset (optional)

### Background layout 

When Preserve Frame is active and the output aspect ratio is “taller” than the input (e.g., 16:9 → 9:16), we create:

* **Top Section** (padded area)
* **Video (center, uncropped)**
* **Bottom Section** (padded area)

These top/bottom sections are usable for:

* Background fill (black/color/image)
* Logo placement
* Dynamic title text
* Highlight line(s)

If output aspect ratio is “wider” than input, we get left/right padding instead (same engine; different padding geometry).

---

## 4 Data model changes (Prisma-friendly)

the schema currently stores `Video` and `Clip` with `url`, subtitle fields, etc. we also want **no captions burned**, plus we want re-render flexibility (background/title changes) without re-running expensive clip selection.

### Minimal but robust approach: store “base clip” + “rendered clip”

Add new fields to `Clip`:

* `baseUrl` (string)
  The trimmed raw clip in original aspect ratio, no framing overlays, no captions.
* `outputUrl` (string)
  The rendered version with framing (crop/preserve) + background/title overlays.
* `framingMode` (enum string)
* `framingConfig` (Json) — stores background preset + dynamic text configuration
* (Optional) `outputAspectRatio` (string)

### Better long-term approach: ClipRendition table (recommended)

Create:

**ClipRendition**

* `clipId`
* `type`: `BASE_TRIM | FRAMED | CAPTIONED | PREVIEW`
* `url`
* `config` (Json)
* metadata: width/height/fileSize/createdAt

This makes future features trivial:

* regenerate framed output with a new template
* create multiple templates per clip
* keep captioned variants without overwriting

### Project-level defaults (per user)

we currently have `BrandingSettings` (global). we need user-level defaults:

Add a model like `UserBrandingProfile`:

* `userId`
* default background type (black/color/image)
* default colors
* default logo
* default framing preset for Preserve Frame
* default template ID

And allow per-run overrides saved on `Video` or “GenerationRun” config.

---

## 5 API contract (Frontend → Backend)

Add options to the existing “clips/cropping” job request.

### Request (conceptual)

```json
{
  "targetAspectRatio": "9:16",
  "framingMode": "PRESERVE_FRAME",
  "framingConfig": {
    "background": { "type": "color", "value": "#000000" },
    "top": {
      "enabled": true,
      "elements": [
        { "type": "text", "value": "{{clip_title}}", "style": { "size": 64, "weight": 800 } },
        { "type": "logo", "position": "topRight", "sizePct": 12 }
      ]
    },
    "bottom": {
      "enabled": true,
      "elements": [
        { "type": "text", "value": "{{clip_highlight}}", "style": { "size": 44 } }
      ]
    }
  },
  "smart": {
    "enabled": false,
    "samplingFps": 1,
    "faceThreshold": 0.25
  }
}
```

### Response

Backend returns:

* Base trimmed clip URL
* Output rendered clip URL
* The config used
* The mode chosen (especially if Smart)

---

## 6 Rendering behavior (FFmpeg strategy)

### Preserve Frame (No Crop)

Core rule:

* **Never crop video pixels**
* **Scale to fit** inside target canvas while preserving aspect ratio
* **Pad the remaining area** to reach target dimensions
* Center align always

#### Examples

* Input 1920×1080 (16:9) → Output 1080×1920 (9:16):

  * Scale video to 1080×607
  * Pad top/bottom to reach 1920 height
  * Render top/bottom overlays in padded areas

* Input 1920×1080 → Output 1920×1080:

  * No scaling needed; no padding; overlays only if user enabled them

### Auto-Crop (Speaker Focus)

Existing path:

* YOLO/Virtual Director finds subject box
* Crop to target aspect ratio with motion smoothing

### Smart Framing (Auto Detect)

Smart is not “a third render style”; it’s a **decision engine** that chooses between:

* Crop (talking head)
* Preserve frame (screen/slides)

---

## 7 Smart detection design (practical + scalable)

### Use sampling (keeps cost reasonable)

* Sample at **1 fps** for standard smart detection
* 2–5 fps for “high accuracy” mode

### Signals to detect “talking head”

* Face presence ratio: % of sampled frames containing a face
* Face size ratio: face box area relative to frame
* Face stability: face center doesn’t jump wildly

### Signals to detect “screen/slides”

Without OCR (cheap):

* High edge density / sharp corners
* Large regions of static UI
* Low face presence
* Color palette patterns (white backgrounds, UI greys)
  Optional later:
* Lightweight classifier (CLIP/image encoder) labeling frames as “presentation/screen UI”

### Decision rule (simple and controllable)

For each clip:

* If `facePresence >= threshold` AND `faceSize >= minSize` → **Auto-Crop**
* Else → **Preserve Frame**

### Segment-level switching (optional v2)

If a clip includes both:

* first 5s are screen, last 10s are face
  we can split into subsegments and apply different framing per segment.
  **Tradeoff:** more complexity and possible visual “style jumps.”

**Recommendation:**

* V1: decide per clip (stable look)
* V2: allow segment switching with smooth transitions

---

## 8 Credits & pricing model (admin-controlled)

Smart will cost more credits. The “right” multiplier depends on sampling and whether run YOLO anyway.

### Recommended multipliers (balanced)

* **Auto-Crop:** `1.0x` (current behavior)
* **Preserve Frame:** `1.0x` (or even `0.8x` internally, but keep it simple at 1.0x)
* **Smart (1 fps sampling):** `2.0x`
* **Smart (5 fps high accuracy):** `5.0x`

Why these numbers work:

* Smart adds an analysis pass (face/UI detection), plus we might still run YOLO on face clips.
* Sampling keeps it from exploding to 10–100x.

### Admin configuration

Use existing `Feature / PlanFeature.config` system to store:

* `smartMultiplier`
* `smartSamplingFpsOptions`
* enable/disable Smart per plan

This gives control without code redeploys.

---

## 9 Branding template system (top/bottom padded areas)

### Concept: “Frame Templates”

A Frame Template defines what to do with padded space + overlays.

**Template types**

1. **Plain** (black/color)
2. **Logo Only**
3. **Title + Logo**
4. **Title + Highlights**
5. **Title + Logo + Highlights**

### Dynamic variables

Supported placeholders:

* `{{clip_title}}` (from Clip.title)
* `{{video_title}}`
* `{{clip_highlight}}` (from Clip.previewText or reason summary)
* `{{date}}`
* `{{episode_number}}` (future)

### Highlight generation source

we already store `previewText`/`reason` on `Clip`. Use that as `{{clip_highlight}}` in v1.
Later we can generate a dedicated highlight line from transcript.

### Re-render strategy (important!)

Users will change branding. Don’t force them to regenerate clips.

That’s why storing **baseUrl** + **framingConfig** is critical:

* Base trim stays constant
* Framed output can be regenerated cheaply when they change template

---

## 10 Caption policy (strict)

### Clip generation output must be caption-free

* `Clip.baseUrl` / base rendition: **no captions**
* `Clip.outputUrl` / framed output: **still no captions**
* Captions are added later in the Editor as:

  * a separate “render export” step, producing a new file (EditedVideo or ClipRendition type `CAPTIONED`)

### Why this matters

* User can reposition captions later
* avoid locking style into the clip assets
* support multiple caption exports from the same clip

---

## 11 Backend pipeline changes (Next.js + Python/FastAPI)

### Where logic lives

* **Next.js**: stores settings, validates entitlement, deducts credits, submits job
* **Python Backend**: generates clips + produces base trims + produces framed outputs

### Job steps (recommended)

For each uploaded long video:

1. **Clip selection** (existing ClipsAI logic)
2. For each selected clip:

   1. **Base trim**: cut the segment from original video → store `baseUrl`
   2. **Framing decision**:

      * Auto-Crop: run YOLO crop → store `outputUrl`
      * Preserve Frame: FFmpeg scale+pad → store `outputUrl`
      * Smart: sample frames → choose crop or preserve → store `outputUrl`
   3. Save metadata to DB

### Important: keep the old crop pipeline unchanged

Preserve Frame should be a clean branch that does not risk breaking our current best-selling behavior.

---

## 12 Plan gating (advanced settings visibility)

### Feature flags (new Feature keys)

* `framing_preserve_frame`
* `framing_smart`

 admin can enable these per plan using `PlanFeature.enabled`.

### UI rule

* If user plan lacks both: show only Auto (Speaker Focus)
* If preserve enabled: show Preserve Frame
* If smart enabled: show Smart (Auto Detect)

---

## 13 QA test matrix (must pass)

### Aspect ratio combinations

* 16:9 → 9:16 (top/bottom padding)
* 9:16 → 16:9 (left/right padding)
* 4:3 → 9:16
* 1:1 → 9:16

### Content types

* Pure screen recording (no faces)
* Talking head (single face)
* Two speakers (face switching)
* Picture-in-picture (screen + face)
* Slides with presenter thumbnail

### Branding overlays

* Solid color
* Image background
* Logo overlay
* Title dynamic text
* Highlights line
* Long titles wrapping/clamping

### Performance

* Smart at 1 fps should not exceed acceptable runtime relative to baseline
* Storage should keep both base + output assets

---

## 14 Rollout plan (safe + fast)

### Phase 1 (ship Preserve Frame)

* Add `framingMode = PRESERVE_FRAME`
* Implement FFmpeg scale+pad + simple background (black)
* Store base trim + output render
* No captions burned
* UI: Advanced Settings with “Framing” dropdown (gated)

### Phase 2 (branding templates)

* Add frame template presets (black/color/logo/title)
* Add user branding defaults + per-run override
* Add dynamic variables

### Phase 3 (Smart Framing)

* Add sampling-based detection
* Implement credit multiplier
* Add optional “accuracy mode” (1 fps vs 5 fps)

### Phase 4 (segment switching)

* Only if users demand it; adds complexity

--- 
## 15Concrete next actions (implementation checklist)

### Frontend

* [ ] Add Advanced Settings UI (plan-gated)
* [ ] Add “Framing” dropdown with 3 options (show based on entitlements)
* [ ] Add background/template picker (Phase 2)
* [ ] Persist user defaults in Branding settings (per-user)

### API / DB

* [ ] Add fields to `Clip` (or create `ClipRendition`)
* [ ] Add `framingMode` + `framingConfig` storage
* [ ] Ensure clips are created without captions
* [ ] Add `Feature` flags + plan config for gating + multipliers

### Python backend

* [ ] Implement Preserve Frame renderer (scale+pad + center)
* [ ] Implement Smart sampling + decision
* [ ] Write outputs: base trim + framed output
* [ ] Return metadata to Next.js for DB sync

### Billing
* [ ] Apply multiplier based on framing mode
* [ ] Smart: multiplier configurable by admin

