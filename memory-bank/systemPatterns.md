# System Patterns: Architecture Visualizer

## System Architecture

### Component Overview
```
Extension Host (Node.js/TypeScript)
    ↓
Workspace Scanner → Import Parser → Graph Builder
    ↓                                    ↓
File Watcher ← → WebView Panel ← → D3.js Visualization
```

### Core Components

#### 1. Extension Host (`src/extension.ts`)
- **Role**: Orchestration layer
- **Responsibilities**:
  - Register commands and status bar
  - Coordinate scanner, parser, and webview
  - Manage file watchers lifecycle
- **Pattern**: Command pattern with singleton panel

#### 2. Workspace Scanner (`src/scanner/workspaceScanner.ts`)
- **Role**: File discovery
- **Input**: Workspace URI
- **Output**: `FileNode[]` (path, relativePath, language)
- **Pattern**: Factory pattern for file detection
- **Key Logic**: Glob pattern matching with exclusions

#### 3. Import Parser (`src/parser/importParser.ts`, `pathResolver.ts`)
- **Role**: Extract dependencies from source code
- **Input**: File content (string) + file path
- **Output**: `string[]` (imported module paths)
- **Pattern**: Strategy pattern (ES6 vs CommonJS)
- **Key Logic**: Regex-based parsing, path resolution

#### 4. Graph Builder (`src/graph/graphBuilder.ts`)
- **Role**: Construct dependency graph data structure
- **Input**: `FileNode[]`
- **Output**: `DependencyGraph` (nodes, edges, metadata)
- **Pattern**: Builder pattern
- **Key Logic**: Map-based node lookup, degree calculation

#### 5. WebView Panel (`src/webview/panel.ts`)
- **Role**: Bridge between extension and visualization
- **Pattern**: Singleton pattern (one panel instance)
- **Communication**: Bidirectional message passing
- **Key Logic**: URI conversion for local resources

#### 6. File Watcher (`src/watcher/fileWatcher.ts`)
- **Role**: Monitor file system changes
- **Pattern**: Observer pattern with debouncing
- **Key Logic**: 500ms debounce, incremental updates

#### 7. Visualization
- **SVG Mode** (`media/graph.js`) - For repos <1000 nodes
  - **Role**: Render interactive graph with DOM elements
  - **Pattern**: D3.js force simulation with SVG
  - **Key Logic**: Force-directed layout, event handling
- **Canvas Mode** (`media/canvasGraph.js`) - For repos >=1000 nodes
  - **Role**: Render interactive graph with Canvas for performance
  - **Pattern**: D3.js force simulation + Canvas rendering
  - **Key Logic**: Force simulation calculates positions, Canvas draws pixels
  - **Automatic Activation**: Detected in `panel.ts`, loads different HTML/JS
  - **Performance Optimizations**:
    - Viewport culling (only check visible nodes)
    - 10fps hit testing (100ms throttle)
    - Cached viewport bounds (recalculated on zoom/pan)
    - Early exit on hit detection
- **Features** (both modes):
  - **Node sizing toggle**: Switch between `inDegree` (imported by) and `outDegree` (dependencies)
    - Default: Sizes by `inDegree` (toggle OFF)
    - Smooth transitions when toggling
    - Cached scales for both sizing modes
  - **Circular dependency detection**: Async cycle detection (non-blocking)
    - Uses DFS to find cycles
    - Option B: Only highlights edges in actual cycle paths
    - Red highlighting for cycle nodes and edges
  - **Search/Highlight**: Real-time search functionality
    - Case-insensitive partial matching
    - Highlights matching nodes with orange border
    - Keeps connected nodes and edges at regular opacity
    - Debounced input (300ms)
    - Keyboard shortcut: Ctrl/Cmd + F
  - **Enhanced Tooltip**: Shows actual import lists
    - Lists up to 10 imports/imported-by files
    - Truncates with "and X more" for long lists
    - Viewport-aware positioning
  - **Zoom Controls**: Zoom level indicator with controls
    - Real-time zoom level display (percentage format)
    - Zoom in/out/reset buttons
    - Keyboard shortcuts: + (zoom in), - (zoom out), 0 (reset)
    - Creates new transforms to prevent mutation issues
  - **Canvas-Specific Features**:
    - Hover highlighting: Blue nodes, 1.8x larger
    - Tooltips: 300ms delay, viewport-aware positioning
    - Click to open: Reuses hit testing for file opening
    - Node sizing toggle: Same as SVG mode (inDegree/outDegree)
    - **Node Search**: Search by filename/path with exact match prioritization
      - Highlights matching nodes (blue) and connected nodes (orange)
      - Hides edges not connected to search matches
      - Pan-to-node centers matching node without changing zoom
    - **Compass**: Visual orientation indicator pointing to graph center
      - Updates on zoom/pan stop (debounced 150ms)
      - Hides when within 50px of center
    - **Nodes Traveled**: Tracks clicked nodes in unique stack
      - Counter display and slideout panel
      - Click node in list to pan to it
      - Time ago display ("just now", "2 mins ago", etc.)

## Data Structures

### FileNode
```typescript
interface FileNode {
  path: string;           // Absolute path
  relativePath: string;   // Relative to workspace root
  language: 'javascript' | 'typescript';
}
```

### DependencyGraph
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
```

### GraphNode
```typescript
interface GraphNode {
  id: string;              // Absolute path
  label: string;           // Filename
  relativePath: string;    // For display
  language: string;
  inDegree: number;        // How many files import this
  outDegree: number;       // How many files this imports
}
```

### GraphEdge
```typescript
interface GraphEdge {
  source: string;          // Source file path (id)
  target: string;          // Target file path (id)
}
```

## Communication Protocol

### Extension → Webview
```typescript
interface GraphUpdateMessage {
  type: 'graph-update';
  data: DependencyGraph;
}
```

### Webview → Extension
```typescript
interface OpenFileMessage {
  type: 'open-file';
  filePath: string;
}
```

## Design Patterns in Use

1. **Singleton**: WebView panel (one instance)
2. **Observer**: File watcher events
3. **Builder**: Graph construction
4. **Strategy**: Import parsing (ES6 vs CommonJS)
5. **Factory**: File node creation
6. **Command**: VS Code command registration

## Key Algorithms

### Graph Building
1. Create nodes from all files
2. Build node map for O(1) lookup
3. For each file: parse imports → resolve paths → create edges
4. Calculate in/out degrees during edge creation

### Path Resolution
1. Check if relative path (starts with `.` or `/`)
2. Resolve against current file location
3. Try extensions: `.js`, `.ts`, `.jsx`, `.tsx`
4. Handle index files: `./folder` → `./folder/index.{js,ts}`
5. Return absolute path or null

### Force Simulation
- Link force: `distance(100)` - edge length
- Charge force: `strength(-300)` - node repulsion
- Center force: centers graph in viewport
- Collision force: `radius(20)` - prevents overlap

## Performance Optimizations

1. **Parallel file reads**: `Promise.all` for scanning
2. **Map-based lookups**: O(1) node access
3. **Debounced updates**: 500ms delay prevents thrashing
4. **Limited simulation iterations**: 300 max for force simulation
5. **Regex parsing**: Fast, no AST overhead

## Error Handling Strategy

- **Scanner errors**: Show notification, log to output channel
- **Parser errors**: Skip file silently, log to output channel
- **Graph errors**: Show error message in webview
- **Empty workspace**: Show "No files found" message
- **No dependencies**: Show isolated nodes

