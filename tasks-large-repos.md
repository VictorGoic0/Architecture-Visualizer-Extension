# Large Repository Handling - Task Breakdown

## Overview
This document breaks down the implementation of Canvas rendering mode for large repositories (>=1000 nodes).
- **Automatic Activation**: Canvas mode activates immediately for large repos
- **Separate Implementation**: Completely new files, no mixing with SVG code
- **Required Features**: Zoom and pan must be functional

---

## Phase 1: Canvas Mode for Large Repos

**Goal**: Automatically switch to Canvas rendering for repos with >=1000 nodes. Canvas mode uses completely separate files and implementation from SVG mode.

**What this does:**
- Automatically detects large repos (>=1000 nodes)
- Loads Canvas mode HTML/JS instead of SVG mode
- Renders all 25k+ nodes smoothly using Canvas
- **Loses**: Click to open, search/highlight, hover tooltips, CSS transitions, inspect element
- **Keeps**: Force simulation, basic visualization, zoom/pan (REQUIRED), performance

---

## Task Breakdown

### 1. Backend: Detection & Routing (panel.ts)

- [ ] 1.1. In `updateGraph()` method, check if `graph.nodes.length >= 1000`
- [ ] 1.2. Store `isLargeRepo` flag in panel instance
- [ ] 1.3. Modify `_getWebviewContent()` to conditionally load:
  - If large repo: Load `canvasGraph.html` and `canvasGraph.js`
  - If small repo: Load `graph.html` and `graph.js` (existing)
- [ ] 1.4. Update resource paths for canvas mode files
- [ ] 1.5. Ensure canvas mode gets same graph data via `graph-update` message

### 2. Frontend: Canvas HTML (canvasGraph.html)

- [ ] 2.1. Create new `media/canvasGraph.html` file
- [ ] 2.2. Include D3.js from CDN
- [ ] 2.3. Include `canvasStyles.css` stylesheet
- [ ] 2.4. Create canvas element: `<canvas id="graphCanvas"></canvas>`
- [ ] 2.5. Add basic controls structure (refresh button, zoom controls)
- [ ] 2.6. Include `canvasGraph.js` script
- [ ] 2.7. Add loading/message divs (same as SVG mode)

### 3. Frontend: Canvas Styles (canvasStyles.css)

- [ ] 3.1. Create new `media/canvasStyles.css` file
- [ ] 3.2. Style canvas element (full width/height, cursor styles)
- [ ] 3.3. Style controls (zoom buttons, refresh button)
- [ ] 3.4. Style loading spinner and message displays
- [ ] 3.5. Ensure canvas is positioned correctly

### 4. Frontend: Canvas Logic (canvasGraph.js)

#### 4.1. Initialization & Setup
- [ ] 4.1.1. Get VS Code API: `const vscode = acquireVsCodeApi();`
- [ ] 4.1.2. Get canvas element and 2D context
- [ ] 4.1.3. Set canvas dimensions to window size
- [ ] 4.1.4. Initialize global variables (nodes, links, simulation, transform, etc.)
- [ ] 4.1.5. Set up window resize handler to update canvas size

#### 4.2. Message Handling
- [ ] 4.2.1. Listen for `graph-update` messages
- [ ] 4.2.2. Listen for `show-message` messages
- [ ] 4.2.3. Call `renderCanvasGraph()` on graph-update
- [ ] 4.2.4. Handle refresh button click

#### 4.3. Graph Rendering
- [ ] 4.3.1. Create `renderCanvasGraph(graphData)` function
- [ ] 4.3.2. Handle empty graph case (show message)
- [ ] 4.3.3. Prepare nodes and links data (same structure as SVG mode)
- [ ] 4.3.4. Create D3 force simulation with same forces:
  - `force('link', d3.forceLink(links).id(d => d.id).distance(100))`
  - `force('charge', d3.forceManyBody().strength(-300))`
  - `force('center', d3.forceCenter(width/2, height/2))`
  - `force('collision', d3.forceCollide().radius(20))`
- [ ] 4.3.5. Set up `simulation.on('tick', drawCanvas)` handler
- [ ] 4.3.6. Store simulation reference for cleanup

#### 4.4. Canvas Drawing
- [ ] 4.4.1. Create `drawCanvas()` function called on simulation tick
- [ ] 4.4.2. Clear canvas: `context.clearRect(0, 0, width, height)`
- [ ] 4.4.3. Apply zoom/pan transform:
  - `context.save()`
  - `context.translate(transform.x, transform.y)`
  - `context.scale(transform.k)`
