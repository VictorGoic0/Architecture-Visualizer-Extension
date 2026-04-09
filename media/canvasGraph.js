// Task 4.1.1: VS Code API for sending messages back to extension
const vscode = acquireVsCodeApi();

// Task 4.1.4: Global variables for the graph
let canvas, context, simulation, width, height;
let nodes = [], links = [];
let inDegreeScale = null; // Scale for sizing by inDegree (imported by)
let outDegreeScale = null; // Scale for sizing by outDegree (dependencies)
let currentZoom = 1.0; // Current zoom level
let zoomBehavior = null; // D3 zoom behavior
let transform = d3.zoomIdentity; // Current zoom/pan transform
let sizeByDegree = false; // Node sizing mode (false = inDegree, true = outDegree)

// Task 10.1: Hover state management
let hoveredNode = null; // Currently hovered node
let cachedViewportBounds = null; // Task 8.2: Cached viewport bounds in graph space
let tooltipTimeout = null; // Task 11.3: Timeout for tooltip delay
let lastCheckTime = 0; // Task 7.2: For throttling mousemove
let currentMouseX = 0; // Current mouse X position (for tooltip)
let currentMouseY = 0; // Current mouse Y position (for tooltip)
const CHECK_INTERVAL = 100; // Task 7.2: 10fps = 100ms
const TOOLTIP_DELAY = 300; // Task 11.3: 300ms delay before showing tooltip

// Phase 4: Advanced Search Features
let nodeSearchMatches = new Set(); // Nodes matching node search
let connectedNodes = new Set(); // Nodes connected to search matches
let nodeSearchTerm = ''; // Current node search term
let nodeSearchTimeout = null; // Debounce timeout for node search

// Phase 5: Compass Feature
let compassUpdateTimeout = null; // Debounce timeout for compass updates
const COMPASS_UPDATE_DELAY = 150; // Update compass 150ms after zoom/pan stops
const COMPASS_THRESHOLD = 50; // Hide compass if within 50px of center (in graph space)

// Phase 5: Nodes Traveled Tracking
let nodesTraveled = []; // Array to store traveled nodes (latest first)
let nodesTraveledSet = new Set(); // Set to track unique node IDs for deduplication

// Task 4.1.2: Get canvas element and 2D context
canvas = document.getElementById('graphCanvas');
if (!canvas) {
	console.error('Canvas element not found');
} else {
	context = canvas.getContext('2d');
}

// Task 4.1.3: Set canvas dimensions to window size
function updateCanvasSize() {
	width = window.innerWidth;
	height = window.innerHeight;
	if (canvas) {
		canvas.width = width;
		canvas.height = height;
	}
}
updateCanvasSize();

// Task 4.1.5: Set up window resize handler to update canvas size
window.addEventListener('resize', () => {
	updateCanvasSize();
	if (simulation) {
		simulation.force('center', d3.forceCenter(width / 2, height / 2));
		simulation.alpha(0.3).restart();
	}
	// Task 12.3: Clear viewport cache on resize
	cachedViewportBounds = null;
	// Phase 5: Update compass on resize
	updateCompass();
});

// Task 4.2.1: Listen for graph-update messages
// Task 4.2.2: Listen for show-message messages
window.addEventListener('message', event => {
	const message = event.data;
	
	switch (message.type) {
		case 'graph-update':
			hideLoading();
			hideMessage();
			// Task 4.2.3: Call renderCanvasGraph() on graph-update
			renderCanvasGraph(message.data);
			break;
		case 'show-message':
			hideLoading();
			showMessage(message.message);
			break;
	}
});

// Task 4.2.4: Handle refresh button click
const refreshBtn = document.getElementById('refresh-btn');
if (refreshBtn) {
	refreshBtn.addEventListener('click', () => {
		showLoading();
		vscode.postMessage({ type: 'refresh' });
	});
}

// Initialize size toggle
const sizeToggle = document.getElementById('size-toggle');
if (sizeToggle) {
	// Initialize state from checkbox (default: unchecked = false = inDegree)
	sizeByDegree = sizeToggle.checked;
	
	sizeToggle.addEventListener('change', (e) => {
		sizeByDegree = e.target.checked;
		// Redraw canvas with new node sizes
		drawCanvas();
	});
}

// Initialize node search
const nodeSearchInput = document.getElementById('node-search-input');
const nodeSearchClear = document.getElementById('node-search-clear');
const nodeSearchCount = document.getElementById('node-search-count');

// Phase 5: Initialize nodes traveled UI
const nodesTraveledCounter = document.getElementById('nodes-traveled-counter');
const viewNodesTraveledBtn = document.getElementById('view-nodes-traveled-btn');
const nodesTraveledSlideout = document.getElementById('nodes-traveled-slideout');
const nodesTraveledList = document.getElementById('nodes-traveled-list');
const slideoutClose = document.getElementById('slideout-close');

if (nodeSearchInput) {
	nodeSearchInput.addEventListener('input', (e) => {
		clearTimeout(nodeSearchTimeout);
		nodeSearchTimeout = setTimeout(() => {
			nodeSearchTerm = e.target.value.trim().toLowerCase();
			performNodeSearch();
		}, 300);
	});
	
	if (nodeSearchClear) {
		nodeSearchClear.addEventListener('click', () => {
			nodeSearchInput.value = '';
			nodeSearchTerm = '';
			performNodeSearch();
			nodeSearchInput.focus();
		});
	}
}

