# Canvas Mode for Large Repositories - Technical Design Document

## Overview
For repositories with 1000+ nodes, we automatically switch to Canvas rendering mode for performance. Canvas mode uses a completely separate implementation from SVG mode to avoid mixing concerns.

---

## Core Requirements

### 1. Automatic Activation
- **Threshold**: Repos with >= 1000 nodes automatically use Canvas mode
- **No Toggle**: Canvas mode is REQUIRED for large repos (toggle can be added later)
- **Immediate Switch**: As soon as we detect a large repo, we switch to Canvas mode

### 2. Separate Implementation
- **New Files**: Canvas mode uses completely separate files:
  - `media/canvasGraph.js` - Canvas rendering logic
  - `media/canvasGraph.html` - Canvas-specific HTML (if needed)
  - `media/canvasStyles.css` - Canvas-specific styles (if needed)
- **No Mixing**: Do NOT mix Canvas and SVG functionality in the same files
- **Clean Separation**: Each mode is self-contained

### 3. Required Functionality
- ✅ **Zoom**: Must be functional (mouse wheel, pinch, zoom controls)
- ✅ **Pan**: Must be functional (drag background, arrow keys)
- ✅ **Force Simulation**: Uses D3.js for physics simulation
- ✅ **Performance**: Renders 25k+ nodes smoothly

### 4. Architecture: D3.js + Canvas

**D3.js Role:**
- Data management and transformations
- Force simulation (physics)
- Scales and calculations
- Data binding patterns (can use virtual/dummy nodes)

**Canvas Role:**
- Pixel-level rendering
- Drawing operations (arc, lines, text)
- Performance for large datasets

**How They Work Together:**
1. D3 manages the force simulation and calculates node positions
2. On each simulation tick, we redraw the entire canvas
3. Canvas handles all visual rendering
4. Zoom/pan transforms are applied to the canvas context

---

## Implementation Strategy

### File Structure
```
media/
  ├── graph.html          # SVG mode HTML (existing)
  ├── graph.js            # SVG mode logic (existing)
  ├── styles.css          # SVG mode styles (existing)
  ├── canvasGraph.html    # Canvas mode HTML (NEW)
  ├── canvasGraph.js      # Canvas mode logic (NEW)
  └── canvasStyles.css    # Canvas mode styles (NEW)
```

### Detection & Routing
In `panel.ts` (webview):
- When graph data is received, check `graph.nodes.length >= 1000`
- If large repo: Load `canvasGraph.html` instead of `graph.html`
- If small repo: Load `graph.html` (existing behavior)

### Canvas Implementation Details

#### Zoom & Pan
- Use D3's `d3.zoom()` behavior attached to canvas element
- Apply transform to canvas context: `context.save()`, `context.translate()`, `context.scale()`, `context.restore()`
- Track zoom level and update display
- Support mouse wheel, pinch gestures, zoom buttons

#### Force Simulation
- Use D3's `d3.forceSimulation()` exactly like SVG mode
- Same forces: link, charge, center, collision
- On `simulation.on('tick')`, redraw entire canvas

#### Rendering Loop
```javascript
simulation.on('tick', () => {
  // Clear canvas
  context.clearRect(0, 0, width, height);
  
  // Apply zoom/pan transform
  context.save();
  context.translate(transform.x, transform.y);
  context.scale(transform.k);
  
  // Draw edges
  // Draw nodes
  // Draw labels (if zoomed in enough)
  
  context.restore();
});
```

#### Node Picking (Future)
- For click interactions, use color picking technique:
  - Draw hidden canvas with unique colors per node
  - Detect color under mouse cursor
  - Map color back to node ID
- Not required for initial implementation

---

## What We Lose with Canvas

| Feature | SVG Mode | Canvas Mode |
|---------|----------|-------------|
| Click to open file | ✅ | ❌ (can add later with picking) |
| Search/highlight | ✅ | ❌ (can add later) |
| Hover tooltips | ✅ | ❌ (can add later with picking) |
| CSS transitions | ✅ | ❌ |
| CSS styling | ✅ | ❌ |
| Inspect element | ✅ | ❌ |
| Node sizing toggle | ✅ | ⚠️ (can add, requires redraw) |
| Zoom/pan | ✅ | ✅ **REQUIRED** |
| Force simulation | ✅ | ✅ |
| Performance (25k nodes) | ⚠️ | ✅ |

---

## Summary

### Small Repos (<1000 nodes)
- ✅ SVG rendering (existing implementation)
- ✅ All features work
- ✅ Smooth, beautiful

### Large Repos (>=1000 nodes)
- ✅ **Automatic**: Canvas mode activates immediately
- ✅ **Separate**: Completely new files, no mixing with SVG code
- ✅ **Required**: No toggle option (can add later)
- ✅ **Functional**: Zoom and pan work correctly
- ✅ **Performance**: Handles 25k+ nodes smoothly
- ⚠️ **Tradeoffs**: Loses some interactive features (acceptable for large repos)

---

## Why This Approach

1. **Clean Architecture**: Separate files prevent mixing concerns
2. **Performance**: Canvas handles large datasets efficiently
3. **Maintainability**: Each mode is self-contained and easier to maintain
4. **Extensibility**: Can add features to Canvas mode independently
5. **User Experience**: Large repos get performance automatically, no configuration needed