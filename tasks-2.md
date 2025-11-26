# Architecture Visualizer - Demo Enhancement Tasks

## Task 1: Node Sizing Toggle (20 min) ✅ COMPLETE
**Goal**: Add toggle to switch between inDegree-based sizing and outDegree-based sizing

### Implementation Steps
1. **Add toggle UI** (`media/graph.html`)
   - Add checkbox/toggle button in controls area (near refresh button)
   - Label: "Size by Dependencies" or "Dynamic Sizing"
   - Default: checked (current behavior - size by inDegree)

2. **Update graph rendering** (`media/graph.js`)
   - Add state variable: `let sizeByDegree = true;`
   - Create function `getNodeRadius(node, sizeByDegree)`:
     - If `sizeByDegree`: return `4 + (node.inDegree * 2)` (current logic, max 20px)
     - If not: return fixed size (e.g., 8px)
   - Update node radius calculation in `renderGraph()` to use this function
   - Add event listener to toggle that updates `sizeByDegree` and re-renders nodes

3. **Visual feedback**
   - Update node radius on toggle change
   - Maintain node positions (don't restart simulation)
   - Smooth transition if possible

### Files to Modify
- `media/graph.html` - Add toggle control
- `media/graph.js` - Add sizing logic and toggle handler
- `media/styles.css` - Style toggle control

### Acceptance Criteria
- ✅ Toggle switches between inDegree (imported by) and outDegree (dependencies) node sizing
- ✅ Nodes update size immediately when toggled
- ✅ Toggle state persists during graph updates
- ✅ UI is intuitive and clearly labeled
- ✅ Toggle is OFF by default (sizes by inDegree)
- ✅ Smooth transitions when toggling

---

## Task 2: Circular Dependency Highlighting (20 min)
**Goal**: Detect and visually highlight circular dependencies in the graph

### Implementation Steps
1. **Detect cycles** (`media/graph.js`)
   - Add function `detectCircularDependencies(nodes, links)`:
     - Use DFS to find strongly connected components (SCCs)
     - For each SCC with size > 1, mark all nodes and edges as part of a cycle
     - **IMPORTANT**: Run detection asynchronously (non-blocking) - use async/await with setTimeout chunks
     - **IMPORTANT**: Render graph first, then update with cycle highlighting when detection completes
   - Store cycle information: `let cycleNodes = new Set()`, `let cycleLinks = new Set()`

2. **Visual highlighting**
   - Add CSS class for cycle nodes: `.node.cycle { stroke: #ff4444; stroke-width: 3px; }`
   - Add CSS class for cycle edges: `.link.cycle { stroke: #ff4444; stroke-width: 2px; }`
   - Apply classes during rendering:
     - Nodes: add `cycle` class if node.id in cycleNodes
     - Links: add `cycle` class if link is in cycleLinks
   - **IMPORTANT**: Use Option B - only highlight edges that are part of the actual cycle path (not all edges between cycle nodes)

3. **Algorithm** (DFS-based cycle detection)
   ```javascript
   async function detectCycles(nodes, links) {
     // Build adjacency list
     // Run DFS to find cycles (with async chunks to not block)
     // Track actual cycle paths, not just cycle nodes
     // Return Set of node IDs and Set of link identifiers (source->target) in cycles
   }
   ```

### Files to Modify
- `media/graph.js` - Add cycle detection and highlighting
- `media/styles.css` - Add cycle styling

### Acceptance Criteria
- ✅ Circular dependencies are detected correctly
- ✅ Cycle nodes have red border/stroke
- ✅ Cycle edges are highlighted in red
- ✅ Works with multiple independent cycles
- ✅ Performance is acceptable (cycles detected in <100ms)

---

## Task 3: Search/Highlight (25 min) ✅ COMPLETE
**Goal**: Add search input to find and highlight nodes matching search term

### Implementation Steps
1. **Add search UI** (`media/graph.html`)
   - Add search input in controls area
   - Placeholder: "Search files..."
   - Add clear button (X icon)

2. **Search functionality** (`media/graph.js`)
   - Add state: `let searchTerm = '';`
   - Add function `filterNodes(searchTerm)`:
     - Match against: node.label, node.relativePath, node.id
     - Case-insensitive matching
     - Support partial matches
   - Add function `highlightMatches(matchingNodes)`:
     - Matching nodes: full opacity, highlight color
     - Non-matching nodes: reduced opacity (0.3)
     - Non-matching links: reduced opacity (0.2) if either endpoint doesn't match

3. **Event handling**
   - Add input event listener (debounced, 300ms)
   - Update highlights on search term change
   - Clear highlights when search is empty
   - Add keyboard shortcut: `Ctrl/Cmd + F` to focus search

4. **Visual feedback**
   - Highlight matching nodes with yellow/orange border
   - Dim non-matching elements
   - Show match count: "X matches" near search input

### Files to Modify
- `media/graph.html` - Add search input
- `media/graph.js` - Add search and highlight logic
- `media/styles.css` - Style search input and highlight states

### Acceptance Criteria
- ✅ Search input is visible and accessible
- ✅ Real-time highlighting as user types (debounced 300ms)
- ✅ Case-insensitive partial matching
- ✅ Non-matching nodes/links are dimmed
- ✅ Matching nodes and connected nodes/edges stay at regular opacity
- ✅ Clear button resets search
- ✅ Keyboard shortcut works (Ctrl/Cmd + F)
- ✅ Match count is displayed

---

## Task 4: Polish Tooltip (15 min)
**Goal**: Show actual list of imports in tooltip, not just counts

### Implementation Steps
1. **Update graph data structure** (`src/graph/graphBuilder.ts`)
   - Add `imports: string[]` field to `GraphNode` interface
   - Store resolved import paths (relative paths) in each node
   - Update `buildGraph()` to track imports for each node

2. **Update tooltip content** (`media/graph.js`)
   - Modify tooltip HTML to show:
     - File path (current)
     - Language (current)
     - "Imports:" section with list of imported files (new)
     - "Imported by:" section with list of files that import this (new)
   - Format: Bulleted list, max 10 items with "and X more..." if needed
   - Use relative paths for readability

3. **Tooltip styling** (`media/styles.css`)
   - Ensure tooltip is wide enough for file lists
   - Add max-height and scroll if needed
   - Style list items appropriately

### Files to Modify
- `src/graph/graphBuilder.ts` - Add imports tracking to nodes
- `media/graph.js` - Update tooltip content generation
- `media/styles.css` - Style enhanced tooltip

### Acceptance Criteria
- ✅ Tooltip shows actual file names, not just counts
- ✅ Lists are readable and properly formatted
- ✅ Truncates long lists with "and X more..."
- ✅ Tooltip doesn't overflow viewport
- ✅ Performance is maintained (no lag on hover)

---

## Task 5: Zoom Level Indicator with Keyboard Shortcuts (20 min)
**Goal**: Display current zoom level and add keyboard shortcuts for zoom in/out

### Implementation Steps
1. **Add zoom indicator UI** (`media/graph.html`)
   - Add zoom level display in controls area
   - Format: "Zoom: 100%" or "1.0x"
   - Position: Near refresh button or bottom-right corner

2. **Track zoom level** (`media/graph.js`)
   - Add state: `let currentZoom = 1.0;`
   - Update `currentZoom` in zoom event handler
   - Create function `updateZoomDisplay(zoom)`:
     - Update indicator text: `${Math.round(zoom * 100)}%` or `${zoom.toFixed(1)}x`
     - Format nicely (e.g., "100%" not "100.0%")

3. **Keyboard shortcuts**
   - Add keyboard event listeners:
     - `+` or `=` key: Zoom in (multiply by 1.2)
     - `-` key: Zoom out (divide by 1.2)
     - `0` key: Reset zoom to 1.0
   - Ensure shortcuts work when webview has focus
   - Prevent default browser behavior for these keys

4. **Zoom implementation**
   - Use D3 zoom behavior: `d3.zoom().scaleExtent([0.1, 4])`
   - Update zoom transform programmatically on keyboard press
   - Smooth zoom animation (optional, nice-to-have)
   - Update `currentZoom` state on all zoom events (mouse wheel, keyboard, programmatic)

5. **Visual feedback**
   - Indicator updates in real-time
   - Show brief highlight/animation when zoom changes via keyboard
   - Ensure indicator is always visible

### Files to Modify
- `media/graph.html` - Add zoom indicator element
- `media/graph.js` - Add zoom tracking and keyboard handlers
- `media/styles.css` - Style zoom indicator

### Acceptance Criteria
- ✅ Zoom level is displayed and updates in real-time
- ✅ `+`/`=` key zooms in
- ✅ `-` key zooms out
- ✅ `0` key resets zoom
- ✅ Indicator shows percentage or multiplier format
- ✅ Keyboard shortcuts work when webview is focused
- ✅ Zoom limits are respected (0.1x to 4x)

---

## Summary

**Total Estimated Time**: ~100 minutes (1 hour 40 minutes)

**Priority Order** (for demo impact):
1. Search/highlight (25 min) - High UX impact
2. Circular dependency highlighting (20 min) - Shows technical depth
3. Node sizing toggle (20 min) - Domain knowledge
4. Zoom level indicator (20 min) - Polish and usability
5. Polish tooltip (15 min) - Quick win for polish

**Files That Will Be Modified**:
- `media/graph.html` - UI controls (toggle, search, zoom indicator)
- `media/graph.js` - Core functionality (all 5 tasks)
- `media/styles.css` - Styling updates
- `src/graph/graphBuilder.ts` - Data structure update (tooltip task)