// Phase 5: Initialize nodes traveled button
if (viewNodesTraveledBtn) {
	viewNodesTraveledBtn.addEventListener('click', () => {
		toggleNodesTraveledSlideout();
	});
}

if (slideoutClose) {
	slideoutClose.addEventListener('click', () => {
		closeNodesTraveledSlideout();
	});
}

// Phase 5: Close slideout on ESC key
document.addEventListener('keydown', (e) => {
	if (e.key === 'Escape' && nodesTraveledSlideout && nodesTraveledSlideout.classList.contains('open')) {
		closeNodesTraveledSlideout();
	}
});

// Initialize zoom controls
const zoomInBtn = document.getElementById('zoom-in');
const zoomOutBtn = document.getElementById('zoom-out');
const zoomResetBtn = document.getElementById('zoom-reset');
const zoomLevelDisplay = document.getElementById('zoom-level');

if (zoomInBtn && zoomOutBtn && zoomResetBtn && zoomLevelDisplay) {
	// Task 4.5.4: Implement zoom in button
	zoomInBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		zoomIn();
	});
	
	// Task 4.5.5: Implement zoom out button
	zoomOutBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		zoomOut();
	});
	
	// Task 4.5.6: Implement zoom reset button
	zoomResetBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		resetZoom();
	});
}

// Task 4.5.8: Support keyboard shortcuts for zoom
document.addEventListener('keydown', (e) => {
	if (e.key === '+' || e.key === '=') {
		e.preventDefault();
		zoomIn();
	} else if (e.key === '-') {
		e.preventDefault();
		zoomOut();
	} else if (e.key === '0') {
		e.preventDefault();
		resetZoom();
	}
});

/**
 * Task 4.3.1: Create renderCanvasGraph(graphData) function
 * @param {Object} graphData - The dependency graph data
 */
function renderCanvasGraph(graphData) {
	// Task 4.3.2: Handle empty graph case (show message)
	if (!graphData.nodes || graphData.nodes.length === 0) {
		showMessage('No JavaScript/TypeScript files found in workspace');
		return;
	}
	
	// Handle no dependencies (show message but still render nodes)
	if (graphData.edges.length === 0 && graphData.nodes.length > 0) {
		setTimeout(() => hideMessage(), 3000);
	}
	
	// Task 4.7.3: Handle simulation cleanup on graph updates
	if (simulation) {
		simulation.stop();
	}
	
	// Task 4.3.3: Prepare nodes and links data (same structure as SVG mode)
	nodes = graphData.nodes.map(d => ({ ...d }));
	
	// Create node map for linking
	const nodeMap = new Map(nodes.map(n => [n.id, n]));
	
	// Convert edges to links with node references
	links = graphData.edges.map(d => ({
		source: nodeMap.get(d.source),
		target: nodeMap.get(d.target)
	})).filter(d => d.source && d.target);
	
	// Task 4.6.3: Use D3 scales for radius calculation
	// Create and cache node radius scales for both inDegree and outDegree
	const maxInDegree = d3.max(nodes, d => d.inDegree) || 1;
	const maxOutDegree = d3.max(nodes, d => d.outDegree) || 1;
	
	inDegreeScale = d3.scaleSqrt()
		.domain([0, maxInDegree])
		.range([4, 20]);
	
	outDegreeScale = d3.scaleSqrt()
		.domain([0, maxOutDegree])
		.range([4, 20]);
	
	// Task 4.3.4: Create D3 force simulation with same forces
	simulation = d3.forceSimulation(nodes)
		.force('link', d3.forceLink(links).id(d => d.id).distance(100))
		.force('charge', d3.forceManyBody().strength(-300))
		.force('center', d3.forceCenter(width / 2, height / 2))
		.force('collision', d3.forceCollide().radius(20))
		// Task 4.3.5: Set up simulation.on('tick', drawCanvas) handler
		.on('tick', drawCanvas);
	
	// Task 4.3.6: Store simulation reference for cleanup (already stored in global)
	
	// Task 4.5.1: Create D3 zoom behavior
	zoomBehavior = d3.zoom()
		.scaleExtent([0.1, 4])
		.on('zoom', (event) => {
			// Task 4.5.3: Handle zoom event
			transform = event.transform;
			currentZoom = event.transform.k;
			updateZoomDisplay();
			// Task 12.2: Invalidate viewport cache when transform changes
			cachedViewportBounds = null;
			// Phase 5: Schedule compass update (debounced)
			scheduleCompassUpdate();
			// Redraw canvas (will be triggered by simulation tick)
			drawCanvas();
		})
		.on('end', () => {
			// Phase 5: Update compass when zoom/pan ends
			updateCompass();
		})
		.on('end', () => {
			// Phase 5: Update compass when zoom/pan ends
			updateCompass();
		});
	
	// Task 4.5.2: Attach zoom to canvas element
	if (canvas) {
		d3.select(canvas).call(zoomBehavior);
	}
	
	// Initialize zoom display
	currentZoom = 1.0;
	transform = d3.zoomIdentity;
	updateZoomDisplay();
	
	// Phase 5: Initialize compass
	updateCompass();
	
	// Task 7.1: Add mousemove event listener to canvas element
	if (canvas) {
		canvas.addEventListener('mousemove', handleMouseMove);
		// Task 7.3: Add mouseout event listener
		canvas.addEventListener('mouseout', handleMouseOut);
		// Add click event listener for opening files
		canvas.addEventListener('click', handleCanvasClick);
	}
}

