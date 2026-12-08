# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/)
and this project adheres to [Semantic Versioning](https://semver.org/).

## Important note

TypeSharp parses C# projects directly, targeting classes and enums decorated with the `[TypeSharp]` attribute. It preserves generics, inheritance, file grouping, and supports multiple collection types and naming conventions — see the README for details.

---

## v1.0.0 - YYYY-MM-DD

### Summary

TypeSharp 1.0.0 is the first stable release of the direct C# to TypeScript generator.

### Added

- Stable public API and command-line interface for generating TypeScript types from C# models
- Attribute-based class and enum discovery with name and union overrides
- Support for classes, records, generics, inheritance, tuples, dictionaries, collections, regions, XML comments, and qualified C# names
- Full and incremental generation modes with change tracking and stale output cleanup
- Automatic cross-file imports, naming conventions, file suffixes, and configurable single-file output
- Support for C# project, `.sln`, and `.slnx` sources
- Remote Git source support for GitHub, GitLab, and Azure DevOps repositories, including branch/ref selection and environment-backed tokens
- Mixed local and remote `source` arrays, with per-run remote cache refresh and an interactive terminal sync spinner
- Watch mode for initial and incremental regeneration when C# or project files change
- XML summary comments, `#region` preservation, `TimeSpan` mapping, and `[Obsolete]` JSDoc output
- `[Obsolete]` support for classes, records, enums, and union enums, including optional deprecation messages
- Consistent name-override resolution across inheritance and property types
- ESLint, Prettier, test coverage tooling, and pre-uninstall cleanup

### Changed

- Promoted the package to the stable 1.0.0 API
- Added grouped configuration keys: `output`, `naming`, and `comments`

### Deprecated

- `outputPath`, `singleOutputFile`, `fileSuffix`, `namingConvention`, `includeComments`, and `projectFiles` remain as compatibility fallbacks while the new grouped configuration keys take precedence

---

## v0.2.8 - 2026-12-07

### Fixed

- **Namespace-qualified property types silently dropped** — properties typed with a qualified name (e.g. `Domain.Common.IdentityUserRoleContext`) never matched the property regexes, so they were omitted from the generated TypeScript. All three property forms (`{ get; set; }`, `=>`, `{ get { return … } }`) now accept `.` and `::` in the type.
- **Qualified names leaking into generated output** — namespace qualifiers and `global::` are now stripped before type resolution, so `List<Domain.Common.X>`, `Domain.X?`, `System.Collections.Generic.List<System.Guid>`, and qualified `Dictionary` values resolve to their simple names and import resolution finds them.

### Added

- Regression tests for qualified type names (`tests/parsers/qualified-names.test.ts`).

---

## v0.2.7 - 2026-09-13

### Added

- **Type name override resolution** — classes/records renamed via `[TypeSharp("...")]` are now referenced consistently everywhere (inheritance, cross-file imports, generic property types), not just at their own declaration. `CSharpClass` now tracks `originalName` so overrides can be resolved after parsing.
- **XML doc summary support** — `///` summaries on classes, records, enums, enum members, and properties are now carried into generated TypeScript as JSDoc comments.
- **`includeComments` config option** — controls whether XML doc summaries are included as JSDoc in generated output (default: `false`).
- **`getExpectedTsFilePath` helper** — centralizes resolution of a C# source file's expected generated `.ts` output path.

### Fixed

- **Incremental tracker skipping deleted source files on Windows `.sln` projects** — output-file cleanup compared a forward-slash source path against a native-separator project path, so the match silently failed and the stale `.ts` file was never removed; paths are now normalized before comparing.
- **Deleted/moved output files not regenerated in incremental mode** — the tracker only compared C# source hashes, so removing a generated `.ts` file without touching its source left it missing until a full (non-incremental) run; incremental generation now also checks that each expected output file still exists and regenerates it if not.

---

## v0.2.6 - 2026-08-22

### Added

- **Tuple type support** — named (`(string Text, int? Index)`) and unnamed (`(string, int)`) tuple literals, plus `ValueTuple<T1, T2>` / `Tuple<T1, T2>` generic syntax, now resolve to inline TS object types (`{ text: string; index: number | null }`, `{ item1: string; item2: number }`). Works nested inside `List<T>`, other generics, and positional record parameters.

---

## v0.2.5 - 2026-07-29

### Fixed

- **Default values on positional record parameters** — `record Foo(string? Name = default)` no longer fails to parse; default-value expressions are stripped before type/name resolution
- **Annotation misattribution** — an unanchored regex could let a later class/record/enum "steal" an earlier declaration's `[TypeSharp]` annotation when multiple types appeared in the same file, causing dropped types and duplicate output
- **`[TypeSharp, Union]` / `[TypeSharp("name"), Union]` comma syntax** — regression from the annotation-anchoring fix above; comma-separated attributes on the same bracket are now recognized again alongside the existing `[TypeSharp][Union]` two-bracket form
- **Test temp-dir cleanup race** — parallel test files sharing a single global cleanup routine could hit `EPERM` deleting each other's temp directories; each test file now tracks and removes only the directories it created

---

## v0.2.4 - 2026-07-04

### Changed

- File tracker name
- `README.md` -> package.json usage
- **Terminal output formatting** — `tree()` method now displays aligned with standard log format using `→ [INFO] [methodName]` header followed by indented tree structure (no dividers). Optional label parameter for context above tree items.

---

## v0.2.3 - 2026-05-31

### Summary

Improved generation accuracy, richer terminal output, and two new type mapping features.

### Added

- **Region preservation** — `#region` / `#endregion` blocks in C# classes are now carried through to generated TypeScript interfaces as `// #region` comments, preserving logical grouping
- **`TimeSpan` support** — maps to `number` (total milliseconds); works with nullable, arrays, and generics automatically

### Fixed

- **Terminal output** — logs are now column-aligned (level, location, message) with divider lines separating tree blocks for improved readability
- **Generation counters** — `Created`, `Updated`, and `Total` metrics now correctly reflect files written during incremental and full generation runs

---

## v0.2.2 - 2026-05-20

### Summary

- Improved error visibility with a dedicated logger and resolved a type mismatch bug in the mailer.

### Added

- Logger (New logger to make error tracking more easily)

### Fixed

- The "from" argument must be of type string. Received an instance of Array

### Removed

- C# self-contained test project

---

## v0.2.1 - 2026-05-01

### Summary

Added `[Union]` attribute support for enums, generating a `const` object and derived union type instead of a standard TypeScript enum. Also fixed `init` accessor support for C# property parsing.

### Added

- **`[Union]` enum support** — Enums decorated with `[TypeSharp]` and `[Union]` now generate a `const` object with `as const` and a union type derived from it, instead of a standard `export enum`
- **Comma-syntax attribute support** — `[TypeSharp, Union]` single-bracket comma syntax is now supported alongside `[TypeSharp][Union]` and stacked `[Union]\n[TypeSharp]` forms
- **`[TypeSharp("name"), Union]` support** — Name overrides work correctly with union enums
- **Union enum tests** — Parser tests covering all attribute orderings and generator tests covering const/type output correctness
- Added readme logo.

### Fixed

- **`{ get; init; }` property parsing** — Properties using `init` instead of `set` are now correctly parsed. Regex updated to match `get; set;`, `get; init;`, and variations.

---

## v0.2.0 - 2026-04-12

### Summary

Improved output logging and cleaner CLI experience with optimized metrics reporting, silent change detection, and automatic cleanup on uninstall.

### Added

- **ESLint integration** — Project-wide code quality checks with TypeScript support
- **Prettier formatting** — Automatic code formatting for consistency
- **Lint scripts** — `npm run lint`, `npm run lint:fix`, and `npm run format` commands
- **Pre-uninstall cleanup** — Automatically removes `.typesharp` folder when the package is uninstalled via `npm uninstall`
- **Tree-style file logging** — CLI output now uses `├──` / `└──` tree structure for created, updated, and deleted files

### Changed

- **Removed custom annotation support** — `targetAnnotation` config option removed; developers must use `[TypeSharp]` attribute only
- **Updated documentation** — All examples and guides updated to reflect hardcoded TypeSharp annotation

### Fixed

- **Duplicate metrics logging** — Fixed duplicate call to `generateTypeScriptFiles()` that was causing metrics to display twice
- **Removed verbose change detection logs** — Silent change tracking for cleaner output
- **Missing total files count** — Added "Total files" to single-file generation metrics output
- **Improved project discovery output** — Formatted `.csproj` file list with proper indentation for readability

### Test Coverage Breakdown

---

## v0.1.6 - 2026-04-11

### Summary

Comprehensive test suite completion with full CLI testing and incremental generation validation.

### Added

- **CLI module tests** — 14 new test cases validating `init` and `generate` commands
  - Config file creation in `.ts`, `.js`, and `.json` formats
  - Missing config file error handling
  - Empty source array handling
  - Config overwrite prevention
- **Incremental generation validation** — 5 passing tests confirming:
  - File change detection working correctly
  - Selective file writing (skips unchanged files)
  - Full generation mode (cleans all output first)
  - Content-based write optimization (only writes if content changed)
  - Multi-file incremental workflows

### Changed

- Test suite now totals **103 passing tests** across 6 test files
- Simplified CLI tests to focus on core functionality validation
- Improved test reliability by using JSON configs instead of inline TypeScript in tests

### Fixed

- CLI test file syntax issues (missing closing braces)
- CLI config test issues (scope and variable definition problems)
- Generator incremental workflow fully validated and working

### Test Coverage Breakdown

- **CLI interface**: 14 tests
- **Core functionality**: 8 tests
- **Generator & incremental writes**: 5 tests
- **File tracking**: 9 tests
- **Integration tests**: 25 tests
- **Parser**: 39 tests

---

## v0.1.5 - 2026-04-07

### Summary

- Minor parser improvements
- Minor parser improvements and CLI update

### Added

- **C# interface filtering in inheritance** — classes inheriting from C# interfaces (e.g. `IActionResult`, `IDisposable`) no longer emit an `extends` clause in the generated TypeScript output. Only concrete base classes are preserved. Interface detection follows the standard C# naming convention (`I` followed by an uppercase letter).
- **C# record support** — all record forms are now parsed and emitted as TypeScript interfaces:

- Positional records: public record Point(int X, int Y)
  record class and record struct explicit keyword variants
  Body-only records (no primary constructor) — parsed identically to classes
  Generic records: public record PagedResult<T>(IEnumerable<T> Items, int TotalCount)
  Record inheritance: base record is preserved as an extends clause; C# interfaces (I-prefixed) are filtered out the same as for classes

- Per-parameter attribute overrides on record primary constructors — [property: TypeIgnore], [property: TypeName("x")], [property: TypeAs("y")], and [property: Obsolete("msg")] are all supported. The property: attribute target is required by C# for primary constructor parameters; TypeSharp accepts both [property: Attr] and [Attr] forms (the latter is valid for [Obsolete] which targets all by default)
  isRecord field on CSharpClass — distinguishes parsed records from classes in programmatic usage
  parseRecordParameters exported from parser — available for programmatic and advanced usage

### Changed

- --no-incremental flag — forces full clean generation

### Fixed

- Primary constructor parameter extraction now uses paren-depth balancing instead of a [^)]\* regex group, preventing early truncation when attribute arguments contain parentheses (e.g. [property: TypeAs("Date")])
- Correct parsing of constructor parameters with nested parentheses in attributes

