import { Remote, TypeSharpConfig } from '../types/typesharp-config.js';
/** Clone/refresh, then resolve `project` (path or glob) or every .csproj in the repo. */
export declare function resolveRemoteProjects(src: Remote): Promise<string[]>;
/** Flattens local paths and remotes into a list of .csproj/.sln/.slnx paths. */
export declare function resolveSourceEntries(source: TypeSharpConfig['source']): Promise<string[]>;
export declare function resolveRemote(src: Remote): Promise<string>;
//# sourceMappingURL=remote-resolver.d.ts.map