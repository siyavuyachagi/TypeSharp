import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { Remote } from '../types/typesharp-config.js';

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
        // Default `github`
        default:
            creds = `x-access-token:${token}`;
    }

    return `AUTHORIZATION: basic ${Buffer.from(creds).toString('base64')}`;
}

export async function resolveRemote(src: Remote): Promise<string> {
    const token = expandEnv(src.token);
    const dir = join(
        process.cwd(),
        'node_modules/.cache/typesharp',
        createHash('sha1').update(`${src.url}#${src.ref ?? ''}`).digest('hex').slice(0, 12)
    );

    const cfg = token ? ['-c', `http.extraHeader=${authHeader(src.provider, token)}`] : [];
    const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
    const git = (args: string[], cwd?: string) =>
        run('git', [...cfg, ...args], { cwd, env });

    try {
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
    } catch (e: any) {
        // never surface args/stderr verbatim without scrubbing
        throw new Error(`Failed to fetch ${src.url}: ${String(e.stderr ?? e.message).split(token ?? '\0').join('***')}`);
    }

    return join(dir, src.url);
}