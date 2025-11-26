# Technical Context: Architecture Visualizer

## Technology Stack

### Core Technologies
- **Language**: TypeScript
- **Runtime**: Node.js (via VS Code Extension Host)
- **Framework**: VS Code Extension API
- **Visualization**: D3.js v7 (loaded via CDN)

### Development Tools
- **Scaffolding**: `yo code` (Yeoman VS Code extension generator)
- **Build**: TypeScript compiler (`tsc`)
- **Package Manager**: npm

## Dependencies

### npm Packages
- **None required** - VS Code Extension API is built-in
- D3.js loaded via CDN in webview (no npm install needed)

### External Resources
- D3.js v7 CDN: `https://d3js.org/d3.v7.min.js`

## VS Code Extension API Usage

### Key APIs
- `vscode.commands.registerCommand` - Command registration
- `vscode.window.createWebviewPanel` - WebView panel creation
- `vscode.workspace.findFiles` - File discovery
- `vscode.workspace.createFileSystemWatcher` - File watching
- `vscode.workspace.fs.readFile` - File reading
- `vscode.window.showProgress` - Progress notifications
- `vscode.window.createOutputChannel` - Logging

## File Structure

```
architecture-visualizer/
├── src/
│   ├── extension.ts                 # Entry point
│   ├── scanner/
│   │   └── workspaceScanner.ts      # File discovery
│   ├── parser/
│   │   ├── importParser.ts          # Import extraction
│   │   └── pathResolver.ts          # Path resolution
│   ├── graph/
│   │   └── graphBuilder.ts          # Graph construction
│   ├── webview/
│   │   └── panel.ts                 # WebView management
│   ├── watcher/
│   │   └── fileWatcher.ts           # File watching
│   └── utils/
│       └── debounce.ts              # Utilities
├── media/
│   ├── graph.html                   # WebView HTML
│   ├── graph.js                     # D3.js visualization
│   └── styles.css                   # WebView styles
├── package.json                     # Extension manifest
├── tsconfig.json                    # TypeScript config
└── README.md                        # Documentation
```

## Configuration

### Extension Settings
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

### Commands
- `architecture-visualizer.show` - Show visualization
- `architecture-visualizer.refresh` - Force refresh

## Performance Targets

### Scanning
- **Expected**: 100-500 files typical
- **Target**: <2 seconds
- **Strategy**: Parallel file reads with `Promise.all`

### Parsing
- **Expected**: ~1ms per file
- **Target**: <500ms for all files
- **Strategy**: Simple regex, no AST parsing

### Graph Rendering
- **Expected**: 100-500 nodes, 200-1000 edges
- **Target**: 60fps interactions
- **Strategy**: 
  - Limit force simulation iterations (300 max)
  - Optimize D3.js selectors
  - Canvas fallback for >1000 nodes (stretch)

### File Watching
- **Target**: Update within 1 second of file change
- **Strategy**: 500ms debounce

## Supported File Patterns

### JavaScript/TypeScript
- `**/*.{js,jsx,ts,tsx,mjs,cjs}`
- Excludes: `**/node_modules/**`, `**/dist/**`, `**/build/**`

### Import Patterns Supported
- ES6: `import ... from './file'`
- CommonJS: `require('./file')`
- Dynamic: `await import('./file')` (detected but not followed)

## Development Environment

### Setup Requirements
- Node.js (version TBD - needs discussion)
- VS Code
- `yo code` generator installed globally
- TypeScript compiler

### Build Process
1. `npm install` - Install dependencies
2. `tsc` - Compile TypeScript
3. Press F5 - Launch Extension Development Host
4. Test in new VS Code window

## Browser/WebView Constraints

- WebView runs in isolated context
- Limited access to Node.js APIs
- D3.js must be loaded via CDN or bundled
- Communication via `postMessage` only
- Local resources require URI conversion

## Edge Cases Handled

### Import Resolution
- Relative paths with missing extensions: Try `.js`, `.ts`, `.jsx`, `.tsx`
- Index files: `./folder` → `./folder/index.{js,ts}`
- Node modules: Ignore (don't add to graph)
- Invalid imports: Skip silently, log to output channel
- Circular dependencies: Render normally (force simulation handles)

### Large Workspaces
- >1000 files: Show warning, offer to filter
- Monorepos: Respect `excludePatterns` setting
- Symlinks: Follow but detect cycles

### Empty/Invalid Workspaces
- No JS/TS files: Show "No JavaScript/TypeScript files found"
- No dependencies: Show isolated nodes
- Parse errors: Skip file, log error

