import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { debug } from './debug.js'

const WIN = process.platform === 'win32'
const NODE_NAME = WIN ? 'node.exe' : 'node'

/** 宿主进程可能是 Electron，这里显式探测以免误判。 */
const ELECTRON = Boolean(process.versions.electron)

function pathDirs() {
  const raw = process.env.PATH || process.env.Path || ''
  return raw
    .split(path.delimiter)
    .map((dir) => dir.trim())
    .filter(Boolean)
}

/**
 * 找 Node 可执行文件。
 * 优先真正的 node（Windows 的 node.exe / macOS·Linux 的 node），
 * 只有在找不到时才用 Electron 可执行文件 + ELECTRON_RUN_AS_NODE=1。
 */
function resolveNodeExe() {
  const seen = new Set()
  const candidates = []
  const push = (candidate) => {
    if (!candidate) return
    const key = candidate.toLowerCase()
    if (seen.has(key)) return
    seen.add(key)
    candidates.push(candidate)
  }

  for (const dir of pathDirs()) push(path.join(dir, NODE_NAME))
  if (WIN) {
    push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'))
  } else {
    push('/opt/homebrew/bin/node')
    push('/usr/local/bin/node')
    push('/usr/bin/node')
  }
  push(process.env.DSH_NODE_EXECUTABLE)
  push(process.execPath)

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue
    const isGui = /DeepSeek Harness(\.exe)?$/i.test(candidate)
    if (!isGui) return { exe: candidate, asNode: false }
    return { exe: candidate, asNode: true }
  }
  return { exe: process.execPath, asNode: ELECTRON || /DeepSeek Harness(\.exe)?$/i.test(process.execPath) }
}

const NODE = resolveNodeExe()

/**
 * npm 全局包的 bin/meegle.js 位置候选。
 * Windows 上是 meegle.cmd 转发到它；macOS/Linux 上 shim 是带 shebang 的脚本。
 */
