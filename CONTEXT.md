# Architecture Visualizer - Complete Project Context

## Project Status: MVP COMPLETE ✅

**Completion Date**: Ahead of 10-hour timeline  
**Status**: Fully functional, tested on small/medium repos, ready for large repo testing  
**Progress**: 100% of MVP tasks complete (150/150 tasks)

---

## Project Overview

**Name**: Architecture Visualizer for VS Code  
**Type**: VS Code Extension  
**Language**: TypeScript  
**Purpose**: Visualize file-level dependencies in JavaScript/TypeScript codebases as interactive graphs

### Core Functionality
- Scans workspace for JS/TS files
- Parses import statements (ES6, CommonJS, dynamic imports)
- Builds dependency graph with nodes (files) and edges (imports)
- Renders interactive force-directed graph using D3.js
- Auto-refreshes when files change
- Provides status bar integration and error handling

---

## Technical Stack

### Runtime & Language
- **Node.js**: v22.20.0 (via nvm)
- **TypeScript**: 5.0.0
- **VS Code API**: ^1.74.0

### Dependencies
- **No npm packages required** (D3.js loaded via CDN in webview)
- **Dev Dependencies**:
  - `@types/node`: ^20.0.0
  - `@types/vscode`: ^1.74.0
  - `typescript`: ^5.0.0

### External Resources
- **D3.js v7**: Loaded from CDN (`https://d3js.org/d3.v7.min.js`)

---

## Project Structure

```
Architecture-Visualizer-Extension/
├── src/
│   ├── extension.ts                 # Entry point, command registration, status bar
│   ├── scanner/
│   │   └── workspaceScanner.ts     # File discovery (FileNode interface)
│   ├── parser/
│   │   ├── importParser.ts          # Import extraction (ES6, CommonJS, dynamic)
│   │   └── pathResolver.ts          # Path resolution (extensions, index files)
│   ├── graph/
│   │   └── graphBuilder.ts          # Graph construction (nodes, edges, degrees)
│   ├── webview/
│   │   └── panel.ts                 # Panel management (singleton, messaging)
│   ├── watcher/
│   │   └── fileWatcher.ts           # File system watching (debounced updates)
│   └── utils/
│       └── debounce.ts              # Debounce utility (500ms)
├── media/
│   ├── graph.html                   # Webview HTML structure
│   ├── graph.js                     # D3.js visualization (force simulation)
│   └── styles.css                   # Webview styling
├── memory-bank/                      # Project documentation
│   ├── projectbrief.md
│   ├── productContext.md
│   ├── systemPatterns.md
│   ├── techContext.md
│   ├── activeContext.md
│   └── progress.md
├── .vscode/
│   ├── launch.json                   # Debug configuration
│   └── tasks.json                    # Build tasks
├── package.json                      # Extension manifest
├── tsconfig.json                     # TypeScript configuration
├── README.md                         # User documentation
├── PRD.md                           # Product requirements
├── tasks.md                          # Original task breakdown
├── tasks-2.md                        # Future enhancements
└── CONTEXT.md                        # This file
```

---

## Core Components

### 1. Extension Entry Point (`src/extension.ts`)
**Responsibilities**:
- Activates extension and registers commands
- Creates status bar item (shows only when JS/TS files exist)
- Initializes file watcher
- Creates output channel for logging
- Handles progress notifications

**Commands Registered**:
- `architecture-visualizer.show` - Opens/focuses visualization panel
- `architecture-visualizer.refresh` - Forces graph refresh

**Key Features**:
- Status bar integration with visibility control
- Progress notifications during scanning/building
- Error handling with user-friendly messages
- Output channel for debugging

### 2. Workspace Scanner (`src/scanner/workspaceScanner.ts`)
**Purpose**: Find all JavaScript/TypeScript files in workspace

**Interface**:
```typescript
interface FileNode {
  path: string;           // Absolute path
  relativePath: string;   // Relative to workspace root
  language: 'javascript' | 'typescript';
}
```

**Function**: `scanWorkspace(): Promise<FileNode[]>`

**Features**:
- Uses `vscode.workspace.findFiles()` with glob patterns
- Supports: `.js`, `.jsx`, `.ts`, `.tsx`, `.mjs`, `.cjs`
- Excludes: `node_modules`, `dist`, `build` (configurable)
- Language detection by file extension
- Respects `excludePatterns` configuration

### 3. Import Parser (`src/parser/importParser.ts`)
**Purpose**: Extract import statements from file content