---

## v0.1.2 - 2026-03-21

### Summary

Major parser improvements, expanded type support, multi-project support, and automatic import generation between output files.

### Added

- **ASP.NET Core test project** — Self-contained test project
- **`.slnx` solution support** — `source` now accepts `.slnx` XML solution files, automatically extracting all referenced `.csproj` paths
- **`.sln` solution support** — `source` now accepts Visual Studio `.sln` files, automatically extracting all referenced `.csproj` paths
- **`[Obsolete]` support** — properties decorated with `[Obsolete]` or `[Obsolete("message")]` are emitted with `/** @deprecated [message] */` JSDoc in the generated TypeScript output. Supported on all three property styles: `{ get; set; }`, expression-bodied (`=>`), and block getter (`{ get { return ...; } }`)
- **`[TypeSharp("name")]` class/enum name override** — `[TypeSharp]` now optionally accepts a string argument that overrides the generated TypeScript type name, taking precedence over any `namingConvention` setting. Works on both classes and enums. `[TypeSharp]` without an argument continues to work as before.

### Changed

- **`projectFiles` deprecated** — Renamed to `source`. `projectFiles` still works but logs a deprecation warning. Will be removed in a future version.
- **`source` config option** — Replaces `projectFiles`. Accepts `.csproj`, `.sln`, or `.slnx` paths as a single string or array

