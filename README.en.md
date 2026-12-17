# dsh-meegle-board

A DeepSeek Harness plugin: **a personal task board for Feishu Project (Meegle)**.

It gathers my to-dos, open requirements and open bugs into one panel in the left sidebar, with priority and idle days, and links straight to each item.

> Structure follows [`woniuniuniu/dsh-media-desk`](https://github.com/woniuniuniu/dsh-media-desk): host routes under a `webServer` prefix, client registers a `sidebar.panellist` entry plus a keyed `main` panel, and all colors use theme tokens.

## Requirements

- DeepSeek Harness with the plugin system
- [Meegle CLI](https://github.com/larksuite/meegle-cli) installed and signed in on the host
- Node.js ≥ 20 (used to run the CLI)

## Install

```bash
npx -y @lark-project/meegle@latest install --host project.feishu.cn
meegle auth status
```

Then add this directory through **Plugins → Add local plugin**, or install the package directory with `plugin_manager`.

## Configuration

```yaml
- insert:
    - id: meegle-board
      name: 'dsh-meegle-board'
      config:
        meegleCmd: meegle
        projectKey: 6a97cc04080cf7d1425d19f4
        projectName: Linker
        host: project.feishu.cn
        cacheTtlSec: 120
        staleDays: 7
```

## Data sources

| Section | Command |
|---|---|
| To-dos | `meegle mywork todo --action todo --page-num 1` |
| Bugs | `workitem query` with MQL: `current_status_operator = current_login_user()` |
| Requirements | `workitem query` with MQL: `all_participate_persons()` contains the current user |

Read-only: the plugin never writes work items and stores no token; it reuses the CLI's existing login.

## Development

```bash
node --test test/*.test.js
node --check index.js
```

## License

MIT © Clint-chan
