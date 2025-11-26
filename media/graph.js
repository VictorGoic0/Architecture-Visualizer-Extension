// VS Code API for sending messages back to extension
const vscode = acquireVsCodeApi();

// Global variables for the graph
let svg, simulation, width, height;
let nodes = [], links = [];
let nodeElements, linkElements, labelElements;
let sizeByDegree = false; // Toggle for node sizing mode (false = inDegree, true = outDegree)
let inDegreeScale = null; // Scale for sizing by inDegree (imported by)
let outDegreeScale = null; // Scale for sizing by outDegree (dependencies)
let container = null; // Container group for zoom/pan
let cycleNodes = new Set(); // Nodes in cycles
let cycleLinks = new Set(); // Links in cycles (format: "sourceId->targetId")
let searchTerm = ''; // Current search term
let matchingNodeIds = new Set(); // Node IDs that match current search
let connectedNodeIds = new Set(); // Node IDs connected to matching nodes
let currentZoom = 1.0; // Current zoom level
let zoomBehavior = null; // D3 zoom behavior

// Message listener for receiving graph data from extension
window.addEventListener('message', event => {
	const message = event.data;
	
	switch (message.type) {
		case 'graph-update':
			hideLoading();
			hideMessage();
			renderGraph(message.data);
			break;
		case 'show-message':
			hideLoading();
			showMessage(message.message);
			break;
	}
});

// Initialize refresh button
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
		updateNodeSizes();
	});
}

// Initialize search input
const searchInput = document.getElementById('search-input');
const searchClear = document.getElementById('search-clear');
const searchCount = document.getElementById('search-count');

if (searchInput) {
	// Debounce search input
	let searchTimeout;
	searchInput.addEventListener('input', (e) => {
		clearTimeout(searchTimeout);
		searchTimeout = setTimeout(() => {
			searchTerm = e.target.value.trim().toLowerCase();
			performSearch();
		}, 300);
	});
	
	// Clear button
	if (searchClear) {
		searchClear.addEventListener('click', () => {
			searchInput.value = '';
			searchTerm = '';
			performSearch();
			searchInput.focus();
		});
	}
	
	// Keyboard shortcut: Ctrl/Cmd + F to focus search
	document.addEventListener('keydown', (e) => {
		if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
			e.preventDefault();
			searchInput.focus();
			searchInput.select();
		}
	});
}

// Initialize zoom controls
const zoomInBtn = document.getElementById('zoom-in');
const zoomOutBtn = document.getElementById('zoom-out');
const zoomResetBtn = document.getElementById('zoom-reset');
const zoomLevelDisplay = document.getElementById('zoom-level');

if (zoomInBtn && zoomOutBtn && zoomResetBtn && zoomLevelDisplay) {
	zoomInBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		zoomIn();
	});
	
	zoomOutBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		zoomOut();
	});
	
	zoomResetBtn.addEventListener('click', (e) => {
		e.preventDefault();
		e.stopPropagation();
		resetZoom();
	});
}

