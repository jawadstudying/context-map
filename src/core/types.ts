// @category: core.types
// @summary: Defines the canonical interfaces for configuration and the project map model.
// @note: Shared types keep core modules aligned on a single in-memory schema.
export interface ContextMapConfig {
  rootPath: string;
  categoriesFile?: string;
  outputPath?: string;
}

export interface ProjectMap {
  schemaVersion: number;
  categories: Category[];
}

export interface Category {
  name: string;
  description?: string;
  notes?: string[];
  files: FileNode[];
}

export interface FileNode {
  path: string;
  summary: string;
  notes?: string[];
  categories: string[];
  codeblocks?: CodeBlock[];
}

export interface CodeBlock {
  id: string;
  summary: string;
  notes?: string[];
}
