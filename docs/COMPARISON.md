# dsh-meegle-board × dsh-media-desk 对比报告

审计时间：2026-12-17 13:32–13:55（Asia/Shanghai）
被审计对象：

| 对象 | 版本 / 位置 | 说明 |
|---|---|---|
| media-desk（参考） | `dsh-media-desk@2.7.2`，`C:\Users\94503\.dsh\profiles\desktop\node_modules\dsh-media-desk` | 已安装的「自媒体工作台」，含完整中文 UI 与助手对话 |
| 我们的看板 | `dsh-meegle-board@0.1.0`，仓库 `dsh-meegle-board` | HEAD = `3eaf32d`（提交版） |

> **口径声明**：第三节「现状」以 **HEAD 提交版** 为准。审计过程中发现工作区 `client.js` 正在被并发改写（13:33:14 写入，`git diff` 显示 +357/−190），已在 §3.5 单独记录，不计入现状结论。

---

## 一、media-desk 的视觉系统

### 1.1 证据来源与抽取方法

`dist/client.js` 共 260,226 字节 / 864 行（ESBuild 打包、无 sourcemap、无独立 CSS 文件）。样式不是独立文件，而是**一个挂在 `var Xn=` 上的模板字符串**，渲染时以内联 `<style>` 注入：

```js
// dist/client.js，偏移 ~169,451
var Xn=`/* \u6240\u6709\u989C\u8272\u8D70 DSH \u8BED\u4E49 token\uFF0C\u660E\u6697\u4E3B\u9898\u7531\u5BBF\u4E3B\u8D1F\u8D23\u3002\u5706\u89D2\u9075\u5FAA DSH \u7EDF\u4E00\u5706\u89D2\u89C4\u8303\u3002 */
.md-root {
  --ink: var(--dsw-alias-label-primary);
  ...`
```

```
// 客户端根组件注入方式
C.default.createElement("style",null,Xn)
```

用 Node 脚本按模板字符串边界（处理 `\\` 转义与 `${}`，实际 0 个插值）抽出：

| 指标 | 数值 |
|---|---|
| CSS 解码后字符数 | **80,690**（原始 82,675） |
| CSS 规则块 | **682** |
| 声明了变量的规则块 | 6 个作用域 |
| `md-*` 类名 | **263 个**（出现 1,337 次） |
| `@keyframes` | 14 个 |
| `@media` | 1 个（`prefers-reduced-motion`）；宽度断点走 JS 加类名，不写媒体查询 |

抽取产物落在临时目录（未写仓库）：`%TEMP%\desk-audit\media-desk.css`。

### 1.2 设计变量表

**全局令牌（`.md-root`，25 个）**——注意其实现哲学：**只声明「语义别名」，值全部指回 DSH 主题变量**，因此明暗主题由宿主负责，插件里没有一处 `#fff`/`#111` 主题色。

| 变量名 | 用途 | 取值 |
|---|---|---|
| `--ink` | 主文字 | `var(--dsw-alias-label-primary)` |
| `--ink2` | 次要文字 | `var(--dsw-alias-label-secondary)` |
| `--ink3` | 三级文字 / 说明 | `var(--dsw-alias-label-tertiary)` |
| `--ink4` | 最弱文字（脚注、时间） | `var(--dsw-alias-label-caption)` |
| `--on-primary` | 主色上的前景 | `var(--dsw-alias-label-primary-inverted)` |
| `--primary` | 主色填充 | `var(--dsw-alias-button-primary-fill)` |
| `--primary-hover` | 主色 hover | `var(--dsw-alias-button-primary-hover)` |
| `--line` | 常规分隔线 | `var(--dsw-alias-border-l2)` |
| `--line-strong` | 强分隔 / 描边 | `var(--dsw-alias-border-l4)` |
| `--hover` | hover 底色 | `var(--dsw-alias-interactive-bg-hover)` |
| `--active` | 选中 / 按下底色 | `var(--dsw-alias-interactive-bg-active)` |
| `--bg` | 页面底 | `var(--dsw-alias-bg-base)` |
| `--card` | 卡片面 | `var(--dsw-alias-bg-layer-2)` |
| `--accent` | 链接 / 强调 | `var(--dsw-alias-link)` |
| `--glass` | 玻璃底 | `color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent)` |
| `--serif` | 中文衬线（标题、金句） | `"Songti SC","STSong","Noto Serif SC","Source Han Serif SC",Georgia,serif` |
| `--latin-serif` | 拉丁衬线 | `"Iowan Old Style","Palatino",Georgia,"Songti SC",serif` |
| `--ease` | 标准缓动 | `cubic-bezier(.2, .8, .2, 1)` |
| `--r-xs` | 超小圆角 | `var(--dsw-radius-xs, 4px)` |
| `--r-sm` | 小圆角 | `var(--dsw-radius-sm, 8px)` |
| `--r-md` | 中圆角 | `var(--dsw-radius-md, 12px)` |
| `--r-lg` | 大圆角 | `var(--dsw-radius-lg, 16px)` |
| `--r-xl` | 卡片圆角 | `var(--dsw-radius-xl, 20px)` |
| `--r-panel` | 面板 / 弹层圆角 | `var(--dsw-radius-panel, 28px)` |
| `--dock-w` | 侧边对话栏宽 | `336px` |

**局部作用域变量**（每个组件自带，不外泄）：

| 作用域 | 变量 | 取值 | 用途 |
|---|---|---|---|
| `.md-studio` | `--canvas` | `color-mix(in srgb, var(--ink) 3.5%, var(--bg))` | 稿面/画布底色 |
| `.md-studio` | `--chat-w` | `320px`（`.is-narrow` 时 `300px`） | 工作区左对话栏宽 |
| `.md-stamp` | `--s` / `--hole` | `9px` / `2.4px` | 邮票齿孔尺寸 |
| `.md-ministamps .md-stamp` | `--s` / `--hole` | `5px` / `1.2px` | 迷你邮票 |
| `.md-cal-stamp .md-stamp` | `--s` / `--hole` | `4px` / `1px` | 日历内邮票 |
| `.md-stage` | `--grid-size` / `--grid-x` / `--grid-y` | `28px` / 平移量 | 散落画布点阵 |

**少数硬编码色（共 7 处声明）**——只出现在「状态语义」和「模型健康度」这类**不该跟随主题变色**的地方，其余一律走 token：

```css
.md-status.status-outline  { background: color-mix(in srgb, #d39a2c 16%, transparent); }
.md-status.status-draft    { background: color-mix(in srgb, #4176e6 14%, transparent); }
.md-status.status-ready    { background: color-mix(in srgb, #8a5fe0 14%, transparent); }
.md-status.status-published{ background: color-mix(in srgb, #2fa36c 16%, transparent); }
.md-engine.is-live i { background: #2fa36c; }   /* 模型在线 */
.md-engine.is-down i { background: #d39a2c; }   /* 模型不可用 */
.md-msg-error { color: #d13c35; font-size: 12.5px; }
```

### 1.3 字体与字号阶梯

```css
.md-root {
  font-family: var(--dsw-font-family);   /* 字体栈完全交给宿主，不自己拼系统字体 */
  font-size: 14px;
  line-height: 22px;                     /* 正文 14/22，行高比 1.57 */
  -webkit-font-smoothing: antialiased;
}
```

实测字号分布（36 个取值，按出现次数）：

| 档位 | 值 | 次数 | 典型用法 |
|---|---|---|---|
| 说明/标签 | 11px / 11.5px | 9 / 19 | `md-card-foot`、`md-tile-meta`、`md-engine`、`md-board-meta`、`md-msg footer` |
| 辅助 | 12px / 12.5px | 34 / 26 | `md-row.is-head`、`md-field > span`、`md-receipt`、按钮 `is-small` |
| **正文** | **13px / 13.5px** | 33 / 7 | `md-row`、`md-btn`、`md-msg`、`md-board-col h3` |
| 正文大 | 14px / 14.5px | 9 / 2 | 根字号、`md-prose`、`md-composer textarea` |
| 小标题 | 15px / 16.5px | 5 / 1 | `md-dock-head h2`（15/600）、`md-prose h2`（16.5/600） |
| 标题 | 17px / 20px | 2 / 3 | `md-dialog-head h2`、`md-empty-title`、`md-section-head h2`（20/400） |
| 大标题 | 25px / 34px | 1 / 1 | `md-dock-intro h3`（**25/35，weight 300**）、`md-page-head h1`（**34/44，weight 300，letter-spacing −.015em**） |
| 展示 | 48px / 64px / 33px / 24px | — | 空态字形、`md-media-fallback` 48px 衬线 |
| 容器自适应 | `clamp(25px,4.4cqw,42px)` / `clamp(22px,2.9cqw,34px)` / `8.4cqw` | — | 稿面标题按 `container-type: size` 缩放 |

字重只有 5 档：`300`（大标题）×5、`400`（正文）×10、`500`（卡片标题/按钮）×21、`600`（小标题/强调）×8、`700`×2。字距只在标题上做负值：`-.015em`（h1）、`-.01em`（card-quote、dock-intro h3）、`-.012em`、`-.03em`。

数字统一 `font-variant-numeric: tabular-nums`（`md-tile-meta`、`md-tile-foot`、`md-dock-intro`、表格行）。

衬线的使用面很窄、很克制——只给三类「有情绪的文本」：金句卡片、文章标题、助手空态大标题。

```css
.md-card-quote { font-family: var(--serif); font-size: 20px; line-height: 30px; font-weight: 500; letter-spacing: .01em; }
.md-root .md-prose h1 { font-family: var(--serif); font-size: 24px; line-height: 34px; font-weight: 600; }
.md-root .md-dock-intro h3 { font-size: 25px; line-height: 35px; font-weight: 300; letter-spacing: -.01em; }
```

### 1.4 圆角阶梯

全表共 **97 处** `border-radius` 声明、14 个不同取值：**59 处走阶梯 token**（`--r-md` 19、`--r-sm` 13、`--r-xl` 12、`--r-lg` 8、`--r-panel` 4、`--r-xs` 2、`calc(var(--r-sm) - 2px)` 1），14 处 `999px` 胶囊、16 处 `50%` 正圆，只有 **8 处像素常量**（`10px`×3 图片内圆角、`14px`×2 媒体块、`24px`/`12px`/`5px` 各 1）——即「结构圆角用阶梯，图片内圆角用固定值，圆形统一 50%」。

| 圆角阶梯 | 用在哪 |
|---|---|
| `--r-xs` 4px | 行内 `code`、极小红点容器 |
| `--r-sm` 8px | 小按钮 `is-small`、`md-seg` 段、`md-format-seg`（内层用 `calc(var(--r-sm) - 2px)` 做同心） |
| `--r-md` 12px | 主按钮、`md-icon-btn`、输入框、`md-receipt`、`md-toast` 内文 |
| `--r-lg` 16px | `md-nav` 容器、`md-board-card`、`md-toast`、用户消息气泡 `md-msg.is-user` |
| `--r-xl` 20px | `md-tile` / `md-card` / `md-board-col` / `md-rows` / `md-hero-input` |
| `--r-panel` 28px | 弹层 `md-dialog`、输入坞 `md-composer`、窄屏侧栏 `md-dock` |
| `999px` | 胶囊 `md-pill` / `md-status` / `md-skeleton i` / 计数徽标 |
| `50%` | 纯圆：`md-avatar`、`md-send`、浮动开关 `md-chat-toggle` |
| `calc(var(--r-sm) - 2px)` | 同心内嵌（段控件内部） |

每个圆形元素都额外写了 `corner-shape: round`（DSH 的宿主级圆角开关，保证被宿主样式改写时仍是正圆）。

### 1.5 间距节奏与版心

gap 20 个取值，绝对主导是 **4 的倍数 + 2px 半步**：`2×8`、`3×4`、`4×11`、`5×8`、`6×13`、`8×14`、`10×16`、`12×8`、`14×3`。也就是说它并不追求严格 8pt 网格，而是 **4px 基准 + 2px 用于图标与文字之间的贴边缝**。

| 区域 | 密度 |
|---|---|
| 页面容器 `md-page` | `padding: 78px 28px 40px`（78px 顶部是为了让悬浮 topbar 不遮标题） |
| 看板页 `md-board-page` | `padding: 64px 10px 10px`，小屏覆盖为 `padding-top: 58px` |
| 页头 / 分节头 | `margin-bottom: 22px`；`md-section-head` 额外 `margin-top: 36px; margin-bottom: 14px` |
| 三列看板 | `gap: 10px`，列 `padding: 10px`，列内 `gap: 8px`，列最小高 `320px` |
| 瓦片 | 头 `height: 44px; padding: 0 8px 0 18px`，卡内媒体 `margin: 6px 6px 0` |
| 列表行 `md-row` | `padding: 8px 16px`，表头 `10px 16px`，栅格 `minmax(0,1fr) 120px 110px 84px 76px` |
| 侧边对话 `md-dock` | 宽 `336px`，头 `14px 10px 8px 18px`，滚动区 `8px 18px 12px`，`gap: 14px` |
| 输入坞 `md-composer` | `margin: 0 12px 12px; padding: 10px 8px 8px 14px; gap: 6px` |
| 密度手法 | 用 `.md-root.is-narrow`（<1020px）与 `.is-compact`（<780px）改 CSS 变量/结构，而不是整体缩放 |

响应式断点在 JS 里：`l = d < 1020`（加 `is-narrow`）、`d < 780`（加 `is-compact`），宽度来自 `ResizeObserver`；散落画布另有 `w<760?.66 : w<1040?.8 : w<1400?.92 : 1` 的缩放函数。

### 1.6 阴影与层次

| 阴影 | 次数 | 说明 |
|---|---|---|
| `var(--dsw-elevation-soft)` | 27 | **默认层次**：卡片、按钮、玻璃条，一层柔光，靠它代替边框 |
| `var(--dsw-elevation-prominent)` | 10 | 浮层：对话框、窄屏侧栏、展开的瓦片 |
| `var(--dsw-elevation-panel)` | 1 | 最重的一层 |
| `inset 0 0 0 .5px var(--line-strong)` | 5 | **发丝描边**（0.5px inset），代替 1px border |
| `0 0 0 1.5px var(--ink), 0 22px 54px -14px rgb(0 0 0 / .28)` | 1 | 选中态：实心环 + 深邃投影 |
| `0 24px 48px -12px rgb(0 0 0 / .32)` | 1 | 拖拽中的卡片 |

两条关键规则：**能用 inset 发丝环就不用 border**（避免布局抖动），**选中态用「实环 + 大投影」而不是换底色**。

```css
.md-root .md-btn { border: .5px solid var(--line-strong); background: var(--card); }
.md-rows { border-radius: var(--r-xl); background: var(--card); box-shadow: var(--dsw-elevation-soft); }
.md-tile { border-radius: var(--r-xl); background: var(--card); box-shadow: var(--dsw-elevation-soft); }
.md-root .md-btn.is-open { box-shadow: 0 0 0 2px color-mix(in srgb, var(--accent) 50%, transparent); }
```

### 1.7 动效体系

**一条曲线管全局**：`--ease: cubic-bezier(.2, .8, .2, 1)`（快出慢收）。另有三条「回弹」曲线专门给弹入/弹层：`cubic-bezier(.2, 1.2, .4, 1)`、`(.2, 1.3, .4, 1)`、`(.2, 1.4, .4, 1)`——系数越大概率越「弹」。

时长分层非常清晰（36 个 transition 组合，但可归成 4 档）：

| 档位 | 时长 | 属性 | 例 |
|---|---|---|---|
| 状态色 | **.12s–.2s** | `background` / `color` / `border-color` / `box-shadow` | `md-nav button{transition:background .18s var(--ease),color .18s var(--ease)}` |
| 位移/缩放 | **.25s–.5s** | `transform` | `md-board-card{transition:transform .3s cubic-bezier(.2,1.3,.4,1)}` |
| 入场 | **.35s–.6s** | `animation` + `both` | `md-msg`/.35s、`md-tile`/.6s、`md-content`/.45s |
| 氛围循环 | **1.6s / 7s / 42s** | shimmer / 渐变流动 / 光斑漂移 | `md-shimmer-bg 1.6s linear infinite`、`md-wash 7s ease-in-out infinite alternate`、`md-drift 42s ...` |

14 个 keyframes（全部只动 `opacity` / `transform` / `background-position` / `filter`，不动布局）：

```
md-rise    from{opacity:0;transform:translateY(8px)}
md-pop     from{opacity:0;transform:scale(.94) translateY(10px)}
md-toast   from{opacity:0;transform:translate(-50%,14px) scale(.96)}
md-dock-in from{opacity:0;transform:translateX(20px)}
md-fade    from{opacity:0}
md-develop from{opacity:0;filter:blur(10px);transform:scale(1.03)}
md-shimmer / md-shimmer-bg  to{background-position:-220% 0}
md-drift   to{transform:translate3d(6vmax,4vmax,0) scale(1.12)}
md-pulse   50%{opacity:.45}
md-breathe 50%{opacity:.68}
md-wash    from{background-position:0% 0%} to{background-position:100% 60%}
md-draw    to{stroke-dashoffset:0}
md-grow    from{transform:scaleX(0)}
```

**入场总是 `animation: … both`**（`md-rise .35s var(--ease) both`），并用 `animation-delay` 做错落：瓦片 `70ms/140ms`，光斑 `-14s/-28s` 错相。

**降级是全局兜底**，不是逐条写：

```css
@media (prefers-reduced-motion: reduce) {
  .md-root *, .md-root *::before, .md-root *::after {
    animation-duration: .01ms !important; animation-iteration-count: 1 !important; transition-duration: .01ms !important;
  }
  .md-links path { stroke-dashoffset: 0; }
}
```

按压缩放的具体数值：按钮 `:active{transform:scale(.97)}`、胶囊同理、发送键 `:hover{translateY(-1px)}`、卡片 `:hover{translateY(-2px)}`、拖拽中 `scale(1.05)` + 旋转、未选中瓦片 `scale(.985) + saturate(.6)`。

### 1.8 组件清单（由 263 个 `md-*` 类名反推）

命名规则：`md-<组件>[-<部件>][.is-<状态>]`；状态一律 `is-on` / `is-open` / `is-busy` / `is-over` / `is-selected` / `is-dragging`；语义色走 `.status-*` / `data-status="..."`。

| 分组 | 组件 | 代表类名 | 关键规格 |
|---|---|---|---|
| 骨架 | 根容器 | `md-root`（133 处出现，多为 `.md-root` 前缀选择器） | `height:100%`、`overflow:clip`、`box-sizing` 全局 reset |
| 骨架 | 主区 / 顶栏 | `md-main`、`md-topbar` | 顶栏绝对定位浮起、`pointer-events:none` 只在子元素恢复 |
| 骨架 | 导航胶囊 | `md-nav`（7 条规则） | 玻璃底 + `blur(24px) saturate(160%)`、`gap:2px`、`padding:4px` |
| 骨架 | 页面 | `md-page`、`md-page-head`、`md-page-sub`、`md-section-head` | h1 34/44/300、h2 20/28/400 |
| 骨架 | 列表 / 表格 | `md-rows`、`md-row`、`md-row.is-head`、`md-row-main`、`md-row-title` | 5 列栅格、`.5px` 分隔线、`hover` 用 `--hover` |
| 看板 | 列 | `md-board`、`md-board-col`、`md-board-list`、`md-board-meta` | 5 列 `minmax(190px,1fr)`、列 `min-height:320px`、拖入 `.is-over` 变 `--active` |
| 看板 | 卡 | `md-board-card` | `padding:6px`、封面 92px、`cursor:grab`、hover `translateY(-2px)` |
| 卡片 | 瓦片 / Bento | `md-tile`、`md-bento`、`md-tile-head`、`md-tile-foot`、`md-tile-hero`、`md-tile-article`、`md-tile-shots` | 栅格区 `grid-area` 命名；聚焦时兄弟卡 `opacity:.25` |
| 卡片 | 内容卡 | `md-card` + `md-card-media/-caption/-quote/-note/-rel/-foot/-source/-count/-time/-actions/-play` | 圆角 20、媒体内圆角 14、动作按钮 hover 才浮现（`opacity:0→1`） |
| 卡片 | 媒体 | `md-poster`、`md-media-fallback`、`md-collage`、`md-shot`、`md-shots` | `container-type:inline-size`、`aspect-ratio`、`object-fit:cover` |
| 控件 | 按钮 | `md-btn` + `is-primary / is-small / is-wide / is-danger / is-open / is-busy` | 36px 高、`padding:0 14px`、`border .5px`、`:active scale(.97)` |
| 控件 | 图标按钮 | `md-icon-btn`（9 处） | 32×32、`--r-md`、hover 出底；顶栏 36×36 玻璃 |
| 控件 | 胶囊 | `md-pill`、`md-date-pill` | 34px 高、`999px`、`inset 0 0 0 .5px` 描边 |
| 控件 | 分段 | `md-seg`、`md-format-seg` | 28px 高、选中项换 `--card` + 柔光 |
| 控件 | 表单 | `md-field`、`md-field-row`、`md-form`、`md-check`、`md-search` | label 12.5、输入 36px、focus `border-color:var(--ink)` |
| 弹层 | 对话框 | `md-dialog-mask`、`md-dialog`、`md-dialog-head` | 遮罩 `--dsw-alias-bg-mask-1` + `md-fade .18s`，面板 `--r-panel` + `md-pop` |
| 弹层 | 侧栏 / 抽屉 | `md-dock`、`md-dock-head`、`md-dock-scroll`、`md-dock-intro` | 336px 玻璃、`border-left:.5px`、窄屏变 `--r-panel` 浮层 |
| 弹层 | 底部托盘 | `md-tray`、`md-tray-grid`、`md-tray-card`、`md-tray-empty` | 抓取预览 |
| 弹层 | 提示 | `md-toast`（成功/`is-error`）、`md-model-alert` | 底部居中 76px、`--r-lg`、`md-toast .5s` 回弹入场 |
| 弹层 | 查看器 | `md-viewer`、`md-viewer-image`、`md-viewer-busy` | 全屏 + 忙态 shimmer |
| 对话 | 会话 | `md-chat`、`md-chat-toggle`、`md-dockbar` | 见第二节 |
| 对话 | 消息 | `md-msg` + `is-user` / `is-bot`、`md-msg-error`、`md-msg-note`、`md-msg footer` | 13.5/22；用户气泡右对齐 88% 宽 |
| 对话 | 输入 | `md-composer`、`md-composer-ctx`、`md-send` | 见第二节 |
| 对话 | 执行回执 | `md-receipt`、`md-receipt-check` | 12.5/19，勾选圆点 16px |
| 状态 | 空态 | `md-empty`、`md-empty-title`、`md-tray-empty`、`md-rule-empty` | 56px 上下留白 + 17px 标题 + 4px 副文案 |
| 状态 | 加载 | `md-skeleton`（`i` 行）、`md-loading`、`md-shimmer`、`md-plate-failed` | 骨架行 10px、`999px`、1.6s 线性 shimmer、`nth-child(3n/5n)` 随机宽度 |
| 状态 | 引擎 | `md-engine` + `i` 圆点（`is-live`/`is-down`） | 11.5px，绿/黄小圆点 |
| 装饰 | 氛围 | `md-ambient i`×3、`md-stamp`、`md-ministamps`、`md-dot`、`md-avatar`、`md-chart*` | 光斑 `blur(70px)`、`opacity:.5` |
| 工具类 | 结构 | `md-grow`、`md-nowrap`、`md-muted`、`md-sr` | `md-sr` 为无障碍隐藏文本（`clip-path:inset(50%)`） |

总结它比我们多出来的**组件级能力**：玻璃浮层体系（nav/dock/dockbar/topbar 共用一套 `--glass` + `blur(24–28px)`）、同心圆角（`calc(var(--r-sm) - 2px)`）、回弹曲线族、`container-type` 容器查询、hover 浮现的动作区、发丝环选中态、可复用骨架屏、三级空态、toast、回执。

---

## 二、media-desk 的助手对话实现

### 2.1 全链路一图

```
[面板内输入框 .md-composer textarea]
   │  Enter（非 Shift、非输入法组合态）→ submit
   ▼
[客户端 an(text) —— useChat 的发送函数]
   │  ① 乐观插入一条 user 消息 + thinking:true
   │  ② POST `media-desk/chat`  { message, focusId }        ← 注意是**相对路径**
   ▼
[宿主路由 kind:'prefix' path:'/media-desk']
   │  每个请求：requestRejection(ctx, req) 鉴权 → withLang(...) 切语言
   │  switch(path) case 'chat'
   ▼
[chatTurn(ctx, store, desk, body)]
   │  store.read() 取快照 → chatPrompts(state,message,{focusId,history}) 拼提示词
   │  callModel(ctx,{system,user,maxTokens,signal})  → ctx.get('llm')
   │  extractJson(模型输出) → plan{reply, ops, actions, revise}
   │  失败：outageNotice + localIntent(...) 走本地规则，不让对话变砖
   │  store.mutate(...) 落地 ops（可撤销）→ store.mutate('对话记录') 追加 user+assistant
   ▼
[json(res,200,{ answer, actions, targets, state, modelOk, modelError })]   ← 一次性返回，非流式
   ▼
[客户端 setState(i.state) 覆盖乐观消息] → 渲染 .md-msg / .md-receipt / .md-msg-error
                                         → 执行 actions（打开条目 / 切视图）
```

**关键结论：这是「请求-等待-整段替换」模型，不是流式。** 宿主里 `callModel` 具备流式能力（`onText` 回调 + `text-delta` 循环），但 `chatTurn` 调用时**没有传 `onText`**，也没有 SSE/chunked 响应，所以浏览器只能看到 `.md-shimmer` 的「正在处理……」。

### 2.2 输入框结构（压缩源码 + 解读）

> 下两段代码取自 `dist/client.js` 的单行压缩输出；为便于阅读只做了**换行与缩进**（`\uXXXX` 已解码），标识符、属性名、逻辑顺序与原码一致，未增删。

```js
// dist/client.js，偏移 ~81,059（已解码 \u 转义后阅读）
E.default.createElement("form", { className: "md-composer", onSubmit: h => { h.preventDefault(); b() } },
  c ? E.default.createElement("div", { className: "md-composer-ctx" },
        E.default.createElement(I, { name: "target", size: 12 }),
        E.default.createElement("span", null, c.text ? n("{label}：{text}", { label: c.label, text: c.text }) : c.label),
        E.default.createElement("button", { type: "button", "aria-label": n("取消引用"), onClick: () => D({ chatQuote: null }) },
          E.default.createElement(I, { name: "close", size: 11 }))) : null,
  E.default.createElement("textarea", {
    ref: A, rows: 1, "aria-label": n("给助手发消息"), value: g, disabled: r,
    placeholder: i,
    onChange: h => m(h.target.value),
    onKeyDown: h => { if (h.key === "Enter" && !h.shiftKey && !h.nativeEvent.isComposing) { h.preventDefault(); b() } }
  }),
  E.default.createElement("button", { type: "submit", className: "md-send", "aria-label": n("发送"),
    disabled: !g.trim() || u || r }, E.default.createElement(I, { name: "send", size: 15 })))
```

要点（每一条都值得照搬）：

1. **`<form>` + `submit` 双通道**：回车与点按钮走同一个 `b()`，不会出现两条发送逻辑。
2. **输入法守卫**：`!h.nativeEvent.isComposing` —— 中文输入法选词时按回车不会误发。
3. **`Shift+Enter` 换行**，单行 `rows:1` 起步，靠 JS 自动长高：

```js
E.default.useLayoutEffect(() => {
  let h = A.current;
  h && (h.style.height = "auto", h.style.height = `${Math.min(h.scrollHeight, 140)}px`)
}, [g])
```

4. **引用上下文条** `.md-composer-ctx`：在正文之上单独一行（`width:100%`），显示「关于某素材：某段文字」，带取消按钮；它把「对着某段内容提问」变成结构化的 `chatQuote`。
5. **禁用三态**：无内容（`!g.trim()`）、思考中（`u`）、外部禁用（`r`）任一为真则 `disabled`。

```css
.md-composer { position: relative; margin: 0 12px 12px; padding: 10px 8px 8px 14px;
  border-radius: var(--r-panel); background: var(--card); box-shadow: var(--dsw-elevation-soft);
  display: flex; flex-wrap: wrap; align-items: flex-end; gap: 6px;
  transition: box-shadow .2s var(--ease); }
.md-composer:focus-within { box-shadow: 0 0 0 1px var(--ink), var(--dsw-elevation-soft); }
.md-root .md-composer textarea { flex: 1; min-width: 0; min-height: 32px; padding: 5px 0; border: 0; outline: 0;
  background: none; resize: none; font-size: 14px; line-height: 22px; }
.md-send { width: 32px; height: 32px; border-radius: 50%; corner-shape: round; flex: none;
  background: var(--primary); color: var(--on-primary); transition: opacity .15s, transform .2s var(--ease); }
.md-root .md-send:disabled { opacity: .28; }
```

输入区没有边框，**焦点反馈靠外层 `:focus-within` 加一圈 1px 实心环 + 保持柔光**——这是它「安静但可感知」的关键。

### 2.3 发送函数（压缩源码）

```js
var Qt = "media-desk/";   // 全部接口的相对前缀

async function Q(e, t) {   // 统一请求器
  let a = await fetch(Qt + e, t === void 0
        ? { headers: { "x-media-desk-lang": X() } }
        : { method: "POST", headers: { "content-type": "application/json", "x-media-desk-lang": X() }, body: JSON.stringify(t) }),
      o = await a.json().catch(() => ({}));
  if (!a.ok) throw new Error(o.error || n("请求失败（{status}）", { status: a.status }));
  return o;
}

async function an(e) {                                  // 发送一条消息
  let { chatQuote: t, focusId: a } = ye,
      o = t ? t.text ? n("关于{label}「{quote}」：{text}", { label: t.label, quote: t.text, text: e })
                    : n("关于{label}：{text}", { label: t.label, text: e })
            : e;
  D(i => ({ thinking: !0, chatQuote: null,
    state: { ...i.state, chat: [...i.state.chat, { id: `tmp_${Date.now()}`, role: "user", text: o, itemId: a ?? void 0 }] } }));
  try {
    let i = await Q("chat", { message: o, focusId: a ?? void 0 });
    D({ state: i.state, canUndo: !0, modelOk: i.modelOk, modelError: i.modelError });
    da(i.actions || []);                                 // 执行模型给的 UI 动作
  } catch (i) { te(i), await et(); }                      // toast + 重新拉全量状态
  finally { D({ thinking: !1 }); }
}
```

三个设计决定：

- **乐观更新**：先本地插 `tmp_` 消息并把 `thinking` 置真，用户立刻看到自己说的话；
- **成功后用服务端全量 `state` 覆盖**（含真正的消息 id、回执、引擎标记），失败则 `et()` 重拉快照，避免前后端状态分叉；
- **`da(actions)`** 把模型返回的动作映射成 UI 行为：`produce` → 打开条目并触发成稿、`open` → 打开、`nav` → 切视图。

```js
function da(e) {
  for (let t of e) {
    t.type === "produce" && t.id && (Z(t.id), tt(t.id));
    t.type === "open" && t.id && Z(t.id);
    t.type === "nav" && t.view && D({ view: t.view });
  }
}
```

### 2.4 宿主端：路由、鉴权、模型调用、持久化

**路由注册**（`src/host.js` 尾部）：`kind:'prefix'` 挂 `/media-desk`，**不声明 `auth` 字段**，而是每个请求手工过一遍 `connection.requestRejection()`——拿不到鉴权服务时一律 403：

```js
export function requestRejection(ctx, req) {
  const connection = ctx.get('connection')
  if (typeof connection?.requestRejection !== 'function') return 403
  return connection.requestRejection({ headers: req.headers })
}

export default {
  inject: ['webServer', 'connection'],
  apply(ctx) {
    const store = new Store()
    const settings = new Settings(store.root)
    ctx.effect(() => ctx.webServer.register({
      kind: 'prefix',
      path: '/media-desk',
      handler: async (req, res) => {
        try {
          const rejection = requestRejection(ctx, req)
          if (rejection) { json(res, rejection, { error: tr('未授权') }); return }
          await withLang(req.headers['x-media-desk-lang'], () => route(ctx, store, desk, req, res))
        } catch (err) { /* headersSent 判断后统一 json */ }
      },
    }), 'dsh-media-desk: /media-desk routes')
  },
}
```

**chat 分支**（`route()` 内，`409` 行附近）：

```js
case 'chat': return json(res, 200, await chatTurn(ctx, store, desk, body))
```

**chatTurn**（`src/host.js:103-171`，非压缩源码）——这段是整个对话能力的核心，值得逐段读：

```js
async function chatTurn(ctx, store, desk, body) {
  const message = String(body.message || '').trim()
  if (!message) throw Object.assign(new Error(tr('消息为空')), { status: 400 })
  const focusId = typeof body.focusId === 'string' ? body.focusId : undefined
  const state = await store.read()
  const snapshot = JSON.parse(JSON.stringify(state))
  let plan, engine = 'local', notice = null
  const wasDown = modelStatus.ok === false
  try {
    const history = snapshot.chat.filter(row => (row.itemId ?? null) === (focusId ?? null))
    const { system, user } = chatPrompts(snapshot, message, { focusId, history })
    const editing = snapshot.items.find(row => row.id === focusId)?.production?.status === 'done'
    const { text, model } = await callModel(ctx, {
      system, user,
      maxTokens: editing ? 8000 : 2000,
      light: true,                                        // ← 用最低推理档
      signal: AbortSignal.timeout(editing ? 240_000 : 90_000),
    })
    engine = model
    try {
      plan = extractJson(text)
      if (typeof plan.reply !== 'string') plan.reply = tr('处理好了。')
    } catch {
      // 模型只回了一段话时，当成普通回答，不算失败
      plan = { reply: text.trim().slice(0, 1200) || tr('我没有听懂，可以换个说法吗？'), ops: [] }
    }
  } catch {
    notice = outageNotice(ctx, wasDown, tr('先用本地规则处理'))
    plan = localIntent(snapshot, message, { focusId })    // ← 模型挂了也能用
  }
  ...
  const changed = await store.mutate(tr('对话：{text}', { text: message.slice(0, 18) }), (draft) => {
    const { receipts, errors } = applyOps(draft, ops)
    ...
    return { receipts, errors, targets, done: Boolean(production) }
  })
  const result = await store.mutate('对话记录', (draft) => {
    draft.chat.push({ id: newId('c'), at, role: 'user', text: message, itemId })
    const answer = { id: newId('c'), at, role: 'assistant', text: plan.reply, receipts, errors, engine, notice,
                     undoable: receipts.length > 0, itemId }
    draft.chat.push(answer)
    draft.chat = draft.chat.slice(-300)                   // ← 只留最近 300 条
    return { answer, actions, targets, state: draft, modelOk: modelStatus.ok, modelError: modelStatus.error }
  }, { undoable: false })                                 // ← 记录对话本身不占撤销位
  ...
}
```

**`callModel`（`src/ai.js:50-86`）——模型调用契约**，这是我们最需要照抄的函数签名：

```js
export async function callModel(ctx, {
  system, user, maxTokens = 4000, signal,
  onText,                       // 流式回调（可选）：chunk.type === 'text-delta' 时逐段吐
  light = false,                // 低推理档
  sessionId = PLUGIN_SESSION_ID // 插件自己带会话 id，网关按会话路由时必需
}) {
  const info = modelInfo(ctx)
  if (!info) throw new Error(tr('当前没有可用模型'))
  const llm = ctx.get('llm')
  const call = await llm.prepareCall(
    { provider: info.provider, model: info.model, maxTokens },
    signal,
    (controls, model) => {
      const effort = light ? model.reasoning?.efforts?.[0]?.id : undefined
      return { ...controls, ...(effort === undefined ? {} : { reasoningEffort: effort }) }
    },
  )
  let text = ''
  for await (const chunk of call.stream({
    ...call.config,
    system: currentLang() === 'en' ? `${system}\n${ENGLISH_DIRECTIVE}` : system,
    messages: [{ role: 'user', content: [{ type: 'text', text: user }], source: { kind: 'dsh-media-desk' } }],
    sessionId, signal,
  })) {
    if (chunk.type === 'text-delta') { text += chunk.text; onText?.(chunk.text) }
    else if (chunk.type === 'finish' && ['error', 'aborted'].includes(chunk.reason?.kind))
      throw new Error(chunk.reason.failure?.message || tr('模型调用失败'))
  }
  modelStatus.ok = true; modelStatus.error = null
  return { text, model: info.label }
}
```

选模型的来源：`assistantOverride ?? ctx.get('agentDefaultModel')?.currentSelection()`（`modelInfo`），也就是**默认跟随 DSH 当前模型**，用户在设置里可选覆盖。

**持久化**：`$DSH_HOME/media-desk/state.json`（`src/store.js`），按 mtime 判断是否需重读、tmp+rename 原子写、串行队列、30 步撤销堆栈；密钥单独 `settings.json`（`mode:0o600`，回前端只给 `hasKey` + 末四位 `keyHint`）。

### 2.5 流式 / 状态渲染（这是「看起来像在思考」的全部秘密）

**消息体**（`dist/client.js` 偏移 ~78,409）：

```js
function Ma({ message: e, canUndoThis: t }) {
  return e.role === "user"
    ? E.default.createElement("div", { className: "md-msg is-user" }, e.text)
    : E.default.createElement("div", { className: "md-msg is-bot" },
        E.default.createElement("p", null, e.text),
        e.receipts?.map((a, o) => E.default.createElement(Ca, { key: o, receipt: a })),   // 执行回执
        e.errors?.map((a, o) => E.default.createElement("p", { key: o, className: "md-msg-error" }, a)),
        e.notice ? E.default.createElement("p", { className: "md-msg-note" }, e.notice) : null,
        E.default.createElement("footer", null,
          E.default.createElement("span", null, e.engine === "local" ? n("本地规则") : ""),
          t ? E.default.createElement("button", { type: "button", onClick: Me },
                E.default.createElement(I, { name: "undo", size: 12 }), n("撤销")) : null))
}
```

**思考态**：不是三点动画，而是一行 shimmer 渐变文字，插在消息列表尾部：

```js
u ? E.default.createElement("div", { className: "md-msg is-bot" },
      E.default.createElement("span", { className: "md-shimmer" }, n("正在处理……"))) : null
```

```css
.md-shimmer { background: linear-gradient(100deg, var(--ink3) 30%, var(--ink) 50%, var(--ink3) 70%);
  background-size: 220% 100%; -webkit-background-clip: text; color: transparent;
  animation: md-shimmer 1.6s linear infinite; }
.md-msg { font-size: 13.5px; line-height: 22px; animation: md-rise .35s var(--ease) both;
  white-space: pre-wrap; overflow-wrap: anywhere; }
.md-msg.is-user { align-self: flex-end; max-width: 88%; padding: 8px 13px; border-radius: var(--r-lg); background: var(--active); }
.md-msg-error { color: #d13c35; font-size: 12.5px; }
.md-msg-note  { color: var(--ink3); font-size: 12px; line-height: 18px; }
```

**空会话态**（首屏引导，`md-dock-intro` 25px/300 的「大留白标题」）：

```js
l.length === 0 && d ? E.default.createElement("div", { className: "md-dock-intro" },
  E.default.createElement("h3", null, n("说一句话，"), E.default.createElement("br"), n("剩下的我来补全。")),
  E.default.createElement("p", null, n("选题、灵感、内容、排期、风格和写作标准，都可以直接说。每一步都能撤销。")))
```

**建议胶囊 `.md-suggest`**：首屏给 4 条、有历史后给 2 条，点击即发送，disabled 跟随 thinking。

**模型不可用态 `.md-model-alert`**（黄底提示 + 原始错误截断 280 字），以及标题栏的引擎圆点 `.md-engine.is-live/.is-down`（绿/黄）——**「能用/不能用」在 UI 上始终可见，而不是等报错才知道**。

**滚动与 aria**：消息区 `aria-live="polite"`；新消息/思考态变化时平滑滚到底：

```js
E.default.useEffect(() => { x.current && x.current.scrollTo({ top: x.current.scrollHeight, behavior: "smooth" }) }, [l.length, u])
```

**全局撤销快捷键**：⌘/Ctrl+Z，且输入框/可编辑区内不拦截：

```js
(x.metaKey || x.ctrlKey) && x.key === "z" && !x.shiftKey && !A && i && (x.preventDefault(), Me())
// A = /^(INPUT|TEXTAREA|SELECT)$/.test(x.target.tagName) || x.target.isContentEditable
```

### 2.6 这套实现的边界（照抄前要知道）

| 限制 | 表现 | 若要改进 |
|---|---|---|
| 非流式 | 长回答时只有 shimmer，没有逐字 | 宿主改成 `text/event-stream` 或 chunked，把 `callModel` 的 `onText` 透传出去 |
| 无取消按钮 | 只能等 `AbortSignal.timeout`（90s/240s） | 客户端加 abort → POST `/chat/cancel` |
| 会话只按 `itemId` 分组 | 侧栏对话是全局 `itemId=undefined` 一条线 | 若要多会话需在 state 里引入 thread 概念 |
| 对话与数据同库 | `state.json` 既存卡片又存聊天 | 我们的量级可以用同一份，但要只留最近 N 条 |
| 提示词塞整个快照 | `chatPrompts` 里 `compactState` 裁剪 + 最近 8 条历史 | 待办类看板只需传 stats + 前 N 条摘要 |

---

## 三、我们的看板现状

### 3.1 面板结构：5 个横向区块（HEAD `client.js`）

渲染入口 `BoardPanel()`，自上而下五段，全部在一个 `.mb-root` 里纵向排列：

| # | 区块 | 类名 | 现状实现 | 问题 |
|---|---|---|---|---|
| ① | 页头 | `.mb-head` | 左「飞书项目 + 个人任务看板 · Linker」，右「更新于 11:20 + 刷新按钮」 | `align-items:flex-end`、`padding:18px 24px 12px`，占布局高度；字号 17px/650 + 12px/450 |
| ② | 统计条 | `.mb-stats` | 4 列 grid：待办 / 缺陷 / 需求 / 停滞≥7天，卡片带 3px 左侧色条 | 数值 24px，`.mb-stat::after` 用色条，语义靠颜色而非层级 |
| ③ | 失败条 | `.mb-err` | `拉取失败：xxx` + 未授权时附 `meegle auth login` 提示 + 「重试」按钮 | 与④同色同样式，用户分不清「全挂」还是「部分挂」 |
| ④ | 部分失败条 | `.mb-err` | `部分数据源失败：todo (msg)；…` | 多个错误用「；」平铺，长文本无截断/折叠 |
| ⑤ | 三列看板 | `.mb-cols` → `.mb-col` ×3 | 待办 / 未完成缺陷 / 未完成需求；列头 = 标题 + 计数胶囊；卡 = 优先级 pill + 标题两行截断 + 状态 + 停滞天数 + id | 列 `gap:9px`、`padding:12px`、`border-radius:16px`；卡片 `border-radius:12px` + 手写阴影 |

对应代码（HEAD）：

```js
return h('div', { className: 'mb-root' },
  h('header', { className: 'mb-head' }, ...),
  stats ? h('div', { className: 'mb-stats' }, ...4 个 .mb-stat...) : null,
  error ? h('div', { className: 'mb-err' }, ...) : null,
  data?.errors?.length ? h('div', { className: 'mb-err' }, ...) : null,
  h('div', { className: 'mb-cols' },
    h(Column, { title: L.todoTitle, items: data?.todo || [], loading: loadingFirst }),
    h(Column, { title: L.issuesTitle, items: data?.issues || [], loading: loadingFirst }),
    h(Column, { title: L.storiesTitle, items: data?.stories || [], loading: loadingFirst })))
```

分组只有 4 个组件（`Priority` / `Empty` / `Item` / `Column`），没有 Button / Chip / Toast / Dialog / Field 这类可复用控件。

### 3.2 样式来源

- **单一 CSS 字符串** `const CSS = \`…\``（HEAD 5,084 字符），通过 `ctx.effect` 建 `<style data-plugin="dsh-meegle-board">` 注入 `document.head`，卸载时移除（`client.js` 末尾）。注释写明原因：放插槽里渲染 `<style>` 在部分容器不生效。
- **颜色**：11 个 `--mb-*` 变量指向 `--dsw-alias-*`（含 fallback 值），暗色主题基本能跟随。
- **字体**：**没有声明 `font-family`**，完全继承宿主；没有衬线栈。
- **字号**：10 / 11 / 11.5 / 12 / 12.5 / 13 / 17 / 24px（8 档，混用 `.5`）。
- **圆角**：5 / 9 / 10 / 12 / 14 / 16 / 999px（7 个常量，无阶梯）。
- **阴影**：两条手写 `rgba(16,24,40,.04/.08)`。
- **动效**：1 个 keyframes `mb-shimmer`（1.3s），transition 全是 `.15s` 无缓动曲线，`:hover` 直接 `translateY`。
- **响应式**：1 个 `@media (max-width:1100px)` → 三列变单列、统计变 2 列。
- **状态类**：`mb-warn` / `mb-danger` / `mb-hot`；无 `is-*` 体系。

### 3.3 数据与交互能力（HEAD）

| 能力 | 现状 |
|---|---|
| 数据获取 | `useBoard()`：`fetch('/meegle-board/api/board[?refresh=1]')`，5 分钟 `setInterval` 轮询，无并发合并（宿主侧有 TTL 120s + inflight 合并） |
| 加载态 | 首屏每列 3 个 `.mb-skel`（56px 高、shimmer 1.3s）；刷新时按钮文案变 `…` |
| 空态 | `.mb-empty` = 28px 线性 SVG + 12px「暂无条目」，`padding:26px 8px` |
| 错误态 | `.mb-err` 红字条 + 重试按钮；`/unauthor\|401\|403/` 追加登录提示 |
| 交互 | 卡片整块 `<a target="_blank">` 跳飞书详情；刷新按钮 |
| 反馈 | 只有按钮 `disabled:opacity .5` 与 hover 阴影；**无 toast、无回执、无撤销** |
| 键盘 | 无快捷键、无 `:focus-visible` 自定义 |
| 持久化 | **无**。不落盘、无会话记录、宿主端只有内存 TTL 缓存 |
| AI / 对话 | **无**（HEAD 无 chat 相关代码） |
| 可写操作 | 无（`src/board.js` 只跑三条只读 CLI） |

### 3.4 缺什么（相对 media-desk，按缺口严重度）

1. **没有任何对话/模型通道**：`index.js` 只挂了 `/api/board` 与 `/api/health`，`ctx.get('llm')` 一次都没出现。
2. **没有持久化与撤销**：media-desk 的「每一步都能撤销」在我们这儿是 0。
3. **没有动效体系**：只有 skeleton shimmer；无 `--ease`、无入场、无按压/回弹、无 reduced-motion 兜底。
4. **没有令牌阶梯**：圆角/阴影/字号都是散装常量，8 个字号档里 3 个是 `.5`。
5. **层级不够**：页头、统计、列头、卡片标题字重接近（650/650/600/500），全靠背景色区分。
6. **空态/错误态只有一档**：整页空、列内空、部分失败、全失败都用近似文案与同一样式。
7. **无浮层能力**：没有 dialog / toast / 抽屉 / 玻璃条，也没有 `pointer-events` 浮层骨架。
8. **没有响应式的密度切换**：只有 1100px 一刀切（三列→单列），没有「窄屏收细节列」的做法。

### 3.5 ⚠ 审计期间发现的并发改动（未提交，不计入上文结论）

审计窗口内仓库正被另一条工作线改写，**13:33 只有客户端、13:35 宿主端也已补上**——留档以便读懂 `git status`：

| 时间 | 落地内容 |
|---|---|
| 13:33:14 | `client.js` 重写（`git diff --stat` 显示 547 行变更、+357/−190，22,063 字节 / 485 行）：令牌对齐 media-desk；布局改为「悬浮顶栏 `.mb-top` + 滚动区 `.mb-scroll`（`padding:68px 22px 132px`）+ 底部玻璃输入坞 `.mb-dock`」；新增 `useChat()` 与 `CHAT_ENDPOINT='/meegle-board/api/chat'`，POST `{ message, history, context }`，渲染 `.mb-bubble.me/.bot`、`.mb-acts`、`.mb-spin`。`prefers-reduced-motion` 兜底里选择器写成 `.md-item`（应为 `.mb-item`），该类不会命中。 |
| 13:35:11 / 13:35:22 | 新增 `src/tools.js`（`ACTIONS_DOC` / `boardContext` / `executeActions`）与 `src/chat.js`（`extractJson` / `pickModel` / `callOnce`），`index.js` 补上 `${ROUTE_PREFIX}/api/chat` 分支并 `import { chatTurn }`；`README.md` 同步改。 |
| 13:33 当时 | `index.js` 还是 88 行、只有 `/api/board` 与 `/api/health`（`grep -i chat` 无结果），那几分钟里草稿点「发送」必然 404——**这个缺口在 13:35 已被补上**，§5 的 P0-1 因此按「已开工、需验收」对待。 |

另有一处文档漂移（仍存在）：`README.md` 早期写 `inject: ['webServer','connection']` + `connection.requestRejection()`，而 `index.js` 实际是 `inject: ['webServer']` + 路由 `auth: 'required'`（由框架校验 Host/Origin + 凭证并把 `peer` 交回 handler）。两条路都可行，但要统一口径。

---

## 四、差异清单

| 维度 | media-desk | 我们（HEAD） | 建议 |
|---|---|---|---|
| **布局密度** | 页头悬浮（`md-topbar` 绝对定位 + `pointer-events` 分离），普通页 `padding:78px 28px 40px`（看板页 `64px 10px 10px`），看板列 `gap:10px`、列 `padding:10px`、列内 `gap:8px` | 页头占布局 `padding:18px 24px 12px`，内容 `padding:14px 24px 24px`，列 `gap:16px`、列 `padding:12px`、列内 `gap:9px` | 页头改悬浮玻璃条，内容顶部让出 68px；列/列内 gap 收到 14/8，卡片 padding 11→10 |
| **信息层级** | 4 级拉开：h1 34/300 → h2 20/400 → 卡片标题 13/600 → 元信息 11.5/ink3 | 3 级且挤在一起：17/650、12/450、列头 12.5/600、卡片 13/500 | 页标题 20–34/600→300、列头 12.5/600、卡标题 13/500、元信息 11/ink3；用字重+颜色拉层级，别用背景 |
| **字号** | 36 个取值但收敛到 5 个主力档（11.5/12/12.5/13/13.5）+ 6 个展示档 | 8 档：10/11/11.5/12/12.5/13/17/24，`.5` 混用无规则 | 定 6 档：10.5（标签）/11.5（元信息）/12.5（辅助）/13（正文）/17（区块）/24–28（指标），删掉 10/11/12 三个并列值 |
| **圆角** | 6 级 token（4/8/12/16/20/28）+ 999 + 50%，结构一律走阶梯 | 7 个散装常量（5/9/10/12/14/16/999），无阶梯无 token | 引入 `--r-xs/sm/md/lg/xl/panel` 映射 `--dsw-radius-*`，按钮 12、卡片 16、列 20、胶囊 999、弹性容器 24 |
| **颜色来源** | 25 个语义别名全部指回 `--dsw-alias-*`，插件内 0 个主题硬编码色；玻璃用 `color-mix` | 11 个 `--mb-*` 指回 alias（带 fallback），但阴影/警示色/描边是手写 `rgba` 与 `#c0392b` | 补 `--ink4`、`--glass`、`--line-strong`、`--on-primary`；阴影改用 `--dsw-elevation-soft`；语义色只保留 `--dsw-alias-state-*` |
| **字体** | `font-family:var(--dsw-font-family)` + 两个衬线栈，衬线只给金句/标题/空态大标题 | 无 `font-family` 声明（继承宿主），无衬线 | 根上显式 `font-family: var(--dsw-font-family)`；页标题与指标数字用 `--serif`（Songti SC 栈） |
| **阴影** | 27×soft / 10×prominent / inset `.5px` 发丝环；选中态用「实环 + 大投影」 | 2 条手写 `rgba(16,24,40,.04/.08)` | 卡片用 `--dsw-elevation-soft`，hover 加 `translateY(-2px)` + 稍重柔光；删掉手写 rgba |
| **空状态** | 三级：整页 `md-empty`（56px 留白 + 17px 标题）、托盘 `md-tray-empty`（12px 两行）、规则区 `md-rule-empty` | 一档：`.mb-empty` 26px 留白 + 12px「暂无条目」+ 28px 图标 | 列内空态给「一句话 + 引导动作」（如「没有待办，去看看需求」）；整页空态给 17px 标题 + 说明 |
| **加载态** | `.md-skeleton` 用 10px 胶囊行、`nth-child(3n/5n)` 变宽、1.6s 线性 shimmer；另有 `.md-loading` 居中态 | `.mb-skel` 56px 大块、400% 渐变、1.3s ease-in-out、每列固定 3 个 | 骨架改「3 行 10px 胶囊 + 1 行 88% 宽」，时长 1.6s linear，宽度用 nth-child 造随机感 |
| **动效** | `--ease:cubic-bezier(.2,.8,.2,1)` + 3 条回弹曲线；状态色 .12–.2s、位移 .25–.5s、入场 .35–.6s `both`；14 个 keyframes；全局 `prefers-reduced-motion` | 1 个 keyframes；transition 全 `.15s` 无曲线；无入场；无 reduced-motion | 引入 `--ease` 与回弹曲线；入场 `mb-rise .45s both` + 卡片 stagger 60ms；状态色 .15s、位移 .25–.4s；补 reduced-motion 兜底 |
| **交互反馈** | toast（底部 76px、`--r-lg`、6s 自动消失、带撤销）、执行回执 `.md-receipt`、`⌘Z` 全局撤销、`md-engine` 在线圆点 | 按钮文案变 `…` + `disabled:opacity .5`；无 toast、无回执、无撤销 | 加 toast（成功/失败两色）+ 操作回执 chip；刷新/对话成功后给 3.2–6s 提示 |
| **输入区** | `form.md-composer` + 自动长高 textarea（≤140px）+ 圆形 `.md-send`（32px）+ 引用上下文条 + 三态 disabled + `:focus-within` 实环 | **无输入区** | 见 §5 P0-1（接口）与 P1-7（外观）：底部玻璃坞 `textarea` + 32px 圆形发送键 + Enter/Shift+Enter + 输入法守卫 |
| **键盘与无障碍** | Enter 发送/Shift+Enter 换行/IME 守卫、`aria-label`、`aria-live="polite"`、`md-sr` 隐藏文本、`:focus-visible` | 无快捷键、无 focus 样式、卡片只有 `title` | 对话区 `aria-live`，全部图标按钮补 `aria-label`，`:focus-visible` 统一 2px accent 环 |
| **响应式** | JS 断点加类：`is-narrow`(<1020) 收详情列、`is-compact`(<780) 对话栏变抽屉；变量级调整 | 1 条 `max-width:1100px` 媒体查询，三列直接堆成一列 | 改成 `<1020` 隐藏次要元信息列、`<780` 输入坞收成图标；用 CSS 变量而非整体替换布局 |
| **持久化 / 撤销** | `$DSH_HOME/media-desk/state.json`：mtime 重读、tmp+rename 原子写、30 步三方合并撤销、聊天留最近 300 条 | 无落盘、无撤销，宿主只有内存 TTL | 新增 `$DSH_HOME/meegle-board/state.json`，只存对话与最近操作（30 步），原子写 |
| **可写能力** | 对话 → `applyOps` 改数据 → 回执 → 可撤销 | 只读（三条 `meegle ... query/todo`） | 对话先做「读+面板操作」（刷新、筛选、打开），写操作放 P2 并默认二次确认 |
| **模型可用性可见性** | `md-engine.is-live/.is-down` 圆点 + `md-model-alert` 黄条 + 原始错误截断 280 字 | 不存在 | 对话坞左侧放同样的圆点 + 失败时给黄条与「重试」 |

---

## 五、改造优先级

> 每条都给了落点（文件/选择器/接口）与具体数值。P0 是不做就等于半成品或会 404 的；P1 是「看起来像不像成品」的分水岭；P2 是打磨。

### P0（正确性与规范，先做）

**P0-1 宿主对话路由：补齐并验收契约**（草稿已在写，见 §3.5；验收标准如下，缺一条都算没通）
落点：`index.js` 的 `webServer.register` handler 内新增分支 + `src/chat.js`。

验收清单：① 无模型时返回 **503 + 人话**，不是 500；② 模型超时/中断有 `AbortSignal.timeout` 兜底并返回可读错误；③ 模型输出不是 JSON 时降级为纯文本回复而不是报错；④ `actions` 走白名单（`open` / `nav` / `refresh`）；⑤ 请求体做大小上限；⑥ 会话可落盘（见 P0-2）。

```js
// index.js：与 /api/board 并列
if (url.pathname === `${ROUTE_PREFIX}/api/chat` && req.method === 'POST') {
  const body = await readJson(req)            // 限制 256KB
  sendJson(res, 200, await chatTurn(ctx, body))
  return
}
```

```js
// src/chat.js：契约照抄 media-desk（先非流式跑通，P2-1 再改 SSE）
export async function chatTurn(ctx, body) {
  const message = String(body.message || '').trim()
  if (!message) throw Object.assign(new Error('消息为空'), { status: 400 })
  const llm = ctx.get('llm')
  if (!llm) throw Object.assign(new Error('当前没有可用模型，先在设置里连一个'), { status: 503 })
  const sel = ctx.get('agentDefaultModel')?.currentSelection()
  const call = await llm.prepareCall({ provider: sel.provider, model: sel.model, maxTokens: 1200 },
    AbortSignal.timeout(60_000), (controls) => controls)
  let text = ''
  for await (const chunk of call.stream({
    ...call.config,
    system: '你是飞书项目看板助手。只能读，不要编造 id。输出 JSON：{"reply":string,"actions":[{"type":"open|nav|refresh","id"?:string,"view"?:string}]}',
    messages: [{ role: 'user', content: [{ type: 'text', text: `${snapshotBrief(body.context)}\n用户：${message}` }], source: { kind: 'dsh-meegle-board' } }],
    sessionId: PLUGIN_SESSION_ID,
  })) if (chunk.type === 'text-delta') text += chunk.text
  const plan = safeJson(text) ?? { reply: text.slice(0, 1200), actions: [] }
  return { reply: plan.reply, actions: plan.actions ?? [] }
}
```
要点：`light` 档 + `AbortSignal.timeout` 必须给；`extractJson` 失败要退化成普通回答而不是 500；`actions` 白名单只放 `open/nav/refresh`（只读），写操作留到 P2。

**P0-2 对话与会话落盘**
落点：新建 `src/store.js`，路径 `join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'meegle-board')/state.json`。
- 写入：`tmp + rename`，`mode:0o600`；读取前比 `mtimeMs`（多进程安全）。
- 结构：`{ chat: [{id, at, role, text, actions, error?}], undo: [{label, before, after}] }`，`chat` 只留最近 200 条。
- 客户端 `useChat` 的 `historyRef` 改成从宿主 `state.chat` 派生，刷新页面不丢对话。

**P0-3 令牌收口（一处改，全站生效）**
落点：`client.js` 的 `.mb-root` 变量块，补齐为与 media-desk 同构的 21 个变量 + 字体栈：

```css
.mb-root{
  --ink:var(--dsw-alias-label-primary); --ink2:var(--dsw-alias-label-secondary);
  --ink3:var(--dsw-alias-label-tertiary); --ink4:var(--dsw-alias-label-caption);
  --on-primary:var(--dsw-alias-label-primary-inverted);
  --primary:var(--dsw-alias-button-primary-fill); --primary-hover:var(--dsw-alias-button-primary-hover);
  --line:var(--dsw-alias-border-l2); --line-strong:var(--dsw-alias-border-l4);
  --hover:var(--dsw-alias-interactive-bg-hover); --active:var(--dsw-alias-interactive-bg-active);
  --bg:var(--dsw-alias-bg-base); --card:var(--dsw-alias-bg-layer-2);
  --glass:color-mix(in srgb, var(--dsw-alias-bg-layer-2) 72%, transparent);
  --ease:cubic-bezier(.2,.8,.2,1);
  --r-xs:var(--dsw-radius-xs,4px); --r-sm:var(--dsw-radius-sm,8px);
  --r-md:var(--dsw-radius-md,12px); --r-lg:var(--dsw-radius-lg,16px);
  --r-xl:var(--dsw-radius-xl,20px); --r-panel:var(--dsw-radius-panel,28px);
  font-family:var(--dsw-font-family);
}
```
随后全文件替换：`border-radius:9px→var(--r-md)`、`10px→var(--r-sm)`、`14px→var(--r-md)`、`16px→var(--r-lg)`，`box-shadow:0 1px 2px rgba(...)→var(--dsw-elevation-soft)`（hover 用 `0 10px 24px -8px rgb(0 0 0 / .18)`）。

**P0-4 三态显式化（思考 / 失败 / 模型不可用）**
- 思考：消息列表尾插一行 `<span class="mb-shimmer">处理中……</span>`，规则照抄 `.md-shimmer`（`linear-gradient(100deg, var(--ink3) 30%, var(--ink) 50%, var(--ink3) 70%)`、`background-size:220%`、`1.6s linear infinite`、`background-clip:text`）。
- 失败：气泡内 `color:var(--danger)` 的错误行 + 一个「重试」chips，不要只把错误当正文。
- 模型不可用：输入坞上方黄条（`background:color-mix(in srgb,#d39a2c 12%,transparent)`、`--r-md`、12.5/18），文案「模型暂时用不了，先把要做的记下来」。
- 现状草稿里 `prefers-reduced-motion` 的 `.md-item` 是笔误，改回 `.mb-item`。

### P1（观感分水岭）

**P1-1 页头改悬浮玻璃条**：`.mb-top{position:absolute;z-index:30;padding:14px 22px;pointer-events:none}` + `.mb-top>*{pointer-events:auto}`，`.mb-scroll{padding:68px 22px 132px}`；标题 20px/600 用 `--serif`，副标题 11.5px/`--ink3`。计时 chip 用 `--glass` + `blur(18px)` + `.5px var(--line-strong)`。

**P1-2 指标条降噪**：删掉 `.mb-stat::after` 的 3px 色条，改成「数值 28px `--serif` 600 / 标签 11.5px `--ink3`」，超标时只给数值染 `--danger`；`grid-template-columns:repeat(4,minmax(0,1fr));gap:10px`。

**P1-3 卡片层次**：`.mb-item{border-radius:var(--r-lg);padding:10px 12px;box-shadow:var(--dsw-elevation-soft)}`；hover 仅在 `@media (hover:hover) and (pointer:fine)` 下 `translateY(-2px)`；标题 13/500 两行截断，元信息 11px `--ink3`，停滞天数 `margin-left:auto` + `tabular-nums`；优先级 pill 用 10/600 + `border:1px solid currentColor` + `--r-xs`。

**P1-4 三级空态**：
- 列内：`padding:18px 8px`，12px `--ink3` 主句 + 11px `--ink4` 引导句（如「没有待办，去需求里挑一条」）。
- 整页：`padding:56px 20px`，17px `--ink2` 标题 + 13px 说明。
- 部分失败：`.mb-err` 只在出错列的列内显示一行 11.5px 提示，不再在顶部堆长句。

**P1-5 加载骨架**：`.mb-skel{height:10px;border-radius:999px;background:linear-gradient(100deg,var(--hover) 30%,var(--active) 50%,var(--hover) 70%);background-size:220% 100%;animation:mb-sh 1.6s linear infinite}`，每列渲染 5 行、`nth-child(3n){width:72%}`、`nth-child(5n){width:88%}`；列容器给 `min-height` 防止塌陷跳版。

**P1-6 动效与降级**：入场 `.mb-scroll{animation:mb-rise .45s var(--ease) both}`、卡片 `animation-delay:calc(var(--i) * 60ms)`；状态色 `.15s`、位移 `.25s–.4s`；`@media (prefers-reduced-motion:reduce){.mb-root *{animation-duration:.01ms!important;transition-duration:.01ms!important}}`。

**P1-7 输入坞对齐 media-desk 规格**：`.mb-dock{position:absolute;left:50%;bottom:18px;transform:translateX(-50%);width:min(720px,calc(100% - 32px));padding:7px;border-radius:24px;background:var(--glass);backdrop-filter:blur(28px) saturate(160%);box-shadow:0 12px 32px rgb(0 0 0 / .14)}`；textarea `max-height:112px` 自动长高；发送键 32px 圆形；`:focus-within` 换更深的柔光并 `translateY(-1px)`。

**P1-8 toast + 撤销入口**：底部 `bottom:76px` 居中、`--r-lg`、primary 底色、`animation:mb-toast .5s cubic-bezier(.2,1.3,.4,1) both`（新增 `@keyframes mb-toast{from{opacity:0;transform:translate(-50%,14px) scale(.96)}}`）、3.2s（长文本 6s）自动消失；带「撤销」时延长到 6s。配 `⌘/Ctrl+Z` 全局撤销，输入区内不拦截。

### P2（打磨与体验上限）

**P2-1 真正流式**：宿主 `/api/chat` 改 `text/event-stream`，把 `callModel` 的 `onText` 逐块 `res.write('data: ' + JSON.stringify({delta}) + '\n\n')`；客户端 `ReadableStream` 读、逐字追加到最后一条 assistant 气泡；保留非流式回退（读不到 body 时按整段处理）。附带「停止生成」按钮（`AbortController`）。

**P2-2 窄屏密度切换**：用 `ResizeObserver` 量根宽，`<1020` 加 `is-narrow`（隐藏卡片 id 与状态列），`<780` 加 `is-compact`（输入坞收成 44px 圆形按钮，点击展开浮层）；不要再用媒体查询整体改栅格。

**P2-3 衬线与数字排版**：页标题/指标数值用 `--serif`；所有计数、天数、时间加 `font-variant-numeric:tabular-nums`；标题负字距 `-.015em`。

**P2-4 无障碍补齐**：对话区 `aria-live="polite"`；骨架 `aria-hidden`；图标按钮全部 `aria-label`；`:focus-visible{outline:2px solid color-mix(in srgb,var(--accent) 55%,transparent);outline-offset:2px}`；加载完成用 `role=status` 报「已更新 N 条」。

**P2-5 空态引导可点击**：整页空态给 2–3 个可点 chip（「刷新」「只看 P0/P1」「打开飞书项目」），点击即执行，别只放一句话。

**P2-6 文档纠偏**：`README.md` 的 `inject` 与鉴权描述与 `index.js` 不一致（现为 `inject:['webServer']` + 路由 `auth:'required'`），要么改文档要么改代码，二选一并同步 `docs/DETAIL.md` 的「安全说明」。

---

## 附：可复算的抽取命令

```bash
# 1) 抽出内嵌 CSS（模板字符串边界，处理反斜杠转义；该文件实际 0 个 ${} 插值）
node -e "const fs=require('fs');const s=fs.readFileSync('dist/client.js','utf8');
const start=s.indexOf('var Xn=\`')+8;let i=start,out='';while(i<s.length){const c=s[i];
if(c==='\\\\'){out+=c+s[i+1];i+=2;continue}if(c==='\`')break;out+=c;i++}
const css=out.replace(/\\\\n/g,'\n').replace(/\\\\u([0-9A-Fa-f]{4})/g,(_,h)=>String.fromCharCode(parseInt(h,16)));
fs.writeFileSync('md.css',css);console.log(css.length)"

# 2) 统计令牌 / 类名 / 阶梯
node -e "const css=require('fs').readFileSync('md.css','utf8');
console.log('rules',[...css.matchAll(/[^{}]+\{[^{}]*\}/g)].length);
console.log('classes',new Set([...css.matchAll(/\.(md-[\w-]+)/g)].map(m=>m[1])).size);
console.log('font-size',[...new Set([...css.matchAll(/font-size:([^;]+)/g)].map(m=>m[1]))].join(' '))"

# 3) 断点在 JS 里，不在媒体查询
#   d<1020 -> is-narrow ; d<780 -> is-compact ; 画布 w<760/.66  w<1040/.8  w<1400/.92
```