// Keyboard shortcuts for zoom
document.addEventListener('keydown', (e) => {
	// Only handle if not typing in search input
	if (document.activeElement === searchInput) return;
	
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
 * Renders the dependency graph using D3.js
 * @param {Object} graphData - The dependency graph data
 */
function renderGraph(graphData) {
	// Handle empty graph
	if (!graphData.nodes || graphData.nodes.length === 0) {
		showMessage('No JavaScript/TypeScript files found in workspace');
		return;
	}
	
	// Handle no dependencies (show message but still render nodes)
	if (graphData.edges.length === 0 && graphData.nodes.length > 0) {
		// Show message briefly, then render isolated nodes
		setTimeout(() => hideMessage(), 3000);
	}
	
	// Clear previous graph
	d3.select('#graph').selectAll('*').remove();
	
	// Clear cycle data
	cycleNodes.clear();
	cycleLinks.clear();
	
	// Set dimensions
	width = window.innerWidth;
	height = window.innerHeight;
	
	// Create SVG element
	svg = d3.select('#graph')
		.append('svg')
		.attr('width', width)
		.attr('height', height);
	
	// Create container group for zoom/pan
	container = svg.append('g').attr('class', 'container');
	
	// Prepare data
	nodes = graphData.nodes.map(d => ({ ...d }));
	
	// Create node map for linking
	const nodeMap = new Map(nodes.map(n => [n.id, n]));
	
	// Convert edges to links with node references
	links = graphData.edges.map(d => ({
		source: nodeMap.get(d.source),
		target: nodeMap.get(d.target)
	})).filter(d => d.source && d.target);
	
	// Create arrow markers for directed edges
	svg.append('defs').append('marker')
		.attr('id', 'arrowhead')
		.attr('viewBox', '0 -5 10 10')
		.attr('refX', 15)
		.attr('refY', 0)
		.attr('markerWidth', 6)
		.attr('markerHeight', 6)
		.attr('orient', 'auto')
		.append('path')
		.attr('d', 'M0,-5L10,0L0,5')
		.attr('fill', '#666');
	
	// Create link group
	const linkGroup = container.append('g').attr('class', 'links');
	
	// Create node group
	const nodeGroup = container.append('g').attr('class', 'nodes');
	
	// Create label group
	const labelGroup = container.append('g').attr('class', 'labels');
	
	// Initialize force simulation
	simulation = d3.forceSimulation(nodes)
		.force('link', d3.forceLink(links).id(d => d.id).distance(100))
		.force('charge', d3.forceManyBody().strength(-300))
		.force('center', d3.forceCenter(width / 2, height / 2))
		.force('collision', d3.forceCollide().radius(20))
		.on('tick', ticked);
	
	// Render links
	linkElements = linkGroup.selectAll('line')
		.data(links)
		.enter()
		.append('line')
		.attr('stroke', '#666')
		.attr('stroke-opacity', 0.6)
		.attr('stroke-width', 1.5)
		.attr('marker-end', 'url(#arrowhead)');
	
	// Create and cache node radius scales for both inDegree and outDegree
	const maxInDegree = d3.max(nodes, d => d.inDegree) || 1;
	const maxOutDegree = d3.max(nodes, d => d.outDegree) || 1;
	
	inDegreeScale = d3.scaleSqrt()
		.domain([0, maxInDegree])
		.range([4, 20]);
	
	outDegreeScale = d3.scaleSqrt()
		.domain([0, maxOutDegree])
		.range([4, 20]);
	
	// Render nodes
	nodeElements = nodeGroup.selectAll('circle')
		.data(nodes)
		.enter()
		.append('circle')
		.attr('r', d => getNodeRadius(d, sizeByDegree))
		.attr('fill', d => d.language === 'typescript' ? '#3178c6' : '#f7df1e')
		.attr('stroke', '#fff')
		.attr('stroke-width', 2)
		.style('cursor', 'pointer')
		.call(drag(simulation))
		.on('click', function(event, d) {
			event.stopPropagation();
			openFile(d.id);
		})
		.on('mouseover', function(event, d) {
			showTooltip(event, d);
			d3.select(this).attr('stroke-width', 3);
		})
		.on('mouseout', function() {
			hideTooltip();
			d3.select(this).attr('stroke-width', 2);
		});
	
	// Render labels
	labelElements = labelGroup.selectAll('text')
		.data(nodes)
		.enter()
		.append('text')
		.text(d => d.label)
		.attr('font-size', '12px')
		.attr('fill', '#ccc')
		.attr('dx', 12)
		.attr('dy', 4)
		.style('pointer-events', 'none');
	
	// Add zoom behavior
	zoomBehavior = d3.zoom()
		.scaleExtent([0.1, 4])
		.on('zoom', (event) => {
			container.attr('transform', event.transform);
			currentZoom = event.transform.k;
			updateZoomDisplay();
		});
	
	svg.call(zoomBehavior);
	
	// Initialize zoom display
	currentZoom = 1.0;
	updateZoomDisplay();
	
	// Start async cycle detection (non-blocking)
	detectCircularDependenciesAsync(nodes, links);
	
	// Reapply search highlighting if search is active
	if (searchTerm) {
		performSearch();
	}
	
	// Handle window resize
	window.addEventListener('resize', () => {
		width = window.innerWidth;
		height = window.innerHeight;
		svg.attr('width', width).attr('height', height);
		simulation.force('center', d3.forceCenter(width / 2, height / 2));
		simulation.alpha(0.3).restart();
	});
}

/**
 * Calculates node radius based on sizing mode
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
 * Updates node sizes when toggle changes
 */
function updateNodeSizes() {
	if (container && nodes.length > 0) {
		// Reselect all node circles to ensure we get all nodes
		const allNodes = container.selectAll('.nodes circle');
		allNodes
			.data(nodes) // Rebind data to ensure we have the latest
			.transition()
			.duration(200)
			.attr('r', function(d) {
				const radius = getNodeRadius(d, sizeByDegree);
				return radius;
			});
	}
}

/**
 * Detects circular dependencies asynchronously (non-blocking)
 * Uses DFS to find cycles and tracks actual cycle paths (Option B)
 * @param {Array} nodes - Array of node objects
 * @param {Array} links - Array of link objects with source and target
 */
async function detectCircularDependenciesAsync(nodes, links) {
	// Clear previous cycle data
	cycleNodes.clear();
	cycleLinks.clear();
	
	// Build adjacency list
	const adjList = new Map();
	const nodeMap = new Map(nodes.map(n => [n.id, n]));
	
	for (const link of links) {
		const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
		const targetId = typeof link.target === 'object' ? link.target.id : link.target;
		
		if (!adjList.has(sourceId)) {
			adjList.set(sourceId, []);
		}
		adjList.get(sourceId).push(targetId);
	}
	
	// Helper to yield control back to browser
	const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));
	
	// DFS to find cycles (Option B - track actual cycle paths)
	const visited = new Set();
	const recStack = new Set();
	const path = [];
	const cycles = []; // Array of cycles, each cycle is an array of node IDs
	
	async function dfs(nodeId, parentId) {
		// Yield periodically to not block rendering
		if (visited.size % 50 === 0) {
			await yieldToBrowser();
		}
		
		visited.add(nodeId);
		recStack.add(nodeId);
		path.push(nodeId);
		
		const neighbors = adjList.get(nodeId) || [];
		
		for (const neighborId of neighbors) {
			if (!visited.has(neighborId)) {
				await dfs(neighborId, nodeId);
			} else if (recStack.has(neighborId)) {
				// Found a cycle! Extract the cycle path
				const cycleStart = path.indexOf(neighborId);
				if (cycleStart !== -1) {
					const cycle = path.slice(cycleStart).concat([neighborId]);
					cycles.push(cycle);
				}
			}
		}
		
		recStack.delete(nodeId);
		path.pop();
	}
	
	// Run DFS for all nodes
	for (const node of nodes) {
		if (!visited.has(node.id)) {
			await dfs(node.id, null);
		}
	}
	
	// Process cycles to extract nodes and edges (Option B - only actual cycle edges)
	// Use Set to deduplicate cycles (same cycle might be found from different starting points)
	const seenCycles = new Set();
	
	for (const cycle of cycles) {
		// Create a normalized key by sorting and joining (excluding duplicate last node)
		const uniqueNodes = [...new Set(cycle.slice(0, -1))].sort();
		const cycleKey = uniqueNodes.join('|');
		
		if (!seenCycles.has(cycleKey)) {
			seenCycles.add(cycleKey);
			
			// Add all unique nodes in cycle (excluding the duplicate last node)
			for (let i = 0; i < cycle.length - 1; i++) {
				cycleNodes.add(cycle[i]);
			}
			
			// Add only edges that are part of the cycle path
			for (let i = 0; i < cycle.length - 1; i++) {
				const sourceId = cycle[i];
				const targetId = cycle[i + 1];
				cycleLinks.add(`${sourceId}->${targetId}`);
			}
		}
	}
	
	// Apply highlighting after detection completes
	applyCycleHighlighting();
}

