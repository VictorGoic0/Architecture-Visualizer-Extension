# PRD: Architecture Visualizer for VS Code

## Overview
A VS Code extension that generates interactive, real-time architecture visualizations of JavaScript/TypeScript codebases by parsing import statements and rendering dependency graphs.

---

## Goals
1. **Primary**: Visualize file-level dependencies in JS/TS projects as an interactive graph
2. **Secondary**: Update visualization in real-time as files change
3. **Stretch**: Add Python support if time permits

---

## Non-Goals
- Semantic analysis (function-level dependencies)
- Language server integration
- Support for non-JS/TS/Python languages in MVP
- Export functionality (stretch goal only)
- Historical analysis or version comparison

---

## User Stories

### Core Flow
1. User opens a JS/TS workspace in VS Code
2. User runs command "Show Architecture Visualization" (or clicks status bar item)
3. Extension scans workspace, builds dependency graph
4. WebView panel opens showing interactive force-directed graph
5. User interacts with graph:
   - Click node → opens that file
   - Hover node → shows file path and dependency count
   - Drag nodes to rearrange
   - Zoom and pan to explore
6. User edits files → graph updates automatically

---

## Technical Architecture

### Components

#### 1. Extension Host (Node.js/TypeScript)
**Location**: `src/extension.ts`, `src/core/`

**Responsibilities**:
- Register commands and status bar
- Coordinate between scanner, parser, and webview
- Manage file watchers

**Key APIs**:
- `vscode.commands.registerCommand`
- `vscode.window.createWebviewPanel`
- `vscode.workspace.createFileSystemWatcher`

#### 2. Workspace Scanner
**Location**: `src/scanner/workspaceScanner.ts`

**Responsibilities**:
- Find all JS/TS files in workspace
- Exclude `node_modules`, `.git`, build directories
- Detect file language by extension

**Input**: Workspace URI  
**Output**: `FileNode[]`

```typescript
interface FileNode {
  path: string;           // Absolute path
  relativePath: string;   // Relative to workspace root
  language: 'javascript' | 'typescript';
}
```

**Implementation**:
```typescript
async function scanWorkspace(): Promise<FileNode[]> {
  const files = await vscode.workspace.findFiles(
    '**/*.{js,jsx,ts,tsx,mjs,cjs}',
    '**/node_modules/**'
  );
  // Map to FileNode[]
}
```

#### 3. Import Parser
**Location**: `src/parser/importParser.ts`

**Responsibilities**:
- Extract import statements from file content
- Support ES6 imports, CommonJS requires, dynamic imports
- Resolve relative imports to absolute paths

**Input**: File content (string) + file path  
**Output**: `string[]` (imported module paths)

**Supported Patterns**:
```javascript
// ES6 imports
import foo from './bar';
import { baz } from '../utils';
import * as utils from './utils';

// CommonJS
const foo = require('./bar');
const { baz } = require('../utils');

// Dynamic imports (detect but don't follow)
const mod = await import('./dynamic');
```

**Regex Strategy**:
```typescript
const ES6_IMPORT = /import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g;
const COMMONJS = /require\s*\(['"]([^'"]+)['"]\)/g;
```

**Path Resolution**:
- Relative paths: Resolve against current file location
- Absolute paths: Resolve against workspace root
- Node modules: Skip (or mark as external dependency)
- Index files: Handle `./folder` → `./folder/index.js`

#### 4. Graph Builder
**Location**: `src/graph/graphBuilder.ts`

**Responsibilities**:
- Build dependency graph from scanned files
- Create nodes (files) and edges (imports)
- Calculate graph metrics (in/out degree)

**Data Structure**:
```typescript
interface DependencyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  metadata: {
    totalFiles: number;
    totalDependencies: number;
    timestamp: number;
  };
}

interface GraphNode {
  id: string;              // Absolute path
  label: string;           // Filename
  relativePath: string;    // For display
  language: string;
  inDegree: number;        // How many files import this
  outDegree: number;       // How many files this imports
}

interface GraphEdge {
  source: string;          // Source file path (id)
  target: string;          // Target file path (id)
}
```

**Algorithm**:
```typescript
async function buildGraph(files: FileNode[]): Promise<DependencyGraph> {
  const nodes: GraphNode[] = files.map(file => ({
    id: file.path,
    label: path.basename(file.path),
    relativePath: file.relativePath,
    language: file.language,
    inDegree: 0,
    outDegree: 0
  }));

  const edges: GraphEdge[] = [];
  const nodeMap = new Map(nodes.map(n => [n.id, n]));

  for (const file of files) {
    const content = await readFile(file.path);
    const imports = parseImports(content, file.path);
    
    for (const importPath of imports) {
      const resolvedPath = resolveImportPath(importPath, file.path);
      
      if (nodeMap.has(resolvedPath)) {
        edges.push({ source: file.path, target: resolvedPath });
        nodeMap.get(file.path)!.outDegree++;
        nodeMap.get(resolvedPath)!.inDegree++;
      }
    }
  }

  return { nodes, edges, metadata: {...} };
}
```

