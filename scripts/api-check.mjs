import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const cliPath = resolve(rootDir, 'node_modules/openapi-typescript/bin/cli.js')

const normalize = (content) => content.replace(/\r\n/g, '\n')

/**
 * Generates schema types from an OpenAPI file into a temp file and compares with the committed schema file.
 * Returns { ok: true } when identical, or { ok: false, message } when stale or missing.
 */
export function checkApiSchema({
  openapiPath = resolve(rootDir, 'src/api/openapi.json'),
  schemaPath = resolve(rootDir, 'src/api/schema.d.ts'),
} = {}) {
  const tempDir = mkdtempSync(join(tmpdir(), 'api-check-'))
  const tempSchemaPath = join(tempDir, 'schema.d.ts')

  try {
    execFileSync(process.execPath, [cliPath, openapiPath, '-o', tempSchemaPath], {
      cwd: rootDir,
      stdio: 'pipe',
    })

    if (!existsSync(schemaPath)) {
      return {
        ok: false,
        message: 'ไม่พบ src/api/schema.d.ts — รัน npm run api:gen',
      }
    }

    const expected = normalize(readFileSync(tempSchemaPath, 'utf8'))
    const actual = normalize(readFileSync(schemaPath, 'utf8'))

    if (actual !== expected) {
      return {
        ok: false,
        message: 'src/api/schema.d.ts ไม่ตรงกับ src/api/openapi.json — รัน npm run api:gen',
      }
    }

    return { ok: true }
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
}

const isEntrypoint = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url

if (isEntrypoint) {
  const args = process.argv.slice(2)
  const getArg = (flag) => {
    const idx = args.indexOf(flag)
    return idx !== -1 && args[idx + 1] ? resolve(args[idx + 1]) : undefined
  }
  const result = checkApiSchema({
    openapiPath: getArg('--openapi'),
    schemaPath: getArg('--schema'),
  })
  if (!result.ok) {
    console.error(result.message)
    process.exit(1)
  }
  console.log('api:check ผ่าน — src/api/schema.d.ts ตรงกับ src/api/openapi.json')
}
