import { collectBoard } from './src/board.js'
import { chatTurn } from './src/chat.js'

/** Cordis 插件名，需与 cordis.patch.yml 里的 id 对应。 */
export const name = 'meegle-board'

/** webServer 用于挂路由；鉴权交给路由的 auth 规则，不自己判断凭证。 */
export const inject = ['webServer']

/** 前缀路由挂在 /meegle-board 下，客户端用绝对路径 fetch。 */
const ROUTE_PREFIX = '/meegle-board'

function sendJson(res, status, body) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}

async function readJson(req, limit = 128 * 1024) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > limit) throw new Error('请求体过大')
    chunks.push(chunk)
  }
  const text = Buffer.concat(chunks).toString('utf8')
  return text ? JSON.parse(text) : {}
}

export function apply(ctx, config = {}) {
  const cache = { at: 0, data: null, inflight: null, lastError: null }
  const ttl = Math.max(0, Number(config.cacheTtlSec ?? 120)) * 1000

  async function board(force = false) {
    const now = Date.now()
    if (!force && cache.data && now - cache.at < ttl) return cache.data
    if (cache.inflight) return cache.inflight
    cache.inflight = collectBoard(config)
      .then((data) => {
        cache.at = Date.now()
        cache.data = data
        cache.lastError = null
        return data
      })
      .catch((err) => {
        cache.lastError = err?.message ?? String(err)
        throw err
      })
      .finally(() => {
        cache.inflight = null
      })
    return cache.inflight
  }

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'prefix',
        path: ROUTE_PREFIX,
        // 交给框架做 Host/Origin + 凭证校验：请求通过时 handler 第三个参数就是 peer。
        auth: 'required',
        handler: async (req, res, peer) => {
          try {
            if (!peer) {
              sendJson(res, 401, { error: 'unauthorized' })
              return
            }
            const url = new URL(req.url ?? '/', 'http://localhost')

            if (url.pathname === `${ROUTE_PREFIX}/api/board`) {
              const force = url.searchParams.get('refresh') === '1'
              sendJson(res, 200, await board(force))
              return
            }

            if (url.pathname === `${ROUTE_PREFIX}/api/health`) {
              const llm = ctx.get('llm')
              sendJson(res, 200, {
                ok: true,
                cachedAt: cache.at ? new Date(cache.at).toISOString() : null,
                lastError: cache.lastError,
                principal: peer?.principal?.kind ?? null,
                llm: Boolean(llm),
              })
              return
            }

            if (url.pathname === `${ROUTE_PREFIX}/api/chat`) {
              if (req.method !== 'POST') {
                sendJson(res, 405, { error: 'method not allowed' })
                return
              }
              const body = await readJson(req)
              const message = String(body.message || '').trim()
              if (!message) {
                sendJson(res, 400, { error: 'message is required' })
                return
              }
              const controller = new AbortController()
              const timer = setTimeout(() => controller.abort(), 180_000)
              try {
                const result = await chatTurn(ctx, config, {
                  message,
                  history: Array.isArray(body.history) ? body.history : [],
                  signal: controller.signal,
                })
                // 动作可能改动了数据，让下一次读盘重新拉取
                cache.at = 0
                sendJson(res, 200, result)
              } finally {
                clearTimeout(timer)
              }
              return
            }

            sendJson(res, 404, { error: 'not found' })
          } catch (err) {
            if (res.headersSent || res.writableEnded) {
              try {
                res.end()
              } catch {
                /* 连接已断开，忽略 */
              }
              return
            }
            sendJson(res, 500, { error: err?.message ?? String(err) })
          }
        },
      }),
    'dsh-meegle-board: /meegle-board routes',
  )
}
