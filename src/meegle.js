import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { debug } from './debug.js'

const WIN = process.platform === 'win32'

/** 宿主进程可能自带 Electron 相关环境，这里显式探测以免误判。 */
const ELECTRON = Boolean(process.versions.electron)

function pathDirs() {
  return (process.env.PATH || process.env.Path || '')
    .split(';')
    .map((dir) => dir.trim())
    .filter(Boolean)
}

/**
 * 优先用真正的 node.exe：Electron 的 GUI 可执行文件即使加了 ELECTRON_RUN_AS_NODE=1，
 * 在部分 Windows 组合下仍可能闪一下窗口。真 node 不会有这个问题。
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

  for (const dir of pathDirs()) push(path.join(dir, 'node.exe'))
  push(path.join(process.env.ProgramFiles || 'C:\\Program Files', 'nodejs', 'node.exe'))
  push(process.env.DSH_NODE_EXECUTABLE)
  push(process.execPath)

  for (const candidate of candidates) {
    if (!existsSync(candidate)) continue
    const isGui = /DeepSeek Harness\.exe$/i.test(candidate)
    if (!isGui) return { exe: candidate, asNode: false }
    // 只剩 GUI 可执行文件时才用它，并强制 Node 模式
    return { exe: candidate, asNode: true }
  }
  return { exe: process.execPath, asNode: ELECTRON || /DeepSeek Harness\.exe$/i.test(process.execPath) }
}

const NODE = resolveNodeExe()

/**
 * Windows 上 npm 全局安装产出的是 meegle.cmd，cmd 脚本无法直接 spawn，
 * 而经 cmd.exe 转义又会被 MQL 里的反引号/引号坑到，所以直接跑包里的 bin/meegle.js。
 */
function resolveWindowsEntry(cmd) {
  if (/\.(mjs|cjs|js)$/i.test(cmd) && existsSync(cmd)) return cmd

  const candidates = []
  const appdata = process.env.APPDATA
  if (appdata) {
    candidates.push(path.join(appdata, 'npm', 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
  }
  // 从 PATH 里的 meegle.cmd 反推包位置，避免 APPDATA 缺失时退化成 cmd.exe
  for (const dir of pathDirs()) {
    if (existsSync(path.join(dir, 'meegle.cmd'))) {
      candidates.push(path.join(dir, 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
    }
  }
  if (path.isAbsolute(cmd)) {
    const root = path.dirname(path.dirname(cmd))
    candidates.push(path.join(root, 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
  }
  return candidates.find((candidate) => existsSync(candidate)) ?? null
}

/** 兜底：经 cmd.exe 执行（参数含空格/引号时加引号）。 */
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

debug(`[v4] module loaded platform=${process.platform} electron=${ELECTRON} node=${NODE.exe} asNode=${NODE.asNode}`)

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

  const entry = WIN ? resolveWindowsEntry(cmd) : null
  const spawnOptions = {
    env,
    cwd: options.cwd,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  }

  const branch = entry ? 'node-entry' : WIN ? 'cmd-shim' : 'direct'
  const startedAt = Date.now()
  const child = entry
    ? spawn(NODE.exe, [entry, ...args], spawnOptions)
    : WIN
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', [cmd, ...args].map(quoteWin).join(' ')], spawnOptions)
      : spawn(cmd, args, spawnOptions)

  debug(
    `spawn branch=${branch} exe=${entry ? NODE.exe : cmd} asNode=${NODE.asNode ? 1 : 0} ` +
      `entry=${entry ?? '-'} argv=${args.slice(0, 2).join(' ')}`,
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
