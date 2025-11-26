# Product Context: Architecture Visualizer

## Problem Statement
Understanding file dependencies in large JavaScript/TypeScript codebases is difficult. Developers need a visual way to:
- See how files connect to each other
- Identify central files (high in-degree)
- Understand project structure at a glance
- Navigate dependencies interactively

## Solution
An interactive, real-time dependency graph visualization directly in VS Code that:
- Automatically scans the workspace
- Builds a dependency graph from import statements
- Renders an interactive force-directed graph
- Updates automatically as files change

## User Experience Goals

### Core Flow
1. User opens JS/TS workspace in VS Code
2. User runs "Show Architecture Visualization" command (or clicks status bar)
3. Extension scans workspace and builds dependency graph
4. WebView panel opens showing interactive graph
5. User interacts: click nodes (open file), hover (show info), drag (reposition), zoom/pan
6. Graph updates automatically when files change

### Visual Design Principles
- **Clarity**: Nodes clearly show file relationships
- **Performance**: Smooth 60fps interactions even with 500+ nodes
- **Discoverability**: Intuitive interactions (click, drag, hover)
- **Information Density**: Show file path, dependency counts, language type
- **VS Code Integration**: Feels native, uses VS Code theming where possible

### User Interactions
- **Hover node**: Tooltip shows file path, import count, imported-by count
- **Click node**: Opens file in VS Code editor
- **Drag node**: Repositions in graph (sticky on release)
- **Zoom**: Mouse wheel or pinch gesture
- **Pan**: Click and drag on empty space

## Target Users
- Developers working on medium-to-large JS/TS projects
- New team members onboarding to codebases
- Architects reviewing project structure
- Anyone needing to understand file dependencies quickly

## Value Proposition
- **Time-saving**: Visual understanding faster than reading code
- **Discovery**: Find central files and dependency patterns
- **Navigation**: Quick file access from graph
- **Real-time**: Always up-to-date with current codebase state

