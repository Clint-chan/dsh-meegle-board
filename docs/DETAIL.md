# 飞书项目看板

把飞书项目（Meegle）里属于你的工作汇总成一块个人看板，在 DeepSeek Harness 左侧栏点开即用。

## 它会显示什么

- **我的待办**：`meegle mywork todo --action todo` 返回的待办，带当前状态。
- **未完成缺陷**：以你为「当前处理人」的 issue，按优先级 + 停滞天数排序。
- **未完成需求**：你参与（含产品经理 / 技术负责人 / 开发等角色）的 story，排除已完成状态。
- **顶部统计**：待办数、未完成缺陷数、未完成需求数、停滞超过阈值的条目数。

每条都可以点击，直接在新标签页打开飞书项目详情页。

## 怎么用

1. 先在宿主机装好并登录 Meegle CLI：

   ```bash
   npx -y @lark-project/meegle@latest install --host project.feishu.cn
   meegle auth status
   ```

2. 安装本插件（DSH **插件** 页 → 添加本地插件，或 `plugin_manager` 安装包目录）。
3. 左侧栏出现「飞书项目」图标，点开就是看板；右上角「刷新」会强制跳过后端缓存。

## 数据与缓存

每次打开面板会请求 `meegle-board/api/board`，宿主端执行三条 Meegle CLI 命令并聚合：

| 来源 | 命令 |
|---|---|
| 待办 | `meegle mywork todo --action todo --page-num 1 --format json` |
| 缺陷 | `meegle workitem query --mql "SELECT … FROM <pk>.issue WHERE array_contains(current_status_operator, current_login_user())"` |
| 需求 | `meegle workitem query --mql "SELECT … FROM <pk>.story WHERE array_contains(all_participate_persons, current_login_user())"` |

- 结果缓存 `cacheTtlSec` 秒（默认 120），点「刷新」或带 `?refresh=1` 会强制重取。
- 三个来源互相独立：某一个失败时其余照常显示，失败原因列在面板顶部。

## 配置

在 `cordis.patch.yml` 的 `config` 里改：

| 键 | 默认 | 说明 |
|---|---|---|
| `meegleCmd` | `meegle` | Meegle CLI 命令或绝对路径；Windows 下自动走 `cmd.exe /c` |
| `projectKey` | `6a97cc04080cf7d1425d19f4` | 飞书项目空间 key |
| `projectName` | `Linker` | 面板标题旁的标签 |
| `host` | `project.feishu.cn` | 站点域名，用于拼详情链接 |
| `cacheTtlSec` | `120` | 服务端缓存秒数 |
| `staleDays` | `7` | 停滞天数阈值，达到即计入「停滞」统计 |
| `doneStatuses` | 见 `src/aggregate.js` | 视为已完成的状态名数组，可覆盖 |

## 已验证与未验证

- **已验证**：三条 CLI 命令在 Linker 空间真实返回；聚合、排序、停滞计算有单元测试；HTTP 路由做 Host/Origin + 登录凭证校验。
- **未验证**：面板在浏览器里的最终视觉效果（需要安装后在页面里看），以及不同主题下的配色细节。

## 跨平台

命令行调用按平台分支处理，三种方式依次降级：

1. **用真正的 node 跑包内 `bin/meegle.js`**（首选）——Windows 上取 PATH 里的 `node.exe`，macOS/Linux 取 `node`，都在找不到时才用 Electron 可执行文件（并补 `ELECTRON_RUN_AS_NODE=1`）。
2. **直接 exec npm shim**（仅 POSIX）——shim 自带 shebang，可执行。
3. **`cmd.exe /d /s /c`**（仅 Windows 兜底）。

平台差异点都收敛在 `src/meegle.js`：`PATH` 用 `path.delimiter` 切分、可执行文件名带不带 `.exe`、npm 全局包前缀（`%APPDATA%\npm` vs `/opt/homebrew`、`/usr/local`、`~/.npm-global`）。

诊断日志位置随系统：Windows 是 `%TEMP%\dsh-meegle-board.log`，macOS/Linux 是 `$TMPDIR` 下的同名文件（`os.tmpdir()`）。

> **验证状态**：Windows 11 已实测；macOS / Linux 代码已适配但没有实机验证。

## 安全说明

- 不保存任何 token：鉴权完全走已登录的 Meegle CLI，插件只读它的 JSON 输出。
- 路由不对外开新端口，挂在 DSH 自己的 `webServer` 前缀下，且每个请求都过一遍 `connection.requestRejection()`。
- 只读：不创建、不修改任何工作项。写操作请用 `meegle` 命令或 agent。
