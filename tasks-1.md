```markdown
# Architecture Visualizer - Task Breakdown

## Project Setup & Workspace Scanner

### Setup
- [x] 1.1 Run `yo code` to scaffold extension (choose TypeScript)
- [x] 1.2 Name it "architecture-visualizer"
- [x] 1.3 Run `npm install`
- [ ] 1.4 Open in VS Code with `code .`
- [ ] 1.5 Test scaffold: Press F5, verify Extension Development Host launches
- [x] 1.6 Create folder structure: `src/scanner/`, `src/parser/`, `src/graph/`, `src/webview/`, `src/watcher/`, `src/utils/`

### Workspace Scanner
- [x] 1.7 Create `src/scanner/workspaceScanner.ts`
- [x] 1.8 Define `FileNode` interface (path, relativePath, language)
- [x] 1.9 Implement `scanWorkspace()` function using `vscode.workspace.findFiles`
- [x] 1.10 Add glob pattern for JS/TS files: `**/*.{js,jsx,ts,tsx,mjs,cjs}`
- [x] 1.11 Add exclusion pattern for node_modules: `**/node_modules/**`
- [x] 1.12 Implement language detection by file extension
- [x] 1.13 Test scanner: Log file count when command runs

---

## Import Parser

### Core Parser
- [x] 2.1 Create `src/parser/importParser.ts`
- [x] 2.2 Implement `parseImports(content: string, filePath: string): string[]`
- [x] 2.3 Add regex for ES6 imports: `/import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g`
- [x] 2.4 Add regex for CommonJS requires: `/require\s*\(['"]([^'"]+)['"]\)/g`
- [x] 2.5 Combine both regex results into single array
- [x] 2.6 Filter out node_modules imports (anything not starting with `.` or `/`)

### Path Resolver
- [x] 2.7 Create `src/parser/pathResolver.ts`
- [x] 2.8 Implement `resolveImportPath(importPath: string, currentFilePath: string): string | null`
- [x] 2.9 Handle relative paths (./file, ../file) with `path.resolve`
- [x] 2.10 Handle missing extensions: try `.js`, `.ts`, `.jsx`, `.tsx`
- [x] 2.11 Handle index files: if path is directory, try `index.js`, `index.ts`
- [x] 2.12 Return absolute path if file exists, null otherwise
- [ ] 2.13 Test parser: Parse a sample TS file and log imports

---

## Graph Builder

### Data Structures
- [x] 3.1 Create `src/graph/graphBuilder.ts`
- [x] 3.2 Define `GraphNode` interface (id, label, relativePath, language, inDegree, outDegree)
- [x] 3.3 Define `GraphEdge` interface (source, target)
- [x] 3.4 Define `DependencyGraph` interface (nodes, edges, metadata)

### Build Algorithm
- [x] 3.5 Implement `buildGraph(files: FileNode[]): Promise<DependencyGraph>`
- [x] 3.6 Create node for each file with initial degrees = 0
- [x] 3.7 Create Map for fast node lookup by file path
- [x] 3.8 For each file: read content with `vscode.workspace.fs.readFile`
- [x] 3.9 For each file: parse imports using `parseImports`
- [x] 3.10 For each import: resolve path using `resolveImportPath`
- [x] 3.11 If resolved path exists in graph: create edge, increment degrees
- [x] 3.12 Add metadata: totalFiles, totalDependencies, timestamp
- [x] 3.13 Test graph builder: Log node/edge counts

---

## WebView Panel Setup

### Panel Creation
- [x] 4.1 Create `src/webview/panel.ts`
- [x] 4.2 Create `ArchitecturePanel` class with static `createOrShow` method
- [x] 4.3 Implement `vscode.window.createWebviewPanel` with type 'architectureView'
- [x] 4.4 Set webview options: `enableScripts: true`, `localResourceRoots`
- [x] 4.5 Store panel instance to prevent duplicates (singleton pattern)
- [x] 4.6 Handle panel disposal and cleanup

### HTML Content
- [x] 4.7 Create `media/graph.html` with basic structure
- [x] 4.8 Add D3.js v7 from CDN: `https://d3js.org/d3.v7.min.js`
- [x] 4.9 Add `<div id="graph"></div>` container
- [x] 4.10 Add `<script>` tag for graph.js
- [x] 4.11 Implement `getWebviewContent()` method to load HTML
- [x] 4.12 Convert local file URIs to webview URIs for scripts

### Messaging
- [x] 4.13 Implement message posting from extension to webview
- [x] 4.14 Send graph data: `panel.webview.postMessage({ type: 'graph-update', data: graph })`
- [x] 4.15 Listen for messages from webview: `panel.webview.onDidReceiveMessage`
- [x] 4.16 Handle 'open-file' message: open document in editor
- [x] 4.17 Test panel: Verify it opens and receives data

---

## D3.js Visualization (Core Feature)

### Basic Setup
- [x] 5.1 Create `media/graph.js`
- [x] 5.2 Add message listener: `window.addEventListener('message', ...)`
- [x] 5.3 Parse message data and call `renderGraph(data)`
- [x] 5.4 Create SVG element with `d3.select('#graph').append('svg')`
- [x] 5.5 Set SVG dimensions to window size

### Force Simulation
- [x] 5.6 Initialize force simulation: `d3.forceSimulation(nodes)`
- [x] 5.7 Add link force: `d3.forceLink(edges).id(d => d.id).distance(100)`
- [x] 5.8 Add charge force: `d3.forceManyBody().strength(-300)`
- [x] 5.9 Add center force: `d3.forceCenter(width/2, height/2)`
- [x] 5.10 Add collision force: `d3.forceCollide(20)`

### Render Edges
- [x] 5.11 Create line group: `svg.append('g').attr('class', 'links')`
- [x] 5.12 Bind edge data: `selectAll('line').data(edges)`
- [x] 5.13 Append lines with basic styling (stroke color, width)
- [x] 5.14 Add arrow markers for directed edges
- [x] 5.15 Update line positions on simulation tick

### Render Nodes
- [x] 5.16 Create node group: `svg.append('g').attr('class', 'nodes')`
- [x] 5.17 Bind node data: `selectAll('circle').data(nodes)`
- [x] 5.18 Append circles with radius based on importance
- [x] 5.19 Color nodes by language: JS = #f7df1e, TS = #3178c6
- [x] 5.20 Scale node size by inDegree (more important = bigger)
- [x] 5.21 Update node positions on simulation tick

### Labels
- [x] 5.22 Create label group: `svg.append('g').attr('class', 'labels')`
- [x] 5.23 Bind node data: `selectAll('text').data(nodes)`
- [x] 5.24 Append text elements with node labels
- [x] 5.25 Position labels next to nodes (offset +12px)
- [x] 5.26 Update label positions on simulation tick

### Interactions - Drag
- [x] 5.27 Implement `dragstarted(event, d)`: fix node, restart simulation
- [x] 5.28 Implement `dragged(event, d)`: update node position
- [x] 5.29 Implement `dragended(event, d)`: unfix node if not pinned
- [x] 5.30 Apply drag behavior to nodes: `.call(d3.drag()...)`

### Interactions - Zoom
- [x] 5.31 Create zoom behavior: `d3.zoom().scaleExtent([0.1, 4])`
- [x] 5.32 Apply zoom to SVG: transform entire graph group
- [x] 5.33 Handle zoom event: update transform on container group
- [x] 5.34 Add zoom controls (optional): buttons for zoom in/out/reset

### Interactions - Click & Hover
- [x] 5.35 Add click handler to nodes: send 'open-file' message to extension
- [x] 5.36 Create tooltip div in HTML (position: absolute, hidden by default)
- [x] 5.37 Add mouseover handler: show tooltip with file info
- [x] 5.38 Add mouseout handler: hide tooltip
- [x] 5.39 Format tooltip content: filename, dependencies, imported by count

### Styling
- [x] 5.40 Create `media/styles.css`
- [x] 5.41 Style SVG container: width 100%, height 100vh, background #1e1e1e
- [x] 5.42 Style links: stroke #666, opacity 0.6
- [x] 5.43 Style nodes: stroke #fff, stroke-width 2
- [x] 5.44 Style labels: font-size 12px, fill #ccc, pointer-events none
- [x] 5.45 Style tooltip: background rgba(0,0,0,0.8), padding, border-radius
- [x] 5.46 Add hover states: node brightness increase

---

## File Watcher & Auto-Refresh

### File Watcher Setup
- [x] 6.1 Create `src/watcher/fileWatcher.ts`
- [x] 6.2 Create watcher: `vscode.workspace.createFileSystemWatcher('**/*.{js,jsx,ts,tsx}')`
- [x] 6.3 Create debounce utility in `src/utils/debounce.ts`
- [x] 6.4 Implement debounce function with 500ms delay

