import { ResolvedConfig, TypeSharpConfig } from '../types/typesharp-config.js';
export declare const KNOWN_CONFIG_FILES: string[];
/**
 * Merge user config with defaults
 */
export declare const mergeWithDefaults: (config: Partial<TypeSharpConfig>) => ResolvedConfig;
/**
 * Compute the expected generated .ts output path for a given C# source file,
 * based on its resolved project source, naming convention, and suffix.
 * Returns undefined if no matching source project can be resolved.
 */
export declare function getExpectedTsFilePath(config: ResolvedConfig, csharpFilePath: string): Promise<string | undefined>;
export declare function generate(configPath?: string, incremental?: boolean): Promise<void>;
/**
 * Deletes all contents of a directory but keeps the directory itself.
 * @param dir Path to the directory to clean
 */
export declare function cleanOutputDirectory(dir: string): void;
/**
 * Load configuration from file or use provided config
 */
export declare function loadConfig(configPath?: string): Promise<ResolvedConfig>;
//# sourceMappingURL=index.d.ts.map