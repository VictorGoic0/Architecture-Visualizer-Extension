import * as path from 'path';

/**
 * Parses import statements from file content
 * Supports ES6 imports, CommonJS requires, and dynamic imports
 * @param content The file content as a string
 * @param filePath The absolute path to the file (for context)
 * @returns Array of import paths (relative or absolute)
 */
export function parseImports(content: string, filePath: string): string[] {
	const imports: string[] = [];

	// ES6 import patterns
	// Matches: import ... from './file' or import './file'
	const es6ImportRegex = /import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g;
	
	// CommonJS require patterns
	// Matches: require('./file') or require("../file")
	const commonJsRegex = /require\s*\(['"]([^'"]+)['"]\)/g;

	// Dynamic import patterns (detect but don't follow)
	// Matches: await import('./file') or import('./file')
	const dynamicImportRegex = /(?:await\s+)?import\s*\(['"]([^'"]+)['"]\)/g;

	// Extract ES6 imports
	let match;
	while ((match = es6ImportRegex.exec(content)) !== null) {
		imports.push(match[1]);
	}

	// Extract CommonJS requires
	while ((match = commonJsRegex.exec(content)) !== null) {
		imports.push(match[1]);
	}

	// Extract dynamic imports (for detection, but we won't follow them)
	while ((match = dynamicImportRegex.exec(content)) !== null) {
		imports.push(match[1]);
	}

	// Filter out node_modules imports (anything not starting with . or /)
	// Also filter out absolute paths that are clearly external
	const filtered = imports.filter(importPath => {
		// Keep relative paths (./ or ../)
		if (importPath.startsWith('./') || importPath.startsWith('../')) {
			return true;
		}
		// Keep absolute paths starting with / (workspace root)
		if (importPath.startsWith('/')) {
			return true;
		}
		// Filter out everything else (node_modules, npm packages, etc.)
		return false;
	});

	return filtered;
}