/**
 * Applies cycle highlighting classes to nodes and edges
 */
function applyCycleHighlighting() {
	if (!nodeElements || !linkElements) return;
	
	// Update nodes
	nodeElements.classed('cycle', d => cycleNodes.has(d.id));
	
	// Update links (Option B - only edges in actual cycle paths)
	linkElements.classed('cycle', d => {
		const sourceId = typeof d.source === 'object' ? d.source.id : d.source;
		const targetId = typeof d.target === 'object' ? d.target.id : d.target;
		return cycleLinks.has(`${sourceId}->${targetId}`);
	});
}

/**
 * Performs search and highlights matching nodes
 */
function performSearch() {
	if (!nodes.length) return;
	
	matchingNodeIds.clear();
	connectedNodeIds.clear();
	
	if (searchTerm) {
		// Find matching nodes (case-insensitive, partial match)
		for (const node of nodes) {
			const labelMatch = node.label.toLowerCase().includes(searchTerm);
			const pathMatch = node.relativePath.toLowerCase().includes(searchTerm);
			const idMatch = node.id.toLowerCase().includes(searchTerm);
			
			if (labelMatch || pathMatch || idMatch) {
				matchingNodeIds.add(node.id);
			}
		}
		
		// Find nodes connected to matching nodes
		for (const link of links) {
			const sourceId = typeof link.source === 'object' ? link.source.id : link.source;
			const targetId = typeof link.target === 'object' ? link.target.id : link.target;
			
			if (matchingNodeIds.has(sourceId)) {
				connectedNodeIds.add(targetId);
			}
			if (matchingNodeIds.has(targetId)) {
				connectedNodeIds.add(sourceId);
			}
		}
	}
	
	// Update match count
	if (searchCount) {
		if (searchTerm && matchingNodeIds.size > 0) {
			searchCount.textContent = `${matchingNodeIds.size} match${matchingNodeIds.size !== 1 ? 'es' : ''}`;
			searchCount.classList.remove('hidden');
		} else if (searchTerm) {
			searchCount.textContent = 'No matches';
			searchCount.classList.remove('hidden');
		} else {
			searchCount.textContent = '';
			searchCount.classList.add('hidden');
		}
	}
	
	// Show/hide clear button
	if (searchClear) {
		if (searchTerm) {
			searchClear.classList.remove('hidden');
		} else {
			searchClear.classList.add('hidden');
		}
	}
	
	// Apply highlighting
	applySearchHighlighting();
}

