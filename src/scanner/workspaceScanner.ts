import * as vscode from 'vscode';
import * as path from 'path';

/**
 * Represents a file node in the workspace
 */
export interface FileNode {
	path: string;           // Absolute path
	relativePath: string;   // Relative to workspace root
	language: 'javascript' | 'typescript';
}

/**
 * Scans the workspace for JavaScript and TypeScript files
 * @returns Promise resolving to an array of FileNode objects
 */
export async function scanWorkspace(): Promise<FileNode[]> {
	const workspaceFolders = vscode.workspace.workspaceFolders;
	
	if (!workspaceFolders || workspaceFolders.length === 0) {
		throw new Error('No workspace folder open');
	}

	const workspaceRoot = workspaceFolders[0].uri.fsPath;
	
	// Get exclude patterns from configuration
	const config = vscode.workspace.getConfiguration('architectureVisualizer');
	const excludePatterns = config.get<string[]>('excludePatterns', [
		'**/node_modules/**',
		'**/dist/**',
		'**/build/**'
	]);

	// Find all JS/TS files
	const includePattern = '**/*.{js,jsx,ts,tsx,mjs,cjs}';
	const excludePattern = `{${excludePatterns.join(',')}}`;
	
	const files = await vscode.workspace.findFiles(
		includePattern,
		excludePattern
	);

	// Map to FileNode array
	const fileNodes: FileNode[] = files.map(file => {
		const absolutePath = file.fsPath;
		const relativePath = path.relative(workspaceRoot, absolutePath);
		const language = detectLanguage(absolutePath);
		
		return {
			path: absolutePath,
			relativePath: relativePath,
			language: language
		};
	});

	return fileNodes;
}

/**
 * Detects the language of a file based on its extension
 * @param filePath The absolute path to the file
 * @returns 'javascript' or 'typescript'
 */
function detectLanguage(filePath: string): 'javascript' | 'typescript' {
	const ext = path.extname(filePath).toLowerCase();
	
	// TypeScript extensions
	if (ext === '.ts' || ext === '.tsx') {
		return 'typescript';
	}
	
	// JavaScript extensions (default)
	return 'javascript';
}

