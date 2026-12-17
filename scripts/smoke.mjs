/**
 * 本地冒烟脚本：直接调用聚合逻辑，确认宿主端能拿到真实数据。
 * 用法：node scripts/smoke.mjs
 */
import { collectBoard } from '../src/board.js'

const board = await collectBoard({
  projectKey: process.env.MEEGLE_BOARD_PROJECT_KEY || '6a97cc04080cf7d1425d19f4',
  projectName: process.env.MEEGLE_BOARD_PROJECT_NAME || 'Linker',
  meegleCmd: process.env.MEEGLE_BOARD_CMD || 'meegle',
})

console.log(
  JSON.stringify(
    {
      generatedAt: board.generatedAt,
      errors: board.errors,
      stats: board.stats,
      todo: board.todo.slice(0, 3),
      issues: board.issues.slice(0, 3),
      stories: board.stories.slice(0, 3),
    },
    null,
    2,
  ),
)
