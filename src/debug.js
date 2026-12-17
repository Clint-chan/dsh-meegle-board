import { appendFileSync, statSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

/** 诊断日志落在系统临时目录，方便安装后直接排查。 */
export const LOG_PATH = path.join(os.tmpdir(), 'dsh-meegle-board.log')
const MAX_BYTES = 512 * 1024

/** 记录一行诊断信息；失败不影响主流程。 */
export function debug(message) {
  try {
    try {
      if (statSync(LOG_PATH).size > MAX_BYTES) writeFileSync(LOG_PATH, '', 'utf8')
    } catch {
      /* 文件还不存在 */
    }
    appendFileSync(LOG_PATH, `${new Date().toISOString()} ${message}\n`, 'utf8')
  } catch {
    /* 忽略 */
  }
}
