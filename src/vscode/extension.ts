// @category: vscode.integration, vscode.commands, vscode.profiles
// @summary: Registers Context Map commands and bridges VS Code workspace data to core logic.
// @note: Core modules handle parsing and output; this layer only gathers inputs and triggers generation.
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';

import { buildProjectMap } from '../core/map/buildProjectMap';
import { writeProjectMapJson } from '../core/output/writeProjectMapJson';
import { ContextConfig, ProfileConfig } from '../core/types';

const includeGlob = '**/*';
const excludeGlob =
  '{**/node_modules/**,**/.git/**,**/dist/**,**/out/**,**/build/**,**/.vscode/**}';

// @codeblock: normalize_profile
// @summary: Validates and normalizes a profile definition from config JSON.
function normalizeProfile(profile: unknown): ProfileConfig | undefined {
  if (!profile || typeof profile !== 'object') {
    return undefined;
  }

  const includeCategories = (profile as { includeCategories?: unknown }).includeCategories;
  if (!Array.isArray(includeCategories)) {
    return undefined;
  }

  const normalized = includeCategories
    .filter((value): value is string => typeof value === 'string')
    .map((value) => value.trim())
    .filter(Boolean);

  return { includeCategories: normalized };
}

// @codeblock: read_context_config
// @summary: Reads and parses context.config.json if present, otherwise returns undefined.
function readContextConfig(configPath: string): ContextConfig | undefined {
  if (!fs.existsSync(configPath)) {
    return undefined;
  }

  try {
    const raw = fs.readFileSync(configPath, 'utf8');
    const parsed = JSON.parse(raw) as ContextConfig;
    if (!parsed || typeof parsed !== 'object') {
      return undefined;
    }
    return parsed;
  } catch {
    return undefined;
  }
}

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
    const configPath = path.join(rootPath, 'context.config.json');
    const contextConfig = readContextConfig(configPath);

    let activeProfile: ProfileConfig | undefined;
    if (contextConfig?.profiles && Object.keys(contextConfig.profiles).length > 0) {
      // @codeblock: select_profile
      // @summary: Prompts for a profile selection when context.config.json is present.
      const profileNames = Object.keys(contextConfig.profiles);
      const items = [
        { label: 'Default (All)', profileName: undefined },
        ...profileNames.map((name) => ({ label: name, profileName: name })),
      ];

      const selection = await vscode.window.showQuickPick(items, {
        placeHolder: 'Select a Context Map profile (or Default for all categories)',
      });

      if (selection?.profileName) {
        activeProfile = normalizeProfile(contextConfig.profiles[selection.profileName]);
      }
    }

    const uris = await vscode.workspace.findFiles(includeGlob, excludeGlob);
    const filePaths = uris.map((uri) => uri.fsPath);

    const outputPath = path.join(rootPath, 'project-map.json');
    const projectMap = buildProjectMap({
      rootPath,
      filePaths,
      categoriesFile,
      outputPath,
      activeProfile,
    });

    writeProjectMapJson(outputPath, projectMap);
    vscode.window.showInformationMessage('Context Map: Generated project-map.json.');
  });

  context.subscriptions.push(disposable);
}

export function deactivate(): void {}
