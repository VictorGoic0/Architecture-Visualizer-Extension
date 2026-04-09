# Canvas Mode: Node Position Finding Explained

## Overview

This document explains how we find node positions and handle interactions in Canvas mode, and how it fundamentally differs from SVG/DOM-based approaches.

---

## The Core Difference

### SVG Mode (DOM-based)
- **Each node is a real DOM element** (`<circle>`)
- Browser handles hit detection automatically
- Native mouse events (click, hover) work out of the box
- No manual coordinate math required

### Canvas Mode (Pixel-based)
- **Nodes are just pixels drawn on a canvas**
- No DOM elements = no automatic hit detection
- We must manually calculate which node is under the cursor
- Requires coordinate transformation and distance calculations

---

## SVG Mode: How It Works

In SVG mode (`media/graph.js`), D3.js creates actual DOM elements:

```javascript
// Each node becomes a <circle> element in the DOM
nodeElements = nodeGroup.selectAll('circle')
    .data(nodes)
    .enter()
    .append('circle')
    .on('click', function(event, d) {
        openFile(d.id);  // Browser knows which element was clicked
    })
    .on('mouseover', function(event, d) {
        showTooltip(event, d);  // Browser knows which element is hovered
    });
```

**Key Points:**
- Browser's event system handles everything
- When you click, the browser knows which `<circle>` element received the click
- No coordinate math needed - the DOM handles it
- Works great for <1000 nodes, but performance degrades with many DOM elements

---

## Canvas Mode: How It Works

In Canvas mode (`media/canvasGraph.js`), we draw pixels, not DOM elements. We must manually implement hit detection.

### Step 1: Transform Mouse Coordinates

Mouse coordinates come in **screen space** (pixels on the canvas), but nodes are positioned in **graph space** (the coordinate system of the force simulation). We need to transform:

```javascript
function findNodeUnderCursor(mouseX, mouseY) {
    // Transform from screen space to graph space
    const graphCoords = transform.invert([mouseX, mouseY]);
    const graphX = graphCoords[0];
    const graphY = graphCoords[1];
    // ...
}
```

**Why?** Because we can zoom and pan:
- At 2x zoom, 1 pixel on screen = 0.5 units in graph space
- After panning right 100px, a node at graph position (50, 50) appears at screen position (150, 50)
- `transform.invert()` converts screen coordinates back to graph coordinates

### Step 2: Viewport Culling

We only check nodes that are actually visible on screen:

```javascript
// Get viewport bounds in graph space
const viewportBounds = getViewportBounds();  // { minX, maxX, minY, maxY }

// Filter to only visible nodes
const visibleNodes = nodes.filter(node => 
    isNodeInViewport(node, viewportBounds)
);
```

**Why?** Performance optimization:
- With 25,000 nodes, checking all of them every mousemove would be slow
- Most nodes are off-screen, so we skip them
- Reduces checks from 25k to ~100-1000 visible nodes

### Step 3: Distance-Based Hit Testing

For each visible node, calculate distance from mouse to node center:

```javascript
for (const node of visibleNodes) {
    const radius = getNodeRadius(node, sizeByDegree);
    const dx = graphX - node.x;
    const dy = graphY - node.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    // If distance is less than radius, we hit the node
    if (distance < radius) {
        return node;  // Found it!
    }
}
```

**How it works:**
- Calculate distance from mouse position to node center using Pythagorean theorem
- If distance < node radius, the mouse is inside the circle
- Return the first matching node (early exit for performance)

### Step 4: Early Exit

Once we find a match, we stop checking:

```javascript
if (distance < radius) {
    return node;  // Stop here, don't check remaining nodes
}
```

**Why?** Performance - no need to check other nodes once we found the one under the cursor.

---

## Performance Optimizations

### 1. Viewport Culling
- **Problem**: 25,000 nodes to check
- **Solution**: Only check nodes in visible viewport
- **Result**: Reduces checks from 25k to ~100-1000

