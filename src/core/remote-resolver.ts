import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { glob } from 'glob';
import { join } from 'node:path';
import { Remote, TypeSharpConfig } from '../types/typesharp-config.js';
import CACHE_DIR from '../const/CACHE_DIR.js';
import { withSpinner } from '../helpers/spinner.js';


const run = promisify(execFile);

const expandEnv = (v?: string) =>
    v?.replace(/\$\{(\w+)\}/g, (_, k) => process.env[k] ?? '') ??
    process.env.TYPESHARP_TOKEN;

function authHeader(provider: Remote['provider'], token: string) {
    let creds: string = ''
    switch (provider) {
        case 'gitlab':
            creds = `oauth2:${token}`;
            break;
        case 'azure-devops':
            creds = `:${token}`;
            break;
        default: // Default `github`
            creds = `x-access-token:${token}`;
    }
    return `AUTHORIZATION: basic ${Buffer.from(creds).toString('base64')}`;
}


const IGNORE = [
    '**/bin/**',
    '**/obj/**',
    '**/node_modules/**'
];

/** Clone/refresh, then resolve `project` (path or glob) or every .csproj in the repo. */
export async function resolveRemoteProjects(src: Remote): Promise<string[]> {
    const dir = await resolveRemote(src);
    const pattern = src.project?.replace(/\\/g, '/') ?? '**/*.csproj';
    const found = await glob(pattern, { cwd: dir, absolute: true, ignore: IGNORE });

    if (found.length === 0) {
        throw new Error(`No project files matched "${pattern}" in ${src.url}`);
    }
    return found.sort();
}

/** Flattens local paths and remotes into a list of .csproj/.sln/.slnx paths. */
export async function resolveSourceEntries(source: TypeSharpConfig['source']): Promise<string[]> {
    const entries = Array.isArray(source) ? source : [source];
    const nested = await Promise.all(
        entries.map(s => (typeof s === 'string' ? [s] : resolveRemoteProjects(s)))
    );
    return nested.flat();
}

const inflight = new Map<string, Promise<string>>();

/** Clears the per-run cache. Call at the start of each generation so watch mode re-fetches. */
export const resetRemoteCache = () => inflight.clear();

export function resolveRemote(src: Remote): Promise<string> {
    const key = `${src.url}#${src.ref ?? ''}`;
    let p = inflight.get(key);
    if (!p) {
        p = fetchRemote(src);
        inflight.set(key, p);
        p.catch(() => inflight.delete(key)); // don't cache failures
    }
    return p;
}

export async function fetchRemote(src: Remote): Promise<string> {
    const token = expandEnv(src.token);
    const dir = join(
        process.cwd(),
        CACHE_DIR,
        createHash('sha1').update(`${src.url}#${src.ref ?? ''}`).digest('hex').slice(0, 12)
    );

    const cfg = token ? ['-c', `http.extraHeader=${authHeader(src.provider, token)}`] : [];
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    const git = (args: string[], cwd?: string) =>
        run('git', [...cfg, ...args], { cwd, env });

    try {
        await withSpinner(`Syncing ${src.url}`, async () => {
            if (existsSync(join(dir, '.git'))) {
                await git(['fetch', '--depth', '1', 'origin', src.ref ?? 'HEAD'], dir);
                await git(['reset', '--hard', 'FETCH_HEAD'], dir);
            } else {
                await git([
                    'clone', '--depth', '1',
                    ...(src.ref ? ['--branch', src.ref] : []),
                    src.url, dir,
                ]);
            }
        });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } catch (e: any) {
        // never surface args/stderr verbatim without scrubbing
        throw new Error(`Failed to fetch ${src.url}: ${String(e.stderr ?? e.message).split(token ?? '\0').join('***')}`);
    }
    return dir;
}