### Event Handlers
- [x] 6.5 Add `onDidChange` handler: trigger debounced update
- [x] 6.6 Add `onDidCreate` handler: trigger debounced update
- [x] 6.7 Add `onDidDelete` handler: trigger debounced update
- [x] 6.8 Implement update function: rescan → rebuild graph → update webview

### Integration
- [x] 6.9 Initialize watcher in extension activation
- [x] 6.10 Store watcher reference for disposal
- [x] 6.11 Dispose watcher on deactivation
- [x] 6.12 Test: Edit file, verify graph updates automatically

---

## Polish & UI Improvements

### Status Bar
- [x] 7.1 Create status bar item in `extension.ts`
- [x] 7.2 Set text: "$(graph) Architecture"
- [x] 7.3 Set tooltip: "Show Architecture Visualization"
- [x] 7.4 Set command: `architecture-visualizer.show`
- [x] 7.5 Show only when workspace contains JS/TS files
- [x] 7.6 Add to subscriptions for disposal

### Commands
- [x] 7.7 Register `architecture-visualizer.show` command
- [x] 7.8 Register `architecture-visualizer.refresh` command (force rescan)
- [x] 7.9 Add command titles in `package.json` contributions
- [x] 7.10 Add command category: "Architecture Visualizer"

### Configuration
- [x] 7.11 Add `architectureVisualizer.excludePatterns` setting in package.json
- [x] 7.12 Add `architectureVisualizer.autoRefresh` setting in package.json
- [x] 7.13 Read settings in scanner: respect exclude patterns
- [x] 7.14 Read settings in watcher: respect autoRefresh toggle