/**
 * Applies search highlighting to nodes and edges
 */
function applySearchHighlighting() {
	if (!nodeElements || !linkElements) return;
	
	if (searchTerm) {
		// Highlight matching nodes and keep connected nodes at regular opacity
		nodeElements
			.classed('search-match', d => matchingNodeIds.has(d.id))
			.style('opacity', d => {
				if (matchingNodeIds.has(d.id)) {
					return 1; // Matching nodes: full opacity
				} else if (connectedNodeIds.has(d.id)) {
					return 1; // Connected nodes: full opacity
				} else {
					return 0.3; // Other nodes: dimmed
				}
			});
		
		// Keep edges connected to matching nodes at regular opacity
		linkElements.style('opacity', d => {
			const sourceId = typeof d.source === 'object' ? d.source.id : d.source;
			const targetId = typeof d.target === 'object' ? d.target.id : d.target;
			const sourceMatches = matchingNodeIds.has(sourceId);
			const targetMatches = matchingNodeIds.has(targetId);
			const sourceConnected = connectedNodeIds.has(sourceId);
			const targetConnected = connectedNodeIds.has(targetId);
			
			// If either endpoint matches or is connected to a match, keep at regular opacity
			if (sourceMatches || targetMatches || sourceConnected || targetConnected) {
				return 0.6; // Regular opacity for edges
			} else {
				return 0.2; // Dimmed for other edges
			}
		});
	} else {
		// Reset all highlighting
		nodeElements
			.classed('search-match', false)
			.style('opacity', 1);
		linkElements.style('opacity', 0.6);
	}
}

/**
 * Updates zoom level display
 */
function updateZoomDisplay() {
	if (zoomLevelDisplay) {
		const percentage = Math.round(currentZoom * 100);
		zoomLevelDisplay.textContent = `${percentage}%`;
	}
}

/**
 * Zooms in
 */
function zoomIn() {
	if (!svg || !zoomBehavior) return;
	
	// Stop any ongoing transitions
	svg.interrupt();
	
	// Get current transform
	const currentTransform = d3.zoomTransform(svg.node());
	const currentZoom = currentTransform.k;
	
	// Calculate new zoom (multiply by 1.2, but cap at 4x)
	const newZoom = Math.min(4, currentZoom * 1.2);
	
	// Create a NEW transform with the current translation but new scale
	const newTransform = d3.zoomIdentity
		.translate(currentTransform.x, currentTransform.y)
		.scale(newZoom);
	
	// Apply zoom transform
	svg.call(zoomBehavior.transform, newTransform);
}

/**
 * Zooms out
 */
function zoomOut() {
	if (!svg || !zoomBehavior) return;
	
	// Stop any ongoing transitions
	svg.interrupt();
	
	// Get current transform
	const currentTransform = d3.zoomTransform(svg.node());
	const currentZoom = currentTransform.k;
	
	// Calculate new zoom (divide by 1.2, but cap at 0.1x)
	const newZoom = Math.max(0.1, currentZoom / 1.2);
	
	// Create a NEW transform with the current translation but new scale
	const newTransform = d3.zoomIdentity
		.translate(currentTransform.x, currentTransform.y)
		.scale(newZoom);
	
	// Apply zoom transform
	svg.call(zoomBehavior.transform, newTransform);
}