### Fixed

- **Multi-annotation support** — Works with classes that have other annotations along with with 'TypeSharp' or your custom

---

## v0.1.1 - 2026-02-19

### Summary

Major parser improvements, expanded type support, multi-project support, and automatic import generation between output files.

### Added

- **Computed property support** — expression-bodied properties (`=> expression;`) are now parsed and included in generated types
- **Block getter support** — `{ get { return ...; } }` style getters are now parsed
- **Init-only property support** — `{ get; init; }` properties are now recognized
- **Dictionary type mapping** — `Dictionary<K, V>`, `IDictionary<K, V>`, and `IReadOnlyDictionary<K, V>` are mapped to `Record<K, V>` in TypeScript
- **Multi-project support** — `projectFiles` now accepts an array of `.csproj` paths, allowing multiple C# projects to be parsed in a single run
- **Automatic import generation** — when using `singleOutputFile: false`, TypeSharp now generates `import type { ... }` statements between output files for cross-file type references
- **Generic inheritance** — classes inheriting from generic base classes (e.g., `PagedApiResponse<T> : ApiResponse<T>`) now correctly emit `extends ApiResponse<T>` in TypeScript
- **Output directory cleanup** — the output directory is now automatically cleaned before each generation run to prevent stale files
- **File suffix support** — a `fileSuffix` option has been added to append a formatted suffix to generated file names (e.g., `user-dto.ts`)
- **Advanced naming convention config** — `namingConvention` now accepts a `NamingConventionConfig` object with separate `dir` and `file` conventions
- **ASP.NET file type mappings** — added support for `IFormFile`, `IFormFileCollection`, `FormFile`, `FileStream`, `MemoryStream`, and `Stream` C# types

