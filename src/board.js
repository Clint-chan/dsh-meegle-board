import { runJson } from './meegle.js'
import {
  DONE_STATUSES,
  computeStats,
  parseMoqlRows,
  sortItems,
  toItems,
  toTodoItems,
} from './aggregate.js'

const DEFAULT_PROJECT_KEY = '6a97cc04080cf7d1425d19f4'
const DEFAULT_HOST = 'project.feishu.cn'

/** 我作为当前处理人的缺陷。 */
const issuesMql = (projectKey) =>
  'SELECT `work_item_id`, `name`, `work_item_status`, `priority`, `updated_at` ' +
  `FROM \`${projectKey}\`.\`issue\` ` +
  'WHERE array_contains(`current_status_operator`, current_login_user()) ' +
  'ORDER BY `updated_at` DESC LIMIT 50'

/** 我参与的（含 PM / 技术负责人 / 开发角色）需求。 */
const storiesMql = (projectKey) =>
  'SELECT `work_item_id`, `name`, `work_item_status`, `priority`, `updated_at` ' +
  `FROM \`${projectKey}\`.\`story\` ` +
  'WHERE array_contains(all_participate_persons(), current_login_user()) ' +
  'ORDER BY `updated_at` DESC LIMIT 50'

async function settle(label, task, errors) {
  try {
    return await task()
  } catch (err) {
    errors.push({ source: label, message: err?.message ?? String(err) })
    return null
  }
}

/**
 * 拉取并聚合看板数据。
 * 单个数据源失败不影响其它来源，失败信息放在 errors 里交给界面显示。
 *
 * @param {object} [config] cordis.patch.yml 里的 config
 */
export async function collectBoard(config = {}) {
  const projectKey = config.projectKey || DEFAULT_PROJECT_KEY
  const host = config.host || DEFAULT_HOST
  const cmd = config.meegleCmd || 'meegle'
  const staleDays = Number(config.staleDays ?? 7)
  const doneStatuses = Array.isArray(config.doneStatuses) ? config.doneStatuses : DONE_STATUSES
  const now = Date.now()
  const errors = []
  const options = { cmd }

  const [todoPayload, issuePayload, storyPayload] = await Promise.all([
    settle('todo', () => runJson(['mywork', 'todo', '--action', 'todo', '--page-num', '1', '--format', 'json'], options), errors),
    settle('issues', () => runJson(['workitem', 'query', '--project-key', projectKey, '--mql', issuesMql(projectKey), '--format', 'json'], options), errors),
    settle('stories', () => runJson(['workitem', 'query', '--project-key', projectKey, '--mql', storiesMql(projectKey), '--format', 'json'], options), errors),
  ])

  const todo = toTodoItems(todoPayload?.list, { host, projectKey, now })
  const issues = sortItems(
    toItems(parseMoqlRows(issuePayload), { type: 'issue', host, projectKey, doneStatuses, now }),
  )
  const stories = sortItems(
    toItems(parseMoqlRows(storyPayload), { type: 'story', host, projectKey, doneStatuses, now }),
  )

  return {
    generatedAt: new Date(now).toISOString(),
    host,
    projectKey,
    projectName: config.projectName || '',
    errors,
    stats: computeStats({ todo, issues, stories, staleDays }),
    todo,
    issues,
    stories,
  }
}
