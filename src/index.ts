// Main exports for programmatic usage
export { generate, loadConfig } from './core/index.js';
export { parseCSharpFiles } from './parser/index.js';
export { generateTypeScriptFiles } from './generator/index.js';

// Type exports
export type {
  TypeSharpConfig,
} from './types/index.js';