#### 5. WebView Panel
**Location**: `src/webview/panel.ts`

**Responsibilities**:
- Create and manage webview panel
- Send graph data to webview
- Handle messages from webview (e.g., "open file")

**Lifecycle**:
1. Create panel with `vscode.window.createWebviewPanel`
2. Load HTML content with D3.js script
3. Post initial graph data via `postMessage`
4. Listen for webview messages (file open requests)
5. Update graph on file changes

**Communication Protocol**:
```typescript
// Extension → Webview
interface GraphUpdateMessage {
  type: 'graph-update';
  data: DependencyGraph;
}

// Webview → Extension
interface OpenFileMessage {
  type: 'open-file';
  filePath: string;
}
```

#### 6. Visualization (D3.js)
**Location**: `media/graph.html`, `media/graph.js`

**Responsibilities**:
- Render force-directed graph
- Handle user interactions (click, hover, drag, zoom)
- Apply visual styling

**D3.js Implementation**:
- **Force Simulation**: `d3.forceSimulation` with link, charge, and center forces
- **Nodes**: Circles colored by language (blue = JS, purple = TS)
- **Edges**: Lines with arrows showing dependency direction
- **Labels**: File names positioned near nodes
- **Interactions**:
  - Drag: `d3.drag()` on nodes
  - Zoom: `d3.zoom()` on SVG
  - Click: Send `open-file` message to extension
  - Hover: Show tooltip with file info

**Visual Encoding**:
- Node size: Based on `inDegree` (more imports = larger)
- Node color: Language (JS = `#f7df1e`, TS = `#3178c6`)
- Edge opacity: Lighter for many connections (reduce clutter)
- Label size: Proportional to node importance

#### 7. File Watcher
**Location**: `src/watcher/fileWatcher.ts`

