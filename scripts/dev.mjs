#!/usr/bin/env node
// Run the API server and the Vite client together (cross-platform, no extra dependencies).
import { spawn, spawnSync } from 'node:child_process'

// Only hand stdin to the children in an interactive terminal (Vite's keyboard shortcuts).
// When launched by a tool (Playwright, CI) stdin is a pipe, and on Windows a child that inherits
// a piped stdin can stall Vite's startup indefinitely. Dev servers don't need it.
const stdin = process.stdin.isTTY ? 'inherit' : 'ignore'

const procs = [
  ['server', ['run', 'dev', '--workspace', 'server'], '\x1b[35m'],
  ['client', ['run', 'dev', '--workspace', 'client'], '\x1b[36m'],
].map(([name, args, color]) => {
  // A single command string through the shell works for npm on every platform (npm.cmd on Windows).
  const p = spawn(`npm ${args.join(' ')}`, { stdio: [stdin, 'pipe', 'pipe'], shell: true })
  const prefix = `${color}[${name}]\x1b[0m `
  const pipe = (stream, out) => stream.on('data', (d) => out.write(d.toString().replace(/^(?=.)/gm, prefix)))
  pipe(p.stdout, process.stdout)
  pipe(p.stderr, process.stderr)
  p.on('exit', (code) => {
    if (stopping) return
    console.log(`${prefix}exited with ${code}`)
    shutdown(code ?? 0)
  })
  return p
})

/**
 * Stop a child *and everything it started*. Killing the shell alone leaves npm -> node
 * grandchildren running on Windows (they keep the ports busy), so kill the whole tree there.
 */
function killTree(p) {
  if (p.exitCode !== null) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(p.pid), '/T', '/F'], { stdio: 'ignore' })
  else p.kill('SIGTERM')
}

let stopping = false
function shutdown(code) {
  if (stopping) return
  stopping = true
  for (const p of procs) killTree(p)
  process.exit(code)
}
process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))
process.on('SIGHUP', () => shutdown(0))