### Error Handling
- [x] 7.15 Wrap scanner in try-catch: show error notification
- [x] 7.16 Wrap parser in try-catch: skip file, log to output channel
- [x] 7.17 Handle empty workspace: show "No files found" message in webview
- [x] 7.18 Handle no dependencies: show isolated nodes message
- [x] 7.19 Create output channel for logging: `vscode.window.createOutputChannel`

### Loading States
- [x] 7.20 Show progress notification: `vscode.window.withProgress`
- [x] 7.21 Display file count during scan: "Scanning... (42 files)"
- [x] 7.22 Add loading spinner in webview before graph data arrives
- [x] 7.23 Add "Refresh" button in webview (optional)

---

## Documentation & Demo

### README
- [x] 8.1 Write README.md with project description
- [x] 8.2 Add "Features" section with screenshots
- [x] 8.3 Add "Installation" section (how to run locally)
- [x] 8.4 Add "Usage" section (how to trigger visualization)
- [x] 8.5 Add "How it Works" technical overview
- [x] 8.6 Add "Supported Languages" (JS/TS for MVP)
- [x] 8.7 Add demo GIF or screenshots

### Code Documentation
- [x] 8.8 Add JSDoc comments to all public functions
- [x] 8.9 Add inline comments for complex logic (regex, path resolution)
- [x] 8.10 Add architecture diagram (ASCII or image)
- [x] 8.11 Document message protocol between extension and webview

