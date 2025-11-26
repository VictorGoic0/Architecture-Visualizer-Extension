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

/**
 * Renders the dependency graph using D3.js
 * @param {Object} graphData - The dependency graph data
 */
function renderGraph(graphData) {
	console.log('Received graph data:', graphData);
	console.log(`Nodes: ${graphData.nodes.length}, Edges: ${graphData.edges.length}`);
	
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
	const zoom = d3.zoom()
		.scaleExtent([0.1, 4])
		.on('zoom', (event) => {
			container.attr('transform', event.transform);
		});
	
	svg.call(zoom);
	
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
	const x = event.pageX + 10;
	const y = event.pageY - 10;
	
	tooltip
		.style('left', x + 'px')
		.style('top', y + 'px')
		.html(`
			<div><strong>${d.relativePath || d.label}</strong></div>
			<div>Dependencies: ${d.outDegree} imports</div>
			<div>Imported by: ${d.inDegree} files</div>
			<div>Language: ${d.language}</div>
		`)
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
