import { createServer } from 'node:http'
import { existsSync, statSync, createReadStream } from 'node:fs'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const output = resolve(fileURLToPath(new URL('../out/', import.meta.url)))
const port = Number(process.env.PORT ?? 3000)
const mime = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.webmanifest': 'application/manifest+json',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
}

if (!existsSync(output)) throw new Error('Static build not found. Run the build command first.')

const server = createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') { response.writeHead(405).end('Method not allowed'); return }
  let pathname
  try { pathname = decodeURIComponent(new URL(request.url ?? '/', 'http://localhost').pathname) }
  catch { response.writeHead(400).end('Bad request'); return }

  const relative = pathname.replace(/^[/\\]+/, '')
  let target = resolve(output, relative)
  if (target !== output && !target.startsWith(output + sep)) {
    response.writeHead(403).end('Forbidden')
    return
  }

  const candidates = pathname.endsWith('/')
    ? [resolve(target, 'index.html'), ...(pathname === '/' ? [] : [`${target.slice(0, -1)}.html`])]
    : [target, `${target}.html`, resolve(target, 'index.html')]
  target = candidates.find((candidate) => candidate === output || candidate.startsWith(output + sep) && existsSync(candidate) && statSync(candidate).isFile())

  if (!target) { response.writeHead(404).end('Not found'); return }
  response.writeHead(200, { 'Content-Type': mime[extname(target).toLowerCase()] ?? 'application/octet-stream' })
  if (request.method === 'HEAD') { response.end(); return }
  createReadStream(target).pipe(response)
})

server.listen(port, '0.0.0.0', () => process.stdout.write(`Serving static export at http://localhost:${port}\n`))
