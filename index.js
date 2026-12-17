import { collectBoard } from './src/board.js'

/** Cordis 插件名，需与 cordis.patch.yml 里的 id 对应。 */
export const name = 'meegle-board'

/** webServer 用于挂路由，connection 用于逐请求鉴权；缺一个都会在激活时报错。 */
export const inject = ['webServer', 'connection']

/** 前缀路由挂在 /meegle-board 下，客户端用相对路径 fetch。 */
const ROUTE_PREFIX = '/meegle-board'

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(text)
}

/**
 * Web 服务不会替插件路由鉴权，每个请求都要自己走一遍 Host/Origin 与登录凭证检查。
 * 拿不到鉴权服务时一律拒绝。
 */
function requestRejection(ctx, req) {
  const connection = ctx.get('connection')
  if (typeof connection?.requestRejection !== 'function') return 403
  return connection.requestRejection({ headers: req.headers })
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
        handler: async (req, res) => {
          try {
            const rejection = requestRejection(ctx, req)
            if (rejection) {
              sendJson(res, rejection, { error: 'unauthorized' })
              return
            }
            const url = new URL(req.url ?? '/', 'http://localhost')
            if (url.pathname === `${ROUTE_PREFIX}/api/board`) {
              const force = url.searchParams.get('refresh') === '1'
              sendJson(res, 200, await board(force))
              return
            }
            if (url.pathname === `${ROUTE_PREFIX}/api/health`) {
              const connection = ctx.get('connection')
              sendJson(res, 200, {
                ok: true,
                cachedAt: cache.at ? new Date(cache.at).toISOString() : null,
                lastError: cache.lastError,
                hasConnection: typeof connection?.requestRejection === 'function',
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