/**
 * Resets zoom to 1.0
 */
function resetZoom() {
	if (!svg || !zoomBehavior) return;
	
	// Stop ALL transitions on the SVG immediately
	svg.interrupt();
	
	// Reset to identity (scale 1.0, no translation)
	const resetTransform = d3.zoomIdentity;
	
	// Apply zoom transform immediately (no transition) for button clicks
	svg.call(zoomBehavior.transform, resetTransform);
}

/**
 * Update positions on simulation tick
 */
function ticked() {
	linkElements
		.attr('x1', d => d.source.x)
		.attr('y1', d => d.source.y)
		.attr('x2', d => d.target.x)
		.attr('y2', d => d.target.y);
	
	nodeElements
		.attr('cx', d => d.x)
		.attr('cy', d => d.y);
	
	labelElements
		.attr('x', d => d.x)
		.attr('y', d => d.y);
}

/**
 * Drag behavior for nodes
 */
function drag(simulation) {
	function dragstarted(event, d) {
		if (!event.active) simulation.alphaTarget(0.3).restart();
		d.fx = d.x;
		d.fy = d.y;
	}
	
	function dragged(event, d) {
		d.fx = event.x;
		d.fy = event.y;
	}
	
	function dragended(event, d) {
		if (!event.active) simulation.alphaTarget(0);
		d.fx = null;
		d.fy = null;
	}
	
	return d3.drag()
		.on('start', dragstarted)
		.on('drag', dragged)
		.on('end', dragended);
}

/**
 * Shows tooltip with file information
 */
function showTooltip(event, d) {
	const tooltip = d3.select('#tooltip');
	
	// Calculate position, adjusting to stay within viewport
	const tooltipWidth = 400; // max-width from CSS
	const tooltipHeight = 500; // max-height from CSS
	const padding = 10;
	
	let x = event.pageX + padding;
	let y = event.pageY - padding;
	
	// Adjust if tooltip would overflow right edge
	if (x + tooltipWidth > window.innerWidth) {
		x = event.pageX - tooltipWidth - padding;
	}
	
	// Adjust if tooltip would overflow bottom edge
	if (y + tooltipHeight > window.innerHeight) {
		y = event.pageY - tooltipHeight - padding;
	}
	
	// Ensure tooltip doesn't go off left or top
	if (x < 0) x = padding;
	if (y < 0) y = padding;
	
	// Format imports list (max 10 items)
	const imports = d.imports || [];
	const importsList = imports.slice(0, 10).map(imp => `<li>${imp}</li>`).join('');
	const importsMore = imports.length > 10 ? `<li class="more">... and ${imports.length - 10} more</li>` : '';
	
	// Format imported by list (max 10 items)
	const importedBy = d.importedBy || [];
	const importedByList = importedBy.slice(0, 10).map(imp => `<li>${imp}</li>`).join('');
	const importedByMore = importedBy.length > 10 ? `<li class="more">... and ${importedBy.length - 10} more</li>` : '';
	
	let html = `<div><strong>${d.relativePath || d.label}</strong></div>`;
	html += `<div>Language: ${d.language}</div>`;
	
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
	
	tooltip
		.style('left', x + 'px')
		.style('top', y + 'px')
		.html(html)
		.classed('visible', true);
}

/**
 * Hides tooltip
 */
function hideTooltip() {
	d3.select('#tooltip').classed('visible', false);
}

/**
 * Shows loading spinner
 */
function showLoading() {
	const loading = document.getElementById('loading');
	if (loading) {
		loading.classList.remove('hidden');
	}
}

/**
 * Hides loading spinner
 */
function hideLoading() {
	const loading = document.getElementById('loading');
	if (loading) {
		loading.classList.add('hidden');
	}
}

/**
 * Shows a message in the webview
 */
function showMessage(message) {
	const messageEl = document.getElementById('message');
	if (messageEl) {
		messageEl.textContent = message;
		messageEl.classList.remove('hidden');
	}
}

/**
 * Hides the message
 */
function hideMessage() {
	const messageEl = document.getElementById('message');
	if (messageEl) {
		messageEl.classList.add('hidden');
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