### 2. Cached Viewport Bounds
- **Problem**: Calculating viewport bounds requires 4 coordinate transforms
- **Solution**: Cache the bounds, recalculate only on zoom/pan/resize
- **Result**: Avoids redundant calculations

### 3. Throttled Hit Testing
- **Problem**: `mousemove` fires many times per second
- **Solution**: Only check every 100ms (10fps)
- **Result**: Reduces CPU usage while maintaining responsiveness

### 4. Early Exit
- **Problem**: Might check many nodes before finding the right one
- **Solution**: Stop checking once we find a match
- **Result**: Average case is much faster than worst case

---

## Coordinate Systems

### Screen Space
- **Origin**: Top-left corner of canvas (0, 0)
- **Units**: Pixels
- **Range**: 0 to `width` (X), 0 to `height` (Y)
- **Example**: Mouse at (500, 300) = 500px from left, 300px from top

### Graph Space
- **Origin**: Center of force simulation (typically `width/2, height/2`)
- **Units**: Force simulation units (can be any scale)
- **Range**: Unbounded (nodes can be anywhere)
- **Example**: Node at (100, 50) = 100 units right, 50 units down from graph center

### Transform
The `transform` object (from D3.js zoom behavior) contains:
- `x, y`: Translation (pan offset)
- `k`: Scale (zoom level)

**Transform operations:**
- `transform.apply([x, y])`: Convert graph space → screen space
- `transform.invert([x, y])`: Convert screen space → graph space

---

## Complete Flow Example

1. **User moves mouse** → `handleMouseMove(event)` fires
2. **Get mouse position**: `mouseX = 500, mouseY = 300` (screen space)
3. **Transform to graph space**: `transform.invert([500, 300])` → `graphX = 250, graphY = 150`
4. **Get viewport bounds**: Only check nodes between `minX/maxX` and `minY/maxY`
5. **Filter visible nodes**: From 25k nodes, maybe 500 are visible
6. **Check each visible node**:
   - Node at (240, 145) with radius 10
   - Distance = √((250-240)² + (150-145)²) = √(100 + 25) = 11.18
   - 11.18 > 10, so not a hit
   - Continue...
7. **Found match**: Node at (248, 152) with radius 10
   - Distance = √((250-248)² + (150-152)²) = √(4 + 4) = 2.83
   - 2.83 < 10, so **HIT!**
8. **Return node** and stop checking

---

## Why Canvas for Large Repos?

### SVG Mode Limitations
- **DOM overhead**: Each node = 1 DOM element
- **Memory**: 25k DOM elements use significant memory
- **Rendering**: Browser must manage 25k elements in layout engine
- **Performance**: Interactions become laggy with many elements

### Canvas Mode Advantages
- **Single element**: Just one `<canvas>` element
- **Memory efficient**: Only stores node data, not DOM structure
- **Fast rendering**: Direct pixel manipulation
- **Scalable**: Can handle 100k+ nodes smoothly

### Trade-off
- **Complexity**: Must implement hit detection manually
- **No CSS**: Can't style nodes with CSS (must draw everything)
- **No accessibility**: No built-in screen reader support

---

## Code Locations

### Canvas Mode Hit Testing
- **File**: `media/canvasGraph.js`
- **Function**: `findNodeUnderCursor(mouseX, mouseY)` (line ~533)
- **Helper**: `getViewportBounds()` (line ~491)
- **Helper**: `isNodeInViewport(node, bounds)` (line ~515)

### SVG Mode (for comparison)
- **File**: `media/graph.js`
- **Event handlers**: Directly on D3.js circle elements (line ~248)

---

## Summary

**SVG Mode**: Browser does the work
- DOM elements = automatic hit detection
- Simple, but doesn't scale to 25k+ nodes

**Canvas Mode**: We do the work
- Manual coordinate transformation
- Distance calculations
- Viewport culling for performance
- More complex, but handles 25k+ nodes smoothly

The key insight: **Canvas gives us performance at the cost of complexity**. We trade automatic browser hit detection for manual but optimized hit testing that scales to massive graphs.

