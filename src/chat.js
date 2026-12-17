import { collectBoard } from './board.js'
import { ACTIONS_DOC, boardContext, executeActions } from './tools.js'

/** 从模型输出里取 JSON，容忍包了代码块或前后有说明。 */
export function extractJson(text) {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(String(text))
  const body = fenced ? fenced[1] : String(text)
  const start = body.search(/[{[ ]/)
  const firstBrace = body.search(/[{[]/)
  const end = Math.max(body.lastIndexOf('}'), body.lastIndexOf(']'))
  if (firstBrace < 0 || end < firstBrace) throw new Error('模型没有返回 JSON')
  return JSON.parse(body.slice(firstBrace, end + 1))
}

async function pickModel(llm, config) {
  const providers = (await llm.listProviders()) || []
  if (!providers.length) throw new Error('没有可用的模型 provider')

  const provider = config.provider ? providers.find((p) => p.id === config.provider) : providers[0]
  if (!provider) throw new Error(`找不到 provider：${config.provider}`)

  const models = (await llm.listModels(provider.id)) || []
  if (!models.length) throw new Error(`provider ${provider.id} 没有可用模型`)

  const model = config.model ? models.find((m) => m.id === config.model) : models[0]
  if (!model) throw new Error(`provider ${provider.id} 下找不到模型：${config.model}`)

  return { provider: provider.id, model: model.id, label: model.name || model.id }
}

function sourceBlock() {
  return { kind: 'meegle-board' }
}

async function callOnce(llm, route, system, text, signal) {
  const call = await llm.prepareCall(
    { provider: route.provider, model: route.model, maxTokens: 1600 },
    signal,
  )
  let out = ''
  for await (const chunk of call.stream({
    ...call.config,
    system,
    messages: [{ role: 'user', content: [{ type: 'text', text }], source: sourceBlock() }],
    signal,
  })) {
    if (chunk.type === 'text-delta') out += chunk.text
    if (chunk.type === 'finish' && (chunk.reason?.kind === 'error' || chunk.reason?.kind === 'aborted')) {
      throw new Error(chunk.reason?.failure?.message || '模型调用失败')
    }
  }
  return out.trim()
}

function buildSystem(board, config) {
  const ctx = boardContext(board)
  return [
    '你是飞书项目（Meegle）个人任务看板的执行助手，服务对象是陈定钢（他既是产品经理也是技术负责人）。',
    `当前空间：${board.projectName || config.projectName || 'Linker'}（project_key=${board.projectKey}）。`,
    '',
    '【看板数据（刚拉取，可作为事实依据）】',
    JSON.stringify(ctx),
    '',
    '【行为规则】',
    '1. 用户让你做事（点流程、补文档、加评论、改字段）时，输出 actions 让宿主执行；只是问情况时给 reply 即可。',
    '2. 动作里的 work_item_id / node_key 必须来自上面的看板数据或用户给的信息，禁止编造；不确定节点就先给一个 nodes 查询动作。',
    '3. 一次最多 3 个动作；写操作（transition/update/attach/comment）只在用户明确要求时执行。',
    '4. 回复用简洁中文，1-3 句说清做了什么或需要用户确认什么；不确定的部分明确说"需要你确认"。',
    '5. 输出严格是一个 JSON 对象：{"reply":"给用户看的文字","actions":[...]}，不要输出别的东西。',
    ACTIONS_DOC,
  ].join('\n')
}

/**
 * 一轮对话：拉最新看板 → 让模型给出回复与动作 → 执行动作 → 再让模型总结。
 *
 * @param {object} ctx cordis 上下文（用于取 llm）
 * @param {object} config 插件 config
 * @param {{message: string, history?: {role: string, text: string}[], signal?: AbortSignal}} input
 */
export async function chatTurn(ctx, config, input) {
  const llm = ctx.get('llm')
  if (!llm) throw new Error('当前环境没有可用的模型服务（llm），无法使用对话')

  const route = await pickModel(llm, config)
  const board = await collectBoard(config)
  const system = buildSystem(board, config)

  const history = (input.history || []).slice(-8)
  const historyText = history.length
    ? `【最近的对话】\n${history.map((m) => `${m.role === 'user' ? '用户' : '你'}：${m.text}`).join('\n')}\n\n`
    : ''
  const prompt = `${historyText}【用户这句话】${input.message}`

  const first = await callOnce(llm, route, system, prompt, input.signal)
  let plan
  try {
    plan = extractJson(first)
  } catch {
    // 模型没按 JSON 回，就把它的文字当回复
    return { reply: first, actions: [], model: route.label }
  }

  let reply = String(plan.reply || '')
  let actions = []
  if (Array.isArray(plan.actions) && plan.actions.length) {
    actions = await executeActions(config, plan.actions.slice(0, 3))
    const summary = actions
      .map(
        (a) =>
          `- ${a.ok ? '成功' : '失败'}：${a.label}` +
          (a.detail ? `\n  结果：${JSON.stringify(a.detail).slice(0, 400)}` : ''),
      )
      .join('\n')
    try {
      const second = await callOnce(
        llm,
        route,
        system,
        `【动作执行结果】\n${summary}\n\n请基于结果用 1-3 句中文向用户汇报（不要输出 actions）。`,
        input.signal,
      )
      const plan2 = extractJson(second)
      reply = String(plan2.reply || '') || summary
    } catch {
      reply = reply ? `${reply}\n\n${summary}` : summary
    }
  }

  return {
    reply: reply || '（没有需要执行的动作）',
    actions: actions.map((a) => ({ ok: a.ok, type: a.type, label: a.label })),
    model: route.label,
  }
}
