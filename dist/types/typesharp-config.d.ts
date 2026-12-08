/**
 * A remote git repository to clone and scan.
 */
export interface Remote {
    provider: 'github' | 'gitlab' | 'azure-devops';
    /** HTTPS clone URL (e.g. `https://github.com/org/backend.git`). */
    url: string;
    /** Branch or tag to check out. Defaults to the remote's HEAD. */
    ref?: string;
    /**
     * Access token for private repos. Supports `${ENV_VAR}` expansion.
     * Never commit a literal token. Falls back to `TYPESHARP_TOKEN` when omitted.
     */
    token?: string;
    /**
     * `.csproj` or `.sln` path, or a glob, relative to the repo root.
     * When omitted, all `.csproj` files in the clone are scanned.
     */
    project?: string;
}
/**
 * Controls how and where TypeScript files are generated.
 */
export interface OutputOptions {
    /** Where to generate TypeScript files. */
    path: string;
    /**
     * Controls whether generated types are written to one file or multiple files. (default: `false`)
     *
     * - true  → All generated types go into a single file: "index.ts"
     * - false → Each file is written separately, using the naming convention.
     *           The original folder structure is preserved in the output.
     */
    merge?: boolean;
    /**
     * Suffix appended to generated file names.
     * The suffix is formatted based on the selected naming convention.
     * Examples (suffix = "dto"):
     * @example
     *   camel : User -> userDto
     *   pascal: User -> UserDto
     *   snake : User -> user_dto
     *   kebab : User -> user-dto
     */
    suffix?: string;
}
/** Naming convention options for path, file and property names */
export type NamingConvention = 'kebab' | 'snake' | 'camel' | 'pascal';
/** More specific naming convension configuration */
export type NamingConventionConfig = {
    file: NamingConvention;
    dir: NamingConvention;
};
/**
 * TypeSharp configuration file
 * @see https://typesharp.netlify.app/
 */
export interface TypeSharpConfig {
    /**
     * C# source(s) to scan. Either:
     * - local path(s) to `.csproj` or `.sln` file(s)
     * - a single `Remote` git repository, cloned into a cache before scanning
     *
     * When a `.sln` is provided, TypeSharp automatically discovers all projects within it.
     * Remote sources are used on their own and cannot be mixed with local paths.
     *
     * Replaces the deprecated `projectFiles` option.
     * @example
     *   source: "C:/MyApp/MyApp.sln"
     * @example
     *   source: ["C:/MyApp/Api/Api.csproj", "C:/MyApp/Domain/Domain.csproj"]
     * @example
     *   source: {
     *      url: "https://github.com/org/backend.git",
     *      provider: 'github'
     *      token: "${GITHUB_TOKEN}"
     *      ref: "main",
     *      project: "src/Api/Api.csproj",
     *  }
     */
    source: string | string[] | Remote;
    /**
     * Where and how TypeScript files are generated.
     * Pass a string for just the output path, or an object for more control.
     * @example
     *   output: "./app/types"
     * @example
     *   output: { path: "./app/types", merge: false, suffix: "dto" }
     */
    output: string | OutputOptions;
    /**
     * Naming convention for properties, files and directories (default: `kebab`).
     * Pass a string to apply to everything, or `{ dir, file }` for separate control.
     * @example
     *   naming: "camel"
     * @example
     *   naming: { dir: "kebab", file: "camel" }
    */
    naming?: NamingConvention | NamingConventionConfig;
    /**
     * Whether to carry `///` XML doc summaries from C# into the generated
     * TypeScript as JSDoc comments (default: `false`).
    */
    comments?: boolean;
    /** @deprecated Use `output`. */
    outputPath?: string;
    /** @deprecated Use `comments`. */
    includeComments?: boolean;
    /** @deprecated Use `output.merge`. */
    singleOutputFile?: boolean;
    /** @deprecated Use `output.suffix`. */
    fileSuffix?: string;
    /** @deprecated Use `naming`. */
    namingConvention?: NamingConvention | NamingConventionConfig;
}
/** Config after defaults and deprecated aliases are applied. Use this downstream. */
export type ResolvedConfig = Omit<TypeSharpConfig, 'output' | 'naming' | 'comments'> & {
    output: Required<OutputOptions>;
    naming: NonNullable<TypeSharpConfig['naming']>;
    comments: boolean;
};
//# sourceMappingURL=typesharp-config.d.ts.map