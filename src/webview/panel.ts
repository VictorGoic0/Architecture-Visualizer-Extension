import * as vscode from 'vscode';
import * as path from 'path';
import { DependencyGraph } from '../graph/graphBuilder';

/**
 * Manages the Architecture Visualizer webview panel
 * Uses singleton pattern to prevent multiple panels
 */
export class ArchitecturePanel {
	public static currentPanel: ArchitecturePanel | undefined;
	public static readonly viewType = 'architectureView';

	private readonly _panel: vscode.WebviewPanel;
	private readonly _extensionPath: string;
	private _disposables: vscode.Disposable[] = [];
	private _isLargeRepo: boolean = false;

	private constructor(panel: vscode.WebviewPanel, extensionPath: string) {
		this._panel = panel;
		this._extensionPath = extensionPath;

		// Set the webview's initial html content
		this._panel.webview.html = this._getWebviewContent();

		// Listen for when the panel is disposed
		// This happens when the user closes the panel or when the panel is closed programmatically
		this._panel.onDidDispose(() => this.dispose(), null, this._disposables);

		// Handle messages from the webview
		this._panel.webview.onDidReceiveMessage(
			message => {
				switch (message.type) {
					case 'open-file':
						this._handleOpenFile(message.filePath);
						return;
					case 'refresh':
						vscode.commands.executeCommand('architecture-visualizer.refresh');
						return;
				}
			},
			null,
			this._disposables
		);
	}

	/**
	 * Creates or shows the webview panel
	 */
	public static createOrShow(extensionPath: string) {
		const column = vscode.window.activeTextEditor
			? vscode.window.activeTextEditor.viewColumn
			: undefined;

		// If we already have a panel, show it
		if (ArchitecturePanel.currentPanel) {
			ArchitecturePanel.currentPanel._panel.reveal(column);
			return;
		}

		// Otherwise, create a new panel
		const panel = vscode.window.createWebviewPanel(
			ArchitecturePanel.viewType,
			'Architecture Visualization',
			column || vscode.ViewColumn.Two,
			{
				enableScripts: true,
				localResourceRoots: [
					vscode.Uri.file(path.join(extensionPath, 'media'))
				],
				retainContextWhenHidden: true
			}
		);

		ArchitecturePanel.currentPanel = new ArchitecturePanel(panel, extensionPath);
	}

	/**
	 * Updates the graph data in the webview
	 */
	public updateGraph(graph: DependencyGraph) {
		if (this._panel) {
			// Task 1.1: Check if this is a large repo (>=1000 nodes)
			const isLargeRepo = graph.nodes.length >= 1000;
			
			// Task 1.2: Store the flag
			// If repo size changed, we need to reload the webview with correct mode
			if (isLargeRepo !== this._isLargeRepo) {
				this._isLargeRepo = isLargeRepo;
				// Reload webview content with correct mode
				this._panel.webview.html = this._getWebviewContent();
			}
			
			// Task 1.5: Send graph data (works for both SVG and Canvas modes)
			this._panel.webview.postMessage({
				type: 'graph-update',
				data: graph
			});
		}
	}

	/**
	 * Shows a message in the webview
	 */
	public showMessage(message: string) {
		if (this._panel) {
			this._panel.webview.postMessage({
				type: 'show-message',
				message: message
			});
		}
	}

	/**
	 * Handles file open requests from the webview
	 */
	private _handleOpenFile(filePath: string) {
		const uri = vscode.Uri.file(filePath);
		vscode.window.showTextDocument(uri);
	}

	/**
	 * Gets the HTML content for the webview
	 * Task 1.3: Conditionally loads SVG or Canvas mode based on repo size
	 */
	private _getWebviewContent(): string {
		// Task 1.3: Conditionally load based on repo size
		if (this._isLargeRepo) {
			// Canvas mode for large repos
			return this._getCanvasWebviewContent();
		} else {
			// SVG mode for small repos (existing)
			return this._getSVGWebviewContent();
		}
	}

