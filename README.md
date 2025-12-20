# km-figma2code

[![MIT License](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-1.0.0-green.svg)](package.json)

English | [简体中文](README-zh.md)

Transform Figma designs into LLM-friendly HTML/CSS, empowering non-technical users to achieve high-fidelity design implementation with AI assistance.

![Showcase](https://github.com/kingkongshot/Figma-Bridge/blob/main/apps/bridge-server/public/images/showcase.png?raw=true)

## What is km-figma2code?

km-figma2code is a Figma-to-code conversion tool designed specifically for AI-assisted development. It parses Figma designs into clean, semantic HTML/CSS that is highly optimized for Large Language Models (LLMs), enabling AI to accurately understand design intent and assist in achieving high-fidelity implementation.

**Key Features:**
- **LLM-Friendly Code Structure**: Generates semantic, well-structured HTML/CSS that AI can easily understand and process
- **Live HTML/CSS Preview**: Real-time rendering with visual debugging overlays for instant validation
- **Precise Design Information Extraction**: Fully preserves layout, colors, fonts, spacing, and other design details
- **Smart Font Handling**: Automatic font matching with Google Fonts integration

## Why km-figma2code?

### ❌ Without km-figma2code
- AI cannot accurately understand Figma design intent, only sees screenshots
- Manual annotation, measurement, and asset export required
- AI cannot achieve pixel-perfect restoration, losing many details, requiring repeated dialogue adjustments
- Non-technical users need to read code for further modifications

### ✅ With km-figma2code
- km-figma2code automatically exports LLM-friendly, structured, semantic HTML/CSS
- AI precisely understands every Figma design detail (layout, colors, fonts, spacing)
- AI directly generates production-ready code with pixel-perfect high-fidelity design restoration
- Designers can modify designs directly in Figma, AI fetches updated design data from km-figma2code, reducing requirement description costs

## Quick Start

### Installation

```bash
# Clone the repository
git clone https://github.com/kingkongshot/Figma-Bridge.git
cd Figma-Bridge

# Install dependencies
pnpm install
```

### Development

```bash
# Start API + React preview together and auto-open browser (Vite defaults to 5173, will pick another if busy)
pnpm dev

# API only (previous behavior)
pnpm dev:api

# React preview only (auto-open)
pnpm dev:ui
```

API stays on `http://localhost:7788`; React preview runs on the Vite port (default 5173). If you build the new React preview (`pnpm --filter preview-ui build`) and set `BRIDGE_UI_MODE=react`, port 7788 will serve the React UI; the legacy page remains at `/legacy`.

### Using the Figma Plugin

1. Open a canvas in Figma
2. Right-click on a blank area
3. Select plugins → development → import plugin from manifest
4. Select the `apps/figma-plugin/manifest.json` file to complete the import
5. Then select Brige from the same menu to open the plugin
6. Click on any component to see the preview in your browser

![Figma Plugin Usage](https://github.com/kingkongshot/Figma-Bridge/blob/main/apps/bridge-server/public/images/instruction1.png?raw=true)

### Viewing Output

The generated HTML/CSS files are automatically saved to the `output/` directory in real-time. You can open `output/index.html` in your browser to view the exported result.

## Project Structure

```
Figma-Bridge/
├── pnpm-workspace.yaml        # Workspace config
├── package.json               # Root scripts for the monorepo
├── apps/
│   ├── bridge-server/         # HTTP server, CLI, preview (src + public)
│   └── figma-plugin/          # Figma plugin manifest + UI/logic
├── packages/
│   └── bridge-pipeline/       # Core conversion pipeline (figma-html-bridge)
├── debug/                     # Debug output (when BRIDGE_DEBUG=1)
├── output/                    # Generated HTML/CSS
├── docs/                      # Architecture documentation
├── fixtures/
├── locales/
└── temp/
```

## License

MIT License - see [LICENSE](LICENSE) file for details.

## Author

Created by [link](mailto:jojo@aisen.work)

## Contributing

Contributions are welcome! Feel free to open issues or submit pull requests.
