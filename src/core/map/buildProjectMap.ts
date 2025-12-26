import * as path from 'path';

import { parseFileAnnotations } from '../annotations/parseFileAnnotations';
import { parseCategories } from '../categories/parseCategories';
import { Category, ContextMapConfig, ProjectMap } from '../types';

// @category: core.map.build
// @summary: Orchestrates parsing and builds the final ProjectMap structure.
// @note: Merges defined categories with any categories referenced in files.
type BuildProjectMapInput = ContextMapConfig & {
  filePaths: string[];
};

// @codeblock: build_project_map
// @summary: Resolves paths, parses categories and files, and assembles the map output.
export function buildProjectMap(config: BuildProjectMapInput): ProjectMap {
  const rootPath = path.resolve(config.rootPath);
  const categoriesFile = config.categoriesFile ?? 'categories.txt';
  const categoriesPath = path.isAbsolute(categoriesFile)
    ? categoriesFile
    : path.join(rootPath, categoriesFile);

  const categoryMap = new Map<string, Category>();
  const categoryOrder: string[] = [];

  for (const category of parseCategories(categoriesPath)) {
    if (!categoryMap.has(category.name)) {
      categoryMap.set(category.name, category);
      categoryOrder.push(category.name);
    }
  }

  for (const filePath of config.filePaths ?? []) {
    const absolutePath = path.isAbsolute(filePath) ? filePath : path.join(rootPath, filePath);
    const fileNode = parseFileAnnotations(absolutePath, rootPath);
    if (!fileNode) {
      continue;
    }

    for (const categoryName of fileNode.categories) {
      let category = categoryMap.get(categoryName);
      if (!category) {
        category = {
          name: categoryName,
          files: [],
        };
        categoryMap.set(categoryName, category);
        categoryOrder.push(categoryName);
      }

      category.files.push(fileNode);
    }
  }

  const categories = categoryOrder
    .map((name) => categoryMap.get(name))
    .filter((category): category is Category => Boolean(category));

  return {
    schemaVersion: 1,
    categories,
  };
}
