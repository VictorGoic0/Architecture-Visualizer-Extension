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
	 */
	private _getWebviewContent(): string {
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