### Changed

- `namingConvention` config option now accepts either a simple `NamingConvention` string or a `NamingConventionConfig` object (`{ dir, file }`)
- `projectFiles` config option now accepts `string | string[]` instead of just `string`
- Parser now processes all three property declaration styles in a single pass per class body

### Fixed

- Duplicate property generation when class bodies contained mixed property styles
- Type bleeding across properties when using overly permissive regex patterns
- Nested generic types (e.g., `Dictionary<string, List<Foo>>`) now resolve correctly without type corruption

---

## v0.1.0 - 2025-12-19

### Summary

Initial public release of TypeSharp — a direct C# → TypeScript generator that is NOT OpenAPI-based.

### Key characteristics (callouts)

- Direct C# parsing (not derived from OpenAPI/Swagger).
- Attribute targeting: only classes/enums decorated with the configured attribute are converted.
- Generic types preserved (e.g., `Response<T>` → `Response<T>`).
- File grouping preserved — classes declared together in C# files can be emitted together.
- Naming conversion options (camelCase, PascalCase, snake_case, kebab-case).
- Collection handling (arrays, List<T>, IEnumerable<T>, generic collections).
- Enum conversion to TypeScript enums.
- Does not generate API clients; it focuses on types.

### Added

- Initial public release of `typesharp`.
- Core library functionality (public API, core utilities).
- TypeScript type definitions and runtime validation helpers.
- Command-line interface (CLI) scaffolding for common developer workflows.
- Getting started guide and examples in README.
- Basic automated tests and CI configuration (unit test runner and linting).

## Contributors

- @siyavuyachagi — initial author and maintainer.

---

For more details and context, see the README: https://github.com/siyavuyachagi/typesharp#readme
