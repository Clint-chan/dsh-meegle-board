window.__ModuleLoader__.load({
  id: 'dsh-meegle-board',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** 主面板 key 与左侧图标 id 必须一致，sidebar 按 id 找同名 main 面板。 */
    const PANEL_ID = 'meegle-board'
    /** 绝对路径，避免页面路由深一层时相对解析到 /session/... 上。 */
    const ENDPOINT = '/meegle-board/api/board'
    const REFRESH_MS = 5 * 60 * 1000

    const zh = (document.documentElement.lang || 'zh').toLowerCase().startsWith('zh')
    const L = zh
      ? {
          label: '飞书项目',
          title: '飞书项目 · 我的看板',
          refreshed: '更新于',
          refresh: '刷新',
          loading: '正在拉取数据…',
          todo: '我的待办',
          issues: '未完成缺陷',
          stories: '未完成需求',
          stale: '停滞超阈值',
          empty: '这里空着，挺好',
          emptyTodo: '没有待办',
          idle: '停滞',
          days: '天',
          open: '打开',
          partial: '部分数据获取失败',
          retry: '重试',
          login: '未登录或授权失效，请先运行 meegle auth login',
          failed: '拉取失败',
        }
      : {
          label: 'Feishu Project',
          title: 'Feishu Project · My board',
          refreshed: 'Updated',
          refresh: 'Refresh',
          loading: 'Loading…',
          todo: 'My to-dos',
          issues: 'Open bugs',
          stories: 'Open requirements',
          stale: 'Stale',
          empty: 'Nothing here',
          emptyTodo: 'No to-dos',
          idle: 'idle',
          days: 'd',
          open: 'Open',
          partial: 'Some sources failed',
          retry: 'Retry',
          login: 'Not signed in. Run meegle auth login first.',
          failed: 'Failed',
        }

    const PRIORITY_CLASS = { P0: 'mb-p0', P1: 'mb-p1', P2: 'mb-p2', P3: 'mb-p3' }

    const CSS = `
.mb-root{display:flex;flex-direction:column;height:100%;min-height:0;background:var(--dsw-alias-bg-base,#fff);color:var(--dsw-alias-label-primary,#1a1a1a);font-size:13px}
.mb-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 20px;border-bottom:1px solid var(--dsw-alias-border-l1,#e6e6e8)}
.mb-title{font-size:15px;font-weight:600;display:flex;align-items:center;gap:8px}
.mb-chip{font-size:11px;font-weight:500;padding:2px 8px;border-radius:999px;border:1px solid var(--dsw-alias-border-l2,#d5d5da);color:var(--dsw-alias-label-secondary,#6b6b73)}
.mb-actions{display:flex;align-items:center;gap:10px;color:var(--dsw-alias-label-secondary,#6b6b73);font-size:12px}
.mb-btn{cursor:pointer;font:inherit;font-size:12px;padding:5px 12px;border-radius:8px;border:1px solid var(--dsw-alias-border-l2,#d5d5da);background:var(--dsw-alias-bg-layer-1,#f7f7f8);color:var(--dsw-alias-label-primary,#1a1a1a)}
.mb-btn:hover{background:var(--dsw-alias-bg-layer-2,#eeeef0)}
.mb-btn:disabled{opacity:.55;cursor:default}
.mb-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:10px;padding:14px 20px 4px}
.mb-stat{padding:10px 12px;border-radius:10px;background:var(--dsw-alias-bg-layer-1,#f7f7f8);border:1px solid var(--dsw-alias-border-l1,#e6e6e8)}
.mb-stat-k{font-size:11px;color:var(--dsw-alias-label-secondary,#6b6b73);margin-bottom:4px}
.mb-stat-v{font-size:20px;font-weight:600;line-height:1}
.mb-stat.mb-warn .mb-stat-v{color:var(--dsw-alias-state-warn-primary,#c26b00)}
.mb-err{margin:10px 20px 0;padding:8px 12px;border-radius:8px;font-size:12px;color:var(--dsw-alias-state-error-primary,#c0392b);background:var(--dsw-alias-bg-layer-1,#f7f7f8);border:1px solid var(--dsw-alias-border-l1,#e6e6e8)}
.mb-cols{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:14px;padding:14px 20px 20px;align-items:start;overflow:auto;min-height:0}
.mb-col{background:var(--dsw-alias-bg-layer-1,#f7f7f8);border:1px solid var(--dsw-alias-border-l1,#e6e6e8);border-radius:12px;padding:10px;display:flex;flex-direction:column;gap:8px;min-height:80px}
.mb-col-h{display:flex;align-items:center;justify-content:space-between;padding:2px 4px 4px;font-size:12px;font-weight:600;color:var(--dsw-alias-label-secondary,#6b6b73)}
.mb-count{font-weight:500;font-size:11px;padding:1px 7px;border-radius:999px;background:var(--dsw-alias-bg-layer-2,#eeeef0)}
.mb-item{display:block;text-decoration:none;color:inherit;background:var(--dsw-alias-bg-base,#fff);border:1px solid var(--dsw-alias-border-l1,#e6e6e8);border-radius:9px;padding:9px 10px;cursor:pointer}
.mb-item:hover{border-color:var(--dsw-alias-brand-primary,#2b6cb0)}
.mb-item-t{font-size:13px;line-height:1.45;margin-bottom:6px;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.mb-item-f{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--dsw-alias-label-secondary,#6b6b73);flex-wrap:wrap}
.mb-pill{font-weight:600;font-size:10px;padding:1px 6px;border-radius:5px;border:1px solid transparent}
.mb-p0{color:var(--dsw-alias-state-error-primary,#c0392b);border-color:var(--dsw-alias-state-error-primary,#c0392b)}
.mb-p1{color:var(--dsw-alias-state-warn-primary,#c26b00);border-color:var(--dsw-alias-state-warn-primary,#c26b00)}
.mb-p2,.mb-p3{color:var(--dsw-alias-label-secondary,#6b6b73);border-color:var(--dsw-alias-border-l2,#d5d5da)}
.mb-idle{color:var(--dsw-alias-state-warn-primary,#c26b00);font-weight:500}
.mb-empty{padding:16px 8px;text-align:center;font-size:12px;color:var(--dsw-alias-label-secondary,#6b6b73)}
`

    function useBoard() {
      const [state, setState] = React.useState({ status: 'loading', data: null, error: '' })

      const load = React.useCallback(async (force) => {
        setState((prev) => ({ ...prev, status: prev.data ? 'refreshing' : 'loading', error: '' }))
        try {
          const res = await fetch(`${ENDPOINT}${force ? '?refresh=1' : ''}`, {
            headers: { accept: 'application/json' },
          })
          if (!res.ok) {
            const body = await res.json().catch(() => ({}))
            throw new Error(body.error || `HTTP ${res.status}`)
          }
          const data = await res.json()
          setState({ status: 'ready', data, error: '' })
        } catch (err) {
          setState((prev) => ({ ...prev, status: 'error', error: err?.message || String(err) }))
        }
      }, [])

      React.useEffect(() => {
        load(false)
        const timer = setInterval(() => load(false), REFRESH_MS)
        return () => clearInterval(timer)
      }, [load])

      return { ...state, reload: (force) => load(force) }
    }

    function Pill({ priority }) {
      if (!priority) return null
      return h('span', { className: `mb-pill ${PRIORITY_CLASS[priority] || 'mb-p3'}` }, priority)
    }

    function Item({ item }) {
      const title = [item.status, item.idleDays > 0 ? `${L.idle} ${item.idleDays} ${L.days}` : '']
        .filter(Boolean)
        .join(' · ')
      return h(
        'a',
        {
          className: 'mb-item',
          href: item.url || '#',
          target: '_blank',
          rel: 'noreferrer noopener',
          title: `${item.name}\n${title}`,
        },
        h('div', { className: 'mb-item-t' }, item.name || `#${item.id}`),
        h(
          'div',
          { className: 'mb-item-f' },
          h(Pill, { priority: item.priority }),
          h('span', null, item.status || '—'),
          item.idleDays > 0
            ? h('span', { className: item.idleDays >= 7 ? 'mb-idle' : '' }, `${L.idle} ${item.idleDays}${L.days}`)
            : null,
          h('span', { style: { marginLeft: 'auto', opacity: 0.6 } }, `#${item.id}`),
        ),
      )
    }

    function Column({ title, items, emptyText }) {
      return h(
        'section',
        { className: 'mb-col' },
        h('div', { className: 'mb-col-h' }, h('span', null, title), h('span', { className: 'mb-count' }, items.length)),
        items.length === 0
          ? h('div', { className: 'mb-empty' }, emptyText || L.empty)
          : items.map((item) => h(Item, { key: `${item.type}-${item.id}`, item })),
      )
    }

    function Stat({ label, value, warn }) {
      return h(
        'div',
        { className: `mb-stat${warn && value > 0 ? ' mb-warn' : ''}` },
        h('div', { className: 'mb-stat-k' }, label),
        h('div', { className: 'mb-stat-v' }, value),
      )
    }

    function BoardPanel() {
      const { status, data, error, reload } = useBoard()
      const busy = status === 'loading' || status === 'refreshing'
      const stats = data?.stats

      return h(
        'div',
        { className: 'mb-root' },
        h('style', null, CSS),
        h(
          'header',
          { className: 'mb-head' },
          h(
            'div',
            { className: 'mb-title' },
            L.title,
            data?.projectName ? h('span', { className: 'mb-chip' }, data.projectName) : null,
          ),
          h(
            'div',
            { className: 'mb-actions' },
            data?.generatedAt
              ? h('span', null, `${L.refreshed} ${new Date(data.generatedAt).toLocaleTimeString()}`)
              : null,
            h('button', { className: 'mb-btn', onClick: () => reload(true), disabled: busy }, busy ? '…' : L.refresh),
          ),
        ),
        stats
          ? h(
              'div',
              { className: 'mb-stats' },
              h(Stat, { label: L.todo, value: stats.todo }),
              h(Stat, { label: L.issues, value: stats.issues }),
              h(Stat, { label: L.stories, value: stats.stories }),
              h(Stat, { label: `${L.stale} ≥ ${stats.staleDays}${L.days}`, value: stats.stale, warn: true }),
            )
          : null,
        error
          ? h(
              'div',
              { className: 'mb-err' },
              `${L.failed}：${error}`,
              /unauthor|401|403/i.test(error)
                ? h('div', { style: { marginTop: 4 } }, L.login)
                : h(
                    'button',
                    { className: 'mb-btn', style: { marginLeft: 10 }, onClick: () => reload(true) },
                    L.retry,
                  ),
            )
          : null,
        data?.errors?.length
          ? h(
              'div',
              { className: 'mb-err' },
              `${L.partial}：${data.errors.map((item) => `${item.source} (${item.message})`).join('；')}`,
            )
          : null,
        status === 'loading' && !data
          ? h('div', { className: 'mb-empty' }, L.loading)
          : h(
              'div',
              { className: 'mb-cols' },
              h(Column, { title: L.todo, items: data?.todo || [], emptyText: L.emptyTodo }),
              h(Column, { title: L.issues, items: data?.issues || [] }),
              h(Column, { title: L.stories, items: data?.stories || [] }),
            ),
      )
    }

    function BoardIcon(props) {
      const size = props?.size || 20
      const color = props?.active ? 'var(--dsw-alias-brand-primary,#2b6cb0)' : 'currentColor'
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 3, y: 4, width: 5, height: 16, rx: 1.5, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 9.5, y: 4, width: 5, height: 10, rx: 1.5, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 16, y: 4, width: 5, height: 13, rx: 1.5, stroke: color, strokeWidth: 1.6 }),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, BoardPanel))
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register(
            { name: 'sidebar.panellist', id: PANEL_ID, order: 15, label: () => L.label },
            BoardIcon,
          ),
        )
      },
    }
  },
})
