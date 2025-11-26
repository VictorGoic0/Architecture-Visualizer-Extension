# Architecture Visualizer for VS Code

A VS Code extension that generates interactive, real-time architecture visualizations of JavaScript/TypeScript codebases by parsing import statements and rendering dependency graphs.

![Architecture Visualizer](https://img.shields.io/badge/VS%20Code-Extension-blue)
![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue)
![License](https://img.shields.io/badge/license-MIT-green)

## Features

- 🔍 **Automatic Discovery**: Scans your workspace for JavaScript/TypeScript files
- 📊 **Interactive Graph**: Force-directed graph visualization with D3.js
- 🎨 **Visual Encoding**: 
  - Node size indicates importance (files with more imports are larger)
  - Color coding by language (JavaScript = yellow, TypeScript = blue)
  - Edges show dependency relationships with arrows
- 🖱️ **Rich Interactions**:
  - **Click** nodes to open files in the editor
  - **Drag** nodes to reposition them
  - **Zoom** and **pan** to explore large graphs
  - **Hover** to see file details (dependencies, imported by count)
- 🔄 **Real-time Updates**: Automatically refreshes when files change
- ⚡ **Fast Performance**: Optimized for projects with 100-500+ files
- 🎯 **Smart Filtering**: Excludes node_modules, dist, build directories by default

## Installation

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

4. Open in VS Code:
   ```bash
   code .
   ```

5. Press `F5` to launch Extension Development Host and test the extension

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

- **Click a node**: Opens the file in the editor
- **Drag a node**: Repositions it in the graph
- **Mouse wheel**: Zoom in/out
- **Click and drag empty space**: Pan the graph
- **Hover over a node**: See file details (path, dependencies, imported by count)
- **Refresh button**: Manually refresh the graph (top-right corner)

### Auto-Refresh

The graph automatically updates when you:
- Save a JavaScript/TypeScript file
- Create a new JS/TS file
- Delete a JS/TS file

You'll see a "File Modified: Refreshing..." notification when the graph updates.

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
```

### Components

1. **Workspace Scanner**: Finds all JS/TS files using VS Code's file search API
2. **Import Parser**: Extracts import statements using regex patterns (ES6, CommonJS)
3. **Path Resolver**: Resolves relative imports to absolute paths, handles extensions and index files
4. **Graph Builder**: Constructs dependency graph with nodes (files) and edges (imports)
5. **File Watcher**: Monitors file changes and triggers updates (with 500ms debounce)
6. **WebView Panel**: Manages the visualization panel and messaging
7. **D3.js Visualization**: Renders interactive force-directed graph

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

- **Scanning**: <2 seconds for 100-500 files
- **Parsing**: <500ms for typical projects
- **Rendering**: Smooth 60fps interactions
- **Updates**: <1 second after file changes (with debounce)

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
2. For very large projects (>1000 files), consider filtering by path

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
│   ├── graph.html            # Webview HTML
│   ├── graph.js              # D3.js visualization
│   └── styles.css            # Styles
└── package.json              # Extension manifest
```

### Building

```bash
# Compile TypeScript
npm run compile

# Watch mode (auto-compile on changes)
npm run watch
```

### Testing

1. Press `F5` to launch Extension Development Host
2. Open a workspace with JS/TS files
3. Run "Show Architecture Visualization" command
4. Test interactions and file modifications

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