- [ ] 4.4.4. Draw edges:
  - Set `strokeStyle`, `lineWidth`, `globalAlpha`
  - Loop through links, draw lines with `beginPath()`, `moveTo()`, `lineTo()`, `stroke()`
- [ ] 4.4.5. Draw nodes:
  - Set `globalAlpha = 1`
  - Loop through nodes, draw circles with `arc()`
  - Color by language (TypeScript: `#3178c6`, JavaScript: `#f7df1e`)
  - Fill and stroke nodes
- [ ] 4.4.6. Draw labels (if zoomed in enough):
  - Check if `transform.k > 0.8`
  - Set font, fillStyle
  - Draw text for each node
- [ ] 4.4.7. Restore context: `context.restore()`

#### 4.5. Zoom & Pan (REQUIRED)
- [ ] 4.5.1. Create D3 zoom behavior: `d3.zoom().scaleExtent([0.1, 4])`
- [ ] 4.5.2. Attach zoom to canvas element: `d3.select('#graphCanvas').call(zoomBehavior)`
- [ ] 4.5.3. Handle zoom event:
  - Store transform: `transform = event.transform`
  - Update zoom level display
  - Redraw canvas (triggered by simulation tick)
- [ ] 4.5.4. Implement zoom in button (multiply scale by 1.2, cap at 4)
- [ ] 4.5.5. Implement zoom out button (divide scale by 1.2, cap at 0.1)
- [ ] 4.5.6. Implement zoom reset button (reset to identity transform)
- [ ] 4.5.7. Update zoom level display: `updateZoomDisplay()`
- [ ] 4.5.8. Support keyboard shortcuts: `+`/`-`/`0` for zoom (if not typing)

#### 4.6. Node Sizing
- [ ] 4.6.1. Create radius calculation function (same logic as SVG mode)
- [ ] 4.6.2. Support inDegree and outDegree sizing (can add toggle later)
- [ ] 4.6.3. Use D3 scales for radius calculation

#### 4.7. Cleanup & Utilities
- [ ] 4.7.1. Create `showLoading()` and `hideLoading()` functions
- [ ] 4.7.2. Create `showMessage()` and `hideMessage()` functions
- [ ] 4.7.3. Handle simulation cleanup on graph updates
- [ ] 4.7.4. Handle window resize (update canvas size, restart simulation)

### 5. Integration & Testing

- [ ] 5.1. Test with small repo (<1000 nodes) - should use SVG mode
- [ ] 5.2. Test with large repo (>=1000 nodes) - should use Canvas mode
- [ ] 5.3. Verify canvas renders all nodes smoothly
- [ ] 5.4. Verify force simulation works correctly
- [ ] 5.5. Verify zoom works (mouse wheel, buttons, keyboard)
- [ ] 5.6. Verify pan works (drag background)
- [ ] 5.7. Verify zoom level display updates correctly
- [ ] 5.8. Test refresh button works in canvas mode
- [ ] 5.9. Test graph updates (file changes) work in canvas mode
- [ ] 5.10. Test window resize handling
- [ ] 5.11. Verify performance with 25k+ nodes

---

## Implementation Notes

### D3.js + Canvas Architecture
- **D3 Role**: Data management, force simulation, calculations
- **Canvas Role**: Pixel-level rendering, performance
- **Integration**: D3 calculates positions, Canvas draws them

### Zoom/Pan Implementation
- Use D3's `d3.zoom()` behavior
- Apply transform to canvas context before drawing
- Transform affects all drawing operations (edges, nodes, labels)
- Redraw on every simulation tick with current transform

### Performance Considerations
- Canvas redraws entire scene on each tick (acceptable for large repos)
- No DOM manipulation overhead (unlike SVG)
- Can optimize later with viewport culling if needed

---

## Summary

### Small Repos (<1000 nodes)
- ✅ SVG rendering (existing implementation)
- ✅ All features work
- ✅ No changes needed

### Large Repos (>=1000 nodes)
- ✅ **Automatic**: Canvas mode activates immediately
- ✅ **Separate**: New files (`canvasGraph.html`, `canvasGraph.js`, `canvasStyles.css`)
- ✅ **Required**: Zoom and pan functional
- ✅ **Performance**: Handles 25k+ nodes smoothly
- ⚠️ **Tradeoffs**: Loses interactive features (acceptable for large repos)

