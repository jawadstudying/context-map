import * as fs from 'fs';

import { ProjectMap } from '../types';

// @category: core.output.json
// @summary: Writes the ProjectMap object to disk as formatted JSON.
// @note: Overwrites the target file each time to keep output deterministic.
// @codeblock: write_project_map_json
// @summary: Serializes the map and writes it to the configured output path.
export function writeProjectMapJson(outputPath: string, projectMap: ProjectMap): void {
  const json = JSON.stringify(projectMap, null, 2);
  fs.writeFileSync(outputPath, `${json}\n`, 'utf8');
}
