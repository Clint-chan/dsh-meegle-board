import { collectBoard } from './src/board.js'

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
              sendJson(res, 200, {
                ok: true,
                cachedAt: cache.at ? new Date(cache.at).toISOString() : null,
                lastError: cache.lastError,
                principal: peer?.principal?.kind ?? null,
              })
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
