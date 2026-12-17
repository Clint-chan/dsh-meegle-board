window.__ModuleLoader__.load({
  id: 'dsh-meegle-board',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    /** 主面板 key 与左侧图标 id 必须一致，sidebar 按 id 找同名 main 面板。 */
    const PANEL_ID = 'meegle-board'
    const ENDPOINT = '/meegle-board/api/board'
    const REFRESH_MS = 5 * 60 * 1000

    const zh = (document.documentElement.lang || 'zh').toLowerCase().startsWith('zh')
    const L = zh
      ? {
          label: '飞书项目',
          title: '飞书项目',
          subtitle: '个人任务看板',
          refreshed: '更新于',
          refresh: '刷新',
          loading: '正在拉取…',
          todo: '待办',
          issues: '缺陷',
          stories: '需求',
          stale: '停滞',
          todoTitle: '我的待办',
          issuesTitle: '未完成缺陷',
          storiesTitle: '未完成需求',
          empty: '暂无条目',
          idle: '停滞',
          days: '天',
          partial: '部分数据源失败',
          retry: '重试',
          auth: '未登录或授权失效，请先在终端运行 meegle auth login',
          failed: '拉取失败',
        }
      : {
          label: 'Feishu Project',
          title: 'Feishu Project',
          subtitle: 'Personal task board',
          refreshed: 'Updated',
          refresh: 'Refresh',
          loading: 'Loading…',
          todo: 'To-dos',
          issues: 'Bugs',
          stories: 'Requirements',
          stale: 'Stale',
          todoTitle: 'My to-dos',
          issuesTitle: 'Open bugs',
          storiesTitle: 'Open requirements',
          empty: 'Nothing here',
          idle: 'idle',
          days: 'd',
          partial: 'Some sources failed',
          retry: 'Retry',
          auth: 'Not signed in. Run meegle auth login first.',
          failed: 'Failed',
        }

    const PRIORITY_CLASS = { P0: 'mb-p0', P1: 'mb-p1', P2: 'mb-p2', P3: 'mb-p3' }

    /**
     * 样式一次性注入 document.head：放在插槽里渲染 <style> 在部分容器下不生效，
     * 会导致整块看板失去布局（退化成一大堆无样式的方块）。
     */
    const CSS = `
.mb-root{
  --mb-bg: var(--dsw-alias-bg-base,#fff);
  --mb-card: var(--dsw-alias-bg-layer-1,#f7f8fa);
  --mb-card-2: var(--dsw-alias-bg-layer-2,#eef0f3);
  --mb-ink: var(--dsw-alias-label-primary,#16181d);
  --mb-ink2: var(--dsw-alias-label-secondary,#6b7280);
  --mb-line: var(--dsw-alias-border-l1,#e6e8ec);
  --mb-line2: var(--dsw-alias-border-l2,#d5d8de);
  --mb-accent: var(--dsw-alias-brand-primary,#2b6cb0);
  --mb-warn: var(--dsw-alias-state-warn-primary,#c26b00);
  --mb-danger: var(--dsw-alias-state-error-primary,#c0392b);
  --mb-ok: var(--dsw-alias-state-success-primary,#1a7f4b);
  display:flex;flex-direction:column;height:100%;min-height:0;
  background:var(--mb-bg);color:var(--mb-ink);
  font-size:13px;line-height:1.5;overflow:hidden;
}
.mb-head{display:flex;align-items:flex-end;justify-content:space-between;gap:16px;
  padding:18px 24px 12px;border-bottom:1px solid var(--mb-line);background:var(--mb-bg);flex:none}
.mb-title{display:flex;align-items:baseline;gap:10px;font-size:17px;font-weight:650;letter-spacing:-.01em}
.mb-sub{font-size:12px;font-weight:450;color:var(--mb-ink2)}
.mb-head-r{display:flex;align-items:center;gap:12px;color:var(--mb-ink2);font-size:12px}
.mb-btn{cursor:pointer;font:inherit;font-size:12px;font-weight:500;padding:6px 14px;border-radius:9px;
  border:1px solid var(--mb-line2);background:var(--mb-card);color:var(--mb-ink);
  transition:background .15s,border-color .15s,transform .15s}
.mb-btn:hover{background:var(--mb-card-2);border-color:var(--mb-line2)}
.mb-btn:active{transform:translateY(1px)}
.mb-btn:disabled{opacity:.5;cursor:default;transform:none}
.mb-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;padding:16px 24px 6px;flex:none}
.mb-stat{position:relative;border:1px solid var(--mb-line);border-radius:14px;background:var(--mb-card);
  padding:13px 15px;overflow:hidden}
.mb-stat::after{content:"";position:absolute;left:0;top:0;bottom:0;width:3px;background:var(--mb-accent);opacity:.5}
.mb-stat.mb-warn::after{background:var(--mb-warn);opacity:.9}
.mb-stat.mb-danger::after{background:var(--mb-danger);opacity:.9}
.mb-stat-k{font-size:11.5px;color:var(--mb-ink2);margin-bottom:5px;font-weight:500}
.mb-stat-v{font-size:24px;font-weight:650;line-height:1;letter-spacing:-.02em}
.mb-stat.mb-warn .mb-stat-v{color:var(--mb-warn)}
.mb-stat.mb-danger .mb-stat-v{color:var(--mb-danger)}
.mb-err{margin:10px 24px 0;padding:9px 13px;border-radius:10px;font-size:12px;
  color:var(--mb-danger);background:var(--mb-card);border:1px solid var(--mb-line);flex:none}
.mb-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;
  padding:14px 24px 24px;align-items:start;overflow:auto;min-height:0}
.mb-col{display:flex;flex-direction:column;gap:9px;background:var(--mb-card);
  border:1px solid var(--mb-line);border-radius:16px;padding:12px;min-height:120px}
.mb-col-h{display:flex;align-items:center;justify-content:space-between;padding:2px 4px 6px}
.mb-col-t{font-size:12.5px;font-weight:600;color:var(--mb-ink)}
.mb-count{font-size:11px;font-weight:600;color:var(--mb-ink2);background:var(--mb-card-2);
  border:1px solid var(--mb-line);border-radius:999px;padding:1px 8px}
.mb-item{display:block;text-decoration:none;color:inherit;background:var(--mb-bg);
  border:1px solid var(--mb-line);border-radius:12px;padding:11px 12px;
  box-shadow:0 1px 2px rgba(16,24,40,.04);
  transition:border-color .15s,box-shadow .15s,transform .15s}
.mb-item:hover{border-color:var(--mb-accent);box-shadow:0 6px 18px rgba(16,24,40,.08);transform:translateY(-1px)}
.mb-item-top{display:flex;align-items:center;gap:8px;margin-bottom:5px}
.mb-item-t{font-size:13px;font-weight:500;line-height:1.45;color:var(--mb-ink);
  display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:break-word}
.mb-item-f{display:flex;align-items:center;gap:8px;margin-top:7px;font-size:11.5px;color:var(--mb-ink2)}
.mb-pill{font-size:10px;font-weight:650;letter-spacing:.02em;padding:1px 6px;border-radius:5px;
  border:1px solid currentColor;line-height:1.5}
.mb-p0{color:var(--mb-danger)}
.mb-p1{color:var(--mb-warn)}
.mb-p2,.mb-p3{color:var(--mb-ink2)}
.mb-idle{margin-left:auto;font-size:11px;color:var(--mb-ink2);font-variant-numeric:tabular-nums}
.mb-idle.mb-hot{color:var(--mb-warn);font-weight:600}
.mb-id{font-size:11px;color:var(--mb-ink2);opacity:.55;font-variant-numeric:tabular-nums}
.mb-empty{display:flex;flex-direction:column;align-items:center;gap:8px;padding:26px 8px;
  color:var(--mb-ink2);font-size:12px}
.mb-empty svg{opacity:.35}
.mb-skel{height:56px;border-radius:12px;border:1px solid var(--mb-line);
  background:linear-gradient(90deg,var(--mb-card) 25%,var(--mb-card-2) 37%,var(--mb-card) 63%);
  background-size:400% 100%;animation:mb-shimmer 1.3s ease-in-out infinite}
@keyframes mb-shimmer{0%{background-position:100% 0}100%{background-position:0 0}}
@media (max-width:1100px){.mb-cols{grid-template-columns:1fr}.mb-stats{grid-template-columns:repeat(2,minmax(0,1fr))}}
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

    function Priority({ priority }) {
      if (!priority) return null
      return h('span', { className: `mb-pill ${PRIORITY_CLASS[priority] || 'mb-p3'}` }, priority)
    }

    function Empty({ text }) {
      return h(
        'div',
        { className: 'mb-empty' },
        h(
          'svg',
          { width: 28, height: 28, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
          h('rect', { x: 3, y: 4, width: 18, height: 16, rx: 3, stroke: 'currentColor', strokeWidth: 1.4 }),
          h('path', { d: 'M7 10h10M7 14h6', stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round' }),
        ),
        text,
      )
    }

    function Item({ item }) {
      const hot = (item.idleDays ?? 0) >= 7
      return h(
        'a',
        {
          className: 'mb-item',
          href: item.url || '#',
          target: '_blank',
          rel: 'noreferrer noopener',
          title: `${item.name}\n${item.status || ''}`,
        },
        h('div', { className: 'mb-item-top' }, h(Priority, { priority: item.priority })),
        h('div', { className: 'mb-item-t' }, item.name || `#${item.id}`),
        h(
          'div',
          { className: 'mb-item-f' },
          h('span', null, item.status || '—'),
          item.idleDays > 0
            ? h('span', { className: `mb-idle${hot ? ' mb-hot' : ''}` }, `${L.idle} ${item.idleDays}${L.days}`)
            : null,
          h('span', { className: 'mb-id' }, `#${item.id}`),
        ),
      )
    }

    function Column({ title, items, loading }) {
      return h(
        'section',
        { className: 'mb-col' },
        h('div', { className: 'mb-col-h' }, h('span', { className: 'mb-col-t' }, title), h('span', { className: 'mb-count' }, items.length)),
        loading
          ? [0, 1, 2].map((i) => h('div', { key: i, className: 'mb-skel' }))
          : items.length === 0
            ? h(Empty, { text: L.empty })
            : items.map((item) => h(Item, { key: `${item.type}-${item.id}`, item })),
      )
    }

    function BoardPanel() {
      const { status, data, error, reload } = useBoard()
      const busy = status === 'loading' || status === 'refreshing'
      const stats = data?.stats
      const loadingFirst = status === 'loading' && !data

      return h(
        'div',
        { className: 'mb-root' },
        h(
          'header',
          { className: 'mb-head' },
          h(
            'div',
            { className: 'mb-title' },
            L.title,
            h('span', { className: 'mb-sub' }, data?.projectName ? `${L.subtitle} · ${data.projectName}` : L.subtitle),
          ),
          h(
            'div',
            { className: 'mb-head-r' },
            data?.generatedAt ? h('span', null, `${L.refreshed} ${new Date(data.generatedAt).toLocaleTimeString()}`) : null,
            h('button', { className: 'mb-btn', onClick: () => reload(true), disabled: busy }, busy ? '…' : L.refresh),
          ),
        ),
        stats
          ? h(
              'div',
              { className: 'mb-stats' },
              h('div', { className: 'mb-stat' }, h('div', { className: 'mb-stat-k' }, L.todo), h('div', { className: 'mb-stat-v' }, stats.todo)),
              h('div', { className: 'mb-stat' }, h('div', { className: 'mb-stat-k' }, L.issues), h('div', { className: 'mb-stat-v' }, stats.issues)),
              h('div', { className: 'mb-stat' }, h('div', { className: 'mb-stat-k' }, L.stories), h('div', { className: 'mb-stat-v' }, stats.stories)),
              h(
                'div',
                { className: `mb-stat ${stats.stale > 0 ? 'mb-danger' : ''}` },
                h('div', { className: 'mb-stat-k' }, `${L.stale} ≥ ${stats.staleDays}${L.days}`),
                h('div', { className: 'mb-stat-v' }, stats.stale),
              ),
            )
          : null,
        error
          ? h(
              'div',
              { className: 'mb-err' },
              `${L.failed}：${error}`,
              /unauthor|401|403/i.test(error) ? h('div', { style: { marginTop: 3 } }, L.auth) : null,
              h('button', { className: 'mb-btn', style: { marginLeft: 10 }, onClick: () => reload(true) }, L.retry),
            )
          : null,
        data?.errors?.length
          ? h('div', { className: 'mb-err' }, `${L.partial}：${data.errors.map((it) => `${it.source} (${it.message})`).join('；')}`)
          : null,
        h(
          'div',
          { className: 'mb-cols' },
          h(Column, { title: L.todoTitle, items: data?.todo || [], loading: loadingFirst }),
          h(Column, { title: L.issuesTitle, items: data?.issues || [], loading: loadingFirst }),
          h(Column, { title: L.storiesTitle, items: data?.stories || [], loading: loadingFirst }),
        ),
      )
    }

    function BoardIcon(props) {
      const size = props?.size || 20
      const color = props?.active ? 'var(--dsw-alias-brand-primary,#2b6cb0)' : 'currentColor'
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 3.2, y: 4.2, width: 4.8, height: 15.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 9.6, y: 4.2, width: 4.8, height: 9.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 16, y: 4.2, width: 4.8, height: 12.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
      )
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.plugin = 'dsh-meegle-board'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => style.remove()
        }, 'dsh-meegle-board: stylesheet')

        ctx.slots.inject('main', () => ctx.slots.register({ name: 'main', key: PANEL_ID }, BoardPanel))
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 15, label: () => L.label }, BoardIcon),
        )
      },
    }
  },
})