/**
 * Task 4.4.1: Create drawCanvas() function called on simulation tick
 */
function drawCanvas() {
	if (!context || !canvas) return;
	
	// Task 4.4.2: Clear canvas
	context.clearRect(0, 0, width, height);
	
	// Task 4.4.3: Apply zoom/pan transform
	context.save();
	context.translate(transform.x, transform.y);
	context.scale(transform.k, transform.k);
	
	// Task 4.4.4: Draw edges
	// Phase 4: Hide edges not connected to search matches when search is active
	const hasActiveSearch = nodeSearchMatches.size > 0;
	
	links.forEach(link => {
		const source = typeof link.source === 'object' ? link.source : nodes.find(n => n.id === link.source);
		const target = typeof link.target === 'object' ? link.target : nodes.find(n => n.id === link.target);
		
		if (source && target && source.x !== undefined && target.x !== undefined) {
			// Hide edges completely if search is active and neither endpoint is highlighted
			if (hasActiveSearch) {
				const sourceHighlighted = nodeSearchMatches.has(source) || connectedNodes.has(source);
				const targetHighlighted = nodeSearchMatches.has(target) || connectedNodes.has(target);
				
				// Skip drawing this edge if neither endpoint is highlighted
				if (!sourceHighlighted && !targetHighlighted) {
					return; // Don't draw this edge at all
				}
			}
			
			// Draw the edge (only if we reach here)
			context.globalAlpha = 0.6; // Normal opacity
			context.strokeStyle = '#666';
			context.lineWidth = 1.5;
			context.beginPath();
			context.moveTo(source.x, source.y);
			context.lineTo(target.x, target.y);
			context.stroke();
		}
	});
	
	// Task 4.4.5: Draw nodes
	// Phase 4: Draw nodes in layers for search highlighting
	// Track which nodes have been drawn to avoid duplicates
	const drawnNodes = new Set();
	
	// Layer 1: Other nodes (dimmed if search active)
	nodes.forEach(node => {
		if (node === hoveredNode) return; // Skip hovered node, draw it later
		if (node.x === undefined || node.y === undefined) return;
		
		// Skip if node is in any search match (will be drawn in later layers)
		if (nodeSearchMatches.has(node) || connectedNodes.has(node)) {
			return;
		}
		
		// Check if node should be dimmed (search active but not matching)
		const isDimmed = nodeSearchMatches.size > 0;
		drawNode(node, false, isDimmed);
		drawnNodes.add(node);
	});
	
	// Layer 2: Connected nodes (from node search) - orange highlight
	if (nodeSearchMatches.size > 0) {
		connectedNodes.forEach(node => {
			if (node === hoveredNode) return; // Skip if hovered, draw later
			if (node.x === undefined || node.y === undefined) return;
			// Skip if it's also a match (will be drawn in next layer)
			if (nodeSearchMatches.has(node)) return;
			drawNode(node, false, false, true); // isConnected = true
			drawnNodes.add(node);
		});
	}
	
	// Layer 3: Matching nodes (from node search) - blue highlight
	if (nodeSearchMatches.size > 0) {
		nodeSearchMatches.forEach(node => {
			if (node === hoveredNode) return;
			if (node.x === undefined || node.y === undefined) return;
			drawNode(node, false, false, false, true); // isNodeMatch = true
			drawnNodes.add(node);
		});
	}
	
	// Layer 4: Hovered node (always on top)
	if (hoveredNode && hoveredNode.x !== undefined && hoveredNode.y !== undefined) {
		drawNode(hoveredNode, true);
	}
	
	// Task 4.4.6: Draw labels (if zoomed in enough)
	if (transform.k > 0.8) {
		context.fillStyle = '#ccc';
		context.font = '12px sans-serif';
		context.textAlign = 'left';
		context.textBaseline = 'middle';
		
		nodes.forEach(node => {
			if (node.x === undefined || node.y === undefined) return;
			context.fillText(node.label || node.id, node.x + getNodeRadius(node, sizeByDegree) + 4, node.y);
		});
	}
	
	// Task 4.4.7: Restore context
	context.restore();
}

/**
 * Task 4.6.1: Create radius calculation function (same logic as SVG mode)
 * Task 4.6.2: Support inDegree and outDegree sizing
 * @param {Object} node - The node data
 * @param {boolean} sizeByDegree - false = inDegree (imported by), true = outDegree (dependencies)
 * @returns {number} The radius for the node
 */
function getNodeRadius(node, sizeByDegree) {
	if (sizeByDegree && outDegreeScale) {
		// Size by outDegree (how many files this imports - dependencies)
		return outDegreeScale(node.outDegree || 0);
	} else if (!sizeByDegree && inDegreeScale) {
		// Size by inDegree (how many files import this - imported by)
		return inDegreeScale(node.inDegree || 0);
	} else {
		// Fallback uniform sizing
		return 8;
	}
}

