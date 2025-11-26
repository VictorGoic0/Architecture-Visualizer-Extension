// VS Code API for sending messages back to extension
const vscode = acquireVsCodeApi();

// Message listener for receiving graph data from extension
window.addEventListener('message', event => {
	const message = event.data;
	
	switch (message.type) {
		case 'graph-update':
			renderGraph(message.data);
			break;
	}
});

/**
 * Renders the dependency graph using D3.js
 * This is a placeholder - full implementation will be in Task 5
 * @param {Object} graphData - The dependency graph data
 */
function renderGraph(graphData) {
	console.log('Received graph data:', graphData);
	console.log(`Nodes: ${graphData.nodes.length}, Edges: ${graphData.edges.length}`);
	
	// Placeholder: Just log for now, full D3.js implementation in Task 5
	const container = d3.select('#graph');
	container.html(`
		<div style="padding: 20px; color: #ccc;">
			<h2>Architecture Visualization</h2>
			<p>Nodes: ${graphData.nodes.length}</p>
			<p>Dependencies: ${graphData.edges.length}</p>
			<p>Full D3.js visualization will be implemented in Task 5</p>
		</div>
	`);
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

