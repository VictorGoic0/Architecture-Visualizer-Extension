import * as vscode from 'vscode';
import * as path from 'path';
import { FileNode } from '../scanner/workspaceScanner';
import { parseImports } from '../parser/importParser';
import { resolveImportPath } from '../parser/pathResolver';

/**
 * Represents a node in the dependency graph (a file)
 */
export interface GraphNode {
	id: string;              // Absolute path
	label: string;           // Filename
	relativePath: string;     // For display
	language: string;
	inDegree: number;        // How many files import this
	outDegree: number;       // How many files this imports
	imports: string[];       // Relative paths of files this imports
	importedBy: string[];    // Relative paths of files that import this
}

/**
 * Represents an edge in the dependency graph (an import relationship)
 */
export interface GraphEdge {
	source: string;          // Source file path (id)
	target: string;           // Target file path (id)
}

/**
 * Complete dependency graph structure
 */
export interface DependencyGraph {
	nodes: GraphNode[];
	edges: GraphEdge[];
	metadata: {
		totalFiles: number;
		totalDependencies: number;
		timestamp: number;
	};
}

/**
 * Builds a dependency graph from scanned files
 * @param files Array of FileNode objects from workspace scanner
 * @param outputChannel Optional output channel for logging errors
 * @returns Promise resolving to a DependencyGraph
 */
export async function buildGraph(
	files: FileNode[],
	outputChannel?: vscode.OutputChannel
): Promise<DependencyGraph> {
	// Create nodes for each file with initial degrees = 0
	const nodes: GraphNode[] = files.map(file => ({
		id: file.path,
		label: path.basename(file.path),
		relativePath: file.relativePath,
		language: file.language,
		inDegree: 0,
		outDegree: 0,
		imports: [],
		importedBy: []
	}));

	// Create Map for fast node lookup by file path
	const nodeMap = new Map<string, GraphNode>();
	nodes.forEach(node => {
		nodeMap.set(node.id, node);
	});

	const edges: GraphEdge[] = [];

	// For each file: read content, parse imports, resolve paths, create edges
	for (const file of files) {
		try {
			// Read file content using VS Code workspace API
			const fileUri = vscode.Uri.file(file.path);
			const fileData = await vscode.workspace.fs.readFile(fileUri);
			const content = Buffer.from(fileData).toString('utf-8');

			// Parse imports from file content
			const imports = parseImports(content, file.path);

			// For each import: resolve path and create edge if it exists in graph
			const sourceNode = nodeMap.get(file.path);
			
			for (const importPath of imports) {
				const resolvedPath = await resolveImportPath(importPath, file.path);

				if (resolvedPath && nodeMap.has(resolvedPath)) {
					const targetNode = nodeMap.get(resolvedPath);
					
					// Create edge
					edges.push({
						source: file.path,
						target: resolvedPath
					});

					// Increment degrees
					if (sourceNode && targetNode) {
						sourceNode.outDegree++;
						targetNode.inDegree++;
						
						// Track imports (store relative path for display)
						if (targetNode.relativePath) {
							sourceNode.imports.push(targetNode.relativePath);
						}
						
						// Track imported by (store relative path for display)
						if (sourceNode.relativePath) {
							targetNode.importedBy.push(sourceNode.relativePath);
						}
					}
				}
			}
		} catch (error) {
			// Skip files that can't be read (permissions, etc.)
			const errorMessage = `Failed to read file ${file.path}: ${error}`;
			console.warn(errorMessage);
			outputChannel?.appendLine(`Warning: ${errorMessage}`);
		}
	}

	// Add metadata
	const metadata = {
		totalFiles: nodes.length,
		totalDependencies: edges.length,
		timestamp: Date.now()
	};

	return {
		nodes,
		edges,
		metadata
	};
}

