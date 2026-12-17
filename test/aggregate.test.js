import { test } from 'node:test'
import assert from 'node:assert/strict'

import {
  buildItemUrl,
  computeStats,
  idleDaysSince,
  parseMoqlRows,
  sortItems,
  toItems,
  toTodoItems,
} from '../src/aggregate.js'

const DAY = 86_400_000
const NOW = Date.parse('2026-12-17T12:00:00+08:00')

function cell(entry) {
  return { moql_field_list: Object.entries(entry).map(([key, value]) => value) }
}

function longCell(key, value) {
  return { key, value: { long_value: value }, value_type: 'long_value' }
}

function stringCell(key, value) {
  return { key, value: { string_value: value }, value_type: 'string_value' }
}

function labelCell(key, label) {
  return { key, value: { key_label_value: { key: label, label } }, value_type: 'key_label_value' }
}

function labelListCell(key, label) {
  return { key, value: { key_label_value_list: [{ key: label, label }] }, value_type: 'key_label_value_list' }
}

const issuesPayload = {
  data: {
    1: [
      cell({
        work_item_id: longCell('work_item_id', 101),
        name: stringCell('name', '定时推送没触发'),
        work_item_status: labelListCell('work_item_status', '新提交'),
        priority: labelCell('priority', 'P1'),
        updated_at: stringCell('updated_at', '2026-12-10'),
      }),
      cell({
        work_item_id: longCell('work_item_id', 102),
        name: stringCell('name', '已关闭的那条'),
        work_item_status: labelListCell('work_item_status', '已关闭'),
        priority: labelCell('priority', 'P0'),
        updated_at: stringCell('updated_at', '2026-12-16'),
      }),
      cell({
        work_item_id: longCell('work_item_id', 103),
        name: stringCell('name', '分页缺失'),
        work_item_status: labelListCell('work_item_status', '验证不通过'),
        priority: labelCell('priority', 'P0'),
        updated_at: stringCell('updated_at', '2026-12-01'),
      }),
    ],
  },
}

test('parseMoqlRows 把 MQL 结果压平成行对象', () => {
  const rows = parseMoqlRows(issuesPayload)
  assert.equal(rows.length, 3)
  assert.equal(rows[0].name, '定时推送没触发')
  assert.equal(rows[0].work_item_id, 101)
  assert.equal(rows[0].priority, 'P1')
  assert.equal(rows[0].work_item_status, '新提交')
})

test('parseMoqlRows 对空数据安全', () => {
  assert.deepEqual(parseMoqlRows(null), [])
  assert.deepEqual(parseMoqlRows({ data: { 1: [] } }), [])
})

test('toItems 过滤已完成状态并补链接与停滞天数', () => {
  const items = toItems(parseMoqlRows(issuesPayload), {
    type: 'issue',
    host: 'project.feishu.cn',
    projectKey: 'pk1',
    now: NOW,
  })
  assert.equal(items.length, 2)
  assert.ok(items.every((item) => item.status !== '已关闭'))
  const first = items.find((item) => item.id === '101')
  assert.equal(first.url, 'https://project.feishu.cn/pk1/issue/detail/101')
  assert.equal(first.idleDays, 7)
})

test('sortItems 先按优先级再按停滞时间倒序', () => {
  const items = toItems(parseMoqlRows(issuesPayload), {
    type: 'issue',
    host: 'h',
    projectKey: 'pk1',
    now: NOW,
  })
  const sorted = sortItems(items)
  assert.deepEqual(
    sorted.map((item) => item.id),
    ['103', '101'],
  )
})

test('idleDaysSince 处理缺失与非法日期', () => {
  assert.equal(idleDaysSince('', NOW), null)
  assert.equal(idleDaysSince('not-a-date', NOW), null)
  assert.equal(idleDaysSince('2026-12-16', NOW), 1)
  assert.equal(idleDaysSince('2026-11-17', NOW), 30)
})

test('computeStats 统计数量与停滞条目', () => {
  const issues = [{ idleDays: 9 }, { idleDays: 1 }]
  const stories = [{ idleDays: 0 }]
  const stats = computeStats({ todo: [{}, {}], issues, stories, staleDays: 7 })
  assert.deepEqual(stats, { todo: 2, issues: 2, stories: 1, stale: 1, staleDays: 7 })
})

test('toTodoItems 归一待办字段', () => {
  const list = [
    {
      work_item_info: { work_item_id: 9001, work_item_name: '日报上报', work_item_type_key: 'issue' },
      state_info: { start_state_key_name: '新提交' },
    },
  ]
  const items = toTodoItems(list, { host: 'project.feishu.cn', projectKey: 'pk1' })
  assert.equal(items.length, 1)
  assert.equal(items[0].id, '9001')
  assert.equal(items[0].status, '新提交')
  assert.equal(items[0].url, 'https://project.feishu.cn/pk1/issue/detail/9001')
})

test('buildItemUrl 拼接详情页', () => {
  assert.equal(
    buildItemUrl({ host: 'meegle.com', projectKey: 'p', type: 'story', id: '1' }),
    'https://meegle.com/p/story/detail/1',
  )
})
