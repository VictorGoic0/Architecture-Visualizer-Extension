import * as vscode from 'vscode';
import { scanWorkspace } from './scanner/workspaceScanner';

export function activate(context: vscode.ExtensionContext) {
	console.log('Architecture Visualizer extension is now active');

	// Register show command
	const showCommand = vscode.commands.registerCommand('architecture-visualizer.show', async () => {
		vscode.window.showInformationMessage('Architecture Visualizer: Scanning workspace...');
		
		try {
			const files = await scanWorkspace();
			vscode.window.showInformationMessage(`Found ${files.length} JavaScript/TypeScript files`);
			console.log(`Scanned ${files.length} files`);
		} catch (error) {
			vscode.window.showErrorMessage(`Error scanning workspace: ${error}`);
		}
	});

	// Register refresh command
	const refreshCommand = vscode.commands.registerCommand('architecture-visualizer.refresh', async () => {
		vscode.window.showInformationMessage('Architecture Visualizer: Refreshing...');
		
		try {
			const files = await scanWorkspace();
			vscode.window.showInformationMessage(`Refreshed: Found ${files.length} files`);
		} catch (error) {
			vscode.window.showErrorMessage(`Error refreshing: ${error}`);
		}
	});

	context.subscriptions.push(showCommand, refreshCommand);
}

export function deactivate() {}

