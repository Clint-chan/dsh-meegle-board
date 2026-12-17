import { spawn } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'

const WIN = process.platform === 'win32'

/**
 * Windows 上 npm 全局安装产出的是 meegle.cmd，cmd 脚本无法直接 spawn，
 * 而经 cmd.exe 转义又会被 MQL 里的反引号/引号坑到，所以优先直接跑包里的 bin/meegle.js。
 */
function resolveWindowsEntry(cmd) {
  if (/\.(mjs|cjs|js)$/i.test(cmd) && existsSync(cmd)) return cmd
  const candidates = []
  const appdata = process.env.APPDATA
  if (appdata) {
    candidates.push(path.join(appdata, 'npm', 'node_modules', '@lark-project', 'meegle', 'bin', 'meegle.js'))
  }
  // 自定义 meegleCmd 是绝对路径时，按同级 node_modules 结构再找一遍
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
  const env = { ...process.env, MEEGLE_NO_UPDATE_CHECK: '1' }

  const entry = WIN ? resolveWindowsEntry(cmd) : null
  const child = entry
    ? spawn(process.execPath, [entry, ...args], { env, cwd: options.cwd, windowsHide: true })
    : WIN
      ? spawn(process.env.ComSpec || 'cmd.exe', ['/d', '/s', '/c', [cmd, ...args].map(quoteWin).join(' ')], {
          env,
          cwd: options.cwd,
          windowsHide: true,
        })
      : spawn(cmd, args, { env, cwd: options.cwd, windowsHide: true })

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
      reject(new Error(`无法执行 ${cmd}：${err.message}`))
    })
    child.on('close', (code) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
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