/**
 * Draw a single node
 * @param {Object} node - The node to draw
 * @param {boolean} isHovered - Whether this node is hovered (for highlighting)
 * @param {boolean} isDimmed - Whether this node should be dimmed (search active, not matching)
 * @param {boolean} isConnected - Whether this node is connected to search match (orange highlight)
 * @param {boolean} isNodeMatch - Whether this node matches node search (blue, larger)
 */
function drawNode(node, isHovered, isDimmed = false, isConnected = false, isNodeMatch = false) {
	if (node.x === undefined || node.y === undefined) return;
	
	let radius = getNodeRadius(node, sizeByDegree);
	let fillColor = node.language === 'typescript' ? '#3178c6' : '#f7df1e';
	let opacity = 1.0;
	
	// Apply search highlighting
	if (isHovered) {
		// Hovered: blue, 1.8x larger
		radius = radius * 1.8;
		fillColor = '#4a9eff';
	} else if (isNodeMatch) {
		// Node search match: blue, 1.8x larger
		radius = radius * 1.8;
		fillColor = '#4a9eff';
	} else if (isConnected) {
		// Connected to node match: orange, 1.3x larger
		radius = radius * 1.3;
		fillColor = '#ffaa00';
	} else if (isDimmed) {
		// Dimmed: 0.5x smaller, low opacity
		radius = radius * 0.5;
		opacity = 0.2;
	}
	
	context.globalAlpha = opacity;
	context.beginPath();
	context.arc(node.x, node.y, radius, 0, 2 * Math.PI);
	context.fillStyle = fillColor;
	context.fill();
	
	// Stroke
	context.strokeStyle = '#fff';
	context.lineWidth = (isHovered || isNodeMatch) ? 3 : 2;
	context.stroke();
	context.globalAlpha = 1.0; // Reset for next node
}

/**
 * Task 8.1: Get viewport bounds in graph space
 * @returns {Object} Viewport bounds { minX, maxX, minY, maxY }
 */
function getViewportBounds() {
	if (!transform) return null;
	
	// Transform viewport corners from screen space to graph space
	const topLeft = transform.invert([0, 0]);
	const topRight = transform.invert([width, 0]);
	const bottomLeft = transform.invert([0, height]);
	const bottomRight = transform.invert([width, height]);
	
	// Find min/max bounds
	const minX = Math.min(topLeft[0], topRight[0], bottomLeft[0], bottomRight[0]);
	const maxX = Math.max(topLeft[0], topRight[0], bottomLeft[0], bottomRight[0]);
	const minY = Math.min(topLeft[1], topRight[1], bottomLeft[1], bottomRight[1]);
	const maxY = Math.max(topLeft[1], topRight[1], bottomLeft[1], bottomRight[1]);
	
	return { minX, maxX, minY, maxY };
}

/**
 * Task 8.3: Check if node is in viewport
 * @param {Object} node - The node to check
 * @param {Object} viewportBounds - Viewport bounds { minX, maxX, minY, maxY }
 * @returns {boolean} True if node is in viewport
 */
function isNodeInViewport(node, viewportBounds) {
	if (!viewportBounds || node.x === undefined || node.y === undefined) return false;
	
	const radius = getNodeRadius(node, sizeByDegree);
	
	// Check if node (with radius) intersects viewport
	return node.x + radius >= viewportBounds.minX &&
	       node.x - radius <= viewportBounds.maxX &&
	       node.y + radius >= viewportBounds.minY &&
	       node.y - radius <= viewportBounds.maxY;
}

/**
 * Task 9.1: Find node under cursor using distance-based hit testing
 * @param {number} mouseX - Mouse X coordinate in screen space
 * @param {number} mouseY - Mouse Y coordinate in screen space
 * @returns {Object|null} The node under cursor, or null if none
 */
function findNodeUnderCursor(mouseX, mouseY) {
	if (!transform || nodes.length === 0) return null;
	
	// Task 9.1: Transform mouse coordinates from screen space to graph space
	const graphCoords = transform.invert([mouseX, mouseY]);
	const graphX = graphCoords[0];
	const graphY = graphCoords[1];
	
	// Task 8.2 & 8.4: Get or calculate cached viewport bounds, filter nodes
	if (!cachedViewportBounds) {
		cachedViewportBounds = getViewportBounds();
	}
	
	// Task 8.4: Filter nodes by viewport before hit testing
	const visibleNodes = nodes.filter(node => isNodeInViewport(node, cachedViewportBounds));
	
	// Task 9.1: Iterate through visible nodes, calculate distance, early exit
	for (const node of visibleNodes) {
		if (node.x === undefined || node.y === undefined) continue;
		
		const radius = getNodeRadius(node, sizeByDegree);
		const dx = graphX - node.x;
		const dy = graphY - node.y;
		const distance = Math.sqrt(dx * dx + dy * dy);
		
		// Task 9.1: Early exit - return first matching node
		if (distance < radius) {
			return node;
		}
	}
	
	// Task 9.2: Return null if no node found
	return null;
}

/**
 * Task 7.1 & 7.2: Handle mousemove with throttling (10fps)
 * @param {MouseEvent} event - Mouse event
 */
