import * as path from 'path';

/**
 * Parses import statements from file content.
 * Supports ES6 imports, CommonJS requires, and dynamic imports.
 * 
 * Uses regex patterns to extract import paths without requiring AST parsing,
 * which provides better performance for large codebases.
 * 
 * @param content The file content as a string
 * @param filePath The absolute path to the file (for context, currently unused but reserved for future use)
 * @returns Array of import paths (relative or absolute, excluding node_modules)
 * 
 * @example
 * ```typescript
 * const content = "import foo from './bar'; const baz = require('../utils');";
 * const imports = parseImports(content, '/path/to/file.ts');
 * // Returns: ['./bar', '../utils']
 * ```
 */
export function parseImports(content: string, filePath: string): string[] {
	const imports: string[] = [];

	// ES6 import patterns
	// Matches: import ... from './file' or import './file'
	// Pattern breakdown:
	// - import\s+ : matches "import" followed by whitespace
	// - (?:[\w*{}\s,]+\s+from\s+)? : optional named/default imports with "from"
	// - ['"]([^'"]+)['"] : captures the import path in quotes
	const es6ImportRegex = /import\s+(?:[\w*{}\s,]+\s+from\s+)?['"]([^'"]+)['"]/g;
	
	// CommonJS require patterns
	// Matches: require('./file') or require("../file")
	// Pattern breakdown:
	// - require\s* : matches "require" with optional whitespace
	// - \(['"]([^'"]+)['"]\) : captures the path in parentheses with quotes
	const commonJsRegex = /require\s*\(['"]([^'"]+)['"]\)/g;

	// Dynamic import patterns (detect but don't follow)
	// Matches: await import('./file') or import('./file')
	// Pattern breakdown:
	// - (?:await\s+)? : optional "await" keyword
	// - import\s*\(['"]([^'"]+)['"]\) : captures dynamic import path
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

