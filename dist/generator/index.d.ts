import { NamingConvention, ResolvedConfig } from '../types/typesharp-config.js';
import { ParseResult } from '../types/parse-result.js';
/**
 * Generate TypeScript files from parsed C# classes
 */
export declare function generateTypeScriptFiles(config: ResolvedConfig, parseResults: ParseResult[], changedFiles?: Set<string>): {
    created: number;
    updated: number;
    total: number;
};
/**
 * Convert file name to specified convention
 */
export declare function convertFileName(name: string, convention: NamingConvention): string;
//# sourceMappingURL=index.d.ts.map