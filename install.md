 Using Your Extension in Real VS Code (Local Install)
Option A: Install from VSIX (RECOMMENDED - 5 minutes)
Step 1: Package your extension
bashcd architecture-visualizer

# Install vsce (VS Code Extension Manager)
npm install -g @vscode/vsce

# Package extension
vsce package
# Creates: architecture-visualizer-0.0.1.vsix
Step 2: Install in VS Code
GUI Method:

Open VS Code (your regular one, not Extension Development Host)
Click Extensions icon (Ctrl+Shift+X)
Click "..." menu (top right of Extensions panel)
Choose "Install from VSIX..."
Select your architecture-visualizer-0.0.1.vsix file
Reload VS Code

Command line method:
bashcode --install-extension architecture-visualizer-0.0.1.vsix
Done! Your extension is now installed like any other extension.