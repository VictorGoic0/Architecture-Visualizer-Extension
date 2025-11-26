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
			// Redraw canvas (will be triggered by simulation tick)
			drawCanvas();
		});
	
	// Task 4.5.2: Attach zoom to canvas element
	if (canvas) {
		d3.select(canvas).call(zoomBehavior);
	}
	
	// Initialize zoom display
	currentZoom = 1.0;
	transform = d3.zoomIdentity;
	updateZoomDisplay();
	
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
	context.strokeStyle = '#666';
	context.lineWidth = 1.5;
	context.globalAlpha = 0.6;
	
	links.forEach(link => {
		const source = typeof link.source === 'object' ? link.source : nodes.find(n => n.id === link.source);
		const target = typeof link.target === 'object' ? link.target : nodes.find(n => n.id === link.target);
		
		if (source && target && source.x !== undefined && target.x !== undefined) {
			context.beginPath();
			context.moveTo(source.x, source.y);
			context.lineTo(target.x, target.y);
			context.stroke();
		}
	});
	
	// Task 4.4.5: Draw nodes
	context.globalAlpha = 1;
	
	// Draw non-hovered nodes first
	nodes.forEach(node => {
		if (node === hoveredNode) return; // Skip hovered node, draw it last
		if (node.x === undefined || node.y === undefined) return;
		
		drawNode(node, false);
	});
	
	// Task 10.3: Draw hovered node last (so it appears on top) with highlight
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
 */
function drawNode(node, isHovered) {
	if (node.x === undefined || node.y === undefined) return;
	
	let radius = getNodeRadius(node, sizeByDegree);
	
	// Make highlighted node significantly larger (1.8x)
	if (isHovered) {
		radius = radius * 1.8;
	}
	
	context.beginPath();
	context.arc(node.x, node.y, radius, 0, 2 * Math.PI);
	
	// Color by language (TypeScript: #3178c6, JavaScript: #f7df1e)
	let fillColor = node.language === 'typescript' ? '#3178c6' : '#f7df1e';
	
	// Make highlighted node blue
	if (isHovered) {
		fillColor = '#4a9eff'; // Bright blue for hovered nodes
	}
	
	context.fillStyle = fillColor;
	context.fill();
	
	// Task 10.3: Increased stroke width for hovered node (3px instead of 2px)
	context.strokeStyle = '#fff';
	context.lineWidth = isHovered ? 3 : 2;
	context.stroke();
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