function handleMouseMove(event) {
	// Task 7.2: Throttle to 10fps (100ms)
	const now = Date.now();
	if (now - lastCheckTime < CHECK_INTERVAL) return;
	lastCheckTime = now;
	
	// Get mouse coordinates relative to canvas
	const rect = canvas.getBoundingClientRect();
	const mouseX = event.clientX - rect.left;
	const mouseY = event.clientY - rect.top;
	
	// Store current mouse position for tooltip (fixes stale event issue)
	currentMouseX = event.pageX;
	currentMouseY = event.pageY;
	
	// Task 9.1: Find node under cursor
	const nodeUnderCursor = findNodeUnderCursor(mouseX, mouseY);
	
	// Task 10.2: Track hovered node changes, only redraw if changed
	if (nodeUnderCursor !== hoveredNode) {
		hoveredNode = nodeUnderCursor;
		
		// Redraw canvas to show/hide highlight
		drawCanvas();
		
		// Task 11.3 & 12.1: Handle tooltip with delay
		if (hoveredNode) {
			// Clear existing timeout
			if (tooltipTimeout) {
				clearTimeout(tooltipTimeout);
			}
			// Task 11.3: Set 300ms delay before showing tooltip
			tooltipTimeout = setTimeout(() => {
				// Use stored mouse position instead of stale event
				showTooltip(currentMouseX, currentMouseY, hoveredNode);
			}, TOOLTIP_DELAY);
		} else {
			// Task 7.3: Hide tooltip immediately if no node hovered
			if (tooltipTimeout) {
				clearTimeout(tooltipTimeout);
				tooltipTimeout = null;
			}
			hideTooltip();
		}
	} else if (hoveredNode && tooltipTimeout === null) {
		// If tooltip is already showing and mouse moved, update position
		const tooltip = document.getElementById('tooltip');
		if (tooltip && tooltip.classList.contains('visible')) {
			// Update tooltip position to follow mouse
			const tooltipWidth = 400;
			const tooltipHeight = 500;
			const padding = 10;
			
			let x = currentMouseX + padding;
			let y = currentMouseY - padding;
			
			if (x + tooltipWidth > window.innerWidth) {
				x = currentMouseX - tooltipWidth - padding;
			}
			if (y + tooltipHeight > window.innerHeight) {
				y = currentMouseY - tooltipHeight - padding;
			}
			if (x < 0) x = padding;
			if (y < 0) y = padding;
			
			tooltip.style.left = x + 'px';
			tooltip.style.top = y + 'px';
		}
	}
}

/**
 * Task 7.3: Handle mouseout - hide tooltip immediately
 * @param {MouseEvent} event - Mouse event
 */
function handleMouseOut(event) {
	// Task 7.3: Clear hovered node state
	hoveredNode = null;
	
	// Task 7.3: Clear tooltip timeout
	if (tooltipTimeout) {
		clearTimeout(tooltipTimeout);
		tooltipTimeout = null;
	}
	
	// Task 7.3: Hide tooltip immediately
	hideTooltip();
	
	// Redraw to remove highlight
	drawCanvas();
}

/**
 * Task 11.1: Show tooltip with file information
 * @param {number} pageX - Mouse X position in page coordinates
 * @param {number} pageY - Mouse Y position in page coordinates
 * @param {Object} node - The node data
 */
function showTooltip(pageX, pageY, node) {
	const tooltip = document.getElementById('tooltip');
	if (!tooltip) {
		// Tooltip div should always exist, but if it doesn't, create it
		const tooltipDiv = document.createElement('div');
		tooltipDiv.id = 'tooltip';
		tooltipDiv.className = 'tooltip';
		document.body.appendChild(tooltipDiv);
		return showTooltip(pageX, pageY, node); // Retry with newly created element
	}
	
	// Task 11.4: Calculate position, adjusting to stay within viewport
	const tooltipWidth = 400; // max-width from CSS
	const tooltipHeight = 500; // max-height from CSS
	const padding = 10;
	
	let x = pageX + padding;
	let y = pageY - padding;
	
	// Adjust if tooltip would overflow right edge
	if (x + tooltipWidth > window.innerWidth) {
		x = pageX - tooltipWidth - padding;
	}
	
	// Adjust if tooltip would overflow bottom edge
	if (y + tooltipHeight > window.innerHeight) {
		y = pageY - tooltipHeight - padding;
	}
	
	// Ensure tooltip doesn't go off left or top
	if (x < 0) x = padding;
	if (y < 0) y = padding;
	
	// Task 11.1: Format imports list (max 10 items)
	const imports = node.imports || [];
	const importsList = imports.slice(0, 10).map(imp => `<li>${imp}</li>`).join('');
	const importsMore = imports.length > 10 ? `<li class="more">... and ${imports.length - 10} more</li>` : '';
	
	// Task 11.1: Format imported by list (max 10 items)
	const importedBy = node.importedBy || [];
	const importedByList = importedBy.slice(0, 10).map(imp => `<li>${imp}</li>`).join('');
	const importedByMore = importedBy.length > 10 ? `<li class="more">... and ${importedBy.length - 10} more</li>` : '';
	
	// Task 11.1: Generate tooltip HTML (same format as SVG mode)
	let html = `<div><strong>${node.relativePath || node.label}</strong></div>`;
	html += `<div>Language: ${node.language}</div>`;
	
	// Dependencies section (what this file imports)
	if (imports.length > 0) {
		html += `<div class="tooltip-section"><strong>Dependencies (${imports.length}):</strong><ul>${importsList}${importsMore}</ul></div>`;
	} else {
		html += `<div class="tooltip-section"><strong>Dependencies:</strong> None</div>`;
	}
	
	// Imported by section
	if (importedBy.length > 0) {
		html += `<div class="tooltip-section"><strong>Imported by (${importedBy.length}):</strong><ul>${importedByList}${importedByMore}</ul></div>`;
	} else {
		html += `<div class="tooltip-section"><strong>Imported by:</strong> None</div>`;
	}
	
	// Task 11.1: Set tooltip content and position
	tooltip.style.left = x + 'px';
	tooltip.style.top = y + 'px';
	tooltip.innerHTML = html;
	tooltip.classList.add('visible');
}

