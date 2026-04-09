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

- [x] 1.1. In `updateGraph()` method, check if `graph.nodes.length >= 1000`
- [x] 1.2. Store `isLargeRepo` flag in panel instance
- [x] 1.3. Modify `_getWebviewContent()` to conditionally load:
  - If large repo: Load `canvasGraph.html` and `canvasGraph.js`
  - If small repo: Load `graph.html` and `graph.js` (existing)
- [x] 1.4. Update resource paths for canvas mode files
- [x] 1.5. Ensure canvas mode gets same graph data via `graph-update` message

### 2. Frontend: Canvas HTML (canvasGraph.html)

- [x] 2.1. Create new `media/canvasGraph.html` file
- [x] 2.2. Include D3.js from CDN
- [x] 2.3. Include `canvasStyles.css` stylesheet
- [x] 2.4. Create canvas element: `<canvas id="graphCanvas"></canvas>`
- [x] 2.5. Add basic controls structure (refresh button, zoom controls)
- [x] 2.6. Include `canvasGraph.js` script
- [x] 2.7. Add loading/message divs (same as SVG mode)

### 3. Frontend: Canvas Styles (canvasStyles.css)

- [x] 3.1. Create new `media/canvasStyles.css` file
- [x] 3.2. Style canvas element (full width/height, cursor styles)
- [x] 3.3. Style controls (zoom buttons, refresh button)
- [x] 3.4. Style loading spinner and message displays
- [x] 3.5. Ensure canvas is positioned correctly

### 4. Frontend: Canvas Logic (canvasGraph.js)

#### 4.1. Initialization & Setup
- [x] 4.1.1. Get VS Code API: `const vscode = acquireVsCodeApi();`
- [x] 4.1.2. Get canvas element and 2D context
- [x] 4.1.3. Set canvas dimensions to window size
- [x] 4.1.4. Initialize global variables (nodes, links, simulation, transform, etc.)
- [x] 4.1.5. Set up window resize handler to update canvas size

#### 4.2. Message Handling
- [x] 4.2.1. Listen for `graph-update` messages
- [x] 4.2.2. Listen for `show-message` messages
- [x] 4.2.3. Call `renderCanvasGraph()` on graph-update
- [x] 4.2.4. Handle refresh button click

#### 4.3. Graph Rendering
- [x] 4.3.1. Create `renderCanvasGraph(graphData)` function
- [x] 4.3.2. Handle empty graph case (show message)
- [x] 4.3.3. Prepare nodes and links data (same structure as SVG mode)
- [x] 4.3.4. Create D3 force simulation with same forces:
  - `force('link', d3.forceLink(links).id(d => d.id).distance(100))`
  - `force('charge', d3.forceManyBody().strength(-300))`
  - `force('center', d3.forceCenter(width/2, height/2))`
  - `force('collision', d3.forceCollide().radius(20))`
- [x] 4.3.5. Set up `simulation.on('tick', drawCanvas)` handler
- [x] 4.3.6. Store simulation reference for cleanup

#### 4.4. Canvas Drawing
- [x] 4.4.1. Create `drawCanvas()` function called on simulation tick
- [x] 4.4.2. Clear canvas: `context.clearRect(0, 0, width, height)`
- [x] 4.4.3. Apply zoom/pan transform:
  - `context.save()`
  - `context.translate(transform.x, transform.y)`
  - `context.scale(transform.k)`
- [x] 4.4.4. Draw edges:
  - Set `strokeStyle`, `lineWidth`, `globalAlpha`
  - Loop through links, draw lines with `beginPath()`, `moveTo()`, `lineTo()`, `stroke()`
- [x] 4.4.5. Draw nodes:
  - Set `globalAlpha = 1`
  - Loop through nodes, draw circles with `arc()`
  - Color by language (TypeScript: `#3178c6`, JavaScript: `#f7df1e`)
  - Fill and stroke nodes
- [x] 4.4.6. Draw labels (if zoomed in enough):
  - Check if `transform.k > 0.8`
  - Set font, fillStyle
  - Draw text for each node
- [x] 4.4.7. Restore context: `context.restore()`

#### 4.5. Zoom & Pan (REQUIRED)
- [x] 4.5.1. Create D3 zoom behavior: `d3.zoom().scaleExtent([0.1, 4])`
- [x] 4.5.2. Attach zoom to canvas element: `d3.select('#graphCanvas').call(zoomBehavior)`
- [x] 4.5.3. Handle zoom event:
  - Store transform: `transform = event.transform`
  - Update zoom level display
  - Redraw canvas (triggered by simulation tick)
