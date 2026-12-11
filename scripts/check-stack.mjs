import { readFile } from 'node:fs/promises'

const frontendUrl = process.env.FRONTEND_URL || `http://localhost:${process.env.PORT || '8443'}`

async function apiBase() {
  if (process.env.NEXT_PUBLIC_API_URL?.trim()) return process.env.NEXT_PUBLIC_API_URL.trim().replace(/\/$/, '')
  try {
    const envFile = await readFile(new URL('../.env.local', import.meta.url), 'utf8')
    const value = envFile.match(/^\s*NEXT_PUBLIC_API_URL\s*=\s*(.*?)\s*$/m)?.[1]
    return value?.replace(/^['"]|['"]$/g, '').replace(/\/$/, '') || ''
  } catch {
    return ''
  }
}

async function check(name, url) {
  if (!url) {
    console.error(`FAIL ${name}: no URL configured`)
    return false
  }
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) {
      console.error(`FAIL ${name}: HTTP ${response.status} at ${url}`)
      return false
    }
    console.log(`OK   ${name}: HTTP ${response.status} at ${url}`)
    return true
  } catch (error) {
    console.error(`FAIL ${name}: ${error.message} at ${url}`)
    return false
  }
}

const backend = await apiBase()
const results = await Promise.all([
  check('Frontend', frontendUrl),
  check('Backend and database', backend ? `${backend}/health` : ''),
])

if (results.some((ok) => !ok)) process.exitCode = 1