/**
 * Task 11.2: Hide tooltip
 */
function hideTooltip() {
	const tooltip = document.getElementById('tooltip');
	if (tooltip) {
		tooltip.classList.remove('visible');
	}
}

/**
 * Handle canvas click - open file if node is clicked
 * @param {MouseEvent} event - Click event
 */
function handleCanvasClick(event) {
	// Get mouse coordinates relative to canvas
	const rect = canvas.getBoundingClientRect();
	const mouseX = event.clientX - rect.left;
	const mouseY = event.clientY - rect.top;
	
	// Reuse hit testing to find node under cursor
	const nodeUnderCursor = findNodeUnderCursor(mouseX, mouseY);
	
	// If a node was clicked, open the file
	if (nodeUnderCursor) {
		event.stopPropagation();
		openFile(nodeUnderCursor.id);
		// Phase 5: Track node click
		trackNodeClick(nodeUnderCursor);
	}
}

/**
 * Sends a message to the extension to open a file
 * @param {string} filePath - The absolute path to the file
 */
function openFile(filePath) {
	vscode.postMessage({
		type: 'open-file',
		filePath: filePath
	});
}

/**
 * Phase 5: Track node click in nodes traveled
 * @param {Object} node - The node that was clicked
 */
function trackNodeClick(node) {
	// If node already exists in stack, remove old entry first (maintain uniqueness)
	if (nodesTraveledSet.has(node.id)) {
		nodesTraveled = nodesTraveled.filter(n => n.nodeId !== node.id);
	}
	
	// Add new entry to beginning of array (latest on top)
	const entry = {
		nodeId: node.id,
		label: node.label || node.id,
		relativePath: node.relativePath || node.id,
		timestamp: Date.now()
	};
	
	nodesTraveled.unshift(entry);
	nodesTraveledSet.add(node.id);
	
	// Update counter display
	updateNodesTraveledCounter();
}

/**
 * Perform node search
 */
function performNodeSearch() {
	nodeSearchMatches.clear();
	connectedNodes.clear();
	
	if (nodeSearchTerm) {
		// Separate exact matches from contains matches for prioritization
		const exactMatches = [];
		const containsMatches = [];
		
		// Find matching nodes (case-insensitive)
		nodes.forEach(node => {
			const label = (node.label || '').toLowerCase();
			const path = (node.relativePath || '').toLowerCase();
			
			// Check for exact matches first (filename or path)
			const isExactMatch = label === nodeSearchTerm || path === nodeSearchTerm;
			// Check for contains matches
			const isContainsMatch = label.includes(nodeSearchTerm) || path.includes(nodeSearchTerm);
			
			if (isExactMatch) {
				exactMatches.push(node);
				nodeSearchMatches.add(node);
			} else if (isContainsMatch) {
				containsMatches.push(node);
				nodeSearchMatches.add(node);
			}
		});
		
		// Find connected nodes
		nodeSearchMatches.forEach(matchNode => {
			links.forEach(link => {
				const source = typeof link.source === 'object' ? link.source : nodes.find(n => n.id === link.source);
				const target = typeof link.target === 'object' ? link.target : nodes.find(n => n.id === link.target);
				
				// Outgoing edges (dependencies)
				if (source === matchNode && target) {
					connectedNodes.add(target);
				}
				// Incoming edges (imported by)
				if (target === matchNode && source) {
					connectedNodes.add(source);
				}
			});
		});
		
		// Update match count
		if (nodeSearchCount) {
			if (nodeSearchMatches.size > 0) {
				nodeSearchCount.textContent = `${nodeSearchMatches.size} match${nodeSearchMatches.size !== 1 ? 'es' : ''}`;
				nodeSearchCount.classList.remove('hidden');
			} else {
				nodeSearchCount.textContent = 'No matches';
				nodeSearchCount.classList.remove('hidden');
			}
		}
		
		// Pan to best matching node (prioritize exact matches)
		// Use first exact match if available, otherwise first contains match
		const bestMatch = exactMatches.length > 0 ? exactMatches[0] : (containsMatches.length > 0 ? containsMatches[0] : null);
		
		if (bestMatch) {
			// Wait a bit for simulation to position the node if it hasn't been positioned yet
			if (bestMatch.x === undefined || bestMatch.y === undefined) {
				// Wait for next simulation tick
				setTimeout(() => panToNode(bestMatch), 100);
			} else {
				panToNode(bestMatch);
			}
		}
	} else {
		// Clear search
		if (nodeSearchCount) {
			nodeSearchCount.textContent = '';
			nodeSearchCount.classList.add('hidden');
		}
	}
	
	// Show/hide clear button
	if (nodeSearchClear) {
		if (nodeSearchTerm) {
			nodeSearchClear.classList.remove('hidden');
		} else {
			nodeSearchClear.classList.add('hidden');
		}
	}
	
	// Redraw canvas with highlighting
	drawCanvas();
}

