import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { glob } from 'glob';
import CACHE_DIR from '../const/CACHE_DIR.js';
import type { Remote, TypeSharpConfig } from '../types/typesharp-config.js';
import { withSpinner } from '../helpers/spinner.js';

const run = promisify(execFile);

/** Directories that never contain sources worth scanning. */
const IGNORE = ['**/bin/**', '**/obj/**', '**/node_modules/**'];

// ─── Per-run state ──────────────────────────────────────────────────────────

/** In-flight and completed fetches for this run, keyed by `url#ref`. Prevents repeat `git` calls. */
const inflight = new Map<string, Promise<string>>();

/** Every clone directory created during this run, removed by {@link cleanupRemoteCache}. */
const dirs = new Set<string>();

// ─── Helpers ────────────────────────────────────────────────────────────────

/**
 * Expands `${VAR}` placeholders in a token from `process.env`.
 * Falls back to `TYPESHARP_TOKEN` when no token is configured.
 *
 * @param value - The raw `token` value from the config, if any.
 * @returns The expanded token, or `undefined` when none is available.
 *          Note that an unset variable expands to an empty string.
 */
const expandEnv = (value?: string): string | undefined =>
    value?.replace(/\$\{(\w+)\}/g, (_, key: string) => process.env[key] ?? '') ??
    process.env.TYPESHARP_TOKEN;

/**
 * Builds the HTTP `Authorization` header git uses for the given provider.
 *
 * @param provider - Hosting provider; anything other than `gitlab` / `azure-devops` is treated as GitHub.
 * @param token - Personal access token.
 * @returns A basic-auth header value, e.g. `AUTHORIZATION: basic <base64>`.
 */
function authHeader(provider: Remote['provider'], token: string): string {
    let creds: string;
    switch (provider) {
        case 'gitlab':
            creds = `oauth2:${token}`;
            break;
        case 'azure-devops':
            creds = `:${token}`;
            break;
        default: // github
            creds = `x-access-token:${token}`;
    }
    return `AUTHORIZATION: basic ${Buffer.from(creds).toString('base64')}`;
}

/**
 * Replaces every occurrence of `secret` in `text` with `***`.
 * Does nothing when `secret` is empty (splitting on `''` would mangle the text).
 */
const scrub = (text: string, secret?: string): string =>
    secret ? text.split(secret).join('***') : text;

// ─── Fetching ───────────────────────────────────────────────────────────────

/**
 * Shallow-clones a remote repository into the local cache, or refreshes the
 * existing clone (`fetch` + `reset --hard`). Internal: use {@link resolveRemote},
 * which memoizes per run.
 *
 * @param src - Remote repository definition.
 * @returns Absolute path of the clone directory.
 * @throws If git fails. The message has the token scrubbed.
 */
async function fetchRemote(src: Remote): Promise<string> {
    const token = expandEnv(src.token);
    const dir = join(
        process.cwd(),
        CACHE_DIR,
        createHash('sha1').update(`${src.url}#${src.ref ?? ''}`).digest('hex').slice(0, 12)
    );
    dirs.add(dir);

    const cfg = token ? ['-c', `http.extraHeader=${authHeader(src.provider, token)}`] : [];
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    const git = (args: string[], cwd?: string) => run('git', [...cfg, ...args], { cwd, env });

    try {
        await withSpinner(`Syncing ${src.url}`, async () => {
            if (existsSync(join(dir, '.git'))) {
                await git(['fetch', '--depth', '1', 'origin', src.ref ?? 'HEAD'], dir);
                await git(['reset', '--hard', 'FETCH_HEAD'], dir);
            } else {
                // An interrupted earlier clone can leave a non-empty dir without `.git`.
                await rm(dir, { recursive: true, force: true });
                await git([
                    'clone', '--depth', '1',
                    ...(src.ref ? ['--branch', src.ref] : []),
                    src.url, dir,
                ]);
            }
        });
    } catch (e: unknown) {
        // Never surface git args/stderr verbatim without scrubbing the token.
        const err = e as { stderr?: string; message?: string };
        const raw = String(err.stderr ?? err.message ?? e);
        throw new Error(`Failed to fetch ${src.url}: ${scrub(raw, token)}`);
    }

    return dir;
}

/**
 * Clones or refreshes a remote repository, at most once per run for a given `url` + `ref`.
 * Failed fetches are not cached, so a retry within the same run re-attempts.
 *
 * @param src - Remote repository definition.
 * @returns Absolute path of the clone directory (the repo root, not a project file).
 * @throws If git fails. The message has the token scrubbed.
 */
export function resolveRemote(src: Remote): Promise<string> {
    const key = `${src.url}#${src.ref ?? ''}`;
    let pending = inflight.get(key);
    if (!pending) {
        pending = fetchRemote(src);
        inflight.set(key, pending);
        pending.catch(() => inflight.delete(key));
    }
    return pending;
}

// ─── Project resolution ─────────────────────────────────────────────────────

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
export async function resolveRemoteProjects(src: Remote): Promise<string[]> {
    if (src.project && /^https?:\/\//i.test(src.project)) {
        throw new Error(
            `\`project\` must be a path inside the repository (e.g. "Core/Core.csproj"), not a URL: ${src.project}`
        );
    }

    const dir = await resolveRemote(src);
    const pattern = src.project?.replace(/\\/g, '/') ?? '**/*.csproj';
    const found = await glob(pattern, { cwd: dir, absolute: true, ignore: IGNORE });

    if (found.length === 0) {
        throw new Error(`No project files matched "${pattern}" in ${src.url}`);
    }
    return found.sort();
}

/**
 * Flattens a configured `source` into concrete `.csproj` / `.sln` / `.slnx` paths.
 * Local entries pass through unchanged; remote entries are fetched and expanded.
 *
 * @param source - A single entry or an array mixing local paths and remotes.
 * @returns Paths ready for `resolveProjectFilesFromSource`.
 */
export async function resolveSourceEntries(source: TypeSharpConfig['source']): Promise<string[]> {
    const entries = Array.isArray(source) ? source : [source];
    const nested = await Promise.all(
        entries.map(s => (typeof s === 'string' ? [s] : resolveRemoteProjects(s)))
    );
    return nested.flat();
}

// ─── Cache lifecycle ────────────────────────────────────────────────────────

/**
 * Forgets the per-run memo so the next {@link resolveRemote} fetches again.
 * Does not touch the disk. Call at the start of a generation so watch mode refreshes.
 */
export const resetRemoteCache = (): void => inflight.clear();

/**
 * Deletes every clone created during this run and clears the memo.
 * Safe to call when nothing was cloned.
 */
export async function cleanupRemoteCache(): Promise<void> {
    await Promise.all([...dirs].map(d => rm(d, { recursive: true, force: true, maxRetries: 3 })));
    dirs.clear();
    inflight.clear();
}