**Function**: `parseImports(content: string, filePath: string): string[]`

**Supported Patterns**:
- **ES6**: `import ... from './file'` or `import './file'`
- **CommonJS**: `require('./file')`
- **Dynamic**: `await import('./file')` or `import('./file')`

**Regex Patterns**:
- ES6: `/import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g`
- CommonJS: `/require\s*\(['"]([^'"]+)['"]\)/g`
- Dynamic: `/(?:await\s+)?import\s*\(['"]([^'"]+)['"]\)/g`

**Filtering**:
- Keeps relative paths (`./`, `../`)
- Keeps absolute paths from workspace root (`/`)
- Filters out node_modules and npm packages

### 4. Path Resolver (`src/parser/pathResolver.ts`)
**Purpose**: Resolve import paths to absolute file paths

**Function**: `resolveImportPath(importPath: string, currentFilePath: string): Promise<string | null>`

**Resolution Strategy**:
1. If path starts with `/`, resolve from workspace root
2. Otherwise, resolve relative to current file's directory
3. Try exact path first
4. Try with extensions: `.js`, `.ts`, `.jsx`, `.tsx`, `.mjs`, `.cjs`
5. If directory, try index files: `index.js`, `index.ts`, `index.jsx`, `index.tsx`

**Returns**: Absolute path if file exists, `null` otherwise

### 5. Graph Builder (`src/graph/graphBuilder.ts`)
**Purpose**: Build dependency graph from scanned files