/**
 * Pan to node location (centers node without changing zoom)
 * @param {Object} node - The node to pan to
 */
function panToNode(node) {
	if (!node || node.x === undefined || node.y === undefined || !canvas || !zoomBehavior) return;
	
	// Get current transform (includes current zoom level)
	const currentTransform = d3.zoomTransform(canvas);
	const currentZoom = currentTransform.k;
	
	// Calculate new translation to center the node
	// Formula: screenX = transform.x + node.x * transform.k
	// To center: width/2 = newTransform.x + node.x * currentZoom
	// Therefore: newTransform.x = width/2 - node.x * currentZoom
	const newX = (width / 2) - (node.x * currentZoom);
	const newY = (height / 2) - (node.y * currentZoom);
	
	// Create new transform with same zoom but adjusted translation
	const newTransform = d3.zoomIdentity
		.translate(newX, newY)
		.scale(currentZoom);
	
	// Apply transform
	d3.select(canvas).call(zoomBehavior.transform, newTransform);
	
	// Update global transform (zoom stays the same)
	transform = newTransform;
	// currentZoom is already correct, no need to update
	updateZoomDisplay();
}

/**
 * Task 4.5.4: Implement zoom in button
 */
function zoomIn() {
	if (!canvas || !zoomBehavior) return;
	
	// Stop any ongoing transitions
	d3.select(canvas).interrupt();
	
	// Get current transform
	const currentTransform = d3.zoomTransform(canvas);
	const currentZoom = currentTransform.k;
	
	// Calculate new zoom (multiply by 1.2, but cap at 4x)
	const newZoom = Math.min(4, currentZoom * 1.2);
	
	// Create a NEW transform with the current translation but new scale
	const newTransform = d3.zoomIdentity
		.translate(currentTransform.x, currentTransform.y)
		.scale(newZoom);
	
	// Apply zoom transform
	d3.select(canvas).call(zoomBehavior.transform, newTransform);
}

/**
 * Task 4.5.5: Implement zoom out button
 */
function zoomOut() {
	if (!canvas || !zoomBehavior) return;
	
	// Stop any ongoing transitions
	d3.select(canvas).interrupt();
	
	// Get current transform
	const currentTransform = d3.zoomTransform(canvas);
	const currentZoom = currentTransform.k;
	
	// Calculate new zoom (divide by 1.2, but cap at 0.1x)
	const newZoom = Math.max(0.1, currentZoom / 1.2);
	
	// Create a NEW transform with the current translation but new scale
	const newTransform = d3.zoomIdentity
		.translate(currentTransform.x, currentTransform.y)
		.scale(newZoom);
	
	// Apply zoom transform
	d3.select(canvas).call(zoomBehavior.transform, newTransform);
}

/**
 * Task 4.5.6: Implement zoom reset button
 */
function resetZoom() {
	if (!canvas || !zoomBehavior) return;
	
	// Stop ALL transitions on the canvas immediately
	d3.select(canvas).interrupt();
	
	// Reset to identity (scale 1.0, no translation)
	const resetTransform = d3.zoomIdentity;
	
	// Apply zoom transform immediately (no transition) for button clicks
	d3.select(canvas).call(zoomBehavior.transform, resetTransform);
}

/**
 * Task 4.5.7: Update zoom level display
 */
function updateZoomDisplay() {
	if (zoomLevelDisplay) {
		const percentage = Math.round(currentZoom * 100);
		zoomLevelDisplay.textContent = `${percentage}%`;
	}
}

/**
 * Task 4.7.1: Create showLoading() and hideLoading() functions
 */
function showLoading() {
	const loading = document.getElementById('loading');
	if (loading) {
		loading.classList.remove('hidden');
	}
}

function hideLoading() {
	const loading = document.getElementById('loading');
	if (loading) {
		loading.classList.add('hidden');
	}
}

/**
 * Task 4.7.2: Create showMessage() and hideMessage() functions
 */
function showMessage(message) {
	const messageEl = document.getElementById('message');
	if (messageEl) {
		messageEl.textContent = message;
		messageEl.classList.remove('hidden');
	}
}

function hideMessage() {
	const messageEl = document.getElementById('message');
	if (messageEl) {
		messageEl.classList.add('hidden');
	}
}

/**
 * Phase 5: Schedule compass update (debounced)
 */
function scheduleCompassUpdate() {
	// Clear existing timeout
	if (compassUpdateTimeout) {
		clearTimeout(compassUpdateTimeout);
	}
	
	// Schedule update after delay
	compassUpdateTimeout = setTimeout(() => {
		updateCompass();
	}, COMPASS_UPDATE_DELAY);
}

/**
 * Phase 5: Update compass direction
 */
