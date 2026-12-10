import { spawn } from 'node:child_process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const nextBin = require.resolve('next/dist/bin/next')
const port = process.env.PORT || '8443'
const child = spawn(process.execPath, [nextBin, 'dev', '--turbopack', '-p', port, '-H', '0.0.0.0'], { stdio: 'inherit', env: process.env })

child.on('error', (error) => { process.stderr.write(`${error.message}\n`); process.exitCode = 1 })
child.on('exit', (code, signal) => {
  if (signal) process.kill(process.pid, signal)
  else process.exitCode = code ?? 1
})