### Testing
- [x] 8.12 Test on small project (~10 files): verify basic functionality
- [ ] 8.13 Test on medium project (React app): verify performance
- [ ] 8.14 Test on VS Code source: verify handles large codebase
- [x] 8.15 Test file watcher: create/delete/modify files
- [ ] 8.16 Test edge cases: circular deps, missing files, invalid imports
- [x] 8.17 Test interactions: click, drag, zoom, hover

### Video Recording
- [ ] 8.18 Script video outline (7-10 minutes) - Optional
- [ ] 8.19 Record intro: problem statement - Optional
- [ ] 8.20 Record demo: show extension in action - Optional
- [ ] 8.21 Record code walkthrough: scanner → parser → graph → visualization - Optional
- [ ] 8.22 Record demo on VS Code source: impressive scale - Optional
- [ ] 8.23 Record challenges: path resolution, D3.js learning curve - Optional
- [ ] 8.24 Record conclusion: learnings and GitHub link - Optional
- [ ] 8.25 Edit video: trim, add captions if needed - Optional
- [ ] 8.26 Export and upload video - Optional

### Git & Publishing
- [x] 8.27 Initialize git repo: `git init`
- [x] 8.28 Create .gitignore: exclude node_modules, out/, .vscode-test/
- [ ] 8.29 Commit all code: meaningful commit messages
- [ ] 8.30 Create GitHub repo: `gh repo create` or manual
- [ ] 8.31 Push to GitHub: `git push -u origin main`
- [ ] 8.32 Add GitHub repo link to README

---

## Stretch Goals (If Time Permits)

### Python Support
- [ ] 9.1 Add Python file patterns: `**/*.py`
- [ ] 9.2 Create Python import parser in `parser/importParser.ts`
- [ ] 9.3 Handle `import module` and `from module import x`
- [ ] 9.4 Test on Python project

### Visual Enhancements
- [ ] 9.5 Add filter UI: filter by file path or language
- [ ] 9.6 Highlight circular dependencies in red
- [ ] 9.7 Add legend for node colors
- [ ] 9.8 Add minimap for large graphs

### Export
- [ ] 9.9 Add "Export as PNG" button
- [ ] 9.10 Add "Export as SVG" button
- [ ] 9.11 Implement export using canvas or SVG serialization

---

## Checklist Summary

**Setup & Core**: 47 tasks
**Visualization**: 46 tasks  
**Polish**: 32 tasks
**Documentation**: 19 tasks

**Total MVP Tasks**: 144
**Stretch Goals**: 11

---

## Quick Reference: File Checklist

- [x] `src/extension.ts` - Entry point
- [x] `src/scanner/workspaceScanner.ts` - Find files
- [x] `src/parser/importParser.ts` - Parse imports
- [x] `src/parser/pathResolver.ts` - Resolve paths
- [x] `src/graph/graphBuilder.ts` - Build graph
- [x] `src/webview/panel.ts` - Manage webview
- [x] `src/watcher/fileWatcher.ts` - Watch changes
- [x] `src/utils/debounce.ts` - Utility
- [x] `media/graph.html` - Webview HTML
- [x] `media/graph.js` - D3.js code (complete implementation)
- [x] `media/styles.css` - Styles (complete styling)
- [ ] `src/watcher/fileWatcher.ts` - Watch changes
- [ ] `src/utils/debounce.ts` - Utility
- [ ] `media/graph.html` - Webview HTML
- [ ] `media/graph.js` - D3.js code
- [ ] `media/styles.css` - Styles
- [ ] `package.json` - Manifest
- [ ] `README.md` - Documentation
```

Save this as `TASKS.md` in your project root and check off items as you go! 

Want me to generate any specific file to get you started?