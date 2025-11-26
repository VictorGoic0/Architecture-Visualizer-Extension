# Project Brief: Architecture Visualizer for VS Code

## Core Purpose
A VS Code extension that generates interactive, real-time architecture visualizations of JavaScript/TypeScript codebases by parsing import statements and rendering dependency graphs.

## Primary Goals
1. **Visualize file-level dependencies** in JS/TS projects as an interactive force-directed graph
2. **Real-time updates** as files change in the workspace
3. **Interactive exploration** with click, drag, zoom, and hover interactions

## Scope Boundaries

### In Scope (MVP)
- File-level dependency analysis (not function-level)
- JavaScript and TypeScript support
- ES6 imports, CommonJS requires, dynamic imports
- Interactive D3.js visualization
- Real-time file watching with auto-refresh
- Click node to open file in editor
- Status bar integration

### Out of Scope (MVP)
- Semantic analysis (function-level dependencies)
- Language server integration
- Python support (stretch goal only)
- Export functionality (stretch goal only)
- Historical analysis or version comparison
- Support for non-JS/TS languages in MVP
- Node modules visualization (external dependencies)

## Success Criteria
MVP is complete when:
- ✅ Scans JS/TS workspace and builds dependency graph
- ✅ Renders interactive D3.js visualization
- ✅ Click node opens file
- ✅ Updates on file changes
- ✅ Works on VS Code codebase (demo-ready)

## Timeline
10-hour development timeline broken into:
- Hours 0-1: Project setup & workspace scanner
- Hours 1-2: Import parser
- Hours 2-3: Graph builder
- Hours 3-4: WebView panel setup
- Hours 4-7: D3.js visualization (core feature)
- Hours 7-8: File watcher & auto-refresh
- Hours 8-9: Polish & UI improvements
- Hours 9-10: Documentation & demo

## Key Constraints
- No external npm packages (D3.js via CDN only)
- Must work on large codebases (100-500 files typical, up to 1000+)
- Performance targets: <2s scan, <500ms parse, 60fps rendering
- Simple regex-based parsing (no AST parsing for MVP)

