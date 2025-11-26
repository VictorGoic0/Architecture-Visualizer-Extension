import * as vscode from 'vscode';
import { scanWorkspace } from './scanner/workspaceScanner';
import { buildGraph } from './graph/graphBuilder';
import { ArchitecturePanel } from './webview/panel';
import { FileWatcher, updateGraph } from './watcher/fileWatcher';

let fileWatcher: FileWatcher | undefined;
let statusBarItem: vscode.StatusBarItem | undefined;
let outputChannel: vscode.OutputChannel | undefined;

export function activate(context: vscode.ExtensionContext) {
	console.log('Architecture Visualizer extension is now active');

	// Create output channel for logging
	outputChannel = vscode.window.createOutputChannel('Architecture Visualizer');
	context.subscriptions.push(outputChannel);

	// Create status bar item
	statusBarItem = vscode.window.createStatusBarItem(
		vscode.StatusBarAlignment.Right,
		100
	);
	statusBarItem.text = '$(graph) Architecture';
	statusBarItem.tooltip = 'Show Architecture Visualization';
	statusBarItem.command = 'architecture-visualizer.show';
	
	// Show status bar only if workspace contains JS/TS files
	updateStatusBarVisibility();
	context.subscriptions.push(statusBarItem);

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
			outputChannel?.appendLine('Starting workspace scan...');
			
			try {
				const files = await scanWorkspace();
				outputChannel?.appendLine(`Found ${files.length} JavaScript/TypeScript files`);
				progress.report({ increment: 50, message: `Found ${files.length} files, building graph...` });

				if (files.length === 0) {
					outputChannel?.appendLine('Warning: No JavaScript/TypeScript files found in workspace');
					if (ArchitecturePanel.currentPanel) {
						ArchitecturePanel.currentPanel.showMessage('No JavaScript/TypeScript files found in workspace');
					}
					return;
				}

				// Build dependency graph
				const graph = await buildGraph(files, outputChannel);
				outputChannel?.appendLine(`Graph built: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
				progress.report({ increment: 100, message: "Complete!" });

				// Update the webview with graph data
				if (ArchitecturePanel.currentPanel) {
					ArchitecturePanel.currentPanel.updateGraph(graph);
				}

				console.log(`Graph built: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : String(error);
				outputChannel?.appendLine(`Error: ${errorMessage}`);
				outputChannel?.show(true);
				vscode.window.showErrorMessage(`Error scanning workspace: ${errorMessage}`);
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
			outputChannel?.appendLine('Refreshing graph...');
			
			try {
				const files = await scanWorkspace();
				outputChannel?.appendLine(`Found ${files.length} JavaScript/TypeScript files`);
				progress.report({ increment: 50, message: `Found ${files.length} files, building graph...` });

				if (files.length === 0) {
					outputChannel?.appendLine('Warning: No JavaScript/TypeScript files found in workspace');
					if (ArchitecturePanel.currentPanel) {
						ArchitecturePanel.currentPanel.showMessage('No JavaScript/TypeScript files found in workspace');
					}
					return;
				}

				// Build dependency graph
				const graph = await buildGraph(files, outputChannel);
				outputChannel?.appendLine(`Graph refreshed: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
				progress.report({ increment: 100, message: "Complete!" });

				// Update the webview with graph data
				if (ArchitecturePanel.currentPanel) {
					ArchitecturePanel.currentPanel.updateGraph(graph);
				}

				console.log(`Graph refreshed: ${graph.nodes.length} nodes, ${graph.edges.length} edges`);
			} catch (error) {
				const errorMessage = error instanceof Error ? error.message : String(error);
				outputChannel?.appendLine(`Error: ${errorMessage}`);
				outputChannel?.show(true);
				vscode.window.showErrorMessage(`Error refreshing: ${errorMessage}`);
			}
		});
	});

	// Update status bar visibility when workspace changes
	vscode.workspace.onDidChangeWorkspaceFolders(() => {
		updateStatusBarVisibility();
	});

	context.subscriptions.push(showCommand, refreshCommand);
}

/**
 * Updates the visibility of the status bar item based on workspace contents
 */
async function updateStatusBarVisibility() {
	if (!statusBarItem) {
		return;
	}

	try {
		const files = await scanWorkspace();
		if (files.length > 0) {
			statusBarItem.show();
		} else {
			statusBarItem.hide();
		}
	} catch (error) {
		// Hide status bar if there's an error (e.g., no workspace)
		statusBarItem.hide();
	}
}

export function deactivate() {
	if (fileWatcher) {
		fileWatcher.dispose();
	}
	if (statusBarItem) {
		statusBarItem.dispose();
	}
}

