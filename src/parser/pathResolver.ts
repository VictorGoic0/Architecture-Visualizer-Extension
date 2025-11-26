import * as path from 'path';
import * as fs from 'fs';
import * as vscode from 'vscode';

/**
 * Resolves an import path to an absolute file path.
 * Handles relative paths, missing extensions, and index files.
 * 
 * Resolution strategy:
 * 1. If path starts with '/', resolve from workspace root
 * 2. Otherwise, resolve relative to current file's directory
 * 3. Try exact path first
 * 4. Try with common extensions (.js, .ts, .jsx, .tsx, .mjs, .cjs)
 * 5. If directory, try index files (index.js, index.ts, etc.)
 * 
 * @param importPath The import path from the file (e.g., './utils', '../helper', '/src/app')
 * @param currentFilePath The absolute path of the file containing the import
 * @returns Absolute path if file exists, null otherwise
 * 
 * @example
 * ```typescript
 * // Resolves './utils' relative to current file
 * resolveImportPath('./utils', '/project/src/app.ts')
 * // Returns: '/project/src/utils.ts' (if exists)
 * 
 * // Resolves index file
 * resolveImportPath('./components', '/project/src/app.ts')
 * // Returns: '/project/src/components/index.ts' (if exists)
 * ```
 */
export async function resolveImportPath(
	importPath: string,
	currentFilePath: string
): Promise<string | null> {
	// Get workspace root
	const workspaceFolders = vscode.workspace.workspaceFolders;
	if (!workspaceFolders || workspaceFolders.length === 0) {
		return null;
	}
	const workspaceRoot = workspaceFolders[0].uri.fsPath;

	// Resolve the base path
	let resolvedPath: string;
	
	if (importPath.startsWith('/')) {
		// Absolute path from workspace root (e.g., '/src/utils')
		resolvedPath = path.join(workspaceRoot, importPath);
	} else {
		// Relative path from current file (e.g., './utils' or '../helper')
		const currentDir = path.dirname(currentFilePath);
		resolvedPath = path.resolve(currentDir, importPath);
	}

	// Normalize the path (handles '..', '.', etc.)
	resolvedPath = path.normalize(resolvedPath);

	// Check if it's already a file with extension
	if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isFile()) {
		return resolvedPath;
	}

	// Try with common extensions (handles imports without extensions)
	// Order matters: try .ts/.tsx before .js/.jsx for TypeScript projects
	const extensions = ['.js', '.ts', '.jsx', '.tsx', '.mjs', '.cjs'];
	for (const ext of extensions) {
		const pathWithExt = resolvedPath + ext;
		if (fs.existsSync(pathWithExt) && fs.statSync(pathWithExt).isFile()) {
			return pathWithExt;
		}
	}

	// Check if it's a directory and try index files
	// Handles cases like: import './components' → './components/index.ts'
	if (fs.existsSync(resolvedPath) && fs.statSync(resolvedPath).isDirectory()) {
		const indexFiles = ['index.js', 'index.ts', 'index.jsx', 'index.tsx'];
		for (const indexFile of indexFiles) {
			const indexPath = path.join(resolvedPath, indexFile);
			if (fs.existsSync(indexPath) && fs.statSync(indexPath).isFile()) {
				return indexPath;
			}
		}
	}

	return null;
}

