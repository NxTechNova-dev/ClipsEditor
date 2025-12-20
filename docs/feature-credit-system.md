# Feature & Credit System Documentation

## Overview

This document explains the feature gating and credit system implemented in Editur AI.

---

## Two Admin Pages

### 1. Features Page (`/admin/features`)

This page manages **how features work** - their credit costs and GPU requirements.

| Column | Purpose |
|--------|---------|
| **Feature** | The feature name and key |
| **Credits** | Base credit cost per use (e.g., 10 credits for smart cropping) |
| **Multiplier** | Cost multiplier (e.g., 1.5x for GPU-heavy operations) |
| **GPU** | Toggle ON if feature uses GPU/AI processing (like YOLO face tracking) |
| **Tooltip** | Help text shown to users explaining what the feature does |

#### What does GPU toggle mean?

When **GPU is ON**:
- The feature uses AI/ML processing (e.g., YOLO for face detection)
- Processing takes longer and uses more resources
- Credits are multiplied by the **Multiplier** value
- Shown with a CPU icon to indicate computational cost

When **GPU is OFF**:
- The feature uses simple processing (e.g., FFmpeg only)
- Faster, cheaper processing
- Uses base credit cost only

---

### 2. Feature Pricing Page (`/admin/feature-pricing`)

This page manages **what users can purchase** as add-ons beyond their plan.

| Column | Purpose |
|--------|---------|
| **Feature** | The purchasable item (e.g., Extra Credits, Storage) |
| **Price** | Dollar amount per unit |
| **Unit** | What user gets (credits, GB, etc.) |
| **Status** | Active/Inactive for purchase |

---

## Credit Cost Formula

```
Total Credits = Base Credits × Multiplier (if GPU is ON)
```

**Example:**
- Smart Cropping (Dynamic mode): Base = 10, Multiplier = 2.0, GPU = ON
- Total = 10 × 2.0 = **20 credits**

- Smart Cropping (Static mode): Uses FFmpeg only, no GPU
- Total = **0 credits** (or base cost without multiplier)

---

## How Plans Control Features

Each subscription plan has features with enabled/disabled status:

| Plan | smart_cropping | auto_captions | Price |
|------|---------------|---------------|-------|
| **Starter** | ❌ Disabled | ✅ Enabled | $29/mo |
| **Pro** | ✅ Enabled | ✅ Enabled | $79/mo |
| **Agency** | ✅ Enabled | ✅ Enabled | $199/mo |

When a feature is disabled for a plan:
- User sees a **locked icon** on the button
- Shows "Upgrade to unlock" message
- Links to billing/upgrade page

---

## Feature Categories

Features are organized by category:

| Category | Features |
|----------|----------|
| **Account** | Storage Management |
| **Creation** | AI Clip Generation, Face ID Training, Faceless Video, Short-to-Short, Templates Library, Voice Cloning |
| **Developer** | API Access |
| **Enhancement** | Smart Cropping, Auto Captions |
| **Publishing** | Direct Publishing, Schedule Publishing |
| **Insights** | Analytics Dashboard |
| **Support** | Priority Support |

---

## Smart Cropping Modes

| Mode | GPU Usage | Speed | Credits |
|------|-----------|-------|---------|
| **Static** | ❌ None (FFmpeg) | Fast | 1.0x |
| **Dynamic** | ✅ YOLO AI | Slower | 1.5-2.0x |

**Static mode** completely bypasses YOLO - uses only FFmpeg for fixed-position cropping (left/center/right).

**Dynamic mode** uses AI face tracking to keep subjects centered.

---

## How to Configure

1. Go to **Admin > Features**
2. Set base credit costs for each feature
3. Toggle GPU for AI-heavy features
4. Click **Save Changes**

To sync new features from code:
1. Click **Sync Registry** button
2. This imports features from `featureRegistry.ts` into database
