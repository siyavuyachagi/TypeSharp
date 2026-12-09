import type { Remote, TypeSharpConfig } from '../types/typesharp-config.js';
/**
 * Clones or refreshes a remote repository, at most once per run for a given `url` + `ref`.
 * Failed fetches are not cached, so a retry within the same run re-attempts.
 *
 * @param src - Remote repository definition.
 * @returns Absolute path of the clone directory (the repo root, not a project file).
 * @throws If git fails. The message has the token scrubbed.
 */
export declare function resolveRemote(src: Remote): Promise<string>;
/**
 * Fetches a remote repository and resolves the project files to scan.
 *
 * @param src - Remote repository definition. `src.project` is a path or glob
 *              relative to the repository root; when omitted, every `.csproj` is used.
 * @returns Sorted absolute paths of the matching project files.
 * @throws If `project` is a URL, or if nothing matches.
 *
 * @example
 * await resolveRemoteProjects({ url, provider: 'github', project: 'Core/Core.csproj' });
 */
export declare function resolveRemoteProjects(src: Remote): Promise<string[]>;
/**
 * Flattens a configured `source` into concrete `.csproj` / `.sln` / `.slnx` paths.
 * Local entries pass through unchanged; remote entries are fetched and expanded.
 *
 * @param source - A single entry or an array mixing local paths and remotes.
 * @returns Paths ready for `resolveProjectFilesFromSource`.
 */
export declare function resolveSourceEntries(source: TypeSharpConfig['source']): Promise<string[]>;
/**
 * Forgets the per-run memo so the next {@link resolveRemote} fetches again.
 * Does not touch the disk. Call at the start of a generation so watch mode refreshes.
 */
export declare const resetRemoteCache: () => void;
/**
 * Deletes every clone created during this run and clears the memo.
 * Safe to call when nothing was cloned.
 */
export declare function cleanupRemoteCache(): Promise<void>;
//# sourceMappingURL=remote-resolver.d.ts.map