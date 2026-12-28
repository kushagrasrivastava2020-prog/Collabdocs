import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { defaultPgliteDir, loadConfig } from '../src/config.js'

describe('config', () => {
  it('keeps PGLITE_DIR=memory:// as an in-memory database (not a path)', () => {
    expect(loadConfig({ PGLITE_DIR: 'memory://' } as NodeJS.ProcessEnv).pgliteDir).toBe('memory://')
  })

  it('resolves a relative PGLITE_DIR and defaults to a per-user data directory', () => {
    expect(loadConfig({ PGLITE_DIR: 'data/db' } as NodeJS.ProcessEnv).pgliteDir).toBe(path.resolve('data/db'))
    expect(loadConfig({} as NodeJS.ProcessEnv).pgliteDir).toBe(defaultPgliteDir({} as NodeJS.ProcessEnv))
    expect(defaultPgliteDir({} as NodeJS.ProcessEnv)).toMatch(/collabdocs[\\/]pglite$/)
  })

  it('refuses to start in production without a JWT secret', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toThrow(/JWT_SECRET/)
    expect(loadConfig({ NODE_ENV: 'production', JWT_SECRET: 's3cret' } as NodeJS.ProcessEnv).cookieSecure).toBe(true)
  })
})
