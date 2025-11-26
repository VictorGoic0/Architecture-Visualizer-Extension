import * as vscode from 'vscode';
import { scanWorkspace } from './scanner/workspaceScanner';
import { buildGraph } from './graph/graphBuilder';
import { ArchitecturePanel } from './webview/panel';
import { FileWatcher, updateGraph } from './watcher/fileWatcher';

let fileWatcher: FileWatcher | undefined;

export function activate(context: vscode.ExtensionContext) {
	console.log('Architecture Visualizer extension is now active');

	// Initialize file watcher for auto-refresh
	fileWatcher = new FileWatcher(updateGraph);
	context.subscriptions.push({
		dispose: () => {
			if (fileWatcher) {
				fileWatcher.dispose();
			}
		}
	});

	// Register show command
	const showCommand = vscode.commands.registerCommand('architecture-visualizer.show', async () => {
		// Create or show the webview panel
		ArchitecturePanel.createOrShow(context.extensionPath);

		// Show progress notification
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: "Architecture Visualizer",
			cancellable: false
		}, async (progress) => {
			progress.report({ increment: 0, message: "Scanning workspace..." });
			
			try {
				const files = await scanWorkspace();
				progress.report({ increment: 50, message: `Found ${files.length} files, building graph...` });

				// Build dependency graph
				const graph = await buildGraph(files);
				progress.report({ increment: 100, message: "Complete!" });

				// Update the webview with graph data
				if (ArchitecturePanel.currentPanel) {
					ArchitecturePanel.currentPanel.updateGraph(graph);
				}

				console.log(`Graph built: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
			} catch (error) {
				vscode.window.showErrorMessage(`Error scanning workspace: ${error}`);
			}
		});
	});

	// Register refresh command
	const refreshCommand = vscode.commands.registerCommand('architecture-visualizer.refresh', async () => {
		// Create or show the webview panel
		ArchitecturePanel.createOrShow(context.extensionPath);

		// Show progress notification
		await vscode.window.withProgress({
			location: vscode.ProgressLocation.Notification,
			title: "Architecture Visualizer",
			cancellable: false
		}, async (progress) => {
			progress.report({ increment: 0, message: "Refreshing..." });
			
			try {
				const files = await scanWorkspace();
				progress.report({ increment: 50, message: `Found ${files.length} files, building graph...` });

				// Build dependency graph
				const graph = await buildGraph(files);
				progress.report({ increment: 100, message: "Complete!" });

				// Update the webview with graph data
				if (ArchitecturePanel.currentPanel) {
					ArchitecturePanel.currentPanel.updateGraph(graph);
				}

				console.log(`Graph refreshed: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
			} catch (error) {
				vscode.window.showErrorMessage(`Error refreshing: ${error}`);
			}
		});
	});

	context.subscriptions.push(showCommand, refreshCommand);
}

export function deactivate() {
	if (fileWatcher) {
		fileWatcher.dispose();
	}
}