function updateCompass() {
	if (!transform) return;
	
	const compass = document.getElementById('compass');
	const compassArrow = document.getElementById('compass-arrow');
	if (!compass || !compassArrow) return;
	
	// Graph center is always (width/2, height/2) in graph space (same as center force)
	const graphCenterX = width / 2;
	const graphCenterY = height / 2;
	
	// Get current viewport center in graph space
	const viewportCenter = transform.invert([width / 2, height / 2]);
	const viewportCenterX = viewportCenter[0];
	const viewportCenterY = viewportCenter[1];
	
	// Calculate distance to graph center
	const dx = graphCenterX - viewportCenterX;
	const dy = graphCenterY - viewportCenterY;
	const distance = Math.sqrt(dx * dx + dy * dy);
	
	// Hide compass if very close to center (within threshold)
	if (distance < COMPASS_THRESHOLD) {
		compass.classList.add('hidden');
		return;
	}
	
	// Show compass
	compass.classList.remove('hidden');
	
	// Calculate angle from viewport center to graph center
	// atan2(dy, dx) gives angle in radians from positive x-axis
	// We want the arrow to point FROM viewport TO center
	// SVG rotates clockwise, and 0° points right
	// We want 0° to point up (north), so we need to adjust
	// The arrow in SVG points up by default, so we rotate it to point in the direction of the center
	const angle = Math.atan2(dy, dx) * (180 / Math.PI) + 90; // +90 to convert from "right=0°" to "up=0°"
	
	// Update arrow rotation
	compassArrow.setAttribute('transform', `rotate(${angle} 20 20)`);
}

/**
 * Phase 5: Update nodes traveled counter display
 */
function updateNodesTraveledCounter() {
	if (nodesTraveledCounter) {
		const count = nodesTraveled.length;
		nodesTraveledCounter.textContent = `Nodes traveled: ${count}`;
	}
}

/**
 * Phase 5: Toggle nodes traveled slideout
 */
function toggleNodesTraveledSlideout() {
	if (!nodesTraveledSlideout) return;
	
	if (nodesTraveledSlideout.classList.contains('open')) {
		closeNodesTraveledSlideout();
	} else {
		openNodesTraveledSlideout();
	}
}

/**
 * Phase 5: Open nodes traveled slideout
 */
function openNodesTraveledSlideout() {
	if (!nodesTraveledSlideout || !nodesTraveledList) return;
	
	// Update list content
	updateNodesTraveledList();
	
	// Show slideout
	nodesTraveledSlideout.classList.add('open');
}

/**
 * Phase 5: Close nodes traveled slideout
 */
function closeNodesTraveledSlideout() {
	if (!nodesTraveledSlideout) return;
	nodesTraveledSlideout.classList.remove('open');
}

/**
 * Phase 5: Update nodes traveled list in slideout
 */
function updateNodesTraveledList() {
	if (!nodesTraveledList) return;
	
	if (nodesTraveled.length === 0) {
		nodesTraveledList.innerHTML = '<div class="empty-state">No nodes traveled yet</div>';
		return;
	}
	
	// Create list of nodes (latest on top)
	const listHTML = nodesTraveled.map(node => {
		const timeAgo = getTimeAgo(node.timestamp);
		return `
			<div class="nodes-traveled-item" data-node-id="${node.nodeId}">
				<div class="node-label">${escapeHtml(node.label)}</div>
				<div class="node-path">${escapeHtml(node.relativePath)}</div>
				<div class="node-time">${timeAgo}</div>
			</div>
		`;
	}).join('');
	
	nodesTraveledList.innerHTML = listHTML;
	
	// Add click handlers to list items
	const items = nodesTraveledList.querySelectorAll('.nodes-traveled-item');
	items.forEach(item => {
		item.addEventListener('click', () => {
			const nodeId = item.getAttribute('data-node-id');
			panToTraveledNode(nodeId);
		});
	});
}

/**
 * Phase 5: Get time ago string
 * @param {number} timestamp - Timestamp in milliseconds
 * @returns {string} Time ago string
 */
function getTimeAgo(timestamp) {
	const now = Date.now();
	const diff = now - timestamp;
	const seconds = Math.floor(diff / 1000);
	const minutes = Math.floor(seconds / 60);
	const hours = Math.floor(minutes / 60);
	
	if (seconds < 60) {
		return 'just now';
	} else if (minutes < 60) {
		return `${minutes} min${minutes !== 1 ? 's' : ''} ago`;
	} else if (hours < 24) {
		return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
	} else {
		const days = Math.floor(hours / 24);
		return `${days} day${days !== 1 ? 's' : ''} ago`;
	}
}

/**
 * Phase 5: Escape HTML to prevent XSS
 * @param {string} text - Text to escape
 * @returns {string} Escaped text
 */
function escapeHtml(text) {
	const div = document.createElement('div');
	div.textContent = text;
	return div.innerHTML;
}

/**
 * Phase 5: Pan to traveled node
 * @param {string} nodeId - The node ID to pan to
 */
function panToTraveledNode(nodeId) {
	// Find node in current graph
	const node = nodes.find(n => n.id === nodeId);
	
	if (!node) {
		// Node not found in current graph
		return;
	}
	
	// Pan to node (reuse existing panToNode function)
	if (node.x === undefined || node.y === undefined) {
		// Wait for node to be positioned
		setTimeout(() => panToTraveledNode(nodeId), 100);
	} else {
		panToNode(node);
	}
}