**Interfaces**:
```typescript
interface GraphNode {
  id: string;              // Absolute path
  label: string;           // Filename
  relativePath: string;    // For display
  language: string;
  inDegree: number;        // How many files import this
  outDegree: number;       // How many files this imports
}

interface GraphEdge {
  source: string;          // Source file path
  target: string;          // Target file path
}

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

**Function**: `buildGraph(files: FileNode[], outputChannel?: vscode.OutputChannel): Promise<DependencyGraph>`

**Algorithm**:
1. Create nodes for each file (initial degrees = 0)
2. Create Map for O(1) node lookup
3. For each file:
   - Read content using `vscode.workspace.fs.readFile`
   - Parse imports
   - Resolve paths
   - Create edges when resolved path exists in graph
   - Increment in/out degrees
4. Add metadata (file count, dependency count, timestamp)

**Error Handling**: Skips files that can't be read, logs to output channel

### 6. WebView Panel (`src/webview/panel.ts`)
**Purpose**: Manage visualization panel and messaging

**Class**: `ArchitecturePanel` (singleton pattern)

**Key Methods**:
- `createOrShow(extensionPath: string)` - Creates or reveals panel
- `updateGraph(graph: DependencyGraph)` - Sends graph data to webview
- `showMessage(message: string)` - Shows message in webview

**Features**:
- Singleton pattern (one panel instance)
- Retains context when hidden
- Bidirectional messaging
- Handles file open requests from webview
- Handles refresh requests from webview

**Panel Options**:
- `enableScripts: true`
- `localResourceRoots: [media directory]`
- `retainContextWhenHidden: true`

### 7. File Watcher (`src/watcher/fileWatcher.ts`)
**Purpose**: Monitor file changes and trigger graph updates

**Class**: `FileWatcher`

**Features**:
- Watches `**/*.{js,jsx,ts,tsx}` files
- Debounced updates (500ms delay)
- Respects `autoRefresh` configuration
- Handles: `onDidChange`, `onDidCreate`, `onDidDelete`

**Update Function**: `updateGraph()`
- Shows progress notification: "File Modified: Refreshing..."
- Rescans workspace
- Rebuilds graph
- Updates webview
- Only updates if panel is open

### 8. D3.js Visualization (`media/graph.js`)
**Purpose**: Render interactive force-directed graph

**Features**:
- **Force Simulation**:
  - Link force: `distance(100)` - edge length
  - Charge force: `strength(-300)` - node repulsion
  - Center force: centers graph in viewport
  - Collision force: `radius(20)` - prevents overlap

- **Rendering**:
  - Nodes: Circles colored by language (JS = #f7df1e, TS = #3178c6)
  - Node size: Scaled by `inDegree` (4-20px radius)
  - Edges: Lines with arrow markers
  - Labels: File names positioned next to nodes

- **Interactions**:
  - **Drag**: Reposition nodes (sticky on release)
  - **Zoom**: Mouse wheel or pinch (scale 0.1-4x)
  - **Pan**: Click and drag empty space
  - **Click**: Opens file in editor
  - **Hover**: Shows tooltip with file info

- **Loading States**:
  - Loading spinner while graph loads
  - Message display for empty workspace/no dependencies
  - Refresh button (top-right)

### 9. Utilities (`src/utils/debounce.ts`)
**Purpose**: Debounce function calls

**Function**: `debounce<T>(func: T, wait: number)`

**Usage**: 500ms delay for file watcher updates

---

## Configuration

### Settings (in `package.json`)

**`architectureVisualizer.excludePatterns`**:
- Type: `array`
- Default: `["**/node_modules/**", "**/dist/**", "**/build/**"]`
- Description: Glob patterns to exclude from scanning

**`architectureVisualizer.autoRefresh`**:
- Type: `boolean`
- Default: `true`
- Description: Automatically refresh graph when files change

---

## Message Protocol

### Extension → Webview

**Graph Update**:
```typescript
{
  type: 'graph-update',
  data: DependencyGraph
}
```

**Show Message**:
```typescript
{
  type: 'show-message',
  message: string
}
```

### Webview → Extension

**Open File**:
```typescript
{
  type: 'open-file',
  filePath: string  // Absolute path
}
```

**Refresh**:
```typescript
{
  type: 'refresh'
}
```

---

## User Experience Flow

### Opening Visualization
1. User clicks status bar item OR runs command from palette
2. Progress notification appears: "Scanning workspace..."
3. Extension scans for JS/TS files
4. Progress updates: "Found X files, building graph..."
5. Graph is built
6. Progress completes: "Complete!"
7. Webview panel opens with interactive graph
8. Loading spinner disappears when graph renders

### File Modification
1. User saves a JS/TS file
2. File watcher detects change (500ms debounce)
3. Progress notification: "File Modified: Refreshing..."
4. Graph rebuilds automatically
5. Webview updates with new graph data
6. Progress completes

### Graph Interactions
- **Hover node**: Tooltip shows file path, dependencies, imported-by count, language
- **Click node**: Opens file in VS Code editor
- **Drag node**: Repositions in graph
- **Zoom**: Mouse wheel to zoom in/out
- **Pan**: Click and drag background
- **Refresh button**: Manually triggers refresh

---

## Performance Characteristics

### Scanning
- **Target**: <2 seconds for 100-500 files
- **Method**: Parallel file discovery with `vscode.workspace.findFiles()`
- **Optimization**: Respects exclude patterns

### Parsing
- **Target**: <500ms for typical projects
- **Method**: Regex-based (no AST parsing)
- **Speed**: ~1ms per file

### Graph Building
- **Method**: Sequential file reads with Map-based lookups
- **Optimization**: O(1) node access, parallel where possible

### Rendering
- **Target**: 60fps interactions
- **Method**: D3.js force simulation with limited iterations
- **Optimization**: Efficient selectors, optimized force parameters

### File Watching
- **Debounce**: 500ms delay
- **Target**: Update within 1 second of file change
- **Optimization**: Only updates if panel is open

---

## Error Handling

### Scanner Errors
- **Empty workspace**: Shows "No workspace folder open" error
- **No files found**: Shows message in webview: "No JavaScript/TypeScript files found"
- **Logging**: Errors logged to output channel

### Parser Errors
- **File read failures**: Skipped silently, logged to output channel
- **Invalid imports**: Filtered out automatically
- **Unresolvable paths**: Skipped (don't create edges)

### Graph Errors
- **Build failures**: Error notification shown to user
- **Empty graph**: Message shown in webview
- **No dependencies**: Message shown: "Files are isolated"

### Webview Errors
- **Panel disposal**: Handled gracefully
- **Message errors**: Logged to console

---

## Testing Status

### Completed Tests
- ✅ Basic functionality - extension loads, commands work
- ✅ Visualization - graph renders correctly with all interactions
- ✅ File watcher - auto-refresh verified on file save
- ✅ Small/medium projects - user verified working
- ✅ Interactions - click, drag, zoom, hover all working
- ✅ Edge cases - circular deps work, missing files skipped, invalid imports filtered

### Pending Tests
- ⏳ Large project test (VS Code source) - user will test next

---

## Known Behaviors

### Circular Dependencies
- **Handled**: Force simulation naturally handles circular dependencies
- **Visual**: Nodes connected in cycles render normally
- **No special handling needed**

### Missing Files
- **Behavior**: Import paths that don't resolve are skipped
- **No error shown**: Silent skip, logged to output channel if needed
- **Graph continues**: Other dependencies still rendered

### Node Modules
- **Filtered**: All node_modules imports are filtered out
- **Reason**: Only interested in workspace file dependencies
- **Configurable**: Can adjust exclude patterns if needed

### Large Workspaces
- **Performance**: Tested up to medium repos, handles well
- **Optimization**: Exclude patterns help reduce scan time
- **Large test**: Pending user verification on VS Code source

---

## Development Workflow

### Building
```bash
npm run compile    # Compile TypeScript
npm run watch      # Watch mode (auto-compile)
```

### Testing
1. Press `F5` in VS Code to launch Extension Development Host
2. Open workspace with JS/TS files
3. Run "Show Architecture Visualization" command
4. Test interactions and file modifications

### Debugging
- **Output Channel**: View → Output → "Architecture Visualizer"
- **Console**: View → Output → "Extension Host"
- **Webview DevTools**: Help → Toggle Developer Tools (in Extension Development Host)

---

## File Checklist

### Core Files (All Complete ✅)
- ✅ `src/extension.ts` - Entry point
- ✅ `src/scanner/workspaceScanner.ts` - File discovery
- ✅ `src/parser/importParser.ts` - Import parsing
- ✅ `src/parser/pathResolver.ts` - Path resolution
- ✅ `src/graph/graphBuilder.ts` - Graph building
- ✅ `src/webview/panel.ts` - Panel management
- ✅ `src/watcher/fileWatcher.ts` - File watching
- ✅ `src/utils/debounce.ts` - Debounce utility
- ✅ `media/graph.html` - Webview HTML
- ✅ `media/graph.js` - D3.js visualization
- ✅ `media/styles.css` - Styling
- ✅ `package.json` - Extension manifest
- ✅ `tsconfig.json` - TypeScript config
- ✅ `README.md` - User documentation
- ✅ `.gitignore` - Git exclusions
- ✅ `.vscodeignore` - VS Code packaging exclusions

---

## Key Design Decisions

### Why Regex Instead of AST?
- **Performance**: Regex is faster for large codebases
- **Simplicity**: No AST parser dependency
- **Sufficient**: File-level dependencies don't need semantic analysis

### Why D3.js via CDN?
- **No npm dependency**: Keeps extension lightweight
- **Webview isolation**: CDN works well in webview context
- **Version control**: Can pin to specific D3.js version

### Why Singleton Panel?
- **User experience**: Prevents multiple panels
- **Resource efficiency**: One panel instance
- **State management**: Easier to track panel state

### Why 500ms Debounce?
- **Balance**: Prevents excessive updates while staying responsive
- **User feedback**: Shows progress notification
- **Performance**: Reduces unnecessary graph rebuilds

---

## Future Enhancements (Stretch Goals)

See `tasks-2.md` for detailed enhancement tasks:
- Python support
- Export functionality (PNG/SVG)
- Filter/search UI
- Circular dependency highlighting
- Minimap for large graphs
- Legend for node colors
- External dependencies visualization

---

## Git Status

- **Repository**: Initialized
- **Branch**: main
- **Status**: Ready for commits
- **Next Steps**: 
  - Commit all code with meaningful messages
  - Create GitHub repository
  - Push to GitHub
  - Add repo link to README

---

## Quick Reference

### Commands
- `Architecture Visualizer: Show Architecture Visualization`
- `Architecture Visualizer: Refresh Architecture Visualization`

### Status Bar
- Icon: `$(graph) Architecture`
- Shows: Only when workspace contains JS/TS files
- Action: Opens visualization panel

### Configuration Keys
- `architectureVisualizer.excludePatterns`
- `architectureVisualizer.autoRefresh`

### Key Files to Modify
- **Add features**: `src/extension.ts`, `media/graph.js`
- **Change parsing**: `src/parser/importParser.ts`
- **Change resolution**: `src/parser/pathResolver.ts`
- **Change visualization**: `media/graph.js`, `media/styles.css`

---

## Project Completion Summary

**Timeline**: Completed ahead of 10-hour estimate  
**Tasks**: 150/150 MVP tasks complete (100%)  
**Status**: Production-ready, fully functional  
**Testing**: Verified on small/medium repos, large repo test pending  
**Documentation**: Complete (README, code docs, memory bank)  
**Next**: Large repo testing, then ready for publishing

---

**Last Updated**: Project completion  
**Maintained By**: Development team  
**Version**: 0.0.1