- [x] 4.5.4. Implement zoom in button (multiply scale by 1.2, cap at 4)
- [x] 4.5.5. Implement zoom out button (divide scale by 1.2, cap at 0.1)
- [x] 4.5.6. Implement zoom reset button (reset to identity transform)
- [x] 4.5.7. Update zoom level display: `updateZoomDisplay()`
- [x] 4.5.8. Support keyboard shortcuts: `+`/`-`/`0` for zoom (if not typing)

#### 4.6. Node Sizing
- [x] 4.6.1. Create radius calculation function (same logic as SVG mode)
- [x] 4.6.2. Support inDegree and outDegree sizing (can add toggle later)
- [x] 4.6.3. Use D3 scales for radius calculation

#### 4.7. Cleanup & Utilities
- [x] 4.7.1. Create `showLoading()` and `hideLoading()` functions
- [x] 4.7.2. Create `showMessage()` and `hideMessage()` functions
- [x] 4.7.3. Handle simulation cleanup on graph updates
- [x] 4.7.4. Handle window resize (update canvas size, restart simulation)

### 5. Integration & Testing

- [x] 5.1. Test with small repo (<1000 nodes) - should use SVG mode
- [x] 5.2. Test with large repo (>=1000 nodes) - should use Canvas mode
- [x] 5.3. Verify canvas renders all nodes smoothly
- [x] 5.4. Verify force simulation works correctly
- [x] 5.5. Verify zoom works (mouse wheel, buttons, keyboard)
- [x] 5.6. Verify pan works (drag background)
- [x] 5.7. Verify zoom level display updates correctly
- [x] 5.8. Test refresh button works in canvas mode
- [x] 5.9. Test graph updates (file changes) work in canvas mode
- [x] 5.10. Test window resize handling
- [x] 5.11. Verify performance with 25k+ nodes

---

## Phase 2: Canvas Tooltips & Hover Highlighting

**Goal**: Add tooltip functionality to Canvas mode, matching SVG mode behavior. Show file information on hover with performance optimizations for large repos.

**Performance Strategy:**
- **Hit Testing Frequency**: 10fps (10 checks per second = 100ms throttle)
  - Check which node is under cursor every 100ms
  - Much lighter than 60fps, but still feels responsive
- **Tooltip Delay**: 300ms
  - Wait 300ms after detecting hover before showing tooltip
  - Prevents flickering when mouse moves quickly
  - Good balance between responsiveness and stability
- **Viewport Culling**: Only check nodes in visible viewport
  - Transform viewport bounds from screen space to graph space
  - Only test nodes that are actually visible
  - Reduces 25k node checks to ~100-1000 visible nodes
- **Early Exit**: Stop checking once we find a match
  - As soon as we find a node under cursor, stop iterating
  - Don't check remaining nodes unnecessarily
