import { runJson, runMeegle } from './meegle.js'

/** 提供给模型的可用动作说明（写在系统提示里，模型输出 JSON 描述要做什么）。 */
export const ACTIONS_DOC = `
可用动作（输出到 actions 数组，没有要执行的就给空数组）：

1. 流转节点（点流程）
{"type":"transition","work_item_id":"7214851116","node_key":"state_40","action":"confirm","reason":""}
- node_key 必须是该工作项真实节点 ID，先用 {"type":"nodes"} 查
- action: confirm=完成/推进，rollback=回滚（回滚必须写 reason）

2. 查节点
{"type":"nodes","work_item_id":"7214851116"}

3. 查工作项详情
{"type":"detail","work_item_id":"7214851116"}

4. 加评论
{"type":"comment","work_item_id":"7214851116","content":"markdown 文本"}

5. 更新字段（优先级 / 状态等）
{"type":"update","work_item_id":"7214851116","fields":[{"field_key":"priority","field_value":"1"}]}

6. 上传本地文件到附件字段
{"type":"attach","work_item_id":"7214851116","path":"C:\\\\Users\\\\me\\\\Desktop\\\\设计.md","field_key":"field_cbbeb9"}
`

const PRIORITY = { P0: '0', P1: '1', P2: '2' }

function shortList(items, limit = 40) {
  return items.slice(0, limit).map((it) => ({
    id: it.id,
    name: it.name,
    status: it.status,
    priority: it.priority || undefined,
    idleDays: it.idleDays ?? undefined,
    type: it.type,
  }))
}

/** 把看板压成模型能看懂的上下文。 */
export function boardContext(board) {
  return {
    projectKey: board.projectKey,
    projectName: board.projectName,
    stats: board.stats,
    todo: shortList(board.todo || []),
    issues: shortList(board.issues || []),
    stories: shortList(board.stories || []),
  }
}

async function attachFile({ projectKey, cmd }, action) {
  const upload = await runJson(
    [
      'attachment',
      '+upload',
      action.path,
      '--resource-type',
      '15',
      '--project-key',
      projectKey,
      '--work-item-id',
      String(action.work_item_id),
      '--field-key',
      action.field_key,
    ],
    { cmd, timeoutMs: 120_000 },
  )
  const fileJson =
    '[{"name":"' +
    upload.name +
    '","type":"' +
    (upload.mime_type || 'application/octet-stream') +
    '","size":"' +
    String(upload.size) +
    '","fileToken":"' +
    upload.file_token +
    '"}]'
  const lit = JSON.stringify(fileJson)
  const fields = '[{"field_key":"' + action.field_key + '","field_value":' + lit + '}]'
  await runJson(
    [
      'workitem',
      'update',
      '--work-item-id',
      String(action.work_item_id),
      '--project-key',
      projectKey,
      '--fields',
      fields,
      '--format',
      'json',
    ],
    { cmd },
  )
  return `${upload.name} 已上传到 ${action.field_key}`
}

/**
 * 执行一个动作，返回可展示的结果。
 * 单个动作失败不抛错，标记 ok=false 让模型和用户都看到。
 */
export async function executeAction(config, action) {
  const cmd = config.meegleCmd || 'meegle'
  const projectKey = config.projectKey
  const id = action.work_item_id ? String(action.work_item_id) : ''

  try {
    switch (action.type) {
      case 'nodes': {
        const payload = await runJson(
          ['workflow', 'get-node', '--work-item-id', id, '--project-key', projectKey, '--node-id-list', '["_all"]', '--format', 'json'],
          { cmd },
        )
        const nodes = (payload.list || []).map((n) => ({
          node_key: n.basic?.node_key,
          name: n.basic?.name,
          status: n.basic?.status,
          owners: (n.assignees?.owners || []).length,
        }))
        return { ok: true, type: 'nodes', label: `查询 ${id} 节点`, detail: nodes }
      }
      case 'detail': {
        const payload = await runJson(
          ['workitem', 'get', '--project-key', projectKey, '--work-item-id', id, '--format', 'json'],
          { cmd },
        )
        return {
          ok: true,
          type: 'detail',
          label: `查询 ${id} 详情`,
          detail: {
            id: payload.work_item_attribute?.work_item_id,
            name: payload.work_item_attribute?.work_item_name,
            status: payload.work_item_attribute?.work_item_status?.name,
          },
        }
      }
      case 'transition': {
        const args = ['workflow', 'transition', '--work-item-id', id, '--project-key', projectKey, '--node-id', action.node_key, '--action', action.action || 'confirm', '--format', 'json']
        if (action.action === 'rollback') args.push('--rollback-reason', action.reason || 'agent 回滚')
        const payload = await runJson(args, { cmd })
        return {
          ok: true,
          type: 'transition',
          label: `${action.action === 'rollback' ? '回滚' : '完成'} ${action.node_key}`,
          detail: payload,
        }
      }
      case 'comment': {
        await runJson(
          ['comment', 'add', '--project-key', projectKey, '--work-item-id', id, '--content', String(action.content || ''), '--format', 'json'],
          { cmd },
        )
        return { ok: true, type: 'comment', label: `评论 ${id}` }
      }
      case 'update': {
        const fields = JSON.stringify(action.fields || [])
        await runJson(
          ['workitem', 'update', '--work-item-id', id, '--project-key', projectKey, '--fields', fields, '--format', 'json'],
          { cmd },
        )
        return { ok: true, type: 'update', label: `更新 ${id}` }
      }
      case 'attach': {
        const msg = await attachFile({ projectKey, cmd }, action)
        return { ok: true, type: 'attach', label: msg }
      }
      default:
        return { ok: false, type: action.type || 'unknown', label: `不支持的动作 ${action.type}` }
    }
  } catch (err) {
    return { ok: false, type: action.type, label: `${action.type} 失败：${err?.message || err}` }
  }
}

/** 串联执行多个动作。 */
export async function executeActions(config, actions) {
  const results = []
  for (const action of actions || []) {
    results.push(await executeAction(config, action))
  }
  return results
}

export { PRIORITY }