	/**
	 * Gets the HTML content for SVG mode (small repos)
	 */
	private _getSVGWebviewContent(): string {
		// Get paths to local resources
		const scriptPath = this._panel.webview.asWebviewUri(
			vscode.Uri.file(path.join(this._extensionPath, 'media', 'graph.js'))
		);
		const stylePath = this._panel.webview.asWebviewUri(
			vscode.Uri.file(path.join(this._extensionPath, 'media', 'styles.css'))
		);

		return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Architecture Visualization</title>
	<link rel="stylesheet" href="${stylePath}">
	<script src="https://d3js.org/d3.v7.min.js"></script>
</head>
<body>
	<div id="loading" class="loading">
		<div class="spinner"></div>
		<div class="loading-text">Loading graph...</div>
	</div>
	<div id="message" class="message hidden"></div>
	<div id="graph"></div>
	<div id="tooltip" class="tooltip"></div>
	<div class="controls">
		<div class="zoom-controls">
			<button id="zoom-out" class="zoom-btn" title="Zoom out (-)">−</button>
			<span id="zoom-level" class="zoom-level">100%</span>
			<button id="zoom-in" class="zoom-btn" title="Zoom in (+)">+</button>
			<button id="zoom-reset" class="zoom-btn" title="Reset zoom (0)">Reset</button>
		</div>
		<div class="search-container">
			<input type="text" id="search-input" class="search-input" placeholder="Search files..." />
			<button id="search-clear" class="search-clear" title="Clear search">×</button>
			<span id="search-count" class="search-count"></span>
		</div>
		<label class="toggle-label">
			<input type="checkbox" id="size-toggle">
			<span>Size by Dependencies</span>
		</label>
		<button id="refresh-btn" class="refresh-btn" title="Refresh graph">⟳ Refresh</button>
	</div>
	<script src="${scriptPath}"></script>
</body>
</html>`;
	}

	/**
	 * Gets the HTML content for Canvas mode (large repos)
	 * Task 1.4: Load canvas mode files
	 */
	private _getCanvasWebviewContent(): string {
		// Task 1.4: Get paths to canvas mode resources
		const scriptPath = this._panel.webview.asWebviewUri(
			vscode.Uri.file(path.join(this._extensionPath, 'media', 'canvasGraph.js'))
		);
		const stylePath = this._panel.webview.asWebviewUri(
			vscode.Uri.file(path.join(this._extensionPath, 'media', 'canvasStyles.css'))
		);

		return `<!DOCTYPE html>
<html lang="en">
<head>
	<meta charset="UTF-8">
	<meta name="viewport" content="width=device-width, initial-scale=1.0">
	<title>Architecture Visualization (Canvas Mode)</title>
	<link rel="stylesheet" href="${stylePath}">
	<script src="https://d3js.org/d3.v7.min.js"></script>
</head>
<body>
	<div id="loading" class="loading">
		<div class="spinner"></div>
		<div class="loading-text">Loading graph...</div>
	</div>
	<div id="message" class="message hidden"></div>
	<canvas id="graphCanvas"></canvas>
	<div id="tooltip" class="tooltip"></div>
	<div id="nodes-traveled-slideout" class="nodes-traveled-slideout">
		<div class="slideout-header">
			<h3>Nodes Traveled</h3>
			<button id="slideout-close" class="slideout-close" title="Close">×</button>
		</div>
		<div id="nodes-traveled-list" class="nodes-traveled-list">
			<div class="empty-state">No nodes traveled yet</div>
		</div>
	</div>
	<div id="compass" class="compass">
		<svg width="40" height="40" viewBox="0 0 40 40">
			<defs>
				<marker id="arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
					<polygon points="0 0, 10 3, 0 6" fill="#4a9eff" />
				</marker>
			</defs>
			<line id="compass-arrow" x1="20" y1="20" x2="20" y2="8" stroke="#4a9eff" stroke-width="2" marker-end="url(#arrowhead)" />
		</svg>
	</div>
	<div class="controls">
		<div class="controls-container">
			<div class="zoom-controls">
				<button id="zoom-out" class="zoom-btn" title="Zoom out (-)">−</button>
				<span id="zoom-level" class="zoom-level">100%</span>
				<button id="zoom-in" class="zoom-btn" title="Zoom in (+)">+</button>
				<button id="zoom-reset" class="zoom-btn" title="Reset zoom (0)">Reset</button>
			</div>
			<div class="search-container">
				<input type="text" id="node-search-input" class="search-input" placeholder="Search by file name..." />
				<button id="node-search-clear" class="search-clear" title="Clear node search">×</button>
				<span id="node-search-count" class="search-count"></span>
			</div>
			<div class="nodes-traveled-container">
				<div id="nodes-traveled-counter" class="nodes-traveled-counter">Nodes traveled: 0</div>
				<button id="view-nodes-traveled-btn" class="view-nodes-traveled-btn" title="View nodes traveled">View nodes traveled</button>
			</div>
			<label class="toggle-label">
				<input type="checkbox" id="size-toggle">
				<span>Size by Dependencies</span>
			</label>
			<button id="refresh-btn" class="refresh-btn" title="Refresh graph">⟳ Refresh</button>
		</div>
	</div>
	<script src="${scriptPath}"></script>
</body>
</html>`;
	}

	/**
	 * Disposes of the panel and cleans up resources
	 */
	public dispose() {
		ArchitecturePanel.currentPanel = undefined;

		// Clean up our resources
		this._panel.dispose();

		while (this._disposables.length) {
			const x = this._disposables.pop();
			if (x) {
				x.dispose();
			}
		}
	}
}

