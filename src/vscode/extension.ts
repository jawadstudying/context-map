// @category: vscode.integration, vscode.commands
// @summary: Registers Context Map commands and bridges VS Code workspace data to core logic.
// @note: Core modules handle parsing and output; this layer only gathers inputs and triggers generation.
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

import { buildProjectMap } from '../core/map/buildProjectMap';
import { writeProjectMapJson } from '../core/output/writeProjectMapJson';

const includeGlob = '**/*';
const excludeGlob =
  '{**/node_modules/**,**/.git/**,**/dist/**,**/out/**,**/build/**,**/.vscode/**}';

export function activate(context: vscode.ExtensionContext): void {
  // @codeblock: register_generate_default
  // @summary: Registers the default map generation command.
  const disposable = vscode.commands.registerCommand('contextMap.generateDefault', async () => {
    // @codeblock: generate_default_map
    // @summary: Resolves workspace, scans files, builds the map, writes output, and notifies.
    const workspaceFolders = vscode.workspace.workspaceFolders;
    if (!workspaceFolders || workspaceFolders.length === 0) {
      vscode.window.showErrorMessage('Context Map: No workspace folder open.');
      return;
    }

    const rootPath = workspaceFolders[0].uri.fsPath;
    const categoriesPath = path.join(rootPath, 'categories.txt');
    const categoriesFile = fs.existsSync(categoriesPath) ? categoriesPath : undefined;

    const uris = await vscode.workspace.findFiles(includeGlob, excludeGlob);
    const filePaths = uris.map((uri) => uri.fsPath);

    const outputPath = path.join(rootPath, 'project-map.json');
    const projectMap = buildProjectMap({
      rootPath,
      filePaths,
      categoriesFile,
      outputPath,
    });

    writeProjectMapJson(outputPath, projectMap);
    vscode.window.showInformationMessage('Context Map: Generated project-map.json.');
  });

  context.subscriptions.push(disposable);
}

export function deactivate(): void {}