- **Cache Transformed Coordinates**: 
  - **What it means**: When zoomed/panned, nodes are drawn at transformed positions. Mouse coordinates are in screen space, but we need to check against nodes in graph space.
  - **How it works**: 
    1. Transform mouse coordinates from screen space → graph space using inverse transform
    2. Cache the viewport bounds in graph space (what's visible after zoom/pan)
    3. Only recalculate viewport bounds when zoom/pan changes (not on every mousemove)
    4. Filter nodes to only those within cached viewport bounds before distance checking
  - **Benefit**: Avoids transforming every node position on every check. Only transforms mouse coords once, and filters nodes by cached viewport bounds.
- **Immediate Hide**: Hide tooltip immediately on mouseout (no delay)

**What this adds:**
- Hover highlighting (node stroke increases, brightness increases)
- Tooltip with file information (same as SVG mode: path, language, imports, imported by)
- Smooth performance even with 25k+ nodes

---

## Task Breakdown: Phase 2

### 6. HTML & CSS Updates

- [x] 6.1. Add tooltip div to `canvasGraph.html`: `<div id="tooltip" class="tooltip"></div>`
- [x] 6.2. Add tooltip styles to `canvasStyles.css` (copy from `styles.css` tooltip styles)

### 7. Mouse Event Handling

- [x] 7.1. Add `mousemove` event listener to canvas element
- [x] 7.2. Implement throttling: Check every 100ms (10fps)
  - Use `Date.now()` to track last check time
  - Skip if `now - lastCheckTime < 100`
- [x] 7.3. Add `mouseout` event listener to canvas element
  - Hide tooltip immediately on mouseout
  - Clear hovered node state
  - Clear tooltip timeout

### 8. Viewport Culling & Coordinate Transformation

- [x] 8.1. Create function `getViewportBounds()`:
  - Transform viewport corners from screen space to graph space
  - Use inverse transform: `transform.invert([x, y])`
  - Return bounding box: `{ minX, maxX, minY, maxY }`
- [x] 8.2. Cache viewport bounds:
  - Store in variable: `let cachedViewportBounds = null`
  - Recalculate only when transform changes (in zoom handler)
  - Recalculate on window resize
- [x] 8.3. Create function `isNodeInViewport(node, viewportBounds)`:
  - Check if node position is within viewport bounds
  - Account for node radius (node might be partially visible)
- [x] 8.4. Filter nodes by viewport before hit testing:
  - Use `nodes.filter(node => isNodeInViewport(node, cachedViewportBounds))`
  - Only check visible nodes for hover

### 9. Hit Testing (Distance-Based)

- [x] 9.1. Create function `findNodeUnderCursor(mouseX, mouseY)`:
  - Transform mouse coordinates from screen space to graph space
  - Use `transform.invert([mouseX, mouseY])` to get graph coordinates
  - Iterate through viewport-filtered nodes
  - Calculate distance: `Math.sqrt((mx - nx)² + (my - ny)²)`
  - Check if distance < node radius
  - **Early exit**: Return first matching node (don't check remaining)
- [x] 9.2. Handle edge cases:
  - Return `null` if no node found
  - Handle nodes that haven't been positioned yet (`x === undefined`)

### 10. Hover State Management

- [x] 10.1. Add global variable: `let hoveredNode = null`
- [x] 10.2. Track hovered node changes:
  - Compare new hovered node with previous
  - Only redraw if hovered node changed
- [x] 10.3. Update `drawCanvas()` to highlight hovered node:
  - Draw hovered node with increased stroke width (3px instead of 2px)
  - Draw hovered node with increased brightness (multiply RGB values by 1.2)
  - Draw hovered node after other nodes (so it appears on top)

### 11. Tooltip Display

- [x] 11.1. Create `showTooltip(event, node)` function:
  - Reuse tooltip HTML generation from SVG mode
  - Format: file path, language, imports list (max 10), imported by list (max 10)
  - Calculate tooltip position (viewport-aware, same as SVG mode)
  - Set tooltip HTML content
  - Show tooltip (add `visible` class)
- [x] 11.2. Create `hideTooltip()` function:
  - Hide tooltip (remove `visible` class)
- [x] 11.3. Implement 300ms delay:
  - Use `setTimeout` to delay tooltip display
  - Store timeout ID: `let tooltipTimeout = null`
  - Clear timeout if mouse moves to different node or mouseout
- [x] 11.4. Handle tooltip positioning:
  - Use `event.pageX` and `event.pageY` for mouse position
  - Adjust if tooltip would overflow viewport edges
  - Same logic as SVG mode tooltip positioning

### 12. Integration

- [x] 12.1. Connect mousemove handler to hit testing:
  - Call `findNodeUnderCursor()` with mouse coordinates
  - Update `hoveredNode` if changed
  - Redraw canvas if hovered node changed
  - Start tooltip timeout if new node hovered
- [x] 12.2. Update zoom handler to invalidate viewport cache:
  - Clear `cachedViewportBounds` when transform changes
  - Recalculate on next mousemove
- [x] 12.3. Update window resize handler:
  - Clear `cachedViewportBounds` on resize
  - Recalculate on next mousemove

### 13. Testing

- [x] 13.1. Test tooltip appears after 300ms hover
- [x] 13.2. Test tooltip hides immediately on mouseout
- [x] 13.3. Test tooltip doesn't flicker when moving mouse quickly
- [x] 13.4. Test hover highlighting works (stroke width, brightness)
- [x] 13.5. Test tooltip shows correct file information
- [x] 13.6. Test tooltip positioning (viewport-aware)
- [x] 13.7. Test performance with large repos (25k+ nodes)
- [x] 13.8. Test viewport culling works (only visible nodes checked)
- [x] 13.9. Test early exit works (stops checking after finding match)
- [x] 13.10. Test tooltip works at different zoom levels
- [x] 13.11. Test tooltip works after panning
- [x] 13.12. Test click to open file works
- [x] 13.13. Test node sizing toggle works (inDegree vs outDegree)
- [x] 13.14. Test node sizing toggle performance (should be instant)

---

## Phase 3: Additional Canvas Features

### 14. Click to Open File

- [x] 14.1. Add click event listener to canvas element
- [x] 14.2. Create `handleCanvasClick()` function:
  - Get mouse coordinates relative to canvas
  - Reuse `findNodeUnderCursor()` for hit testing
  - If node found, call `openFile(node.id)`
- [x] 14.3. Create `openFile()` function:
  - Send message to VS Code: `{ type: 'open-file', filePath: filePath }`
  - Same behavior as SVG mode

### 15. Node Sizing Toggle

- [x] 15.1. Add size toggle checkbox to Canvas HTML (in panel.ts)
- [x] 15.2. Add toggle label styles to canvasStyles.css
- [x] 15.3. Initialize size toggle in canvasGraph.js:
  - Get checkbox element
  - Initialize `sizeByDegree` from checkbox state
  - Add change event listener
- [x] 15.4. Update canvas on toggle:
  - Change `sizeByDegree` variable
  - Call `drawCanvas()` to redraw with new sizes
- [x] 15.5. Verify performance:
  - Toggle should be instant (just boolean change + redraw)
  - No additional calculations needed (scales already exist)
  - Redraw happens on next frame (same as simulation tick)

---

## Phase 4: Advanced Search Features

**Goal**: Add folder-based and node-based search for onboarding and codebase exploration.

### 16. Folder-Based Search (Canvas Mode)

**Goal**: Search by folder path, highlight all files in that folder (glow, bigger), dim others.

- [x] 16.1. Add search input to Canvas HTML (in panel.ts):
  - Place in controls area
  - Placeholder: "Search by folder path..."
  - Clear button (×)
- [x] 16.2. Add search input styles to canvasStyles.css
- [x] 16.3. Implement folder search logic:
  - Filter nodes where `node.relativePath.startsWith(searchTerm)`
  - Store matching nodes in Set: `let folderSearchMatches = new Set()`
  - Case-insensitive matching
- [x] 16.4. Update `drawCanvas()` for folder search highlighting:
  - Matching nodes: 1.5x larger radius, glow effect (brightness 1.3x), full opacity
  - Other nodes: 0.5x radius, opacity 0.3
  - Draw matching nodes last (on top)
- [x] 16.5. Add search input event handler:
  - Debounce input (300ms)
  - Update `folderSearchMatches` Set
  - Redraw canvas
- [x] 16.6. Add clear button functionality:
  - Clear search input
  - Clear `folderSearchMatches` Set
  - Redraw canvas

### 17. Node-Based Search with Pan-to-Node (Canvas Mode)

**Goal**: Search by node name/path, highlight matching node and connected nodes, pan to node location.

- [x] 17.1. Add node search input to Canvas HTML (in panel.ts):
  - Place in controls area (separate from folder search or combined)
  - Placeholder: "Search by file name..."
  - Clear button (×)
- [x] 17.2. Add node search input styles to canvasStyles.css
- [x] 17.3. Implement node search logic:
  - Find nodes matching search term (case-insensitive):
    - Match by filename: `node.label.includes(searchTerm)`
    - Match by path: `node.relativePath.includes(searchTerm)`
  - Store matching nodes: `let nodeSearchMatches = new Set()`
- [x] 17.4. Find connected nodes:
  - For each matching node, traverse graph:
    - Find outgoing edges (dependencies): `links.filter(l => l.source === node)`
    - Find incoming edges (imported by): `links.filter(l => l.target === node)`
    - Store connected nodes: `let connectedNodes = new Set()`
  - Optionally limit depth (1-2 levels for performance)
- [x] 17.5. Update `drawCanvas()` for node search highlighting:
  - Matching nodes: Blue highlight (#4a9eff), 1.8x larger, full opacity
  - Connected nodes: Orange highlight (#ffaa00), 1.3x larger, full opacity
  - Other nodes: Dimmed (opacity 0.2)
  - Draw in order: other nodes → connected nodes → matching nodes (on top)
- [x] 17.6. Implement pan-to-node functionality:
  - When node is found, get its position: `node.x, node.y`
  - Transform node position to screen coordinates:
    - Apply current transform: `transform.apply([node.x, node.y])`
  - Calculate pan offset to center node:
    - Target screen position: `[width/2, height/2]`
    - Required translation: `[width/2 - screenX, height/2 - screenY]`
  - Create new transform with pan offset:
    - `d3.zoomIdentity.translate(x, y).scale(currentZoom)`
  - Apply transform smoothly (optional transition)
  - Optionally zoom in slightly (1.5x) for better visibility
- [x] 17.7. Add search input event handler:
  - Debounce input (300ms)
  - Update `nodeSearchMatches` and `connectedNodes` Sets
  - If match found, pan to first matching node
  - Redraw canvas
- [x] 17.8. Add clear button functionality:
  - Clear search input
  - Clear `nodeSearchMatches` and `connectedNodes` Sets
  - Reset zoom/pan (optional, or keep current view)
  - Redraw canvas
- [x] 17.9. Handle multiple matches:
  - If multiple nodes match, pan to first one
  - Show match count: "3 matches found"
  - Optionally add "Next" button to cycle through matches

---

## Phase 5: Navigation Features

### 19. Nodes Traveled Tracking

**Goal**: Track nodes clicked/opened by user, maintain unique stack (latest on top), display counter and history.

- [x] 19.1. Add nodes traveled tracking state:
  - `let nodesTraveled = []` - Array to store traveled nodes (latest first)
  - Each entry: `{ nodeId: string, label: string, relativePath: string, timestamp: number }`
  - Use Set to track unique node IDs for deduplication
- [x] 19.2. Update `handleCanvasClick()` to track node clicks:
  - When node is clicked and file is opened, add to `nodesTraveled` array
  - If node already exists in stack, remove old entry first (maintain uniqueness)
  - Add new entry to beginning of array (latest on top)
  - Update counter display
- [x] 19.3. Add UI for nodes traveled counter:
  - Add to controls area (below search bar)
  - Display: "Nodes traveled: X" (where X is count)
  - Style consistent with other controls
- [x] 19.4. Add "View nodes traveled" button:
  - Place below counter
  - Opens/closes slideout panel
  - Toggle functionality
- [x] 19.5. Create slideout panel:
  - Position: Right side of screen (or left, configurable)
  - Width: ~300px
  - Background: Dark overlay with semi-transparent panel
  - Animation: Slide in/out from side
  - Close button (X) in top-right corner
- [x] 19.6. Display traveled nodes in slideout:
  - List nodes in order (latest on top)
  - Each entry shows: filename (label) and relative path
  - Clickable: Clicking entry pans to that node (if still in graph)
  - Optional: Show timestamp or "just now" / "2 min ago"
  - Empty state: "No nodes traveled yet"
- [x] 19.7. Add slideout styles to canvasStyles.css:
  - Panel container styles
  - List item styles
  - Close button styles
  - Animation/transition styles
- [x] 19.8. Handle slideout interactions:
  - Click outside panel to close (optional)
  - ESC key to close
  - Click node in list to pan to it (if node exists)

### 20. Compass Feature

**Goal**: Provide visual orientation indicator showing direction to graph center (same location as reset button).

**Reference Point**: Graph center at `(width/2, height/2)` in graph space - this is where the center force is and where reset takes the user. Compass and reset should always point to the same location.

- [x] 20.1. Calculate graph center reference point:
  - Graph center: `(width/2, height/2)` in graph space
  - This is the same location reset button centers on
  - Calculate once when graph loads (or use constants)
- [x] 20.2. Add compass UI element:
  - Position: Top-left or top-right corner of canvas
  - Simple arrow indicator pointing in direction of graph center
  - Style: Small, unobtrusive, consistent with other controls
- [x] 20.3. Calculate compass direction from current viewport:
  - Get current viewport center in graph space: `transform.invert([width/2, height/2])`
  - Calculate vector from viewport center to graph center
  - Calculate angle: `Math.atan2(dy, dx)` where dy = graphCenterY - viewportCenterY, dx = graphCenterX - viewportCenterX
- [x] 20.4. Render compass arrow:
  - Draw arrow pointing in calculated direction
  - Use canvas or SVG (simple arrow shape)
  - Update arrow rotation based on calculated angle
- [x] 20.5. Update compass on zoom/pan stop:
  - Only update when user stops panning/zooming (not during continuous movement)
  - Use debounce or check for end of zoom/pan events
  - Recalculate direction and redraw arrow
- [x] 20.6. Handle edge cases:
  - When viewport center is at graph center: Hide compass or show special indicator
  - When very close to center: Optional threshold to hide compass

### 18. Testing (Canvas Mode)

- [x] 18.1. Test folder search with valid folder path (removed - feature removed)
- [x] 18.2. Test folder search with partial folder path (removed - feature removed)
- [x] 18.3. Test folder search with no matches (removed - feature removed)
- [x] 18.4. Test folder search clear button (removed - feature removed)
- [x] 18.5. Test node search by filename
- [x] 18.6. Test node search by path
- [x] 18.7. Test node search pan-to-node (centers on screen)
- [x] 18.8. Test node search highlights connected nodes
- [x] 18.9. Test node search with multiple matches
- [x] 18.10. Test node search clear button
- [x] 18.11. Test performance with large repos (25k+ nodes)
- [x] 18.12. Test both searches work together (or mutually exclusive) (removed - folder search removed)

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

