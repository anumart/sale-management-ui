// @vitest-environment node
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const scriptPath = resolve(process.cwd(), 'scripts/api-check.mjs')
const openapiPath = resolve(process.cwd(), 'src/api/openapi.json')

describe('api:check script', () => {
  it('exits 0 when src/api/schema.d.ts matches src/api/openapi.json', () => {
    const res = spawnSync(process.execPath, [scriptPath], { encoding: 'utf8' })
    expect(res.status).toBe(0)
  })

  it('exits 1 with "รัน npm run api:gen" when schema file does not match openapi.json', () => {
    const dir = mkdtempSync(join(tmpdir(), 'api-check-test-'))
    const staleSchema = join(dir, 'schema.d.ts')
    writeFileSync(staleSchema, '// stale schema\nexport interface paths {}\n', 'utf8')

    try {
      const res = spawnSync(
        process.execPath,
        [scriptPath, '--openapi', openapiPath, '--schema', staleSchema],
        { encoding: 'utf8' },
      )
      expect(res.status).toBe(1)
      expect(res.stderr).toContain('รัน npm run api:gen')
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
