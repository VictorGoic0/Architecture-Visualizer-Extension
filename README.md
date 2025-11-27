# Architecture Visualizer for VS Code

A VS Code extension that generates interactive, real-time architecture visualizations of JavaScript/TypeScript codebases by parsing import statements and rendering dependency graphs. Automatically switches to high-performance Canvas rendering for large repositories (1000+ nodes).

![Architecture Visualizer](https://img.shields.io/badge/VS%20Code-Extension-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## Features

### Core Visualization
- 🔍 **Automatic Discovery**: Scans your workspace for JavaScript/TypeScript files
- 📊 **Interactive Graph**: Force-directed graph visualization with D3.js
- 🎨 **Visual Encoding**: 
  - Node size indicates importance (files with more imports are larger)
  - Color coding by language (JavaScript = yellow, TypeScript = blue)
  - Edges show dependency relationships with arrows
- 🖱️ **Rich Interactions**:
  - **Click** nodes to open files in the editor
  - **Drag** nodes to reposition them (SVG mode)
  - **Zoom** and **pan** to explore large graphs
  - **Hover** to see file details (dependencies, imported by count)
- 🔄 **Real-time Updates**: Automatically refreshes when files change
- ⚡ **Adaptive Performance**: 
  - SVG mode for small repos (<1000 nodes) - full interactivity
  - Canvas mode for large repos (≥1000 nodes) - handles 25k+ nodes smoothly
- 🎯 **Smart Filtering**: Excludes node_modules, dist, build directories by default

### Canvas Mode Features (Large Repos)
- 🚀 **Automatic Activation**: Seamlessly switches to Canvas mode for repos with 1000+ nodes
- 🔍 **Node Search**: Search by filename or path, highlights matching nodes and their connections
- 📍 **Pan-to-Node**: Automatically centers on searched nodes for easy navigation
- 🗺️ **Compass**: Visual indicator showing direction to graph center
- 📊 **Nodes Traveled**: Tracks files you've opened with clickable history panel
- 🎛️ **Node Sizing Toggle**: Switch between in-degree and out-degree sizing
- ⚡ **Optimized Performance**: 
  - Viewport culling (only renders visible nodes)
  - Throttled hit testing (10fps for hover detection)
  - Efficient coordinate transformation
  - Handles 25,000+ nodes with smooth 60fps rendering

## Installation

### From VSIX (Recommended)

1. Download the `.vsix` file from releases
2. Open VS Code
3. Go to Extensions (`Ctrl+Shift+X` or `Cmd+Shift+X`)
4. Click the `...` menu → "Install from VSIX..."
5. Select the `.vsix` file
6. Reload VS Code

### From Source

1. Clone this repository:
   ```bash
   git clone <repository-url>
   cd Architecture-Visualizer-Extension
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Compile the extension:
   ```bash
   npm run compile
   ```

4. Package the extension:
   ```bash
   npm install -g @vscode/vsce
   vsce package
   ```

5. Install the generated `.vsix` file (see "From VSIX" above)

## Usage

### Opening the Visualization

1. **Via Command Palette**:
   - Press `Cmd+Shift+P` (Mac) or `Ctrl+Shift+P` (Windows/Linux)
   - Type "Show Architecture Visualization"
   - Select the command

2. **Via Status Bar**:
   - Click the "Architecture" icon in the status bar (bottom right)

3. **Via Command**:
   - Run: `Architecture Visualizer: Show Architecture Visualization`

### Interacting with the Graph

#### SVG Mode (Small Repos <1000 nodes)
- **Click a node**: Opens the file in the editor
- **Drag a node**: Repositions it in the graph
- **Mouse wheel**: Zoom in/out
- **Click and drag empty space**: Pan the graph
- **Hover over a node**: See file details (path, dependencies, imported by count)
- **Refresh button**: Manually refresh the graph (top-right corner)

#### Canvas Mode (Large Repos ≥1000 nodes)
- **Click a node**: Opens the file in the editor
- **Mouse wheel**: Zoom in/out
- **Click and drag empty space**: Pan the graph
- **Hover over a node**: See file details (300ms delay, optimized for performance)
- **Zoom controls**: Use +/- buttons or keyboard shortcuts (`+`/`-`/`0`)
- **Search bar**: Type filename or path to find and highlight nodes
- **Pan-to-node**: Clicking a search result automatically centers on that node
- **Nodes Traveled**: View history of opened files in the slideout panel
- **Compass**: Shows direction to graph center (top corner)
- **Node sizing toggle**: Switch between in-degree and out-degree sizing
- **Refresh button**: Manually refresh the graph (top-right corner)

### Auto-Refresh

The graph automatically updates when you:
- Save a JavaScript/TypeScript file
- Create a new JS/TS file
- Delete a JS/TS file

You'll see a "File Modified: Refreshing..." notification when the graph updates.

## Rendering Modes

### SVG Mode (Small Repos)
- **Activation**: Automatically used for repos with <1000 nodes
- **Technology**: D3.js with SVG/DOM rendering
- **Features**: Full interactivity including node dragging, CSS transitions, inspect element
- **Performance**: Optimized for 100-500 files, smooth 60fps

### Canvas Mode (Large Repos)
- **Activation**: Automatically switches for repos with ≥1000 nodes
- **Technology**: D3.js force simulation + HTML5 Canvas rendering
- **Features**: 
  - Zoom, pan, search, hover tooltips, click to open
  - Nodes traveled tracking, compass navigation
  - Optimized for massive codebases
- **Performance**: Handles 25,000+ nodes smoothly with viewport culling and optimized hit testing
- **Trade-offs**: No node dragging (nodes are positioned by force simulation), no CSS styling

See [CanvasExplanation.md](CanvasExplanation.md) for technical details on how Canvas mode works.

## Configuration

### Settings

Open VS Code Settings (`Cmd+,` or `Ctrl+,`) and search for "Architecture Visualizer":

- **`architectureVisualizer.excludePatterns`**: Glob patterns to exclude from scanning
  - Default: `["**/node_modules/**", "**/dist/**", "**/build/**"]`
  - Example: Add `"**/test/**"` to exclude test files

- **`architectureVisualizer.autoRefresh`**: Automatically refresh graph when files change
  - Default: `true`
  - Set to `false` to disable auto-refresh

## How it Works

### Architecture Overview

```
Extension Host (Node.js/TypeScript)
    ↓
Workspace Scanner → Import Parser → Graph Builder
    ↓                                    ↓
File Watcher ← → WebView Panel ← → D3.js Visualization
                                      ↓
                            SVG Mode (<1000 nodes)
                            Canvas Mode (≥1000 nodes)
```

### Components

1. **Workspace Scanner**: Finds all JS/TS files using VS Code's file search API
2. **Import Parser**: Extracts import statements using regex patterns (ES6, CommonJS)
3. **Path Resolver**: Resolves relative imports to absolute paths, handles extensions and index files
4. **Graph Builder**: Constructs dependency graph with nodes (files) and edges (imports)
5. **File Watcher**: Monitors file changes and triggers updates (with 500ms debounce)
6. **WebView Panel**: Manages the visualization panel and messaging, routes to SVG or Canvas mode
7. **D3.js Visualization**: 
   - SVG mode: DOM-based rendering with full interactivity
   - Canvas mode: Pixel-based rendering with optimized hit testing

### Message Protocol

**Extension → Webview**:
```typescript
{
  type: 'graph-update',
  data: DependencyGraph
}

{
  type: 'show-message',
  message: string
}
```

**Webview → Extension**:
```typescript
{
  type: 'open-file',
  filePath: string
}

{
  type: 'refresh'
}
```

## Supported Languages

- ✅ JavaScript (`.js`, `.jsx`, `.mjs`, `.cjs`)
- ✅ TypeScript (`.ts`, `.tsx`)

### Import Patterns Supported

- ES6 imports: `import ... from './file'`
- CommonJS: `require('./file')`
- Dynamic imports: `await import('./file')` (detected but not followed)

## Performance

### Small Repos (<1000 nodes)
- **Scanning**: <2 seconds for 100-500 files
- **Parsing**: <500ms for typical projects
- **Rendering**: Smooth 60fps interactions (SVG mode)
- **Updates**: <1 second after file changes (with debounce)

### Large Repos (≥1000 nodes)
- **Scanning**: <5 seconds for 1000-5000 files
- **Parsing**: <2 seconds for large projects
- **Rendering**: Smooth 60fps rendering (Canvas mode)
- **Hit Testing**: Throttled to 10fps (100ms intervals) for optimal performance
- **Viewport Culling**: Only checks visible nodes (reduces 25k checks to ~100-1000)
- **Updates**: <2 seconds after file changes (with debounce)

## Troubleshooting

### Graph Not Showing

1. Check that you have JavaScript/TypeScript files in your workspace
2. Verify files are not excluded by `excludePatterns` setting
3. Check the Output panel: View → Output → "Architecture Visualizer"

### Graph Not Updating

1. Verify `architectureVisualizer.autoRefresh` is set to `true`
2. Check that the webview panel is open
3. Try manually refreshing with the refresh button

### Performance Issues

1. Increase exclude patterns to filter out large directories
2. For very large projects, Canvas mode activates automatically (≥1000 nodes)
3. If Canvas mode isn't activating, check the node count in the output panel

### Canvas Mode Issues

1. **Tooltip not appearing**: Hover for 300ms to see tooltip (performance optimization)
2. **Search not working**: Make sure you're typing in the search bar (not just clicking)
3. **Pan-to-node not centering**: Try clearing search and searching again

## Development

### Project Structure

```
architecture-visualizer/
├── src/
│   ├── extension.ts          # Entry point
│   ├── scanner/              # File discovery
│   ├── parser/               # Import parsing
│   ├── graph/                # Graph building
│   ├── webview/              # Panel management
│   ├── watcher/              # File watching
│   └── utils/                # Utilities
├── media/
│   ├── graph.html            # SVG mode HTML
│   ├── graph.js              # SVG mode visualization
│   ├── styles.css            # SVG mode styles
│   ├── canvasGraph.html      # Canvas mode HTML
│   ├── canvasGraph.js        # Canvas mode visualization
│   └── canvasStyles.css      # Canvas mode styles
└── package.json              # Extension manifest
```

### Building

```bash
# Compile TypeScript
npm run compile

# Watch mode (auto-compile on changes)
npm run watch

# Package extension
vsce package
```

### Testing

1. Press `F5` to launch Extension Development Host
2. Open a workspace with JS/TS files
3. Run "Show Architecture Visualization" command
4. Test interactions and file modifications
5. Test with large repos (≥1000 nodes) to verify Canvas mode activation

## Extension Icon

To add or update the extension icon:

1. Create a 128x128 PNG image (recommended size for VS Code Marketplace)
2. Save it in the project root (e.g., `icon.png`)
3. Add to `package.json`:
   ```json
   {
     "icon": "icon.png"
   }
   ```
4. Rebuild and repackage the extension

The icon appears in:
- VS Code Extensions marketplace
- Extension details view
- Extension list

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

MIT License - see LICENSE file for details

## Acknowledgments

- Built with [D3.js](https://d3js.org/) for visualization
- Uses VS Code Extension API
- Inspired by the need to understand complex codebase dependencies

---

**Made with ❤️ for developers who want to visualize their code architecture**
