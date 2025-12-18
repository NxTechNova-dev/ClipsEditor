# Ruthless UX Audit: Editur AI

**Date:** 2025-12-17
**Auditor:** Antigravity (Senior Mobile UX Engineer)
**Scope:** Landing Page, Dashboard Home, Navigation Structure

## 🚨 Executive Summary
*   **Critical**: The "500 Internal Server Error" was a server lifecycle issue, resolved by restart. However, the application shows a generic "2 errors" toast on load, indicating underlying fragility (likely API failures).
*   **Major**: The Dashboard is cluttered with redundant navigation paths. "Repurpose" exists as both a primary card and a sidebar section, splitting user attention.
*   **Opportunity**: The "Recent Projects" empty state is a missed activation opportunity. Instead of empty skeletons, it should be a "Start your first project" CTA.
*   **Mobile-First**: The Sidebar is dense. On mobile, this will likely overwhelm the drawer. The "Generate/Repurpose/Edit" cards take up significant vertical space, pushing "Recent Projects" (the user's work) below the fold on many devices.

---

## 📱 Mobile-First UX Review

| Issue | Where | Impact | Recommendation |
| :--- | :--- | :--- | :--- |
| **Hierarchy / Fold** | Dashboard Home | **High** | The 3 hero cards (Generate, Repurpose, Edit) are too tall (~400px+ height). On mobile, this pushes all recent work off-screen. **Fix**: Consolidate into a horizontal scroll or 1x3 grid of smaller aspect ratio cards. |
| **Touch Targets** | Sidebar | **Medium** | Sidebar items ("AI Training", "Faceless", etc.) are numerous. Ensure min-height 44px. **Fix**: Group "Create New" into a single "Create" dropdown or dedicated screen to reduce visual noise. |
| **Redundancy** | Sidebar vs. Home | **Low** | "Repurpose" is in the sidebar AND main view. **Fix**: Remove "Repurpose" from sidebar if it's a primary dashboard action, or make the Dashboard cards deep-links to specific tools, not just navigation. |

---

## 🚀 Onboarding & Activation

> **Goal**: Sign up -> First Clip -> Scheduled.

*   **Current State**:
    *   New users see "Recent Projects" as empty skeleton boxes. This looks broken, not inviting.
    *   **The "2 errors" toast** immediately erodes trust.
*   **Ruthless Critique**:
    *   **Empty States**: Never show skeletons for an empty state. Show a "Create Project" illustration.
    *   **Quick Actions**: The "Quick Actions" row (Create Script, Upload, etc.) is good, but gets lost under the huge Hero Cards. Move "Quick Actions" to the very top for returning users, or keep Hero Cards for new users (dynamic layout).

---

## 🎨 UI Consistency & Design System

*   **Cards**: The Hero Cards have a nice "glassmorphism" look, but the "Recent Projects" skeletons are dull gray blocks. Inconsistent fidelty.
*   **Typography**: Dashboard header "Dashboard" is small and far left. "Home" in sidebar is highlighted. Visual hierarchy is split.
*   **Error Handling**: "2 errors" (Red Toast) is lazy UX. Is it critical? Retrying?
    *   **Fix**: If it's `GET /api/credits` failing, show a graceful fallback in the Credits pill ("-- Credits"), don't toast a generic error.

---

## 🛠 Prioritized Action Plan

### 1. Quick Wins (High Impact / Low Effort)
- [ ] **Fix Empty State**: Replace "Recent Projects" skeletons with a "Create New Video" CTA card when list is empty.
- [ ] **Silence Vague Errors**: Identify the source of "2 errors" and handle gracefully (likely Auth or Credits API).
- [ ] **Dedup Navigation**: Simplify Sidebar. "Create New" has 4-5 items that could be a single "+" button flow.

### 2. Medium-Term
- [ ] **Mobile Dashboard**: Redesign Home for mobile. Hero Cards should become swipable carousel or reduced list items.
- [ ] **Add from Library**: (In Progress) Connect "Media" to Editor to allow reuse.

### 3. Big Bets
- [ ] **Unified "Create" Flow**: Instead of separate "Talking Head", "Faceless", "Video Ad" pages, have a single "New Project" wizard that asks "What do you want to make?"
