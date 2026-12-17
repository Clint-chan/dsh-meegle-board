# dsh-meegle-board

DeepSeek Harness 插件：**飞书项目（Meegle）个人任务看板**。

把「我的待办 / 未完成需求 / 未完成缺陷」汇总到左侧栏的一个面板里，标注优先级与停滞天数，点一下直达详情页 —— 不用再翻飞书项目后台。

> 参考了 [`woniuniuniu/dsh-media-desk`](https://github.com/woniuniuniu/dsh-media-desk) 的插件结构：宿主端挂 `webServer` 前缀路由、客户端注册 `sidebar.panellist` + `main` 面板、样式全走主题 token。

## 效果

```
左侧栏图标「飞书项目」 → 主面板
┌──────────────────────────────────────────────┐
│ 飞书项目 · 我的看板   [Linker]   更新于 11:20  [刷新] │
│ [待办 3] [未完成缺陷 29] [未完成需求 5] [停滞≥7天 7]    │
├────────────┬────────────┬────────────┐
│ 我的待办    │ 未完成缺陷  │ 未完成需求  │
│ …          │ [P1] 定时…  │ [P0] 策略…  │
└────────────┴────────────┴────────────┘
```

## 依赖

- DeepSeek Harness（Desktop / Web 均可，需要插件系统）
- 宿主机装好并登录 [Meegle CLI](https://github.com/larksuite/meegle-cli)
- Node.js ≥ 20（宿主端用它跑 CLI）

## 支持的平台

| 平台 | 状态 | 说明 |
|---|---|---|
| Windows 10/11 | ✅ 已实测 | 优先用 PATH 里的 `node.exe` 跑包内 `bin/meegle.js`，绕开 `meegle.cmd` 的 shell 转义 |
| macOS | 🟡 代码已适配，未实机验证 | `PATH` 分隔符用 `path.delimiter`；找 `node`（无扩展名）；自动探测 homebrew / 系统 / `~/.npm-global` 的全局包目录；`.app` 里的 Electron 仅作最后兜底 |
| Linux | 🟡 同上 | 同 macOS 路径 |

三种启动方式按优先级：**真 node 跑包内 JS** → **直接 exec npm shim**（POSIX）→ **`cmd.exe /c`**（Windows 最后兜底）。
宿主机若是 Electron（`DeepSeek Harness.exe` / `.app`），会补 `ELECTRON_RUN_AS_NODE=1` 以无窗口方式运行。

## 安装

```bash
# 1. 装并登录 Meegle CLI
npx -y @lark-project/meegle@latest install --host project.feishu.cn
meegle auth status        # 确认 authenticated: true
```

```bash
# 2. 装插件（二选一）
#    a) 插件 → 添加本地插件 → 选这个目录
#    b) 交给 agent：plugin_manager install_bundle，target = 本目录绝对路径
```

**3.** 左侧栏出现看板图标，点开即可。

## 配置

`cordis.patch.yml` 里的 `config`：

```yaml
- insert:
    - id: meegle-board
      name: 'dsh-meegle-board'
      config:
        meegleCmd: meegle                        # CLI 命令或绝对路径
        projectKey: 6a97cc04080cf7d1425d19f4     # 空间 key
        projectName: Linker
        host: project.feishu.cn
        cacheTtlSec: 120
        staleDays: 7
```

## 数据来源

| 区块 | 命令 |
|---|---|
| 待办 | `meegle mywork todo --action todo --page-num 1` |
| 缺陷 | `workitem query` + MQL：`current_status_operator = current_login_user()` |
| 需求 | `workitem query` + MQL：`all_participate_persons()` 含当前用户 |

只读，不写任何工作项；鉴权沿用已登录的 CLI，插件本身不存 token。

## 设计要点

- **宿主端** `index.js`：`inject: ['webServer']`，路由挂在 `ctx.webServer.register({ kind: 'prefix', path: '/meegle-board', auth: 'required' })`；鉴权交给框架的 `auth` 规则（`0.3.0-rc.1` 的 `connection` 没有 `requestRejection`），通过后 handler 直接拿到 `peer`。带 TTL 缓存与并发合并。
- **对话**：面板底部是玻璃输入坞。优先把文本送进**当前会话的 Agent**（`ctx.sessions` → `session.prompt([{type:'text',text}], 'queue')`，与主输入框同一条路径），Agent 用它的 Meegle 工具真正去补文档、点流程；没有打开会话时回落到宿主 `/api/chat`（`llm` 服务 + 受限动作集）。
- **Windows 兼容**：npm 全局装出来的是 `meegle.cmd`，直接 spawn 不了，经 `cmd.exe` 转义又会被 MQL 里的反引号/引号坑到。所以宿主端优先定位 `%APPDATA%\npm\node_modules\@lark-project\meegle\bin\meegle.js` 并用**真正的 `node.exe`** 直接执行（PATH → `Program Files\nodejs` → 最后才退回 Electron 可执行文件 + `ELECTRON_RUN_AS_NODE=1`），仅在都找不到时才退回 `cmd.exe /c`。
- **客户端** `client.js`：`window.__ModuleLoader__.load` 注册 `main`（key = `meegle-board`）与 `sidebar.panellist`（同 id），纯 `React.createElement`，无构建步骤；接口用绝对路径 `/meegle-board/api/board`，避免页面路由深一层时相对解析错位。
- **主题**：颜色全部用 `--dsw-alias-*` token，自动跟随明暗主题。
- **容错**：三个数据源独立 try/catch，单源失败不影响整块看板。

## 开发

```bash
node --test test/*.test.js   # 聚合逻辑单测
node --check index.js        # 语法检查
node scripts/smoke.mjs       # 连真实空间跑一遍聚合
```

## 排查：每次刷新弹黑窗口

宿主插件里如果用 `process.execPath` 跑 CLI，而宿主本身是 Electron（`DeepSeek Harness.exe`），Electron 会把传入的 `.js` 当成应用入口，**每次调用都会弹出一个黑窗口**——一次刷新要跑三条命令，所以是连着弹三个。

已修复，判定顺序是：

1. PATH / `Program Files\nodejs` 下真正的 `node.exe`（首选，绝不弹窗）
2. 只有在找不到真 node 时，才用 Electron 可执行文件 + `ELECTRON_RUN_AS_NODE=1` + `windowsHide: true`
3. 再不行才退回 `cmd.exe /c`

同时子进程环境关闭了 `MEEGLE_TELEMETRY`、`MEEGLE_AI_HANDOFF` 与更新检查，避免 CLI 起 detached 后台进程。

诊断日志写在 `%TEMP%\dsh-meegle-board.log`（每次 spawn 记录分支、可执行文件、参数、耗时，超过 512KB 自动重写），排查时先看它。

## License

MIT © Clint-chan
