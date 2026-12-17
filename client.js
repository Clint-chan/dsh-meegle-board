window.__ModuleLoader__.load({
  id: 'dsh-meegle-board',
  factory(require) {
    const React = require('react')
    const h = React.createElement

    const PANEL_ID = 'meegle-board'
    const ENDPOINT = '/meegle-board/api/board'
    const CHAT_ENDPOINT = '/meegle-board/api/chat'
    const REFRESH_MS = 5 * 60 * 1000

    const zh = (document.documentElement.lang || 'zh').toLowerCase().startsWith('zh')
    const L = zh
      ? {
          brand: '飞书项目',
          title: '我的看板',
          refresh: '刷新',
          updated: '更新于',
          todo: '待办',
          issues: '缺陷',
          stories: '需求',
          stale: '停滞',
          days: '天',
          colTodo: '待办',
          colIssues: '未完成缺陷',
          colStories: '未完成需求',
          empty: '没有条目',
          loading: '正在拉取',
          retry: '重试',
          failed: '拉取失败',
          auth: '未登录或授权失效：在终端运行 meegle auth login',
          partial: '部分数据源失败',
          placeholder: '直接说要做什么：把这条需求的文档补上、把上线节点点掉…',
          send: '发送',
          thinking: '处理中',
          clear: '清空对话',
          idle: '停滞',
          you: '我',
          done: '已完成',
          err: '失败',
        }
      : {
          brand: 'Feishu Project',
          title: 'My board',
          refresh: 'Refresh',
          updated: 'Updated',
          todo: 'To-dos',
          issues: 'Bugs',
          stories: 'Reqs',
          stale: 'Stale',
          days: 'd',
          colTodo: 'To-dos',
          colIssues: 'Open bugs',
          colStories: 'Open requirements',
          empty: 'Nothing here',
          loading: 'Loading',
          retry: 'Retry',
          failed: 'Failed',
          auth: 'Not signed in: run meegle auth login',
          partial: 'Some sources failed',
          placeholder: 'Tell me what to do: attach the doc, complete the launch node…',
          send: 'Send',
          thinking: 'Working',
          clear: 'Clear',
          idle: 'idle',
          you: 'You',
          done: 'done',
          err: 'error',
        }

    /** 从 media-desk 学到的设计令牌：全部映射到 DSH 主题变量，明暗主题自动跟随。 */
    const CSS = `
.mb-root{
  --ink:var(--dsw-alias-label-primary,#16181d);
  --ink2:var(--dsw-alias-label-secondary,#5b6270);
  --ink3:var(--dsw-alias-label-tertiary,#8a909c);
  --ink4:var(--dsw-alias-label-caption,#a8adb8);
  --on-primary:var(--dsw-alias-label-primary-inverted,#fff);
  --primary:var(--dsw-alias-button-primary-fill,#1f6feb);
  --primary-hover:var(--dsw-alias-button-primary-hover,#1a5fd0);
  --line:var(--dsw-alias-border-l2,#e4e6ea);
  --line-strong:var(--dsw-alias-border-l4,#d2d6dd);
  --hover:var(--dsw-alias-interactive-bg-hover,rgba(15,23,42,.045));
  --active:var(--dsw-alias-interactive-bg-active,rgba(15,23,42,.08));
  --bg:var(--dsw-alias-bg-base,#fff);
  --card:var(--dsw-alias-bg-layer-2,#f6f7f9);
  --accent:var(--dsw-alias-link,#1f6feb);
  --danger:var(--dsw-alias-state-error-primary,#c0392b);
  --warn:var(--dsw-alias-state-warn-primary,#b45309);
  --ok:var(--dsw-alias-state-success-primary,#15803d);
  --glass:color-mix(in srgb, var(--dsw-alias-bg-layer-2,#fff) 72%, transparent);
  --serif:"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",Georgia,serif;
  --ease:cubic-bezier(.2,.8,.2,1);
  --r-sm:var(--dsw-radius-sm,8px);
  --r-md:var(--dsw-radius-md,12px);
  --r-lg:var(--dsw-radius-lg,16px);
  --r-xl:var(--dsw-radius-xl,20px);
  --s:5px;
  position:relative;display:flex;flex-direction:column;height:100%;min-height:0;
  background:var(--bg);color:var(--ink);
  font:14px/1.57 -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;
  overflow:hidden;-webkit-font-smoothing:antialiased;
}
.mb-root *,.mb-root *::before,.mb-root *::after{box-sizing:border-box}
.mb-root :focus-visible{outline:2px solid color-mix(in srgb,var(--accent) 55%,transparent);outline-offset:2px}

/* 顶部：悬浮玻璃条，不占布局高度 */
.mb-top{position:absolute;z-index:30;left:0;right:0;top:0;display:flex;align-items:center;gap:10px;
  padding:14px 22px;pointer-events:none}
.mb-top>*{pointer-events:auto}
.mb-title{font-family:var(--serif);font-size:30px;font-weight:350;letter-spacing:.01em;line-height:1.15}
.mb-title small{font-family:ui-sans-serif,-apple-system,"PingFang SC",sans-serif;font-size:12px;font-weight:400;color:var(--ink3);margin-left:10px;letter-spacing:.03em}
.mb-spacer{flex:1}
.mb-chip{height:26px;display:inline-flex;align-items:center;gap:6px;padding:0 10px;border-radius:999px;
  border:.5px solid var(--line-strong);background:var(--glass);backdrop-filter:blur(18px);
  color:var(--ink2);font-size:11.5px;white-space:nowrap}
.mb-ibtn{width:32px;height:32px;border-radius:50%;border:.5px solid var(--line-strong);background:var(--glass);
  backdrop-filter:blur(18px);color:var(--ink2);display:inline-flex;align-items:center;justify-content:center;
  cursor:pointer;transition:background .15s,transform .2s var(--ease),border-color .15s}
.mb-ibtn:hover{background:var(--hover);border-color:var(--line-strong)}
.mb-ibtn:active{transform:scale(.94)}
.mb-ibtn:disabled{opacity:.45;cursor:default}
.mb-ibtn svg{width:15px;height:15px}

/* 内容区 */
.mb-scroll{flex:1;min-height:0;overflow:auto;padding:68px 22px 132px;display:flex;flex-direction:column;gap:16px;
  animation:mb-rise .45s var(--ease) both}
@keyframes mb-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}

/* 指标 */
.mb-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.mb-metric{position:relative;padding:13px 15px;border-radius:var(--r-lg);background:var(--card);
  border:.5px solid var(--line);overflow:hidden}
.mb-metric b{display:block;font-family:var(--serif);font-size:28px;font-weight:600;line-height:1.05;letter-spacing:-.01em}
.mb-metric span{display:block;margin-top:4px;font-size:11.5px;color:var(--ink3);letter-spacing:.02em}
.mb-metric.is-warn b{color:var(--warn)}
.mb-metric.is-danger b{color:var(--danger)}

/* 三列 */
.mb-cols{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;align-items:start}
.mb-col{display:flex;flex-direction:column;gap:8px;padding:12px;border-radius:var(--r-xl);
  background:var(--card);border:.5px solid var(--line);min-height:96px}
.mb-col-h{display:flex;align-items:baseline;justify-content:space-between;padding:2px 4px 6px}
.mb-col-h b{font-size:12.5px;font-weight:600;letter-spacing:.02em}
.mb-col-h i{font-style:normal;font-size:11px;color:var(--ink3);font-variant-numeric:tabular-nums}
.mb-item{display:block;text-decoration:none;color:inherit;padding:11px 12px;border-radius:var(--r-md);
  background:var(--bg);border:.5px solid var(--line);box-shadow:0 1px 2px rgba(15,23,42,.04);
  transition:transform .25s var(--ease),box-shadow .25s var(--ease),border-color .15s}
@media (hover:hover) and (pointer:fine){
  .mb-item:hover{transform:translateY(-2px);border-color:var(--line-strong);box-shadow:0 10px 24px rgba(15,23,42,.09)}
}
.mb-item:active{transform:scale(.995)}
.mb-item-t{font-size:13px;line-height:1.45;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;
  overflow:hidden;word-break:break-word}
.mb-item-f{display:flex;align-items:center;gap:7px;margin-top:9px;font-size:11px;color:var(--ink3)}
.mb-pill{font-size:10px;font-weight:600;letter-spacing:.04em;padding:1px 6px;border-radius:4px;border:1px solid currentColor}
.mb-p0{color:var(--danger)}.mb-p1{color:var(--warn)}.mb-p2,.mb-p3{color:var(--ink3)}
.mb-idle{margin-left:auto;font-variant-numeric:tabular-nums}
.mb-idle.hot{color:var(--warn);font-weight:600}
.mb-no{font-size:11px;color:var(--ink4);font-variant-numeric:tabular-nums}
.mb-empty{padding:22px 8px;text-align:center;font-size:12px;color:var(--ink3)}
.mb-skel{height:52px;border-radius:var(--r-md);border:.5px solid var(--line);
  background:linear-gradient(90deg,var(--card) 25%,var(--bg) 37%,var(--card) 63%);
  background-size:400% 100%;animation:mb-sh 1.4s var(--ease) infinite}
@keyframes mb-sh{0%{background-position:100% 0}100%{background-position:0 0}}
.mb-err{margin:0;padding:9px 12px;border-radius:var(--r-md);font-size:12px;color:var(--danger);
  background:var(--card);border:.5px solid var(--line)}

/* 对话记录 */
.mb-log{display:flex;flex-direction:column;gap:8px}
.mb-turn{display:flex;flex-direction:column;gap:6px;animation:mb-rise .35s var(--ease) both}
.mb-bubble{max-width:min(680px,92%);padding:10px 13px;border-radius:var(--r-lg);font-size:12.5px;line-height:1.6;
  white-space:pre-wrap;word-break:break-word}
.mb-bubble.me{align-self:flex-end;background:var(--primary);color:var(--on-primary);border-bottom-right-radius:6px}
.mb-bubble.bot{align-self:flex-start;background:var(--card);border:.5px solid var(--line);border-bottom-left-radius:6px}
.mb-bubble.bot.err{color:var(--danger)}
.mb-acts{align-self:flex-start;display:flex;flex-wrap:wrap;gap:6px}
.mb-act{display:inline-flex;align-items:center;gap:5px;padding:2px 8px;border-radius:999px;font-size:11px;
  background:var(--card);border:.5px solid var(--line);color:var(--ink2)}
.mb-act.ok{color:var(--ok)}.mb-act.bad{color:var(--danger)}

/* 底部悬浮输入坞（glass dock） */
.mb-dock{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);z-index:20;
  display:flex;align-items:flex-end;gap:8px;padding:7px;border-radius:24px;max-width:calc(100% - 32px);width:min(720px,calc(100% - 32px));
  background:var(--glass);backdrop-filter:blur(28px) saturate(160%);
  box-shadow:0 12px 32px rgba(15,23,42,.14),0 2px 6px rgba(15,23,42,.06);
  border:.5px solid var(--line-strong);
  transition:box-shadow .3s var(--ease),transform .4s var(--ease)}
.mb-dock:focus-within{box-shadow:0 18px 44px rgba(15,23,42,.18),0 2px 8px rgba(15,23,42,.08);transform:translateX(-50%) translateY(-1px)}
.mb-dock textarea{flex:1;min-height:32px;max-height:112px;resize:none;border:0;outline:0;background:transparent;
  color:var(--ink);font:13px/1.5 inherit;padding:6px 6px 6px 12px}
.mb-dock textarea::placeholder{color:var(--ink4)}
.mb-send{width:32px;height:32px;border-radius:50%;border:0;background:var(--primary);color:var(--on-primary);
  display:inline-flex;align-items:center;justify-content:center;cursor:pointer;flex:none;
  transition:background .15s,transform .2s var(--ease),opacity .15s}
.mb-send:hover:not(:disabled){background:var(--primary-hover)}
.mb-send:active:not(:disabled){transform:scale(.92)}
.mb-send:disabled{opacity:.4;cursor:default}
.mb-send svg{width:15px;height:15px}
.mb-dock-meta{position:absolute;left:0;right:0;bottom:-18px;text-align:center;font-size:10.5px;color:var(--ink4)}
.mb-mini{align-self:flex-start;padding:3px 10px;border-radius:999px;border:.5px solid var(--line-strong);
  background:var(--card);color:var(--ink2);font:inherit;font-size:11px;cursor:pointer;
  transition:background .15s,transform .2s var(--ease)}
.mb-mini:hover{background:var(--hover)}
.mb-mini:active{transform:scale(.96)}
.mb-spin{width:14px;height:14px;border-radius:50%;border:1.6px solid color-mix(in srgb,var(--on-primary) 40%,transparent);
  border-top-color:var(--on-primary);animation:mb-rot .7s linear infinite}
@keyframes mb-rot{to{transform:rotate(360deg)}}

@media (max-width:1180px){.mb-cols{grid-template-columns:1fr}.mb-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (prefers-reduced-motion:reduce){
  .mb-scroll,.mb-turn{animation:none}
  .mb-item,.mb-dock,.mb-send,.mb-ibtn,.mb-mini{transition-duration:.01ms}
}
`

    function useBoard() {
      const [state, setState] = React.useState({ status: 'loading', data: null, error: '' })
      const load = React.useCallback(async (force) => {
        setState((p) => ({ ...p, status: p.data ? 'refreshing' : 'loading', error: '' }))
        try {
          const res = await fetch(`${ENDPOINT}${force ? '?refresh=1' : ''}`, { headers: { accept: 'application/json' } })
          if (!res.ok) {
            const body = await res.json().catch(() => ({}))
            throw new Error(body.error || `HTTP ${res.status}`)
          }
          setState({ status: 'ready', data: await res.json(), error: '' })
        } catch (err) {
          setState((p) => ({ ...p, status: 'error', error: err?.message || String(err) }))
        }
      }, [])
      React.useEffect(() => {
        load(false)
        const t = setInterval(() => load(false), REFRESH_MS)
        return () => clearInterval(t)
      }, [load])
      return { ...state, reload: (force) => load(force) }
    }

    /** 当前被查看的会话：与宿主面板同一判定（mainView 保留标记）。 */
    function currentSessionId(sessions) {
      try {
        const list = sessions?.list?.getSnapshot?.()
        if (!list?.byId) return undefined
        return Object.values(list.byId).find((row) => (row.retainedBy?.mainView ?? 0) > 0)?.id
      } catch {
        return undefined
      }
    }

    /** 把文本送进当前会话，由该会话的 Agent 处理（与主输入框同一条路径）。 */
    async function sendToSession(sessions, text, mode = 'queue') {
      const id = currentSessionId(sessions)
      if (id === undefined) return { ok: false, reason: 'no-session' }
      const fire = async (session) => {
        const r = await session.prompt([{ type: 'text', text }], mode)
        return r?.ok ? { ok: true } : { ok: false, reason: `${r?.error?.code || 'prompt-failed'}: ${r?.error?.message || ''}` }
      }
      const binding = sessions.binding?.(id)
      if (binding) return fire(binding.session)
      return sessions.using(id, { source: 'controllerOperation' }, (ref) => fire(ref.binding.session))
    }

    /**
     * 对话状态：消息 + 正在执行。
     * 首选把话交给当前会话的 Agent（能力最全、进会话日志）；没有会话时回落到宿主 /api/chat。
     */
    function useChat(board, sessions) {
      const [messages, setMessages] = React.useState([])
      const [busy, setBusy] = React.useState(false)
      const historyRef = React.useRef([])

      const send = React.useCallback(
        async (text) => {
          const content = text.trim()
          if (!content || busy) return
          setBusy(true)
          setMessages((prev) => [...prev, { role: 'user', text: content }])
          // 1) 交给当前会话的 Agent
          if (sessions) {
            try {
              const out = await sendToSession(sessions, content)
              if (out.ok) {
                setMessages((prev) => [
                  ...prev,
                  {
                    role: 'assistant',
                    text: '已交给当前会话的 Agent，它会用 Meegle 工具把这件事办掉。切到「对话」可以看实时进度。',
                    actions: [{ ok: true, type: 'session', label: '已发送给 Agent' }],
                    sessionSent: true,
                  },
                ])
                historyRef.current = [...historyRef.current, { role: 'user', text: content }]
                setBusy(false)
                return
              }
              if (out.reason !== 'no-session') {
                setMessages((prev) => [...prev, { role: 'assistant', text: `发送失败：${out.reason}`, error: true }])
                setBusy(false)
                return
              }
            } catch (err) {
              setMessages((prev) => [...prev, { role: 'assistant', text: `发送失败：${err?.message || err}`, error: true }])
              setBusy(false)
              return
            }
          }
          // 2) 回落到面板内的小助手（宿主 LLM + 动作）
          const history = historyRef.current.slice(-12)
          try {
            const res = await fetch(CHAT_ENDPOINT, {
              method: 'POST',
              headers: { 'content-type': 'application/json' },
              body: JSON.stringify({
                message: content,
                history,
                context: board?.data
                  ? { projectName: board.data.projectName, stats: board.data.stats, generatedAt: board.data.generatedAt }
                  : null,
              }),
            })
            const body = await res.json().catch(() => ({}))
            if (!res.ok) throw new Error(body.error || `HTTP ${res.status}`)
            setMessages((prev) => [
              ...prev,
              { role: 'assistant', text: body.reply || '(无回复)', actions: body.actions || [] },
            ])
            historyRef.current = [
              ...history,
              { role: 'user', text: content },
              { role: 'assistant', text: body.reply || '' },
            ]
            if (body.actions?.length) board?.reload?.(true)
          } catch (err) {
            setMessages((prev) => [...prev, { role: 'assistant', text: err?.message || String(err), error: true }])
          } finally {
            setBusy(false)
          }
        },
        [busy, board, sessions],
      )

      const clear = React.useCallback(() => {
        setMessages([])
        historyRef.current = []
      }, [])

      return { messages, busy, send, clear }
    }

    function Metric({ label, value, tone }) {
      return h(
        'div',
        { className: `mb-metric${tone ? ` is-${tone}` : ''}` },
        h('b', null, value),
        h('span', null, label),
      )
    }

    function Item({ item }) {
      const hot = (item.idleDays ?? 0) >= 7
      return h(
        'a',
        { className: 'mb-item', href: item.url || '#', target: '_blank', rel: 'noreferrer noopener', title: item.name },
        h(
          'div',
          { className: 'mb-item-f', style: { marginTop: 0, marginBottom: 6 } },
          item.priority ? h('span', { className: `mb-pill ${item.priority === 'P0' ? 'mb-p0' : item.priority === 'P1' ? 'mb-p1' : 'mb-p3'}` }, item.priority) : null,
          h('span', null, item.status || '—'),
        ),
        h('div', { className: 'mb-item-t' }, item.name || `#${item.id}`),
        h(
          'div',
          { className: 'mb-item-f' },
          item.idleDays > 0 ? h('span', { className: `mb-idle${hot ? ' hot' : ''}` }, `${L.idle} ${item.idleDays}${L.days}`) : null,
          h('span', { className: 'mb-no', style: { marginLeft: 'auto' } }, `#${item.id}`),
        ),
      )
    }

    function Column({ title, items, loading }) {
      return h(
        'section',
        { className: 'mb-col' },
        h('div', { className: 'mb-col-h' }, h('b', null, title), h('i', null, items.length)),
        loading
          ? [0, 1, 2].map((i) => h('div', { key: i, className: 'mb-skel' }))
          : items.length === 0
            ? h('div', { className: 'mb-empty' }, L.empty)
            : items.map((it) => h(Item, { key: `${it.type}-${it.id}`, item: it })),
      )
    }

    function Dock({ busy, onSend }) {
      const [value, setValue] = React.useState('')
      const ref = React.useRef(null)
      const submit = () => {
        if (!value.trim() || busy) return
        onSend(value)
        setValue('')
        if (ref.current) ref.current.style.height = 'auto'
      }
      return h(
        'div',
        { className: 'mb-dock' },
        h('textarea', {
          ref,
          rows: 1,
          value,
          placeholder: L.placeholder,
          disabled: busy,
          onChange: (e) => {
            setValue(e.target.value)
            const el = e.target
            el.style.height = 'auto'
            el.style.height = `${Math.min(el.scrollHeight, 112)}px`
          },
          onKeyDown: (e) => {
            if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault()
              submit()
            }
          },
        }),
        h(
          'button',
          { className: 'mb-send', onClick: submit, disabled: busy || !value.trim(), title: L.send, 'aria-label': L.send },
          busy
            ? h('span', { className: 'mb-spin' })
            : h(
                'svg',
                { viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
                h('path', { d: 'm4 12 15-7-6.2 7L19 19 4 12Z', fill: 'currentColor' }),
              ),
        ),
      )
    }

    function Transcript({ messages, onOpenConversation }) {
      if (!messages.length) return null
      return h(
        'div',
        { className: 'mb-log' },
        messages.map((m, i) =>
          h(
            'div',
            { key: i, className: 'mb-turn' },
            h('div', { className: `mb-bubble ${m.role === 'user' ? 'me' : 'bot'}${m.error ? ' err' : ''}` }, m.text),
            m.sessionSent
              ? h(
                  'button',
                  { className: 'mb-mini', onClick: () => onOpenConversation?.() },
                  '打开对话 ↗',
                )
              : null,
            m.actions?.length
              ? h(
                  'div',
                  { className: 'mb-acts' },
                  m.actions.map((a, j) =>
                    h('span', { key: j, className: `mb-act ${a.ok ? 'ok' : 'bad'}` }, `${a.ok ? '✓' : '✕'} ${a.label || a.type}`),
                  ),
                )
              : null,
          ),
        ),
      )
    }

    function BoardPanel(props) {
      const board = useBoard()
      const chat = useChat(board, props?.sessions)
      const openConversation = React.useCallback(() => {
        try {
          props?.layout?.selectPanel?.(null)
        } catch {
          /* 布局服务不可用时由用户自己切标签 */
        }
      }, [props?.layout])
      const stats = board.data?.stats
      const busy = board.status === 'loading' || board.status === 'refreshing'
      const loadingFirst = board.status === 'loading' && !board.data

      return h(
        'div',
        { className: 'mb-root' },
        h(
          'header',
          { className: 'mb-top' },
          h('div', { className: 'mb-title' }, L.title, board.data?.projectName ? h('small', null, `${L.brand} · ${board.data.projectName}`) : h('small', null, L.brand)),
          h('div', { className: 'mb-spacer' }),
          board.data?.generatedAt ? h('span', { className: 'mb-chip' }, `${L.updated} ${new Date(board.data.generatedAt).toLocaleTimeString()}`) : null,
          h(
            'button',
            { className: 'mb-ibtn', onClick: () => board.reload(true), disabled: busy, title: L.refresh, 'aria-label': L.refresh },
            h('svg', { viewBox: '0 0 24 24', fill: 'none' }, h('path', { d: 'M20 12a8 8 0 1 1-2.34-5.66M20 4v4h-4', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' })),
          ),
        ),
        h(
          'div',
          { className: 'mb-scroll' },
          stats
            ? h(
                'div',
                { className: 'mb-metrics' },
                h(Metric, { label: L.todo, value: stats.todo }),
                h(Metric, { label: L.issues, value: stats.issues }),
                h(Metric, { label: L.stories, value: stats.stories }),
                h(Metric, { label: `${L.stale} ≥ ${stats.staleDays}${L.days}`, value: stats.stale, tone: stats.stale > 0 ? 'danger' : null }),
              )
            : null,
          board.error
            ? h('div', { className: 'mb-err' }, `${L.failed}：${board.error}`, /unauthor|401|403/i.test(board.error) ? h('div', null, L.auth) : null)
            : null,
          board.data?.errors?.length
            ? h('div', { className: 'mb-err' }, `${L.partial}：${board.data.errors.map((e) => `${e.source} (${e.message})`).join('；')}`)
            : null,
          h(Transcript, { messages: chat.messages, onOpenConversation: openConversation }),
          h(
            'div',
            { className: 'mb-cols' },
            h(Column, { title: L.colTodo, items: board.data?.todo || [], loading: loadingFirst }),
            h(Column, { title: L.colIssues, items: board.data?.issues || [], loading: loadingFirst }),
            h(Column, { title: L.colStories, items: board.data?.stories || [], loading: loadingFirst }),
          ),
        ),
        h(Dock, { busy: chat.busy, onSend: chat.send }),
      )
    }

    function BoardIcon(props) {
      const size = props?.size || 20
      const color = props?.active ? 'var(--dsw-alias-brand-primary,#1f6feb)' : 'currentColor'
      return h(
        'svg',
        { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', 'aria-hidden': true },
        h('rect', { x: 3.2, y: 4.2, width: 4.8, height: 15.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 9.6, y: 4.2, width: 4.8, height: 9.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
        h('rect', { x: 16, y: 4.2, width: 4.8, height: 12.6, rx: 1.6, stroke: color, strokeWidth: 1.6 }),
      )
    }

    return {
      // 只硬依赖 slots；sessions 可选（拿不到就回落到宿主 /api/chat），
      // 避免某个 DSH 版本没有客户端 sessions 服务时整个面板激活失败。
      inject: ['slots'],
      apply(ctx) {
        const sessions = (() => {
          try {
            return ctx.get?.('sessions') ?? null
          } catch {
            return null
          }
        })()
        const layout = (() => {
          try {
            return ctx.get?.('layout') ?? null
          } catch {
            return null
          }
        })()
        ctx.effect(() => {
          const style = document.createElement('style')
          style.dataset.plugin = 'dsh-meegle-board'
          style.textContent = CSS
          document.head.appendChild(style)
          return () => style.remove()
        }, 'dsh-meegle-board: stylesheet')

        ctx.slots.inject('main', () =>
          ctx.slots.register({ name: 'main', key: PANEL_ID }, (props) => h(BoardPanel, { ...props, sessions, layout })),
        )
        ctx.slots.inject('sidebar.panellist', () =>
          ctx.slots.register({ name: 'sidebar.panellist', id: PANEL_ID, order: 15, label: () => L.brand }, BoardIcon),
        )
      },
    }
  },
})
