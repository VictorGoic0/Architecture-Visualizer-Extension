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
	
	nodes.forEach(node => {
		if (node.x === undefined || node.y === undefined) return;
		
		// Task 4.6.1: Create radius calculation function (same logic as SVG mode)
		const radius = getNodeRadius(node, sizeByDegree);
		
		context.beginPath();
		context.arc(node.x, node.y, radius, 0, 2 * Math.PI);
		
		// Color by language (TypeScript: #3178c6, JavaScript: #f7df1e)
		if (node.language === 'typescript') {
			context.fillStyle = '#3178c6';
		} else {
			context.fillStyle = '#f7df1e';
		}
		
		context.fill();
		context.strokeStyle = '#fff';
		context.lineWidth = 2;
		context.stroke();
	});
	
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

