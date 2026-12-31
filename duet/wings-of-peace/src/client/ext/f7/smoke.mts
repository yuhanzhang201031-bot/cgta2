import { createF7, f7Exhibits, disposeF7, type F7Level } from './index.js';
import type { Group } from 'three';
const levels:F7Level[]=['near','mid','far'];
for (const entry of f7Exhibits)for(const level of levels){
  const item:Group=createF7(entry.key,level);
  disposeF7(item);
}
// @ts-expect-error only the three F7 exhibits can be requested
createF7('mirage3c');
