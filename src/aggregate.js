/** 视为「已完成」的状态名；命中就不再进看板。可在插件 config 里覆盖。 */
export const DONE_STATUSES = [
  '已上线/全量',
  '已终止',
  '已回退',
  '灰度中',
  '实验中',
  '版本发布中',
  '已关闭',
]

const PRIORITY_RANK = { P0: 0, P1: 1, P2: 2, P3: 3 }

/** 读取 MQL 单元格的值，兼容 string / long / 枚举 / 枚举数组。 */
export function readValue(field) {
  if (!field || !field.value) return ''
  const value = field.value
  switch (field.value_type) {
    case 'string_value':
      return value.string_value ?? ''
    case 'long_value':
      return value.long_value ?? ''
    case 'key_label_value':
      return value.key_label_value?.label ?? ''
    case 'key_label_value_list':
      return (value.key_label_value_list ?? []).map((item) => item.label).join(',')
    case 'user_value_list':
      return (value.user_value_list ?? []).map((item) => item.name_cn || item.user_key).join(',')
    default:
      return ''
  }
}

/**
 * 把 `workitem query` 的返回压平成行对象。
 * MQL 结果形如 { data: { "1": [ { moql_field_list: [...] } ] } }。
 */
export function parseMoqlRows(payload) {
  const groups = payload?.data
  if (!groups || typeof groups !== 'object') return []
  const rows = []
  for (const key of Object.keys(groups)) {
    const bucket = groups[key]
    if (!Array.isArray(bucket)) continue
    for (const entry of bucket) {
      const fields = entry?.moql_field_list
      if (!Array.isArray(fields)) continue
      const row = {}
      for (const field of fields) row[field.key] = readValue(field)
      rows.push(row)
    }
  }
  return rows
}

/** 生成工作项详情链接。 */
export function buildItemUrl({ host, projectKey, type, id }) {
  return `https://${host}/${projectKey}/${type}/detail/${id}`
}

/** 计算距今停留天数；日期缺失返回 null。 */
export function idleDaysSince(updatedAt, now = Date.now()) {
  if (!updatedAt) return null
  const stamp = Date.parse(String(updatedAt).replace(/\//g, '-'))
  if (Number.isNaN(stamp)) return null
  return Math.max(0, Math.floor((now - stamp) / 86_400_000))
}

/**
 * 把 MQL 行变成看板条目：过滤已完成状态、补链接、算停滞天数。
 *
 * @param {object[]} rows parseMoqlRows 的输出
 * @param {{type: string, host: string, projectKey: string, doneStatuses?: string[], now?: number}} options
 */
export function toItems(rows, options) {
  const { type, host, projectKey, doneStatuses = DONE_STATUSES, now = Date.now() } = options
  return rows
    .filter((row) => row.work_item_id)
    .map((row) => {
      const status = row.work_item_status ?? ''
      return {
        id: String(row.work_item_id),
        name: row.name ?? '',
        status,
        priority: row.priority ?? '',
        updatedAt: row.updated_at ?? '',
        idleDays: idleDaysSince(row.updated_at, now),
        type,
        url: buildItemUrl({ host, projectKey, type, id: row.work_item_id }),
      }
    })
    .filter((item) => !doneStatuses.includes(item.status))
}

/** 先按优先级、再按停滞时间倒序。 */
export function sortItems(items) {
  return [...items].sort((a, b) => {
    const pa = PRIORITY_RANK[a.priority] ?? 9
    const pb = PRIORITY_RANK[b.priority] ?? 9
    if (pa !== pb) return pa - pb
    return (b.idleDays ?? 0) - (a.idleDays ?? 0)
  })
}

/** 看板顶部统计。 */
export function computeStats({ todo, issues, stories, staleDays = 7 }) {
  const stale = [...issues, ...stories].filter((item) => (item.idleDays ?? 0) >= staleDays).length
  return {
    todo: todo.length,
    issues: issues.length,
    stories: stories.length,
    stale,
    staleDays,
  }
}

/** 待办列表条目（后端字段名与 MQL 不同，单独归一）。 */
export function toTodoItems(list, { host, projectKey, now = Date.now() } = {}) {
  if (!Array.isArray(list)) return []
  return list
    .map((entry) => {
      const info = entry?.work_item_info ?? {}
      const type = info.work_item_type_key ?? ''
      return {
        id: String(info.work_item_id ?? ''),
        name: info.work_item_name ?? '',
        status: entry?.state_info?.start_state_key_name ?? '',
        priority: '',
        updatedAt: '',
        idleDays: null,
        type,
        url: type ? buildItemUrl({ host, projectKey, type, id: info.work_item_id }) : '',
      }
    })
    .filter((item) => item.id)
}