function globalBinCandidates() {
  const candidates = []
  const appdata = process.env.APPDATA
  if (WIN && appdata) {
    candidates.push(path.join(appdata, 'npm', 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
  }
  // 从 PATH 里的 npm shim 反推
  for (const dir of pathDirs()) {
    if (existsSync(path.join(dir, WIN ? 'meegle.cmd' : 'meegle'))) {
      candidates.push(path.join(dir, 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
      candidates.push(path.join(dir, '..', 'lib', 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
    }
  }
  // 常见 npm 全局前缀（macOS homebrew / 系统 / 用户级）
  const prefixes = WIN
    ? []
    : [
        '/opt/homebrew/lib/node_modules',
        '/usr/local/lib/node_modules',
        '/usr/lib/node_modules',
        path.join(os.homedir(), '.npm-global', 'lib', 'node_modules'),
        path.join(os.homedir(), '.local', 'lib', 'node_modules'),
      ]
  for (const prefix of prefixes) {
    candidates.push(path.join(prefix, '@lark-project', 'meegle', 'bin', 'meegle.js'))
  }
  // 当前 node 所在的 nvm / 发行版布局
  const nodeRoot = path.resolve(path.dirname(NODE.exe), '..', 'lib', 'node_modules')
  candidates.push(path.join(nodeRoot, '@lark-project', 'meegle', 'bin', 'meegle.js'))

  return candidates
}

/**
 * 解析出怎么启动 meegle：
 * - { mode: 'node', file }  → 用 Node 跑包内 bin/meegle.js（跨平台首选，绕开 shell 转义）
 * - { mode: 'exec', file }  → macOS/Linux 上直接执行带 shebang 的 shim
 * - null                    → 交给调用方兜底
 */
function resolveMeegle(cmd) {
  if (/\.(mjs|cjs|js)$/i.test(cmd)) {
    return existsSync(cmd) ? { mode: 'node', file: cmd } : null
  }

  const direct = []
  if (path.isAbsolute(cmd)) {
    direct.push(cmd)
  } else {
    for (const dir of pathDirs()) direct.push(path.join(dir, WIN ? `${cmd}.cmd` : cmd))
  }
  // macOS/Linux 上 shim 自带 shebang，可直接 exec（比再套一层 node 更贴近 npm 行为）
  if (!WIN) {
    for (const candidate of direct) {
      if (existsSync(candidate)) {
        // 同时尝试包内 JS 入口：node 跑比 exec shim 更可控
        const js = globalBinCandidates().find((entry) => existsSync(entry))
        if (js) return { mode: 'node', file: js }
        return { mode: 'exec', file: candidate }
      }
    }
  }

  const js = globalBinCandidates().find((entry) => existsSync(entry))
  if (js) return { mode: 'node', file: js }

  if (WIN) {
    for (const candidate of direct) if (existsSync(candidate)) return { mode: 'exec', file: candidate }
  }
  return null
}

/** 兜底：类似 shell 的命令行拼接，仅在完全解析失败时使用。 */
function quoteWin(arg) {
  const value = String(arg)
  if (value === '') return '""'
  if (!/[\s"]/.test(value)) return value
  return `"${value.replace(/"/g, '\\"')}"`
}

function childEnv() {
  const env = {
    ...process.env,
    // 更新检查与遥测都会起后台进程，关掉避免任何窗口或后台残留
    MEEGLE_NO_UPDATE_CHECK: '1',
    MEEGLE_TELEMETRY: 'disabled',
    MEEGLE_AI_HANDOFF: 'disabled',
  }
  if (NODE.asNode) env.ELECTRON_RUN_AS_NODE = '1'
  return env
}

debug(
  `[v5] module loaded platform=${process.platform} electron=${ELECTRON} ` +
    `node=${NODE.exe} asNode=${NODE.asNode} tmp=${os.tmpdir()}`,
)

/**
 * 执行一次 meegle 命令。
 *
 * @param {string[]} args 传给 meegle 的参数
 * @param {{cmd?: string, timeoutMs?: number, cwd?: string}} [options]
 * @returns {Promise<{code: number, stdout: string, stderr: string}>}
 */
export function runMeegle(args, options = {}) {
  const cmd = options.cmd || 'meegle'
  const timeoutMs = options.timeoutMs ?? 60_000
  const env = childEnv()
  const resolved = resolveMeegle(cmd)

  const spawnOptions = {
    env,
    cwd: options.cwd,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  }

  const branch = resolved ? `${resolved.mode}-${WIN ? 'win' : 'posix'}` : 'shell-fallback'
  const startedAt = Date.now()
  const child = resolved
    ? resolved.mode === 'node'
      ? spawn(NODE.exe, [resolved.file, ...args], spawnOptions)
      : spawn(resolved.file, args, spawnOptions)
    : WIN
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', [cmd, ...args].map(quoteWin).join(' ')], spawnOptions)
      : spawn(cmd, args, spawnOptions)

  debug(
    `spawn branch=${branch} exe=${resolved ? (resolved.mode === 'node' ? NODE.exe : resolved.file) : cmd} ` +
      `file=${resolved?.file ?? '-'} asNode=${NODE.asNode ? 1 : 0} argv=${args.slice(0, 2).join(' ')}`,
  )

  return new Promise((resolve, reject) => {
    let stdout = ''
    let stderr = ''
    let settled = false
    const timer = setTimeout(() => {
      if (settled) return
      settled = true
      try {
        child.kill()
      } catch {
        /* 进程可能已退出 */
      }
      debug(`timeout branch=${branch} ms=${Date.now() - startedAt}`)
      reject(new Error(`meegle ${args[0] ?? ''} 超时（${timeoutMs}ms）`))
    }, timeoutMs)

    child.stdout?.setEncoding('utf8')
    child.stderr?.setEncoding('utf8')
    child.stdout?.on('data', (chunk) => {
      stdout += chunk
    })
    child.stderr?.on('data', (chunk) => {
      stderr += chunk
    })
    child.on('error', (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      debug(`error branch=${branch} ${err.message}`)
      reject(new Error(`无法执行 ${cmd}：${err.message}`))
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      debug(`close branch=${branch} code=${code ?? 0} ms=${Date.now() - startedAt}`)
      resolve({ code: code ?? 0, stdout, stderr })
    })
  })
}

/** 从 CLI 的错误输出里取可读信息：CLI 会把结构化错误打到 stderr。 */
function describeFailure(result) {
  const text = (result.stderr || result.stdout || '').trim()
  if (!text) return `meegle 退出码 ${result.code}`
  try {
    const parsed = JSON.parse(text)
    const message = parsed?.error?.message ?? parsed?.message
    if (message) return String(message)
  } catch {
    /* 非 JSON，用原文 */
  }
  return text.slice(0, 400)
}

/**
 * 执行 meegle 并把 stdout 解析为 JSON。
 *
 * @param {string[]} args
 * @param {{cmd?: string, timeoutMs?: number}} [options]
 */
export async function runJson(args, options = {}) {
  const result = await runMeegle(args, options)
  if (result.code !== 0) throw new Error(describeFailure(result))
  const text = result.stdout.trim()
  if (!text) throw new Error('meegle 返回空输出')
  try {
    return JSON.parse(text)
  } catch {
    throw new Error(`meegle 输出不是 JSON：${text.slice(0, 200)}`)
  }
}
