# RFC: Unified Visual Verification Workbench

## 1. Context & Problem

Currently, the `preview-ui` application has fragmented views:

- **HTML Preview**: For checking the A-Layer output.
- **React Preview**: For checking the B-Layer output (via `FilesView`).
- **React Compare**: For comparing A vs B (newly added).

**Problem**:

- **Redundancy**: Users have to jump between views to verifies different stages.
- **Disconnection**: Context is lost when switching from "Previewing" to "Inspecting Code".
- **Navigation Clutter**: The sidebar has too many "Preview" related items.

## 2. Proposed Solution

**Consolidate all verification and inspection workflows into a single "Visual Verification Workbench".**

This new workbench will become the central hub for developers, replacing `HTML Preview` and `React Preview` standalone pages.

## 3. Detailed Design

### 3.1 Layout Strategy

- **Remove Sidebar File Tree**: For the verification context, users shouldn't traverse the file system manually.
- **Top Navigation Bar (Toolbar)**:
  - **Scope Selector**:
    - `Page (Root)`: View the full page composite.
    - `Component List (Dropdown)`: Select individual components (`Component_xxx.tsx`) to verify in isolation.
  - **View Mode Switcher**:
    - `Split`: Side-by-Side comparison (Baseline vs Implementation).
    - `Overlay`: Pixel-perfect overlay comparison.
    - `Single (Inspector)`: Focus mode. When selected, a sub-toggle `Source (HTML) | Target (React)` appears.

### 3.2 The Unified Inspector

A persistent panel (Bottom or Right) that adapts its content based on the active selection:

- **Mode: HTML Baseline**
  - Show: DOM Inspector (Simplified), Computed Styles.
  - Action: "Copy HTML".
- **Mode: React Implementation**
  - Show: Source Code (`Page.tsx` or `Component_xxx.tsx`).
  - Feature: **Click-to-Code**. Clicking an element in the view highlights the corresponding code in the panel.

### 3.3 Device Simulation

Integrate the existing "Device Frame" logic (Mobile/Tablet/Desktop/Responsive) into the main canvas, applicable to all view modes.

## 4. Migration Plan

### Phase 1: Refactor `ReactCompareView`

- Rename to `VerificationWorkbench`.
- Add "Component Selector" dropdown (requires analyzing `extraction-report.json` to get list of generated components).
- Implement `Single View` mode.

### Phase 2: Deprecation

- Remove `FilesView` usage for "Preview" purposes (keep it maybe for raw file browsing if absolutely necessary, or hide it behind a "Advanced -> Browse Files" feature).
- Remove independent `HTML Preview` route.
- Update Sidebar to have a single primary entry: **"Verification"**.

## 5. Benefits

- **Focus**: Developers verify the _result_ against the _design_, not just browse files.
- **Efficiency**: Zero-latency switching between "What it looked like (HTML)" and "What it is (React)".
- **Professionalism**: Aligns with high-end devtools (like Chrome DevTools or Storybook).
