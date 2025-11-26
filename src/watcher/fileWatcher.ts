import * as vscode from 'vscode';
import { scanWorkspace } from '../scanner/workspaceScanner';
import { buildGraph } from '../graph/graphBuilder';
import { ArchitecturePanel } from '../webview/panel';
import { debounce } from '../utils/debounce';

/**
 * Manages file system watching and automatic graph updates
 */
export class FileWatcher {
	private watcher: vscode.FileSystemWatcher | undefined;
	private updateCallback: (() => void) | undefined;

	/**
	 * Creates a file system watcher and sets up event handlers
	 * @param onUpdate Callback function to execute when files change
	 */
	constructor(onUpdate: () => void) {
		this.updateCallback = onUpdate;
		this.createWatcher();
	}

	/**
	 * Creates the file system watcher
	 */
	private createWatcher() {
		// Create watcher for JS/TS files
		this.watcher = vscode.workspace.createFileSystemWatcher(
			'**/*.{js,jsx,ts,tsx}'
		);

		// Check if auto-refresh is enabled
		const config = vscode.workspace.getConfiguration('architectureVisualizer');
		const autoRefresh = config.get<boolean>('autoRefresh', true);

		if (!autoRefresh) {
			return; // Don't set up handlers if auto-refresh is disabled
		}

		// Create debounced update function (500ms delay)
		const debouncedUpdate = debounce(() => {
			if (this.updateCallback) {
				this.updateCallback();
			}
		}, 500);

		// Handle file changes
		this.watcher.onDidChange(debouncedUpdate);
		
		// Handle file creation
		this.watcher.onDidCreate(debouncedUpdate);
		
		// Handle file deletion
		this.watcher.onDidDelete(debouncedUpdate);
	}

	/**
	 * Disposes of the file watcher
	 */
	public dispose() {
		if (this.watcher) {
			this.watcher.dispose();
		}
	}
}

/**
 * Updates the graph by rescanning workspace and rebuilding
 * This function is called when files change
 */
export async function updateGraph() {
	try {
		// Only update if panel is open
		if (!ArchitecturePanel.currentPanel) {
			return;
		}

		// Show progress notification
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: "Architecture Visualizer",
			cancellable: false
		}, async (progress) => {
			progress.report({ increment: 0, message: "File Modified: Refreshing..." });
			
			// Rescan workspace
			const files = await scanWorkspace();
			progress.report({ increment: 50, message: `Found ${files.length} files, building graph...` });
			
			// Rebuild graph
			const graph = await buildGraph(files);
			progress.report({ increment: 100, message: "Complete!" });
			
			// Update webview
			if (ArchitecturePanel.currentPanel) {
				ArchitecturePanel.currentPanel.updateGraph(graph);
			}

			console.log(`Graph updated: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
		});
	} catch (error) {
		console.error('Error updating graph:', error);
		vscode.window.showErrorMessage(`Error updating graph: ${error}`);
	}
}

