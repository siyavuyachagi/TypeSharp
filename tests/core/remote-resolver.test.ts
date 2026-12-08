import { describe, it, expect, beforeEach, vi } from 'vitest'
import * as path from 'node:path'

const { execFileMock, existsSyncMock } = vi.hoisted(() => ({
    execFileMock: vi.fn(),
    existsSyncMock: vi.fn(),
}))

vi.mock('node:child_process', () => ({ execFile: execFileMock }))
vi.mock('node:fs', async (importOriginal) => ({
    ...(await importOriginal<typeof import('node:fs')>()),
    existsSync: existsSyncMock,
}))

import { resetRemoteCache, resolveRemote } from '../../src/core/remote-resolver'
import type { Remote } from '../../src/types/typesharp-config'

// ─── Helpers ────────────────────────────────────────────────────────────────

const remote = (over: Partial<Remote> = {}): Remote =>
    ({ url: 'https://github.com/acme/repo.git', provider: 'github', ...over }) as Remote

/** execFile mock is promisified, so it must invoke the trailing callback. */
function succeed() {
    execFileMock.mockImplementation((...a: any[]) => a.at(-1)(null, { stdout: '', stderr: '' }))
}

const gitArgs = () => execFileMock.mock.calls.map(c => c[1] as string[])
const b64 = (s: string) => Buffer.from(s).toString('base64')

beforeEach(() => {
    resetRemoteCache()
    vi.clearAllMocks()
    delete process.env.TYPESHARP_TOKEN
    delete process.env.MY_TOKEN
    existsSyncMock.mockReturnValue(false)
    succeed()
})

// ─── Tests ──────────────────────────────────────────────────────────────────

describe('resolveRemote', () => {
    describe('cache behaviour', () => {
        it('shallow-clones when no cache exists', async () => {
            await resolveRemote(remote())

            expect(gitArgs()).toHaveLength(1)
            expect(gitArgs()[0]).toEqual(expect.arrayContaining(['clone', '--depth', '1']))
            expect(gitArgs()[0]).toContain('https://github.com/acme/repo.git')
            expect(gitArgs()[0]).not.toContain('--branch')
        })

        it('passes --branch when ref is set', async () => {
            await resolveRemote(remote({ ref: 'develop' }))

            expect(gitArgs()[0]).toEqual(expect.arrayContaining(['--branch', 'develop']))
        })

        it('fetches and hard-resets when a cached clone exists', async () => {
            existsSyncMock.mockReturnValue(true)
            await resolveRemote(remote({ ref: 'main' }))

            expect(gitArgs()).toHaveLength(2)
            expect(gitArgs()[0]).toEqual(['fetch', '--depth', '1', 'origin', 'main'])
            expect(gitArgs()[1]).toEqual(['reset', '--hard', 'FETCH_HEAD'])
            expect(execFileMock.mock.calls[0]![2].cwd).toBeTruthy()
        })

        it('fetches HEAD when cached and no ref is set', async () => {
            existsSyncMock.mockReturnValue(true)
            await resolveRemote(remote())

            expect(gitArgs()[0]).toEqual(['fetch', '--depth', '1', 'origin', 'HEAD'])
        })

        it('uses a stable cache dir per url+ref, distinct across refs', async () => {
            const cloneDir = () => gitArgs().at(-1)!.at(-1)

            await resolveRemote(remote({ ref: 'a' }))
            const a1 = cloneDir()
            await resolveRemote(remote({ ref: 'a' }))
            const a2 = cloneDir()
            await resolveRemote(remote({ ref: 'b' }))
            const b = cloneDir()

            expect(a1).toBe(a2)
            expect(a1).not.toBe(b)
            expect(a1).toContain('node_modules')
        })

        it('disables interactive git prompts', async () => {
            await resolveRemote(remote())

            expect(execFileMock.mock.calls[0]![2].env.GIT_TERMINAL_PROMPT).toBe('0')
        })

        it('returns the cache clone directory, not a project path', async () => {
            const dir = await resolveRemote(remote())

            expect(dir).toContain(path.join('node_modules', '.cache', 'typesharp'))
            expect(dir).not.toMatch(/\.(csproj|sln|slnx)$/)
        })
    })

    describe('authentication', () => {
        const header = (args: string[]) => args[args.indexOf('-c') + 1]

        it.each([
            ['github', `x-access-token:tok`],
            ['gitlab', `oauth2:tok`],
            ['azure-devops', `:tok`],
        ] as const)('%s uses the correct basic-auth credentials', async (provider, creds) => {
            await resolveRemote(remote({ provider, token: 'tok' }))

            expect(header(gitArgs()[0]!)).toBe(
                `http.extraHeader=AUTHORIZATION: basic ${b64(creds)}`
            )
        })

        it('sends no auth header when there is no token', async () => {
            await resolveRemote(remote())

            expect(gitArgs()[0]).not.toContain('-c')
        })

        it('expands ${VAR} placeholders in the token', async () => {
            process.env.MY_TOKEN = 'from-env'
            await resolveRemote(remote({ token: '${MY_TOKEN}' }))

            expect(header(gitArgs()[0]!)).toContain(b64('x-access-token:from-env'))
        })

        it('falls back to TYPESHARP_TOKEN when token is omitted', async () => {
            process.env.TYPESHARP_TOKEN = 'fallback'
            await resolveRemote(remote())

            expect(header(gitArgs()[0]!)).toContain(b64('x-access-token:fallback'))
        })
    })

    describe('failure handling', () => {
        beforeEach(() => {
            execFileMock.mockImplementation((...a: any[]) =>
                a.at(-1)(Object.assign(new Error('boom'), { stderr: 'fatal: auth failed for s3cret' }))
            )
        })

        it('wraps git errors with the url', async () => {
            await expect(resolveRemote(remote())).rejects.toThrow(
                /Failed to fetch https:\/\/github\.com\/acme\/repo\.git/
            )
        })

        it('scrubs the token from the error message', async () => {
            const err = await resolveRemote(remote({ token: 's3cret' })).catch(e => e)

            expect(err.message).toContain('***')
            expect(err.message).not.toContain('s3cret')
        })
    })
})