**Responsibilities**:
- Watch for file changes (create, delete, modify)
- Debounce updates (don't rebuild on every keystroke)
- Trigger graph rebuild and webview update

**Implementation**:
```typescript
const watcher = vscode.workspace.createFileSystemWatcher(
  '**/*.{js,jsx,ts,tsx}'
);

const debouncedUpdate = debounce(async () => {
  const graph = await rebuildGraph();
  panel.postMessage({ type: 'graph-update', data: graph });
}, 500); // 500ms debounce

watcher.onDidChange(debouncedUpdate);
watcher.onDidCreate(debouncedUpdate);
watcher.onDidDelete(debouncedUpdate);
```

---

## File Structure

```
architecture-visualizer/
├── src/
│   ├── extension.ts                 # Entry point, command registration
│   ├── scanner/
│   │   └── workspaceScanner.ts      # Find all JS/TS files
│   ├── parser/
│   │   ├── importParser.ts          # Parse imports from files
│   │   └── pathResolver.ts          # Resolve import paths
│   ├── graph/
│   │   └── graphBuilder.ts          # Build dependency graph
│   ├── webview/
│   │   └── panel.ts                 # Manage webview panel
│   ├── watcher/
│   │   └── fileWatcher.ts           # Watch file changes
│   └── utils/
│       └── debounce.ts              # Utility functions
├── media/
│   ├── graph.html                   # Webview HTML
│   ├── graph.js                     # D3.js visualization
│   └── styles.css                   # Webview styles
├── package.json                     # Extension manifest
├── tsconfig.json
└── README.md
```

---

## Commands

### `architecture-visualizer.show`
**Title**: "Show Architecture Visualization"  
**Keybinding**: None (user can set)  
**Behavior**: Opens/focuses webview panel with current graph

### `architecture-visualizer.refresh`
**Title**: "Refresh Architecture Visualization"  
**Keybinding**: None  
**Behavior**: Forces full rescan and graph rebuild

---

## Configuration

### Settings (MVP)
```json
{
  "architectureVisualizer.excludePatterns": {
    "type": "array",
    "default": ["**/node_modules/**", "**/dist/**", "**/build/**"],
    "description": "Glob patterns to exclude from scanning"
  },
  "architectureVisualizer.autoRefresh": {
    "type": "boolean",
    "default": true,
    "description": "Automatically refresh graph when files change"
  }
}
```

---

## UI/UX

### Status Bar Item
- **Text**: "$(graph) Architecture"
- **Tooltip**: "Show Architecture Visualization"
- **Click**: Runs `architecture-visualizer.show` command
- **Visibility**: Only when workspace contains JS/TS files

### WebView Panel
- **Position**: Column Two (side-by-side with editor)
- **Title**: "Architecture: {workspace name}"
- **Icon**: Graph icon from codicons

### Graph Interactions
1. **Hover node**: Tooltip shows:
   ```
   src/utils/helper.ts
   Dependencies: 3 imports, 7 imported by
   ```

2. **Click node**: Opens file in editor

3. **Drag node**: Repositions in graph (sticky on release)

4. **Zoom**: Mouse wheel or pinch gesture

5. **Pan**: Click and drag on empty space

### Loading State
- Show VS Code progress notification: "Scanning workspace..."
- Display file count as it scans
- Show simple loader in webview until graph data arrives

---

## Performance Considerations

### Scanning
- **Expected**: ~100-500 files in typical project
- **Target**: Complete scan in <2 seconds
- **Strategy**: Parallel file reads with `Promise.all`

### Parsing
- **Expected**: Regex parsing is fast (~1ms per file)
- **Target**: Parse all files in <500ms
- **Strategy**: Simple regex, no AST parsing

### Graph Rendering
- **Expected**: 100-500 nodes, 200-1000 edges
- **Target**: Smooth 60fps interactions
- **Strategy**: 
  - Limit force simulation iterations (300 max)
  - Use Canvas instead of SVG if >1000 nodes (stretch)
  - Optimize D3.js selectors

### File Watching
- **Target**: Update graph within 1 second of file change
- **Strategy**: 500ms debounce, incremental updates (if time)

---

## Edge Cases

### Import Resolution
- **Relative paths with missing extensions**: Try `.js`, `.ts`, `.jsx`, `.tsx`
- **Index files**: Resolve `./folder` to `./folder/index.{js,ts}`
- **Node modules**: Ignore (don't add to graph)
- **Invalid imports**: Skip silently, log to output channel
- **Circular dependencies**: Render normally (force simulation handles this)

### Large Workspaces
- **>1000 files**: Show warning, offer to filter
- **Monorepos**: Respect `excludePatterns` setting
- **Symlinks**: Follow but detect cycles

### Empty/Invalid Workspaces
- **No JS/TS files**: Show message "No JavaScript/TypeScript files found"
- **No dependencies**: Show isolated nodes
- **Parse errors**: Skip file, log error

---

## Testing Strategy

### Manual Testing
1. **Small project** (~10 files): Test basic functionality
2. **VS Code itself**: Test on real complex codebase
3. **Create/delete files**: Test file watcher
4. **Modify imports**: Test incremental updates
5. **Edge cases**: Circular deps, missing files, etc.

### Test Projects
- Simple React app (CRA)
- VS Code extension (eat your own dog food)
- VS Code source itself (ultimate test)

---

## Success Metrics

### MVP Complete When:
- ✅ Scans JS/TS workspace and builds graph
- ✅ Renders interactive D3.js visualization
- ✅ Click node opens file
- ✅ Updates on file changes
- ✅ Works on VS Code codebase (demo-ready)

### Stretch Goals:
- Python support
- Export graph as PNG/SVG
- Filter by file path or dependency depth
- Highlight circular dependencies
- Show external dependencies (node_modules)

---

## Timeline (10 Hours)

| Hour | Task |
|------|------|
| 0-1 | Scaffold extension, workspace scanner |
| 1-2 | Import parser (JS/TS only) |
| 2-3 | Graph builder, data structures |
| 3-4 | WebView panel, messaging |
| 4-7 | D3.js visualization (bulk of time) |
| 7-8 | File watcher, auto-refresh |
| 8-9 | Polish: status bar, error handling, edge cases |
| 9-10 | Documentation, video recording |

---

## Demo Script (for video)

1. **Intro (30s)**: "I built an architecture visualizer for VS Code"
2. **Problem (30s)**: "Understanding file dependencies in large codebases is hard"
3. **Solution (1m)**: Show extension, run command, graph appears
4. **Interaction (2m)**: Click nodes, drag, zoom, show live update
5. **Code walkthrough (4m)**:
   - Scanner: How we find files
   - Parser: Regex magic for imports
   - Graph builder: Building the data structure
   - D3.js: Force simulation and interactions
6. **Demo on VS Code (1m)**: Show it working on a real complex codebase
7. **Challenges (30s)**: Path resolution, performance, D3.js learning curve
8. **Wrap-up (30s)**: GitHub link, what I learned

---

## Open Questions
- Should we show node_modules as external dependencies? (No for MVP)
- Do we need search/filter in MVP? (No, stretch goal)
- Should clicking edge do anything? (No for MVP)

---

## Dependencies

### npm packages
- None! D3.js loaded via CDN in webview
- VS Code extension API built-in

### External Resources
- D3.js v7 (CDN): https://d3js.org/d3.v7.min.js

---

## Done ✅

Ready to implement. Start with `yo code` and follow the timeline. Focus on JS/TS only for MVP. Make it work, then make it pretty.