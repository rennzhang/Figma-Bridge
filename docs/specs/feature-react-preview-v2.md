# Feature Spec: React Preview 2.0 - Visual Verification Workbench

> **Status**: Proposal
> **Author**: John (PM Agent)
> **Goal**: Transform `preview-ui` from a code viewer into a high-efficiency verification tool for the HTML-to-React pipeline.

## 1. Problem Statement

Currently, the `preview-ui` displays the generated React code side-by-side with its live preview.

- **Pain Point**: Users (and developers) primarily want to verify _correctness_ ("Does it look right?"). Reading code is a secondary action required only when debugging.
- **Inefficiency**: Verifying that the componentized `Page.tsx` matches the monolithic `PageRaw.tsx` (the baseline) requires manual switching and memory reliance.

## 2. Solution Overview

We will restructure the React Preview into a **"Verification Workbench"** with two distinct modes: **Visual Mode** (Default) and **Developer Mode**.

### 2.1 Core Interface: The Split-Screen Comparator

Instead of Code vs. Preview, the default view will be **Baseline vs. Target**.

- **Left Pane (Baseline)**: Renders `PageRaw.tsx` (The unoptimized, flat React output that we know is "correct" relative to the HTML).
  - _Future_: Option to switch this to the original Figma Image/Screenshot.
- **Right Pane (Target)**: Renders `Page.tsx` (The potentially buggy, componentized output).
- **Interaction**:
  - **Sync Scrolling**: Scrolling one pane scrolls the other (critical for long pages).
  - **Overlay Mode**: A slider to superimpose the Target over the Baseline with 50% opacity for pixel-perfect checking.

### 2.2 Developer Mode (The "Inspector")

Code is hidden by default. Access is provided via a **"Dev Mode" Toggle** in the toolbar.

- **Behavior**: When enabled, a **Bottom Drawer** (or Right Sidebar) slides up containing the Code Editor.
- **Contextual click**:
  - Clicking a component in the **Right Pane (Preview)** automatically:
    1.  Opens the Code Drawer (if closed).
    2.  Navigates the Code Editor to the specific file (e.g., `Component_Btn.tsx`) and highlights the line responsible for that element.
  - _Why_: Removes the friction of hunting for the file in the file tree.

## 3. Detailed UI Layout

```mermaid
graph TD
    A[Toolbar] --> B[Main Content Area]
    A --> C[Mode Toggles]

    subgraph "Visual Mode (Default)"
        B1[Left: PageRaw (Baseline)]
        B2[Right: Page (Result)]
        B1 <-->|Sync Scroll| B2
    end

    subgraph "Tools"
        C --> D[Compare: Side-by-Side / Overlay]
        C --> E[Dev Mode: On/Off]
        C --> F[Device Frame: Mobile/Desktop]
    end

    subgraph "Dev Mode (Active)"
        G[Bottom Panel: Monaco Editor]
        B2 -->|Click Component| G
    end
```

## 4. User Stories

| As a...        | I want to...                          | So that...                                                              |
| :------------- | :------------------------------------ | :---------------------------------------------------------------------- |
| **Plugin Dev** | See `PageRaw` and `Page` side-by-side | I can instantly spot if extracting a component broke the layout.        |
| **Plugin Dev** | Click a broken icon in the preview    | Instantly jump to its source code to fix the prop mapping.              |
| **User**       | Toggle "Overlay" mode                 | I can ensure the React output is 100% pixel-perfect to my design.       |
| **User**       | Hide the code panel                   | I can focus on the product demonstration without technical distraction. |

## 5. Implementation Phases

### Phase 1: The Comparator (MVP) ✅

- [ ] Create a new Route `/react-compare`.
- [ ] Implement Split View rendering `PageRaw` and `Page`.
- [ ] Implement Sync Scrolling helper hook.
- [ ] Add "Overlay" opacity slider.

### Phase 2: The Inspector 🚧

- [ ] Implement `click-to-open-code` logic (requires mapping DOM nodes to Source Locations).
  - _Tech Note_: We already track `instanceId` and `sourcePath`. We can attach `data-source-file` attributes during dev build to facilitate this.

### Phase 3: The Polish ebox

- [ ] "Dev Mode" toggle animations.
- [ ] Device simulation frames (iPhone/iPad wrappers).

## 6. Recommendation

We preserve the current `FilesView` for direct file exploring but add a **"Compare"** button in the top toolbar that switches the main view to this new **Layout Comparator**.
