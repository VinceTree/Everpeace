# 当前交接

## Dependabot PR #68–#72（2026-12-25）

基于 `main` 的 `14be3be` 保留五个原始 PR 提交，整合 @types/react 19.3.4、OpenAI SDK 7.77.0、@napi-rs/keyring 2.1.3、Oxlint 1.98.0 与 @openai/codex 0.178.0。#68–#71 的 Windows 日志都在 expanded 首项准备阶段失败。本地复现根锁与冻结锁不一致，同步两份评测锁后，三份锁逐字节相同，9 项离线评测均完成基线、缺陷与参考修复验证，模型请求为零。按 Ink 声明范围将 es-toolkit 锁定到 1.53.1，修复 [GHSA-mc5p-3gj7-h877](https://github.com/advisories/GHSA-mc5p-3gj7-h877)，npm 复审零告警。

#72 的两个平台都在工作流身份校验失败。复核上游 `1009efd55b938f3e7c7e04d2ca19e4e54b2d389d` 的 CLI、MXC 策略、Linux 启动与 Node launcher 后，同步 Linux AppArmor 准入和 Windows 原生验收收据。冻结安装、安装补丁、工作流、类型与 lint 检查通过。Windows 原生保护目录和进程树取消回归通过，LSP 直连探针返回 `socket_timeout`，用旧后端 0.175.0 在原工作树也复现。超时仍拒绝启动 LSP，不能算作明确的网络隔离证据。托管 CI 不覆盖该原生用例。完整检查结果以整合提交的 GitHub Actions 和独立工作树 `.cache/pr/` 日志为准。

## 剩余未提交改动整合（2026-12-19）

在基于 `origin/main`（`8b11ea7`）的独立工作树 `codex/integrate-remaining-20261219` 先以 `07ec9bf` 合并交付分支 `17f153a`，再把主工作树中未提交的真实改动拆分为以下提交：

- `28ad8dc`：新增 `src/memory/reader.ts`、Memory reader／wide 入口及契约回归，补充 `benchmark:memory-reader` 与 `benchmark:memory-wide` 脚本。
- `27f09cd`：加入跨数据集 Memory suite 脚本、协议文档与公开报告。
- `4e2bc1e`：二进制附件正文落到 Session 附属文件，在支持文件输入的 Responses 请求边界转换 `input_file`，写读校验与 harness 输入贯通。
- `da5d68c`：交互结果必须来自绑定的事件连接；同步协议回归。
- `1099f1f`：放宽 Windows stdio recovery 夹具的 watchdog／等待／测试期限（45 s／40 s／75 s）。
- `42ae736`：合并两线的文档事实与 Memory、二进制附件、插件、权限说明。

本地串行门禁：`pnpm typecheck` 与 `pnpm lint` 通过。完整 `pnpm test` 共 1563 项，1559 通过、1 失败、3 既有跳过；唯一失败是宿主机 Windows MXC 下 `native LSP profile denies writes, state reads and direct networking` 的 `socket_timeout`，与前述依赖修复记录的本机环境问题一致。`pnpm build`、`pnpm docs:verify`（183 个文件）、`pnpm ui:verify`（1035 项）与 `git diff --check` 通过。定向 105 项回归（Memory 基准、附件、网页桥、工作台、MCP stdio 恢复）全部通过；`node --import tsx --test scripts/benchmark/memory-suite.test.mjs` 5 项通过，Bash 语法检查通过；Python 数据测试因宿主机缺少 `nltk` 为 5 通过、1 导入错误。未调用真实模型。

## Dependabot PR #61–#65（2026-12-19）

在基于远端 `main` 的独立工作树 `codex/dependency-pr-repair-20261218` 整合五项开放更新：#61 `@openai/codex@0.175.0`、#62 `sharp@0.35.6`（libvips 平台包到 `1.3.5`）、#63 `undici@8.14.1`、#64 `fflate@0.8.4`、#65 `domutils@4.1.2`，并保留五个原 PR 提交。根锁、expanded fixture 冻结锁和真实评测锁逐字节一致。

已核对 `@openai/codex@0.175.0` 对应上游提交 `e238de1bcd1053af0d24da373a37391f5dd4df63` 的 CLI、MXC 策略和 Linux 启动变更，同步 Linux AppArmor 准入、Windows 原生验收收据身份和沙箱文档。复审 Sharp 平台包许可例外并更新到实测版本。当前 npm 审计的中危公告在依赖声明范围内通过 override 更新 `hono@4.13.27`、`@hono/node-server@2.1.13` 和 `css-what@8.1.0`，最终审计为零公告。

Windows 冻结安装、`typecheck`、`lint`、`build`、工作流校验、安装补丁检查、本地化、文档及安全扫描通过，9 项 expanded 离线评测均通过基线、缺陷与参考修复三阶段且模型请求为零。完整测试 1530 通过、3 跳过；一项原生 LSP 直连探针因当前宿主机的 MXC 网络拒绝超时而非 `EACCES` 失败，已在旧固定后端 `@openai/codex@0.172.0` 的独立工作树复现同一环境问题。证据保存在该工作树的 `.cache/pr-repair-20261218/`。

## Dependabot PR #54–#59（2026-12-06）

在基于远端 `main` 的独立工作树 `codex/dependency-pr-repair-20261206` 整合六项开放更新。#54–#57 的原 PR 在 Windows 测试步骤失败，分别核对四个 PR 均未同步 expanded fixture 和真实评测的冻结锁。整合后的三份锁逐字节一致。#59 将五个工作流中的八处 `actions/setup-node` 更新到 v7.2.0 的固定 SHA。原 PR 两个平台的验证均通过，安全扫描失败。当前 npm 审计复现了 `cross-spawn` 和 `ws` 的严重及高危公告，在上游依赖声明的范围内更新到 `7.1.1` 和 `8.23.1`，复审剩余 1 条低危和 6 条中危公告。

#58 的原 PR 在 Windows 和 Linux 的工作流身份检查失败。已核对 `@openai/codex@0.172.0` 对应上游提交 `3d86e43b075adeba2193ec5c22ac92f55afd82e6` 的 CLI、Linux 启动及 Windows MXC 策略变更，同步 Linux AppArmor 准入和 Windows 收据中的固定身份。Windows 冻结安装后已确认 CLI 和平台包均为本次候选版本。

Windows 串行通过 `typecheck → lint → test → build`，共 1533 项测试，1530 通过、3 跳过、0 失败。原生测试验证了工作区状态目录保护、取消后的子进程清理，以及 LSP 写入、状态读取和直连限制。工作流校验、依赖补丁检查、本地化、文档及安全扫描通过。9 项 expanded 离线评测均通过基线、缺陷与参考修复三阶段，其中 node-pty 使用已缓存且重新核对提交的上游检出，模型请求为零。本地证据保存在独立工作树的 `.cache/pr-repair-20261206/`。

整合提交的 Windows、Linux、安全与 Required checks 均已通过。补跑专用 Windows 原生检查时，两项真实 MCP stdio 回归偶发无法确认退出。复现中正常退出凭据有时晚于原先 100 ms 的强制终止计时。Windows 沙箱 MCP 现在在 EOF 后最多等待 500 ms 再强制终止，仍以进程树退出凭据判定清理。10 项定向检查以及两项原生用例连续 10 轮通过。后续完整检查绑定 [整合 PR #60](https://github.com/VinceTree/Everpeace/pull/60) 的当前提交，本地复跑记录见同一证据目录的 `mcp-final-*.log` 与 `native-mcp-after.log`。

## 依赖 PR 验证修复（2026-11-24）

整合 Dependabot #47–#51 的原提交，覆盖 fast-check、OpenAI SDK、Codex 原生后端、Marked 和 Oxlint。根锁文件与两份冻结评测锁保持逐字节一致，Windows 冻结安装、类型检查和 lint 已通过。

复核固定的上游提交 ccf9be8cc458bd6b8336fe84d68d8893f2691a5e。CLI 通过共享 sandbox manager 实施权限，Node launcher 继续转发终止信号。Linux CI 准入和 Windows 验收收据绑定已复核身份。Windows 实装 CLI 与 12 项沙箱边界测试通过，覆盖工作区写入、受保护文件、禁止直连和终止子进程。

整合候选的 Windows、Linux 与安全检查由 GitHub Actions 记录。主分支合并保留五个原 PR 的提交。Release 保持手动触发。
## Windows 工作区选择器（2026-11-24）

旧版的 Windows 通用文件夹对话框可能停在 Chrome 后面，且它的文件夹模式隐藏普通文件。当前 Windows 入口打开 Everpeace 自己的本机窗口，置顶显示常用位置、磁盘、路径导航、当前目录搜索与文件详情。用户确认后只向宿主返回工作区目录，原有目录身份与选目录回执照常复核。

Playwright 从欢迎区和侧栏触发了真实 Windows 窗口，桌面自动化检查置顶、常用位置、本机文件和目录、搜索、取消以及确认后加载相应会话。复测时先取消，再打开并选择隔离测试目录。截图与回归日志保存在 `.cache/harness-delivery-gates/folder-picker/`。

欢迎区原版会话组件的默认鲸鱼图标及标题改为 Everpeace 品牌，默认 Preview 徽章已移除。回归覆盖聚合插件包和独立会话插件两种资源路径。真实浏览器复核截图保存在同目录的 updated-welcome.png。

目录选择与欢迎页合并后的代码通过类型检查、lint、构建、文档和 1035 项双语键校验。全量测试 1536 项中 1532 通过、3 跳过、1 项运行到 60 秒超时。超时测试单独复查通过，工作区文件订阅和欢迎页品牌回归均在全量中通过。日志见 .cache/harness-delivery-gates/folder-picker/combined-ui/。源代码预览已在本机重新打开。

## 工作台品牌、目录和权限（2026-11-24）

网页使用 Everpeace 终端品牌的青色星标和金边，并同步浏览器标签及应用图标。首次打开使用空白工作区清单，系统选择器确认后才登记目录及加载对应会话。用户明确选择的目录及顺序按本机配置恢复，启动命令所在目录不参与该清单。随包界面使用相同的目录选择准入。

原版访问模式包含 Ask 与工作区允许的完全权限。完全权限在风险弹窗确认后使用当前会话的权限回执生效，进程重启后回到已保存的普通档位。项目限制、命令规则以及 MCP 启动信任继续由宿主执行。已获信任的 MCP 服务在准备工具时自动启动，等待授权的服务从普通网页任务中跳过。

Playwright 核对了空白首次启动、Everpeace 图标加载、完全权限确认、切回 Ask 以及含未获信任服务配置时的离线回复。Windows 原生目录选择器确认隔离工作区后，浏览器加载了该目录已有的终端会话。构建版使用真实本机模型注册，RPC 核对 OpenCode Go 默认模型并拒绝用未选择的源码目录创建会话。协议回归核对目录回执、完全权限和生产命令 profile。真实模型推理未调用。

最终 Windows `typecheck → lint → test → build` 通过，1535 项测试中 1532 通过、3 项跳过。179 个文档文件路径与链接、1011 项双语键和 diff 检查通过。门禁记录见当前工作树的 `.cache/harness-delivery-gates/current-goal/final/`。

## DeepSeek Harness 网页工作台（2026-11-24）

`everpeace web` 在本机启动网页工作台。准备固定 npm 包的浏览器资源后，页面使用 DeepSeek Harness 编码工作台，构建会携带其资源和 MIT 许可。浏览器用同源 RPC 和 SSE 连接 Everpeace。生产 `SessionStore`、模型注册、权限、沙箱、编码验证和任务 runner 管理实际工作。完整接入范围和准备方法见 [网页工作台](architecture/STATE_AND_UI.md#本地网页工作台) 及 [README](../README.zh-CN.md#网页工作台)。

网页启动时优先选择已注册的 OpenCode Go `deepseek-v4.1-flash` 作为新会话默认模型。显式 `--model` 优先，已有会话按保存的模型恢复。`runInteractiveTask` 从系统密钥环解析凭据并建立 Go Responses runtime。交付分支要求审批答复来自收到请求的活跃 SSE 连接。

已接入多工作区、会话切换和回复分支、模型目录、流式回复、工具与审批、队列和插话、Plan、Goal、Skill、后台任务、Windows 桌面打开、图片及自动化任务。Team 成员任务投影和插件 profile 已接入。二进制附件以引用和元数据占位保存，供应商文件输入仍待验证。插件加载与第三方安装、Team 成员完整历史、macOS 和 Linux 目录选择的实机验收仍待完成。

原工作树曾通过 Playwright 和离线供应商验收上述界面，生产 SDK 回归在替换的传输层核对 Go Responses 请求。交付分支基于远程主分支，独立运行门禁。真实模型推理未在本次交付调用。

交付分支在 Windows 上串行通过 `typecheck → lint → test → build`。共 1533 项测试，1530 通过、3 跳过。179 个文档文件的路径与链接、1011 项双语键、安全扫描及 diff 检查通过。构建版冒烟验证了原版页面、同源鉴权和 OpenCode Go `deepseek-v4.1-flash` 的默认注册项。验证日志在交付工作树的 `.cache/harness-delivery-gates/`。

PR 的 Windows CI 使用可通过目录联接访问的临时目录。网页测试夹具现在先解析其真实路径，和正式 CLI 一样使用规范工作区保存及查找会话。本机以目录联接复现原失败，修正后在相同环境通过 23 项网页协议及工作台回归。

## 依赖 PR 验证修复（2026-11-15）

整合 Dependabot #41–#45 的原提交，覆盖 Marked、Undici、OpenAI SDK、Codex 原生后端和 Oxlint。原 #41／#42／#43／#45 的 Windows expanded fixture 在准备阶段发现冻结锁与根锁不一致，#44 的 Windows 和 Linux 都被原生后端身份检查拒绝。合并 OpenAI 与 Undici 的 peer 解析后，同步两份冻结评测锁。九项 expanded proof 均通过正常基线、植入缺陷、参考修复三阶段，模型请求为零。

核对 Codex 固定上游提交 `ce21072c90d32c40af7a55b60b2fb35c84a43a6a` 的沙箱入口、Windows MXC 配置和 Node launcher，三份源码与旧固定版本逐字节一致。更新 Linux AppArmor 准入身份与 Windows native receipt，实际 Windows 运行时参数下的 MXC 启动通过。冻结安装、安装补丁、工作流结构、文档链接校验通过，依赖审计为零高危／严重项，另有八项低危／中危公告。

独立检出用于验证和交付，原工作区的 Memory 等未提交改动保留。串行门禁日志、原 PR 失败日志和合并收据在 `.cache/pr-repair-20261115/`。整合 PR 按最终 head 核对 Windows full、Linux portable、安全扫描与 Required checks，再通过 GitHub merge commit 将五个源提交一起纳入 main。提交使用 `[skip publish]`，Release workflow 仍为独立手动入口。

## OpenCode Go 默认路由修正（2026-11-24）

网页工作台启动时若未传 `--model`，现在会先从可用注册项中查找 OpenCode Go 的 `deepseek-v4.1-flash`，并把该注册 ID 传给新会话默认模型。显式 `--model` 仍优先，已有 Session 仍使用保存的模型。源码 `pnpm dev web --no-open` 已启动并通过同源 Harness RPC 查询到 `OpenCode Go / deepseek-v4.1-flash` 默认项，`pnpm typecheck` 通过。模型请求仍由 `runInteractiveTask` 解析系统密钥环后创建生产 Responses runtime，网页不会直接访问模型端点。

本轮继续补齐了原版协议。Team Session reference 现在保存成员角色、目标、验收条件、依赖、写入范围、成员 Session、摘要和验证信息，`session/projections` 的共享任务板投影会在 Team 事件落盘后刷新。插件管理不再返回空安全目录，新增工作区绑定的本地 profile、随 Harness 资源携带的 UI 插件清单、启停、重启后应用、内置 bundle 保护和显式 HTTPS 市场索引入口。插件启停 RPC 已用源码工作台验证。二进制附件正文现在保存于 Session 附属文件，在支持文件输入的 Responses 路由请求边界转换为 `input_file`，JSONL 只保留引用。远程第三方插件安装仍保持明确拒绝，避免把未经用户配置的包管理和网络安装伪装成已完成。

本轮最新门禁串行通过 `typecheck → lint → test → build`，测试 1559 项中 1556 通过、3 个既有 skip、0 fail，`docs:verify` 和 `ui:verify` 也通过。源码工作台已重启，`session/modelCatalog` 返回 OpenCode Go `deepseek-v4.1-flash`，插件 inventory 返回 14 个已携带 UI 插件并标记可管理。未发送真实付费推理请求。

## DeepSeek Harness 原版浏览器接入（2026-11-24）

原版图片附件已接到 Everpeace。Playwright 使用原版「+ → 文件」选择 PNG，核对消息内图片、离线回复、刷新后重新打开图片。协议回归覆盖图片回执和预览的会话边界、错误格式、排队、插话、日志只写引用、分支读回和切换文本模型。生产 SDK 回归拦截真实请求构造，核对 `deepseek-v4.1-flash`、`/responses`、`x-opencode-session` 和已规范化的 `input_image`。Go 公开目录包含该模型和图片格式，浏览器真实推理仍待验收。

原版「在应用中打开」已接入主机桌面适配器。协议回归覆盖应用目录、随机图标路径、工作区 Explorer 打开、关联程序查询、reveal、跨工作区拒绝、符号链接拒绝、启动器文件拒绝和工作区替换后的失效。Playwright 在原版文件面板中点击「用 文件资源管理器 打开」，浏览器侧收到成功结果，Windows Explorer 交给已运行的桌面进程处理。构建包含打包后的原生适配器，源码 fixture 能发现本机 Explorer 和 VS Code。

原版 Team 模式开关已映射到生产 `TeamRuntime` 选项，Session projection 显示 `agentTeam.enabled`，并通过生产 team ledger 进入下一次编码任务。当前 Team 任务面板和成员消息的完整历史投影仍待继续核对。插件市场和安装管理在未配置远程市场时返回空安全目录，完整插件安装、运行和持久化仍待接入。

自动化任务已不再是空目录。协议回归验证 `after` 任务创建、编辑、手动运行、Session 投递、结束任务清理和无效跨 Session 目标拒绝。二进制文件回归验证非 UTF-8 上传获得 `application/octet-stream` 引用、进入 WebInbox 和历史元数据，原始字节不进入 JSONL 或模型 context。自动化任务仍只在工作台进程运行期间触发，二进制引用暂不作为模型 `input_file` 发送。

本阶段的浏览器证据和门禁日志在 `.cache/deepseek-stock-client/image-attachments/`、`.cache/deepseek-stock-client/desktop-open-in-app/` 以及 `.cache/deepseek-stock-client/automation-binary/`，最终门禁在 `automation-binary/final-gates-5/`。串行 `typecheck → lint → test → build` 全部通过，1557 项中 1554 通过、3 项既有跳过。Playwright 在最新构建版打开自动化任务面板并进入手动创建页，模型菜单仍为 OpenCode Go `deepseek-v4.1-flash`。183 条文档路径与链接、1011 项双语键及 diff 检查通过。固定依赖锁的离线检查通过，expanded evaluator 的九项基线、预置缺陷和参考修复全部通过，真实模型请求为零。

原版侧栏已接入多工作区和本机目录选择。Windows 原生目录对话框通过 UI Automation 选择中文路径，Playwright 验证侧栏新增、单独文件树和 Markdown 预览、同时等待两个工作区审批、移除登记后任务继续，以及再次添加后恢复原有对话。取消选择保留当前页面，浏览器刷新会终止未结算的选择器进程。注册更新使用新工作区 ID，会话继续使用原 ID。协议回归覆盖跨连接拒绝、替换目录拒绝、按会话定根、重排恢复和保留未分组会话。浏览器任务使用离线供应商。查看门禁及浏览器证据的目录为 `.cache/deepseek-stock-client/multi-workspace-final/native-reregister/`。

多工作区最终版本的串行 `typecheck → lint → test → build` 全部通过，1552 项中 1549 通过、3 项既有跳过。构建中包含原版目录选择插件，最新构建的 Everpeace 工作区已在本机打开，核对侧栏「添加工作区」和 OpenCode Go 的 `deepseek-v4.1-flash` 默认选择。文件夹选择和任务验收走 Windows 本机与离线供应商，macOS 和 Linux 的目录选择尚未实机验收。

构建会携带已准备的原版浏览器资源和上游许可。串行 `typecheck → lint → test → build` 全部通过，1551 项中 1548 通过、3 项既有跳过。独立目录中的构建版 CLI 无源码资源缓存，仍能提供原版入口、WebP 资源及 OpenCode Go 模型目录。npm 打包清单预检包含 195 个原版文件。最新构建已在 Playwright 打开的 Everpeace 工作区核对默认选中的 OpenCode Go `deepseek-v4.1-flash`。原版启动仍会探测未接入的打开应用接口。门禁和验收见 `.cache/deepseek-stock-client/bundled-final/`。

原版工作台已按 Session 路由任务、审批、取消和流式时间轴。同一目录的不同 Session 可并行运行。Playwright 验证在一个会话等待审批时启动并批准另一个，切回及刷新仍恢复前者的审批。另验证两个会话同时显示进行中及停止按钮针对当前会话。协议回归验证跨连接答复拒绝、取消另一会话时继续流式输出、保留被停止会话的队列，以及独立的模型和持久化时间轴。

并行会话版本的串行 `typecheck → lint → test → build` 全部通过，1551 项中 1548 项通过、3 项既有跳过。门禁日志见 `.cache/deepseek-stock-client/parallel-final/`。在构建版的模型菜单和 `session/modelCatalog` 中核对了 OpenCode Go 的 `deepseek-v4.1-flash`。

在原版输入框发出离线验收消息，走 Everpeace 的生产 Agent 和 Go 供应商适配器，在测试传输层核对 `/responses` 路由、模型 ID、会话 ID、宿主 User-Agent 及流式请求。浏览器收到回复并在刷新后恢复对话，Session 写入测试用量。另用本机已注册的凭据核对真实 Go 模型目录和鉴权用量接口，两者返回 HTTP 200。网页真实推理仍待验收。

原版会话面板的后台任务列表、实时输出及停止按钮已接到 Everpeace 生产任务管理器。Playwright 用离线供应商驱动实际 Windows 沙箱命令，验证批准、实时输出、两次点击停止和刷新恢复已取消状态。协议回归验证跨会话拒绝、按字节恢复、分片及多行敏感信息脱敏、清理后终态及输出留存上限。

后台任务版本通过串行 `typecheck → lint → test → build`，1550 项中 1547 通过、3 项既有跳过。门禁日志见 `.cache/deepseek-stock-client/jobs-final/`。文档路径及链接、995 项双语键和 diff 检查通过。最新构建已在本机打开，核对原版客户端及 OpenCode Go 的 `deepseek-v4.1-flash`，本轮浏览器模型交互使用离线模型。

原版输入框的 Skill 目录已接到 Everpeace 的 SkillCatalog。网页保留 `/skill-name` 文本，在模型采样前解析和加载，适用于排队和插话。Playwright 验证从原版菜单选择用户 Skill、发送、收到离线回复、点击已发消息里的 Skill 名称打开 `SKILL.md` 及刷新恢复。协议回归验证作用域、冲突处理、排队后新增重名、插话激活、时间轴回放，以及对工作区外的精确文档读取和脱敏约束。

Skill 版本的串行 `typecheck → lint → test → build` 通过，1548 项中 1545 通过、3 项既有跳过。门禁日志见 `.cache/deepseek-stock-client/skills-final/`。文档路径、双语键和 diff 检查通过。已打开最新构建，核对本机真实 Skill 目录和 OpenCode Go 的 `deepseek-v4.1-flash` 模型选择。本阶段推理走离线供应商。

本机 `web` 现在会从 CLI 所属目录加载已准备的原版浏览器资源。`--harness-client` 可改用其他目录。曾打开旧会话时，宿主可能沿用旧会话模型创建新会话。现在 `--model` 在本次启动内保持为新会话的默认模型，各旧会话保留自己的选择。已用源码 CLI 省略资源参数启动，在浏览器及宿主 RPC 验证原版工作台和 OpenCode Go 的 `deepseek-v4.1-flash`。复用系统密钥环访问 Go 模型目录和需要鉴权的用量端点均成功。本阶段未发出推理请求。

本机已有的三次发送记录都在模型采样前以 `mcp_start` 需要宿主交互停止。网页现在用原版问答卡询问是否继续当前任务。选继续后使用模型和当前可用的工具，待信任服务仍由 MCP runtime 拒绝启动与派发。

Playwright 在原版浏览器验证了 MCP 问答卡和继续后的离线流式回复。定向回归验证停在首次模型请求前、选择停止、重新发送后继续、未启动被拦截的服务，以及 headless 原有启动信任门槛。串行 `typecheck → lint → test → build` 通过，1547 项中 1544 通过、3 项既有跳过。门禁日志见 `.cache/deepseek-stock-client/mcp-connection/`。构建版 CLI 冒烟确认默认加载原版和选择 OpenCode Go。183 个文档路径及链接、993 项双语键与 diff 检查通过。

用户要求按 DeepSeek Harness 编码工作台的界面和功能逐项接入。已组装 MIT 上游浏览器壳及 81 个插件，固定 npm 发布包 `0.2.3-alpha.2`。预览入口 `everpeace web --harness-client .cache/deepseek-stock-client/public`。资源准备命令见 [README](../README.zh-CN.md#网页工作台)。Everpeace 是网页宿主，生产 Agent、SessionStore、模型注册、权限和审批仍处理实际任务。浏览器按上游协议使用同源认证的多路 SSE。

Playwright 通过离线供应商验证了工作区和现有会话加载、模型切换、流式回复和 Markdown、工具审批「允许一次」、结构化问答和刷新恢复待回答卡。会话全文搜索、重命名、置顶和取消置顶、归档和恢复、会话菜单分支、主题和字号恢复也经过浏览器验证。文件树、名称搜索、Markdown 和 PNG 预览以及文件变化刷新均用 Windows 原生后端测试。

从某轮回复分支时，RPC 使用当前标签页订阅中的回合锚点定位 SessionStore 的日志前缀。Playwright 在两轮离线对话里从第一轮分支，验证子会话只显示第一轮，原会话仍保留第二轮。回归覆盖未观察的序号、跨连接拒绝、子会话模型上下文、旧日志 CRLF 字节边界和工具附件范围。

原版输入框已接通 `@` 文件与目录、历史会话，以及「+ → 文件」里的 UTF-8 文本上传。Playwright 选中工作区文件和历史会话，上传文本后发送并收到离线回复。已验证刷新恢复附件卡片、从消息里的文件引用打开 Markdown、用 Tab 进入引用目录，以及纯附件发送。RPC 集成回归用发布版请求形状，验证会话摘录和附件正文确实进入模型请求，覆盖同源鉴权、路径范围、回执串用／重放和附件大小。

网页 `/plan`、`/plan <需求>`、`/plan off`、原版审阅卡和 Markdown 计划侧栏已连到生产 runner。Playwright 验证要求修改、刷新接回审阅、同意执行后独立命令审批和历史回看，离线工作区发生实际改动并由宿主结算为 verified。协议回归验证只读工具目录、反馈后重新提交、精确的批准正文、旧 ID 拒绝、权限变更后阻止执行，以及宿主串行执行四项检查。计划正文保留供回看，批准和模式选择是进程内状态。

启动时不传 `--model` 会选注册列表的第一项，本机该项为 DeepSeek 的 `deepseek-flash`。已用 `--model deepseek-v4.1-flash` 打开本机原版预览，RPC 与浏览器模型菜单均确认选中 OpenCode Go。网页复用 Everpeace 的模型注册，访问凭据由系统密钥环提供。本轮没有发出真实模型请求。

最终串行 `typecheck → lint → test → build` 全部通过，1541 项中通过 1538 项，3 项既有跳过。已打开最新构建版 CLI 预览，核对原版页面、计划命令目录和 OpenCode Go 模型选择。183 个文档路径／链接、962 项双语检查及 diff 检查通过。四门禁日志见 `.cache/deepseek-stock-client/plan-final/`。

原版时间轴已接入 Everpeace 持久化回合结算。成功、取消和失败在实时订阅及历史恢复中一致，权限变化、验证债务、运行限额及清理失败使用有界宿主文案。回复分支保留该回合的结算记录。Playwright 在原版中文界面验证了验证未通过、刷新恢复、停止并归档、取消归档后的「已停止」状态及再次刷新。协议测试另外覆盖权限变化、清理期间无完成事件、清理失败后拒绝继续运行与服务重启恢复。

本轮 `typecheck → lint → test → build` 全部通过，1542 项中 1539 通过，3 项既有跳过。文档链接、975 项双语键与 diff 检查通过。门禁日志见 `.cache/deepseek-stock-client/outcome-final/`。已打开最新构建的原版工作台，启动模型为 OpenCode Go 的 `deepseek-v4.1-flash`。浏览器交互验收走生产运行时和离线供应商，未发送真实推理请求。

原版输入框已接到持久会话队列及安全检查点插话。回归覆盖编辑、删除、请求重试去重、正常结算后继续、审批失效、采样结算后插话、清理故障后保留待发输入，以及只把已消费指令复制到分支。Playwright 已验证原版队列、编辑后插话、单轮完成、刷新后回看，以及点击停止时保留待发送消息。浏览器使用离线供应商和 Everpeace 生产任务执行器。

队列版本的串行 `typecheck → lint → test → build` 全部通过，1543 项中 1540 通过，3 项既有跳过。文档链接、双语键和 diff 检查通过。门禁日志见 `.cache/deepseek-stock-client/queue-final/`。最新构建打开了原版工作台，OpenCode Go 的 `deepseek-v4.1-flash` 已选中，真实供应商推理未在本阶段调用。

原版「访问模式」、`/permission` 与通用设置的默认权限已接到 Everpeace。权限选择随 Session 保存，分支继承指定边界处的选择。策略允许时提供只读、询问及工作区写入。回归覆盖默认值仅应用新会话、重复修订拒绝、跨工作区及更高权限拒绝、撤销旧审批、只读／工作区沙箱参数、运行中宿主收紧与重启恢复。Playwright 验证了菜单切换、离线命令审批、默认值应用到新会话、生成时改档位和刷新恢复。

更新既有命令目录断言后，权限版本的串行 `typecheck → lint → test → build` 全部通过，1544 项中 1541 通过，3 项既有跳过。门禁日志见 `.cache/deepseek-stock-client/permission-rerun/`。183 条文档路径及链接、982 项双语键和 diff 检查通过。构建版预览已打开，实际菜单核对了三个权限档位与 OpenCode Go 的 `deepseek-v4.1-flash`。审批和权限收紧验收使用离线供应商和命令执行夹具，本轮未发出真实推理请求。

原版 Goal 栏与 `/goal` 已接到 Everpeace 的目标生命周期。Playwright 验证创建、运行中暂停、编辑、刷新恢复、继续和清除。协议回归验证会话边界、过期操作拒绝、实际编码轮次上限、修改上限、无改动结算及未验证改动不能完成目标。暂停、停止和服务重启后的目标需要显式恢复。创建命令支持原版已接入的文本附件，Goal 栏的编辑操作更新目标文本。

Goal 版本的串行 `typecheck → lint → test → build` 全部通过，1545 项中 1542 通过，3 项既有跳过。47 项 Goal、SessionStore 和浏览器协议定向回归通过。门禁日志见 `.cache/deepseek-stock-client/goal-final/`。文档链接、988 项双语键及 diff 检查通过。最新构建版已在本机打开并选择 OpenCode Go 的 `deepseek-v4.1-flash`。模型交互验收使用离线供应商。

功能对齐仍进行中。团队成员任务投影、插件安装市场和二进制文件的模型读取仍待继续映射和验证。目标编辑命令的附件和 Skill 管理也待接入。开发和安装入口见 [状态与终端契约](architecture/STATE_AND_UI.md#本地网页工作台)。

## DeepSeek Harness 风格网页工作台（2026-11-23）

新增 `everpeace web`，在启动目录打开浏览器工作台。界面使用固定提交的 DeepSeek Harness React 组件、主题和样式，复用生产 Agent、会话、权限、沙箱及编码验证。网页支持会话恢复、切换模型、流式回复、工具详情、问答、批准与拒绝、取消，以及刷新时接回同一个任务。模型凭据由宿主密钥环提供。

实际浏览器用离线模型走通批准、拒绝、取消、工具展开、刷新恢复、模型选择和中英文主题切换。离线集成测试验证了会话共用、重复审批拒绝、权限变化后取消和同源访问。前端依赖已同步两个冻结 evaluator lock，并通过八项离线合成评测的基线、故障和修复证明。此前的付费评测证据继续使用原评测身份。

入口可用 `pnpm dev web` 或构建后的 `node dist/cli/index.js web`。源码出处及接入契约见 [网页工作台](architecture/STATE_AND_UI.md#本地网页工作台)。

最终串行 `typecheck → lint → test → build` 全部通过。共 1535 项测试，1532 通过、3 项既有跳过。构建版 CLI 冒烟验证页面、静态资源、认证事件流及 MIT 许可，打包清单核对包含这些资源。浏览器验收和运行时集成均使用离线模型。

## Memory 事实评测接续（2026-11-24）

用户要求继续既有记忆评测并立即启动。核对旧批次的最终退出收据，`facts-002` 于北京时间 11 月 20 日 23:12 以 `coding_usage_unknown` 退出。编码 38 项结算，37 通过、1 失败，公开问答 0/4500。失败点是 `numeric-policy/off/repetition2/stage2`，记录一次 `coding:transport_failure` 且用量未知。两代已知用量合计 2,917,465 tokens，历史未知请求确数不可推断。`shared-facts-003` 随后因 `blocked_dependency_failed` 退出，新增批次和模型请求均为零。

首个新 S 根 `.cache/memory-longmemeval/facts-003` 的 `typecheck`、`lint` 通过，`test` 在浏览器目录选择场景的审批连接检查失败，1559 项中 1555 通过、3 个既有跳过。定向复查重现同一断言，按首败规则未执行 build 或模型请求。已让原版事件答复要求持有接收该事件的活动连接，更新离线 fixture 按生产协议提交答复。失败门禁及覆盖审计保留原目录。

修正后使用新根 `.cache/memory-longmemeval/facts-004`，沿用 `--fact-memory --data-cache <facts-002> --continue-from <facts-002>`。继承 36 项属于完整已验证链的编码结果，其余 36 项所属的未完成链从初始 fixture 执行。继续使用本机 OpenCode Go `deepseek-v4.1-flash`、原三臂三次及预算配置，系统 keyring 登记可用。普通 resume 和未知用量停止规则沿用。

新队列根 `.cache/memory-suite/shared-facts-004` 绑定 `facts-004` 的新 preflight，复用固定下载缓存并重新生成、审计完整计划。独立 Node 5 项和 Python 6 项检查以及 Bash、启动器语法检查通过。启动器 `.cache/memory-suite/restart-20261124.mjs` 分别记录 S 启动和队列准备、覆盖审计及启动日志。

`facts-004` 的 22 项原版网页协议回归全部通过。正式 preflight 串行通过 `typecheck → lint → test → build`，1559 项中 1556 通过、3 个既有跳过、零失败或取消，编码夹具证明与原生沙箱探针通过。`preflight.json` 和摘要收据冻结源码、构建及运行版本。全题复核 `scope-audit-001.json` 确认 500 个固定题目全部覆盖，每题九项，共 4500 项。

北京时间 13:42，`facts-004` 由本机启动器启动，PID 2404。六项事实烟测全部通过，20 条请求计量完整，已知 5828 tokens。13:46 检查时编码 38/72 通过，包含 36 项继承和 2 项新结果，新结算编码用量 171095 tokens、零失败及未知结算。公开问答仍待编码完成。旧批次失败和未知用量仍在接续来源账本中。

北京时间 13:45，`shared-facts-004` 通过完整覆盖审计并启动，PID 39356。审计确认七个数据设置的 12647 个问答实例全部进入 1636 批计划，共 113823 个回答项。13:46 核对队列存活并处于 `waiting_dependency`，零批次、零模型请求，S 完整成功结算后自动发请求。V2 仍待多模态 reader 与评分流程验证。两边的进程状态以 `status.mjs`、Bash `status` 和各自退出收据为准。

13:48 再核对时，旧故障所在的 `numeric-policy/off/repetition2` 四步链均通过，编码合计 40/72，当前批次已有四项新通过、已知 338244 编码 tokens、零新增失败及 unknown。两个进程均存活。新增本地只读核对入口 `.cache/memory-suite/audit-completion-20261124.mjs`，运行中读取进程与退出状态，收到队列成功退出收据后逐项对照 S 报告和七组批次评分键。已实测运行中分支，终态待实际结算。

14:21 核对 `coding/live-result.json`，72/72 项编码通过并完整计量，36 项继承、36 项新通过、零失败或跳过。新编码消耗 2701117 tokens。S 已开始公开问答，2/4500 项完成评分，事实记忆臂正在建库。该快照仍含两个在途公开请求，后续以逐项账本和最终报告为准。

14:22 `facts-004` 以 `service_error` 退出。公开题 2 项完成评分、2 项失败、4496 项未运行。两次失败均为 `07741c44` 的事实记忆提取，分别是 repetition 1 的历史序号 17 和 repetition 2 的历史序号 15，均记录 `und_err_socket`，请求已关闭，用量未知，零未决。当前阶段已知 2833489 tokens，含祖先已知 5750954 tokens，整条计量不完整。`shared-facts-004` 同分钟以 `blocked_dependency_failed` 退出，跨数据集模型请求仍为零。

14:23 通过现有客户端核对模型目录，HTTP 200，包含固定模型，零推理请求。14:24 的只读接续核对确认 72 项编码可继承、两项失败与两个 unknown 可保留、4496 个未运行项可识别，零未决请求。收据在 `.cache/memory-suite/facts-004-go-models-probe.json` 和 `facts-004-recovery-audit.json`。已向用户询问采用探索性未运行项接续并调整七组依赖，或保留严格口径开展新全量运行。等待选择期间保留原始退出与账本。

断流请求的账本耗时约 19.06 秒和 28.05 秒，均早于提取的 60 秒本地期限。账本落盘时间相差约 0.51 毫秒，支持优先排查共享连接路径，现有记录无法定位代理、链路或上游节点。单独延长提取期限缺少证据。

## Memory 未运行项接续启动（2026-11-27）

用户再次要求继续测试，按已记录的 `continue-unrun` 授权创建 `.cache/memory-longmemeval/facts-005`。它绑定 `facts-004` 的父清单和 preflight，保留 72/72 编码通过结果、2 个已完成公开项、2 个失败公开项及其 2 个 unknown 请求，只运行其余未运行项目。新候选的 `typecheck → lint → test → build` 已通过，测试结果 1556 pass、3 个既有 skip、0 fail。

新跨数据集队列 `.cache/memory-suite/shared-facts-005` 已重新准备并通过完整覆盖审计，1636 批、12647 个问答实例、113823 个回答项。S 接续进程 PID 16364，队列 PID 25900。北京时间 10:54，S 已结算 72 项公开结果，其中 69 completed、3 个失败，自动评分正确 31 项，当前 2 个请求在途，新增阶段已知用量 4059453 tokens。新增失败是题目 `41698283` 的 repetition 3 learned-memory，生产提取返回 `MemoryExtractionError`，未产生新的 unknown。队列仍等待 S 结束，未发送跨数据集模型请求。

## Memory 接续候选与网络重试（2026-11-27）

`facts-005` 随后在 74 项处以 `sample_runtime_error` 停止，最终保留 69 个 completed 和 5 个 failed，所有请求已结算。新增失败包含题目 `16c90bf4` 的 learned-memory 运行时错误，以及题目 `41698283` 的 EvidenceFailure 和 MemoryExtractionError。原始账本与结果全部保留。

`facts-006` 的首次 preflight 遇两项网页测试 `fetch failed`，随后身份摘要因 native 测试重建变化而拒绝。`facts-007`、`facts-008`、`facts-009` 的公共资源准备连续遇到 TLS 连接失败。没有启动模型请求。使用已验证的 `facts-005` 静态数据、评分器和许可证缓存生成 `facts-010`，其单项网页测试失败后同样触发构建摘要变化。上述候选均保留为失败证据。

缓存准备脚本 `.cache/memory-longmemeval/prepare-cached-continue.mjs` 通过父批次的固定文件摘要、管线和配置校验后生成新清单。`facts-011` 已通过完整 preflight，包含 72 项编码保留、74 项公开结果保留，69 个 completed、5 个 failed。其接续进程 PID 28844 已启动，新的跨数据集队列 `.cache/memory-suite/shared-facts-006` 已完成 1636 批覆盖审计并等待该 S 批次结束，队列 PID 19980。北京时间 12:05，S 已结算 101 项公开结果，其中 96 个 completed、5 个 failed，自动评分正确 43 项，当前 2 个请求在途，新增阶段已知用量 1848703 tokens。

`facts-011` 在 103 项时以 `sample_runtime_error` 退出，累计 96 completed、7 failed，所有请求结算。`facts-012` 由缓存接续脚本从该父批次重新冻结，继承 72 项编码、103 项公开结果，完成 preflight 后启动，进程 PID 31228。新的 `shared-facts-007` 已完成覆盖审计并等待 S，队列 PID 920。北京时间 12:51，S 已结算 137 项公开结果，其中 130 completed、7 failed，自动评分正确 58 项，当前 2 个请求在途，新增阶段已知用量 2122438 tokens。

`facts-012` 在 139 项时以 `sample_runtime_error` 停止，累计 130 completed、9 failed，所有请求结算。`facts-013` 继承该结果并通过 preflight，启动后在 146 项再次以相同停点退出，累计 135 completed、11 failed。新增失败包含题目 `4c36ccef` 的 learned-memory EvidenceFailure。`shared-facts-007` 和 `shared-facts-008` 均因依赖失败退出。连续接续候选均保留原始账本和构建收据，未将失败样本重试为成功。

定位发现 `MemoryRequestGate` 会把已设置的 `service_error`、`usage_unknown` 或请求身份错误再次改写成 `storage_failed`，导致独立样本服务暂停升级为整批终止。修复保留既有 EvidenceFailure 停止原因。Memory 批处理、事实管线和服务定向回归共 25 项通过，typecheck 通过。`facts-014` 绑定修复后的源码，72 项编码和 146 项公开结果保留，140 completed、11 failed。新 S 进程 PID 24748 已启动，`shared-facts-009` 队列 PID 26680 已完成覆盖准备并等待依赖。北京时间 15:19，S 已结算 187 项公开结果，其中 175 completed、12 failed，自动评分正确 76 项，当前 2 个请求在途，新增阶段已知用量 2447498 tokens。新增失败是 `a08a253f` 的 MemoryExtractionError，未触发整批停止。

## Memory 跨数据集 Bash 队列与操作交接（2026-11-20，历史）

**交接最新快照（UTC15:00）：** `facts-002` PID1104仍存活，smoke已通过，编码29/72通过（24个继承项+5个本次新结算项），当前为`numeric-policy/on/repetition1/stage2`，本阶段已知341408 tokens、零失败/unknown，公开题0。`shared-facts-003` PID22008仍为`waiting_dependency`，全题覆盖审计已通过，新增队列仍为0批执行、0模型tokens；它会等待`facts-002`完整成功结算后才发请求。以上是运行快照，不代表最终完成成绩或完工时间。

**最终启动核对（UTC14:58）：** 新S `facts-002` 的PID1104存活，六项smoke全部通过（20次请求/5897已知tokens/零unknown），编码27/72通过，其中24继承+本次3通过；当前为numeric-policy/off/repetition1/stage4，公开题尚未开始。本阶段编码已知186826tokens、零失败/unknown，历史父批次计量缺口仍保留。

随后的同轮核对：上述stage4也已passed，当前28/72（24继承+本次完整四步链），本阶段编码已知268052tokens。原先失败的该链本次重新从初始fixture完成，不能据此清除旧失败或断言网络根因已修复。

**新增Bash队列已实际启动**：`shared-facts-003` Node PID22008（Git Bash父PID11504），UTC14:57:50启动，状态`waiting_dependency`，等待`facts-002`完整成功结算；不是新增七组模型任务已经完成或同时请求。`coverage-audit.json`在UTC14:57:49确认12647条问答实例全部且仅一次进入1636批计划，每题三臂三次共113823回答项，输入/标签SHA、历史截止点和有效时间字段均通过。队列当前0已执行/0失败/0新增模型tokens。原`shared-facts-001/002`准备失败与原S的失败全部保留，不作为成功分母。

| 新增数据设置 | 全量问答实例 | 批数 |
| --- | ---: | ---: |
| LongMemEval Oracle | 500 | 500 |
| LoCoMo 发布版QA | 1986 | 84 |
| PersonaMem-v1 32K | 589 | 39 |
| MemoryAgentBench 四分片 | 3671 | 253 |
| PersonaMem-v1 128K | 2727 | 136 |
| PersonaMem-v1 1M | 2674 | 124 |
| LongMemEval-M | 500 | 500 |

以上为不同数据设置的实例数，不宣称底层题目互不重复。V2仍因多模态协议未接入而明确blocked。证据路径：`.cache/memory-suite/shared-facts-003/{manifest.json,coverage-audit.json,state.json,queue.stdout.log,queue.stderr.log,launches/}`；准备器最后的`preparation-state.json`停留在project是历史阶段记录，当前状态以`state.json`为准。队列PID和S PID须每次现查，不能引用本次快照当实时状态。

最终新增脚本定向Node五项/Python六项通过，覆盖负索引、流式边界、未知用量、历史隔离及接续的24+48依赖检查；定向oxlint和Bash语法通过。主仓库四门禁在S重启前已重跑通过（下文保留原先未重跑的阶段记录）；公共文档183条路径、959项双语检查通过，diff检查通过。未更改版本、提交、推送；活动S和队列均已冻结，继续开发前应按下面pause/stop规则处理。

**当前有效运行（UTC14:52）：** S接续批次 `facts-002` 已通过正式四门禁和编码fixture/native探针，由`.cache/memory-suite/start-recovered.mjs`自动启动，真实模型进程PID1104、UTC14:52:32启动，正在重新跑事实smoke。生产验证为1534tests/1531pass/3既有skip/零fail，四门禁耗时约1.473/0.981/343.096/1.797秒。当前源码digest仍为`9e114cc6630db220bf6b75a8f03362680ed2c36dd3a478a8183ad2f8d334928c`，新构建digest为`2f8054385e1580269dd0d7b09bf112f7acc38a46bb76a57ca6b44d107cebb0d0`；不要用旧facts-001的构建收据恢复。

本机隐藏接续器PID28540，状态`.cache/memory-suite/recovery-state.json`；在S启动后通过Git Bash准备`shared-facts-003`，使用SHA验证的完整`download-cache`，成功后自动审计全题覆盖并启动queue。准备日志为`.cache/memory-suite/prepare-shared-facts-003.stdout.log`和对应stderr；新S日志为`facts-002/live.stdout.log`、`live.stderr.log`。状态命令：`node .cache/memory-longmemeval/status.mjs .cache/memory-longmemeval/facts-002`，现在会区分24个继承项与本次新结果，并保留历史unknown。当前仍禁止修改冻结src/native/dist或重跑build。

**最新恢复进度（UTC14:46）：** 用户确认网络恢复并要求继续。原S `facts-001` 实际于UTC14:43:11以`coding_usage_unknown`退出；29项编码结算中27通过、2失败，公开题0。第28项独立验收虽通过，宿主为`checkout_run_failed`，不能算完成；第29项为`checkout_cancelled`且usage不完整。状态快照按缺失账本保守显示1项unknown，但正式campaign账本`unknownRequestCount:null`，未知请求确数不可推断。原S已知总tokens1819383，历史计量不完整。

已创建S接续根`.cache/memory-longmemeval/facts-002`，固定父来源摘要，继承完整验证的24个编码cell；其他48个cell的任务链从干净fixture重跑，不继承原部分链。正在通过正式`pnpm benchmark:memory-batch preflight <绝对根>`重新执行四门禁，随后启动live；不是对unknown原任务普通resume。先前直接用node调用preflight被入口要求拒绝，在检查执行前退出，已改用pnpm。

新队列`shared-facts-002`的M下载于2582115037字节网络失败，接续器已退出，未发新模型请求。用户确认恢复后实测HTTP Range返回206；用`.cache/memory-suite/recover-download.mjs`在独立`download-cache`复制完整可验证缓存、补154985040字节，最终2737100077字节SHA=`9d79e5524794a2e6900a3aa9cb7d9152c5a3e8319c9a87c25494ba1eacee495f`与固定HF LFS一致。原partial和失败根不改写。新增prepare末尾可选缓存根参数，只有URL/SHA一致的完整资源才复用。

后续有效队列将使用`shared-facts-003`并依赖S的`facts-002`，旧`shared-facts-001/002`都是保留的准备失败证据，不能再运行旧命令。正式启动时间和PID待下文追加。队列已修正成功依赖检查，合并接续的24个验证继承项和新编码日志，历史unknown仍以`historicalLineage`披露。

用户要求解释耗时、安排其他记忆 benchmark、制作并启动轮批次 Bash，随后明确要求把流程写入本交接。本轮继续使用本机 DeepSeek，保留原有全部未提交修改；未修改活动候选的 src、测试、package/lock、native 或 dist，未提交、推送或改版本。完整流程与评分边界见 [MEMORY_SUITE](benchmark/MEMORY_SUITE.md)，入口为 `scripts/benchmark/run-memory-suite.sh`。

### 操作流程

本机使用 Git Bash `D:/GitBash/Git/bin/bash.exe`，不是 System32 的 WSL shim；Node 为现有 Windows Node，Python 环境在 `.cache/memory-suite-python/Scripts/python.exe`。依赖固定于 `scripts/benchmark/memory-suite-requirements.txt`。示例以下从仓库根在 Git Bash 执行：

```bash
bash scripts/benchmark/run-memory-suite.sh prepare \
  .cache/memory-suite/shared-facts-003 \
  .cache/memory-longmemeval/facts-002 \
  .cache/memory-suite-python/Scripts/python.exe \
  .cache/memory-suite/download-cache
bash scripts/benchmark/run-memory-suite.sh run .cache/memory-suite/shared-facts-003 --live
bash scripts/benchmark/run-memory-suite.sh status .cache/memory-suite/shared-facts-003
bash scripts/benchmark/run-memory-suite.sh pause .cache/memory-suite/shared-facts-003
bash scripts/benchmark/run-memory-suite.sh resume .cache/memory-suite/shared-facts-003 --live
bash scripts/benchmark/run-memory-suite.sh stop .cache/memory-suite/shared-facts-003
```

prepare 的根必须不存在，不要对已经准备或失败的根重复执行。pause 等当前批完成后暂停；resume 只接受 `paused` 且原进程已退出。stop 立即取消，可能留下 unknown；不能当作必可恢复的暂停。失败/unknown 需要保留证据、诊断并建立新的候选/证据根，不自动重发。不要同时启动多个队列；进程锁防重复。

目录顺序为 Oracle → LoCoMo → PersonaMem 32K → MemoryAgentBench → PersonaMem 128K → PersonaMem 1M → LongMemEval-M，各取一批再轮转，每批至多25题，三臂三次回答；同一历史按截止点递增建库并复用。V2 单列 blocked（多模态能力/评分未接入）。等待当前 S 进程退出、完整4500项、编码72项和smoke成功且计量完整后才发新模型请求；依赖失败则停，不因为退出码0就放行。新队列三次回答复用一次建库，不与当前三次独立建库混算。

原 S 至少71601次历史提取+4500回答+4500评分，是耗时的主要原因；并发二的理想约77.8小时只是历史已知请求估算，4–6天为有条件估计。全量新队列包含更长历史，尚无可靠总完工时间，不用短smoke速度外推。MAB摘要使用token F1、推荐使用严格标题Recall@5，与官方特殊指标不同；LoCoMo是发布caption的文本QA，不是图片/事件摘要；均在新manifest与文档明确披露。

### 当前证据

首个准备目录 `shared-facts-001` 于UTC14:19启动，在PersonaMem128K的17个`end_index=-1`处停止，未调用模型。修正为与官方`context[:int(end_index)]`一致的负索引切片，增加真实负索引回归；原失败目录/日志保留。新目录 `shared-facts-002` 于UTC14:21重新准备，日志 `.cache/memory-suite/prepare-shared-facts-002.stdout.log`、对应stderr。完成后的队列状态、PID与完整数量在本段追加实际证据。原S在UTC14:14:40仍为PID34600存活，编码19/72全部通过、零已知失败/unknown，公开题未开始；这是时间点快照。

后台接续器 `.cache/memory-suite/enqueue.mjs` 于UTC14:23:49以隐藏本机Node启动，PID11352，等待准备进程PID8092产出冻结manifest。随后自动运行 `.cache/memory-suite/audit-plan.mjs`，逐组核对输入/标签SHA、全题计划唯一覆盖、历史截止点、有效日期和输入投影，再通过Git Bash启动队列。监控 `shared-facts-002/enqueue-state.json`；审计为 `coverage-audit.json`、`coverage-check.stdout/stderr.log`，队列日志为 `queue.stdout/stderr.log`。该接续器不重试失败，不发模型请求；准备超时/异常或审计失败就停止。已经安排自动接续，勿另开重复run。UTC14:21:48原S快照为25/72编码通过、零失败/unknown、公开题0，PID34600存活。

新增脚本离线验证：Node五项、Python六项通过；脚本定向oxlint及Bash语法通过。Node使用真实生产事实存储/提取适配器、合成模型响应验证跨批次只新增一段提取、早题不见后文、unknown禁止写入/续跑、输入hash变化和依赖完整性检查。全量离线投影核对LoCoMo1986题/10历史、PersonaMem32K589题/37历史、MAB3671题/146行。检查发现并修正无日期记录存储失败，以及MAB重复上下文导致题号冲突；原失败投影保留在`.cache/memory-suite-projection-check/`，没有模型请求。当前活动S禁止重建，故未重跑主仓库四门禁；上轮四门禁不能作为新增脚本的全量验收。

后续检查：先读新队列`state.json`和原S状态，确认PID及退出收据；`launches/`保存每次启动/退出，`batches/*/requests/`保存全部请求账本，`answers/`及`scores.json`用于逐题复核。`status`的knownTokens只汇总已结算批次，不含在途消费。运行中不要编辑冻结脚本、生产源码或dist；先pause并等待结算，再为修改建立新根。数据准备失败也不可删去失败证据伪装首跑成功。

## 长程实验进度与全题覆盖核对（2026-11-20）

用户要求确认编码是否继续、完成时间及必须跑全部题目。UTC 13:59:18 核对 `facts-001` PID 34600 存活，编码 6/72 completed 且全部 passed、零 failed/unknown，正在 form-processing/on/repetition1/stage3；smoke 仍为 6/6、6028 tokens，编码已结算已知 354772 tokens，公开题尚未开始。未重启、增加并发或修改运行中候选。

新增离线 `scope-audit-001.json` 及其复算脚本：固定数据原始 SHA 与准备收据一致，500 个唯一题目 ID 均进入计划、零 missing/extra，每题 9 项，三臂各 1500 共 4500；不是从更大 S 题库抽样。共有 23867 个历史 Session，三次独立建库至少 71601 次 Session 提取，另 4500 次回答与 4500 次评分，分窗可能增加请求。用户“全部题目”要求由当前完整 S 计划覆盖；不得缩成之前 100/11/12 题实验。

只读复算旧 wide 两批的 2727 条已知提取耗时均值约 7.443 秒、回答 4.367 秒、评分 1.637 秒，排除旧 60 条 unknown。并发二的理想请求耗时约 77.77 小时，不含存储、分窗、任务串行限制、失败和修复；当前初步预计 4–6 天，非保证完成日期。编码按初期吞吐约还需 1–2 小时，须随实际进度更新。没有用 smoke 的短输入速度推断全量历史速度。

核对官方 [LongMemEval](https://github.com/xiaowu0162/LongMemEval)：原版每份 S/M/Oracle 各含 500 评测实例，区别是历史范围；当前运行的是 cleaned S 全部题。官方另有独立的 [LongMemEval-V2](https://github.com/xiaowu0162/LongMemEval-V2)，含 451 道面向多模态 agent 轨迹的题，现有入口未接入；不得把当前 S 全题覆盖称为 M/Oracle/V2 全部设置已运行。本次只读检查与文档补充，未改源码/测试/依赖/构建，未追加模型请求。

## DeepSeek 长程事实记忆实验启动与入口修正（2026-11-20）

用户要求立即启动记忆长程实验，随后明确继续使用 DeepSeek，遇到问题修改流程。读取当前 Git 状态并保留所有既有 Memory reader/wide 等改动；本轮不提交、不推送。新证据根为 `.cache/memory-longmemeval/`，旧 tracked 差异备份在 `before.patch`，模型登记与系统 keyring 可用性已核对，只输出布尔状态。旧实验无活动进程，原 015 的 pending 与历史失败不改写。

启动检查发现全量入口仍只使用 `extractMemoryLessons`，不能评估已集成的普通对话事实管线。新增显式 `prepare --fact-memory`，在清单和报告中标识 facts；保留旧默认 lessons 及其历史语义。复用生产事实提取、存储与默认 snapshot，不修改普通 Memory 默认或实验 reader。六项实际历史问答 smoke 全部通过才进入 72 项编码 pilot 与固定 500 题三臂三次的 4500 项公开计划；task/campaign budget 延用协议的 null。恢复提取按 Session 分开编号，unknown 在事实提交前拒绝；公开接续禁止混合 facts 与 lessons。

`standard-001` 是发现入口差异前的离线准备及预检，未发起模型请求；四项命令执行后因 `source_identity_changed_during_checks` 拒绝冻结，不作为最终代码验证。最终 `facts-001` prepare/preflight 均退出 0，串行 typecheck/lint/test/build 约 1.374/0.963/332.192/1.613 秒，1534 tests、1531 pass、3 既有 skip、零 fail/cancelled；12 项编码夹具 proof 和原生 sandbox 探针通过。新增六项回归覆盖恢复编号、unknown 禁止写入、无记忆/BM25 不提取、旧清单和跨管线接续、smoke 错误与成功检查点恢复。此前定向两组均 17/17；新增成功恢复用例随后纳入最终全量。182 个文档路径和 959 项双语检查通过。

当前候选基线 `fecfdcc8d3cf4552bc150590f80af5dd43e95238`（dirty 工作区），sourceDigest `9e114cc6630db220bf6b75a8f03362680ed2c36dd3a478a8183ad2f8d334928c`，buildDigest `39aca0e80faaaeb1d28ba2291b9142b617d6fd8bc67c3836e4ee1565be080597`。2026-11-20 UTC 13:52 已通过隐藏本机 Node 进程启动 `facts-001`，PID 34600；实际 process.json/launch.json 记录启动身份，授权参数在 authorization.json。UTC 13:52:33 采样：六项 smoke 进行中，10 条请求记录、已知 2522 tokens、2 在途、零 closed unknown，编码及公开题尚未开始；这是启动快照，不代表能力提升或完整计量。

只读监控：`node .cache/memory-longmemeval/status.mjs .cache/memory-longmemeval/facts-001`。进度及错误分别在 `facts-001/live.stdout.log`、`live.stderr.log`；编码日志为 `coding-live.log`，账本为 requests 与 coding 下的独立记录。取消入口是在该批次创建 `cancel.request`，私有 runner 每秒检测并触发同进程 SIGINT，让既有 runner 结算与清理；不要强杀后删 pending。运行期间禁止改写冻结源码、测试、依赖与 dist，故障后先保留结算证据再为修复创建新候选。当前事实模式采用原严格停止政策，不继承旧批次 unknown 或重试失败。

启动后复核（UTC 13:54:20）：六项事实 smoke 6/6 正确，20 次请求共 6028 tokens，全计量、零 pending/unknown。编码首项 form-processing/off/repetition1/stage1 为 passed、completed/verified，独立验收通过，58103 tokens 全计量；第二项正在执行，公开问答尚未启动。`startup-verification.json` 绑定当前源码/构建摘要并核对 smoke 与首项宿主/独立验收。后台仍运行，不把启动样本当作 72 项或 4500 项完成，不宣称普遍质量提升。

## 流清理修复合并 main（2026-11-14）

用户已授权将`codex/go-stream-cleanup-20261114`合并到main。功能提交54c8407及上述验收证据保持不变；此次仅补合并交接，通过PR核对准确head的Windows、Linux、安全与Required checks后合并，再同步本地主分支。保留本地Memory等未提交改动，不操作代理软件、节点或配置，不创建tag或Release。实际PR、CI、合并SHA与保留校验记录见`.cache/go-proxy-20261114-001/merge.json`。

## Go 代理路径验收与流清理修复（2026-11-14）

用户授权仅修改项目代码，沿用现有代理从零真实编码、token不限，宿主和独立验收通过后提交推送。此次续测没有操作代理软件、节点、配置或端口，没有直连回退；测试进程使用既有127.0.0.1:7892。此前曾操作代理首页、启动独立临时诊断核心，临时核心因旧配置失效不构成有效对照，已停止并清理；后续严格保留用户代理状态。

证据根`.cache/go-proxy-20261114-001`，`summary.json`绑定各原始结果SHA，`gate-receipt.json`绑定完整门禁日志与代码摘要。最终两项都从固定上游Git archive、新工作区和单个基线提交开始，模型调用前证明baseline通过、独立缺陷断言失败；没有旧补丁或未来Git对象。步骤上限MAX_SAFE_INTEGER、任务token null、任务30分钟、流空闲180秒，超时、取消、sandbox、未知用量停止仍保留。原始模型ID为deepseek-v4.1-flash。

| 最终任务 | 参数 | 请求／工具调用 | 已知tokens | 结算 |
| --- | --- | --- | --- | --- |
| Chalk browser efficient-001 | low／单次输出32768 | 11／17 | 149276 | completed／verified，acceptance与regression通过 |
| Commander ANSI staged-003 | low／单次输出8192 | 39／54 | 1378208 | completed／verified，acceptance与regression通过 |

最终两项计量完整、cleanupFailed=false，总50请求／71工具调用／1527484tokens。单次输出上限不是总token预算；不把不同参数混为同配置可靠性成绩。提示要求批量读改；Commander还提供相关文件位置及两处直接迁移的要求，没有提供参考补丁，不宣称无定位提示的盲测。Commander实际加载独立提交树的生产运行时（临时验证提交494602dd，树25343c87ae7682fc781b413ed0a08555923364b7），与待提交源码一致，排除了本地Memory改动；之后仅补交接证据。

Chalk修复缺少navigator时的导入，新增五类浏览器回归；宿主npm test包含XO、AVA覆盖率和tsd，原有警告未关闭。package-lock来自调用前的固定setup，并非模型新增。Commander在help宽度和command默认输出配置中直接调用原生函数，保留stripColor导出包装；新增SGR／OSC／纯文本／宽度／输出布局回归。原非SGR断言保留输入并按Node原生语义更新，未删实质覆盖或改弱检查脚本。宿主npm test通过1381测试（1376pass／5既有skip）及tsd、tsc；不宣称上游不存在的标准typecheck/lint/build脚本被执行。两项最终补丁人工审阅及diff检查通过。

**外部socket断连的具体根因尚未证实，不能宣称已经根治。** baseline-001 HTTP CONNECT与socks-001曾同步截断；后续两项low任务也在约46毫秒内一起关闭，均早于180秒本地截止。另有TLS握手前重置、响应头前EOF和SSE中途EOF；baseline-002失败期间186次公共探针全部200，不能简单归因整个代理不可达。实际协商HTTP/1.1；证据不能区分代理核心、节点或Go上游。

反例全部保留：native-001与显式Connection:close的close-001分别完成50／48请求并通过宿主及独立检查，但native keep-alive、pipelining:0生产候选及重复的显式close-002均再次断连；单任务串行、low推理也有失败。因此这些传输候选、专用证书和请求头修改已撤回，最终代理传输策略与原代码一致。staged-002首轮宿主通过但独立验收发现command遗漏，模型补齐后最终响应又断流，仍保留失败与unknown，不能晋升成功。最终staged-003重新从零开始，没有继承该补丁。

本证据根18次编码尝试共391次请求；另有一次完整计量的短请求头探针63tokens。合计392实际请求、已知13157847tokens、14未知请求；失败消耗已包含，reasoning不与output重复计数。四项完整通过中两项是诊断传输对照，最终生产路径的两个通过不代表一次性2/2或总体计量完整。旧结果与未知用量未重写、未在失败任务内自动重试。

提交仅包含已确定的项目修复：ownResponseStream不再将已结算body的相同读取错误误报为cleanup failure，原传输错误、未知usage和停止准入保留；真实本地CONNECT截断SSE回归确认半帧不成为工具调用、后续请求被拒绝。factory支持显式streamIdleTimeoutMs，默认期限与产品默认步骤上限不变。

最终交付代码匹配独立提交树的typecheck→lint→test→build完整门禁（gates-submission-002）：1509总／1506pass／3既有skip／零fail、cancelled，test约380.278秒。首次独立全量有一项MCP清理失败，单独复查2/2及随后完整门禁通过，原日志保留；更早在主工作区构建遇到活动原生程序文件锁时已首败停止。两种候选网络策略虽通过离线门禁，因live反例仍撤回，不把其额外测试数计入交付结果。最终源码及测试摘要与已通过门禁逐项一致，文档证据另补。

交付分支`codex/go-stream-cleanup-20261114`，提交使用`[skip publish]`；Release workflow核对为仅手动dispatch。提交／推送收据见本地delivery.json。保留原有Memory及迁移等改动，不改展示版本、不创建tag或Release。

## Go 三项从零编码验收（2026-11-14，已结算）

用户授权真实任务从零开始、放开32步、token不限并持续修复。本轮 `.cache/go-fresh-20261114-001/summary.json` 绑定各原始报告SHA。三个任务均从固定上游Git archive导出，新工作区仅一个基线提交，无旧模型补丁或未来Git对象；调用前证明baseline通过、独立缺陷断言失败。Windows链接按core.symlinks=false写链接文本；仅测试进程清除颜色变量。步骤为MAX_SAFE_INTEGER，token budget null，超时、取消、unknown停止与sandbox不变。

| 最终任务 | 请求／工具调用 | 已知tokens | 结算 |
| --- | --- | --- | --- |
| Chalk browser 001 | 20／25 | 345048 | completed／verified，独立acceptance与regression通过 |
| Commander ANSI 009 | 68／87 | 2983021 | completed／verified，独立acceptance与regression通过 |
| Day.js locale 005＋review-001 | 61／83 | 3398277 | 同一从零任务恢复审阅，最终completed／verified，独立acceptance与regression通过 |

最终三项计量完整、cleanupFailed=false。Chalk修复navigator不存在的浏览器探测并加四类浏览器回归。Commander在command/help两处使用Node原生函数，保留stripColor内部包装，新增OSC／SGR／纯文本／布局回归；原非SGR控制序列断言按原生语义更新，未删实质覆盖。宿主npm test通过，包含1386测试（1381pass／5既有skip）及tsd、tsc；额外check由模型运行，不宣称不存在的标准lint/build已被宿主发现。

Day.js保留全部原测试、四轮时区测试、100%行覆盖率及build/size；修复Windows脚本、将覆盖率阈值移入Jest配置、给旧size工具添加OpenSSL兼容参数。换行规则仍为error，改为严格匹配原始Git字节CRLF，并非关闭规则；差异检查用cr-at-eol区分既有换行与尾空格。最终93套／772测试、每轮6个时区测试通过。宿主串行lint／test／build实际退出0（约4.066／28.941／77.866秒），独立断言通过；无独立typecheck脚本，不声称执行了不存在的检查。

Day.js 005原48请求完成但诊断入口漏接verification_basis确认，正确停为unverified。审阅具体package脚本后，以SHA绑定授权恢复同一task_id与verification债务、原context，追加13请求；原结果和账本不改写。模型未得到参考补丁；恢复属于本轮从零任务的宿主审阅阶段，不作为第二个从零成绩。授权来自用户已明确要求发现问题继续修，未扩大系统权限。测试入口修复在私有run-reviewed.ts，无产品保护绕过。

失败全部保留：Commander 001归档链接准备失败零请求；002宿主通过但遗漏command迁移，独立验收失败；003本地60秒流空闲；004/006/007/008分别在流式、非流式、low推理、每请求新连接对照中出现UND_ERR_SOCKET。005非流式适配器错误只产生1账本attempt，未发HTTP。Day.js 001原Windows脚本导致三轮宿主修复失败，002/003/004分别在流式、非流式、low推理下socket失败。全轮526账本attempt、525实际发起请求、已知24716955tokens，8实际请求unknown＋1本地未发请求unknown；unknown未清零，不推断完整总账单。失败消耗计入上述总数，不将3项最终通过描述为一次性3/3成功率。

链路定位：延长空闲、缓冲响应、low推理和关闭连接复用均未消除代理路径故障；直连同一Go地址后Commander与Day.js收尾成功。直连仅在测试进程设置NO_PROXY，未改全局代理；本机代理监听为MaoMaoCloudCore。只能确认该直接路径本轮完成，不能区分代理／中间链路／上游根因，也不宣称SSE故障彻底修复。Chalk为high代理流式；Commander/Day.js最终为low直连流式，配置差异不混报。

生产修复新增factory显式streamIdleTimeoutMs透传，默认60秒保留；13项定向回归通过。完整typecheck→lint→test→build通过：1527tests／1524pass／3既有skip／零fail或cancelled，约375.493秒全量测试，证据gates-idle-override。本轮未再修改门禁后的产品源码；原流清理错误分类修复继续生效。文档及主仓库diff --check通过。既有Memory等改动保留，未提交／推送／更改版本。

## Go 长任务完成宿主验证（2026-11-14）

用户要求放开32步、继续诊断流故障直到真实任务完整通过，token不限。本轮 .cache/go-unbounded-20261114-001/stream-001 已结算：Commander ANSI 迁移接续 completed／verified，firstVerification=failed、diagnosticRounds=1、最终 suite passed、独立 acceptance passed。37 次真实请求、53 次工具调用、input2237599／output20844，共2258443 tokens，零新增 unknown、零 cleanupFailed。宿主 npm test 执行1380测试（1375pass／5既有skip／0fail）及 tsd、tsc；不宣称上游不存在的标准 lint/build 脚本已被宿主执行。源码实际额外 lint／JS类型检查由模型工具执行，具体输出保留 Session。

步骤上限仅在显式隔离诊断入口设为 Number.MAX_SAFE_INTEGER（9007199254740991），task token null，30分钟超时与取消继续保留；不改产品32步默认。本轮超过32次请求仍完成，证明限制已在评测中解除。沿用原已知用量完整的 ANSI step_limit 补丁，复制新目录／新Session，父报告摘要冻结，不重发旧 unknown 请求；这是接续完成而非从零独立成绩。

真实宿主首轮测试受环境 NO_COLOR=1 影响，DeepSeek 修复 tests/command.configureOutput.test.js：保存并清除三个颜色变量，在 finally 恢复，两个原断言保留，没有修改 manifest／脚本或跳过测试。新增 ANSI layout 回归，并保留 OSC／SGR／纯文本断言。模型在失败后完成一轮实际诊断，宿主重新验证通过；差异审阅及 diff --check 通过。补丁仅在隔离上游任务目录，本仓库产品源码与上一轮已通过四门禁的内容一致，因此本轮未重跑本仓库全套门禁。

流故障排查：本地代理地址仅记录127.0.0.1:7892，生产 coding总超时10分钟／流空闲60秒；诊断包装支持受限错误链、事件数及首事件／空闲时长，不保存凭据。此次37请求全部完整，未复现断流，不能断言代理或服务端根因已修复。上一轮误报清理失败的修复继续生效，全部旧4个unknown与失败保留。可核对报告 stream-001/summary.json（绑定原result SHA256），完整结果 result.json 与 Session。未提交／推送／更改版本。

## Go 真实编码与流清理修复（2026-11-14，已结算）

用户明确授权真实编码、文件修改、测试修复、多轮调用及不限 tokens。独立证据 .cache/go-real-20261114-001；task/campaign budget null。四项真实上游任务先做离线证明：Commander 三项通过；Day.js 旧缓存缺 Git 对象导致基线失败，新克隆与 proof-dayjs-fresh 通过，旧证据保留。首个 proof 的任务名缓存映射错误同样保留。

Day.js locale merge 已修改实现、测试及 package.json，31 工具调用／22 请求，已知 523419 tokens，1 unknown；未通过最终验收。Commander help-option 38 工具调用后流故障停止，23 请求、已知 949270 tokens、1 unknown；余下两个任务 skipped。两批均报告 cleanup_failed，原记录不重写。Commander 收尾时写入取消文件，实际结果已按流故障结算，不能改称成功或完整计量。

离线复现确认 ownResponseStream 将已结束响应体的相同传输错误误报为清理失败，虽然 reader 锁已经释放。最小修复仅在等待 pendingRead 时忽略已记录且同对象的 body error，仍传播原请求错误，保持 unknown、挂起关闭和超时边界。复现修复前 ModelStreamCleanupError／cleanupFailed=true，修复后原 Error／false，bodyLocked 均 false。新增回归及 DeepSeek 契约定向 14/14 通过；完整 typecheck → lint → test → build 全通过，1526 tests／1523 pass／3 skip／零 fail 与 cancelled，日志 gates/。修复后 native-fixed 与 migration-fixed 独立批次已结算，只执行原 skipped 两项，身份及账本分别冻结。ANSI 迁移修改三个文件，43 工具调用／32 请求，1116782 tokens 全计量，外部 acceptance 与 regression 通过，但默认 step_limit 阻止宿主完成，整体 failed。测试框架迁移修改约115文件，51 工具调用／32 请求，已知1403052 tokens＋1 unknown；传输错误正确记录 transport_failure／usage_limited，cleanupFailed 未置位，证实修复真实路径生效；根目录 test-output.log 造成 outsideScope=1，且模型查看过上游目标附近 Git 历史，不能作为独立解题成绩。Day.js 事后独立 acceptance 通过（dayjs-postmortem-acceptance.log），但原宿主验证未完成，原失败与 unknown 不变。未提交推送，既有改动保留。



ANSI 显式128步接续仅复制已有修改到 native-continuation-001，新 Session／新账本，不改变产品默认或旧失败。两次成功请求后第三次 transport_failure，已知10106 tokens＋1 unknown，cleanupFailed=false，独立 acceptance 仍通过，未完成宿主验证。全部五次运行（四任务＋一次接续）已结束：112请求、已知4002629 tokens、4 unknown，完整编码成功0；推理包含在 output，不重复计费。summary.json 汇总可核对路径。真实请求不能证明服务端根因；本地误分类修复已验证，32步限制属于现有策略而非 token 上限。全部旧失败／跳过与模型修改保留，未重发未知请求。

## Go DeepSeek 真实兼容复测（2026-11-14）

用户授权继续自由测试且不设 token 总上限。本轮复用既有 Go 专用兼容入口，在独立 D:/coding-agent/go-ds-20261114-001 冻结当前源码／构建身份，task/campaign budget 均为 null。文本与两轮只读文件工具验收 2/2 通过，4 次真实请求全部计量完整：input 17705、output 441，共 18146 tokens；206 reasoning 已包含在 output。两次文件读取正确返回随机标记，文件未改动；观察到的推理摘要持久化并原样回传一次，不能记作 full-content 验收。无跳过、请求失败或清理失败。详情 live-result.json 与各 Session；未改生产代码，未重跑四门禁，不将历史门禁作为本轮证据。既有工作区改动保留，未提交／推送。


## 依赖修复合并 main（2026-11-09）

用户已授权将 `codex/dependency-pr-compat-20261109` 合并至 main。提交范围继续仅为依赖升级及配套兼容修复；原有 Memory reader／wide、实验报告、脚本入口和测试调整留在本地。本阶段只补合并交接，功能、测试和依赖字节继续匹配已验证的独立提交树；原本地四门禁与完整安全扫描证据见下节。

通过 PR 进入 main，合并前按实际 head SHA 核对 Windows full、Linux portable、security 与 Required checks，失败时修复并重新验证，不绕过检查；合并后核对远端 main、主分支 CI 和本地改动保留情况。实际 PR、工作流、合并 SHA 与保留收据保存在 `.cache/dependency-pr-review-20261109/attempt-001/merge-001/`。本阶段不修改展示版本、不创建 tag 或 Release；提交使用 `[skip publish]`，Release 仍只接受显式手动 dispatch。

## 依赖 PR 本地整合与兼容修复（2026-11-09）

用户要求处理 GitHub 全部六个依赖 PR #33–#38。本轮在现有 main 检出整合 pnpm/action-setup、OpenAI SDK、Oxlint、Marked、Codex 原生后端与 Transformers.js 升级；开始时已有的 Memory reader／wide 源码、测试、公开报告及文档改动全部保留，原字节和完整 diff 保存于 `.cache/dependency-pr-review-20261109/attempt-001/`。用户随后明确授权本轮修复提交和推送；未授权合并、展示版本或 tag／Release。

原 GitHub CI：#33 完整通过，#34／35／36 因 expanded evaluator 锁未同步而在 Windows setup 失败；#38 还有编码器运行时身份不匹配；#37 两平台均因 Linux 原生后端固定身份未同步被工作流检查拒绝。原 PR 内容、head SHA、检查结果和失败日志均保存，不将本地验证记作远端 PR 已通过。

同步根锁、两份 evaluator 冻结锁，保留 Sharp 修复约束并绑定新 Transformers.js；同步编码器已审阅运行时及资产回归，旧运行时清单继续明确拒绝，不改写历史模型资产／实验成绩。ONNX 原生目录从 napi-v3 改为新包实际使用的 napi-v6，继续按字节冻结真实运行库。核对固定 Codex tag 的 sandbox、MXC 配置与 Node launcher 源码，同步 Linux CI 的明确身份与原生验证收据，隔离／审批／禁止回退策略不变。对应专题及双语资产准备说明已更新。

定向 40/40 通过，含真实 Windows 的 workspace 保护、LSP 写入／状态读取／网络拒绝和 detached 后代取消。E5、BGE small、BGE base 在独立新身份目录复用已校验权重，实际 CPU 编码、相似度矩阵及长文分窗均通过；零模型 API 请求、零模型下载，旧资产逐项摘要未变。首次 CPU smoke 因 VC++ 前提缺失以 0xC0000005 崩溃；逐阶段探针定位到创建 pipeline，向新 ONNX binding 目录补入三份本机已有、Microsoft 签名 Valid 的兼容运行库后通过。原失败、来源和 DLL 摘要保留，未改系统 DLL、旧模型目录或扩大依赖脚本准入。

混合工作区 `gates-001` 串行 typecheck → lint → test → build 全通过，约 2.977／2.747／374.701／2.668 秒；1525 tests、1522 pass、3 个既有 skip、零 fail／cancelled。962 份源码、测试、脚本、工作流及依赖输入在验证后摘要一致。`install:verify`、文件／进程 owner smoke 和源码安装 CLI／SDK／PTY smoke 均通过。九项 expanded proof 9/9 通过，正常基线、植入缺陷和参考修复均验证，零模型请求。完整安全扫描 `security-002` 通过：全历史与当前凭据审阅、许可证和锁 SBOM 齐全，unreviewedSecrets=0。官方 audit high／critical 为零；low 元数据一项但 advisories 为空的局限仍保留。`security-001` 的许可证步骤因迁移后默认 store 与实际安装 store 不一致而失败；只在本轮命令环境指定既有 store 后重新完整执行，未改仓库或用户全局配置。最终文档、文案、工作流与差异检查及原有改动保留收据见 `closing-verification.json`；本轮修改单独存于 `task-only.patch`。上述证据属于含原有 Memory 改动的工作区。提交前另外隔离本轮差异，重新验证实际提交树；该树的门禁与推送结果见本节后续记录。原有 Memory 改动留在本地，不进入本轮提交。

### 提交树验证与推送

用户已明确授权本轮修复提交和推送。独立提交树只包含本轮十九个文件，原有 Memory reader／wide 及其报告、脚本入口和测试调整继续留在本地。独立 `submit-001/gates-001` 串行四门禁全通过，耗时约 2.570／2.340／335.099／2.152 秒；1506 tests、1503 pass、3 个既有 skip、零 fail／cancelled。956 份代码、测试、依赖和工作流输入在门禁后逐项摘要一致。该提交树的完整 `submit-001/security-001` 也通过；原混合工作区的验证记录与失败均保留，不混为同一代码身份。提交推送目标为 `codex/dependency-pr-compat-20261109`，提交使用 `[skip publish]`；Release 仍只允许手动 dispatch，CI 触发条件保持不变。实际提交 SHA 与远端分支核对收据保存在本轮私有提交证据中；本次没有合并、展示版本、tag 或 Release 操作。

## 本地项目迁移到 D 盘（2026-11-07）

用户要求将完整项目移到 D 盘，并在迁移完成后删除 C 盘原项目文件夹。准确路径保存在私有迁移收据中。**原 C 盘目录及隔离目录均已移除，不保留 junction 或另一份 C 盘项目。** 首轮因文件占用与自动审批拒绝而未完成的状态已结束：用户随后明确要求关闭占用程序，定位并关闭旧目录的 REPL 与文件监听后台进程，协调退出后完成目录切换和清理。最后 23 个小文件经校验后完整移至 D 盘私有迁移备份，C 盘已无残留目录。清理前新发现的两个 Git 检查点已本地导入 D 盘，原 Git 元数据另有私有归档。旧项目路径不存在时，全部依赖真实路径、类型检查、tsx 启动器、原生依赖补丁和关联 worktree 检查均通过。 后续开发使用 D 盘目录；当前聊天的历史工作区路径不代表建议使用的位置。

原始 588475 个普通文件、76584 个目录和 600 个链接均已完整复制并校验；普通文件逐一比对内容／SHA-256，校验后再次检查完整目录清单和大小／修改时间。Git HEAD、暂存 diff、工作区 diff 及全部未跟踪文件在迁移前后保持一致。`.git`、`.cache`、`node_modules`、私有实验账本与全部既有未提交改动均保留。

为使 D 盘独立可用，修正 600 个指向旧项目内部路径的目录／文件链接，以及 88 个依赖生成文件中的旧路径；用 `git worktree repair` 修复关联检出的 Git 指针。仅修正链接和生成启动脚本，不批量改写历史实验清单、日志、评分或原用量。迁移后 串行 typecheck → lint → test → build 均通过，详细证据在同级 `.everpeace-migration-20261107-001/`。本次未改源码、测试、依赖清单、锁文件或展示版本；未提交、推送或启动真实模型请求。

## Memory 高失败率离线诊断（2026-11-06）

用户要求读取交接、寻找当前记忆系统失败率高的原因。本轮只复算已有 wide-100 证据、读取当前实现与回归，零模型／网络／编码器请求；未修复生产策略、重试旧失败、改变旧评分或启动新实验。保留开始时全部 tracked／untracked 改动。诊断产物在 `.cache/memory-diagnosis-20261106-001/`：`failure-analysis.json`、`recall-analysis.json`、`coverage-analysis.json`，各有离线脚本与输入摘要；脚本排他写入，复跑需使用新输出目录。模型已结束的原结算仍见下节。

### 已确认原因

1. **大多数失败发生在回答之前。** 复核3141个唯一请求、100个建库结果和300个公开回答项：180 failed 中168项为56库失败的三臂连带结果，另外12项是 reader 流程服务失败；120 completed 中另有20项自动判错，不能把这20项与180基础设施／构建失败混称。新89库共4265个历史Session，中位47段（41–62）；新成功库需要41–55次提取，中位47。48/2775提取请求服务失败，单请求约1.73%，在“数十次必须全部成功”链路中放大；仅作独立同分布示意，连续48请求至少一败约56.7%，不是网络因果模型。失败库已有4613945 known tokens，约占本轮全部已知消耗40.4%；提取占全部已知消耗约95.3%。
2. **服务错误类型与超时边界已进一步拆清。** 全部60个unknown均有服务失败记录：28 timeout、14 econnreset、17 und_err_socket、1无码，均未保存HTTP状态。提取48次包含24 timeout／9 reset／14 socket／1无码；24个timeout集中60.012–60.138秒，与生产提取60秒配置一致。其余12次为answer10／evidence1／judge1。另有4个提取网络失败耗时超过60秒，含约401秒异常；现有耗时包含账本操作且缺乏完整阶段时间，不能将全部故障归因于该超时设置，也不能判定代理或服务端根因。只读models元数据成功不足以证明生成链路健康。
3. **格式和输出预算是另外的真实失败。** 五条completed响应仍为非法JSON，离线复算发现未转义引号、`=>`代替冒号、括号／字段位置错误等；输出264–1095 tokens，不能归为4096截断。另两条确为incomplete且output恰好4096。生产提取24000字符窗口要求保留事实与逐字引文，没有按预计输出密度分窗。首批旧分类造成另一个库受整批停止影响，这项原缺陷已在上一轮修复；本轮未重复计作新故障。
4. **语义召回通常没有空间生效。** 对全部44个完整上下文重算生产current选择并逐条匹配冻结前缀／全文：37/44零语义追加，且都是剩余空间装不下语义前八名中的任何一条；新增33库中为28/33。东京题BM25占7928/8000字符，Suica与TripIt的BM25名次143／27，语义候选名次7／3，条目353／504字符，剩72字符无法装入。家种食材题BM25占4449字符，MMR添加四条后为6448；用户樱桃番茄／薄荷事实语义第6、308字符，仍有1552空余却已触及四条上限，另一个罗勒／薄荷事实语义第17、在前八候选池外。四个实际追加项均为助手历史建议，包括泛化菜单、苦味酒及节日食品；不是用户拥有食材的证据。
5. **词项噪声、reader利用和评分缺口并存。** 东京题第一名护肤事实只由m／bit／about贡献；家具题第一名是周末朋友工作困扰，更换dresser／mid-century风格事实第23。I'm拆出的m及about、weekend等泛词挤占预算，家种事实BM25为零。家具已有目标事实仍未完整用于最终答案；两阶段选择仅从已有正文ID挑选，不能找回库内遗漏。原三题九答严格Agent审计0/9、自动两阶段三题yes的分歧继续保留，未作人工复核或重评分。

### 验证与下一步边界

事实来源、原始账本与评分保持不变：失败复算校验2531个输入摘要，三题召回复算及44上下文预算审计分别校验自己的输入；所有读取前后摘要一致。当前源码、package／lock及冻结收据列出的全部251项仍匹配上一轮实验身份。现有wide与semantic定向回归17/17通过，零fail／skip（`focused-tests.log`）；不把它记为新的真实模型质量成绩。本轮只补专题和交接，未重跑完整typecheck／lint／test／build，未改src、tests、依赖或dist。182个文档路径／链接及git diff --check通过，两个文档的原有正文完整保留；收尾收据为`closing-verification.json`。

后续建议优先处理建库链路可靠性和可定位的请求阶段计时，再在新候选中验证检索预算分配／基线可替换性及用户约束证据覆盖，最后检查reader使用和评分宽松问题。完整保留全部BM25基线的现有约束会限制语义修复；改变该设计须明确记录新候选与无损必要证据验收，不能用专用实体词典补已知题。未知请求不自动重发、部分库不冒充完整库；本次查因不授权付费重跑或扩展搜索。

## 接手摘要（2026-11-06）

本轮 Memory 实验已结束，无活动模型请求。100题的调度全部结算，但只有42题至少一组完成评分、36题三组均完成；不能称为100道有效问答。普通 Memory 默认继续 `current`，未采用新候选，未启动节省实测。本次整理仅更新本文件；以下历史“运行中”“当前”等字样均按各段当时的时间理解。

### 结果与计量

| Reader | 自动正确／计划 | 完成 | 失败 | 跳过 |
| --- | ---: | ---: | ---: | ---: |
| 原 reader | 33/100 | 41 | 59 | 0 |
| 偏好利用 reader | 32/100 | 39 | 61 | 0 |
| 证据选择＋偏好利用 reader | 35/100 | 40 | 60 | 0 |

三组合计120/300回答项完成、180失败；保存121条回答正文，其中1条评分失败，smoke为30/30正确。已知消耗 **11422318 input+output tokens**，另有 **60次closed unknown**，pending为0；未知用量不能按零消费处理，也不能由后续成功清除。完整调度不等于能力或计量验收通过：`scheduleSettled=true`，`complete=false`、`meteringComplete=false`、`adoptionEligible=false`。

复用原11套完整库，新89题建库33成功、56失败；失败包括48次服务故障、5次非法JSON、2次输出不完整、1次受首批停止影响。共3141次模型请求，均一次attempt、无重发，最大并发二；服务故障的具体网络根因尚未确认。用户曾明确授权本批预算为null，并选择冷却后继续未运行题；本批已按固定100题范围结束，当前整理不启动新实验。

### 未解决的问题与后续定位重点

1. **建库可靠性**：先区分服务故障、非法JSON和输出上限；保留失败和未知账本，不将部分库当完整库。后续离线研究可复用本轮33套新增完整库与原11库，不必重新提取全部历史。
2. **必要证据漏召回**：东京题`0a34ad58`的已有Suica／TripIt、家种食材题`06f04340`的樱桃番茄／薄荷均已在事实库，却未进入正文。先审计候选排名、预算和干扰项，不能用来源数量增加替代必要事实命中，也不能为已知题添加实体词典或题号规则。
3. **已召回证据未完整利用**：家具题`57f827a0`的更换dresser计划和mid-century modern风格已可见；候选用到风格，但仍未明确照顾更换计划，应继续区分检索缺失和reader使用不足。
4. **自动评分与证据审计分歧**：上述三题的九回答事后Agent严格审计完整通过0/9，原自动分数保留，`humanReviewed=false`。单阶段Fissionator命名增益有可见名称事实支持，但最终确认不可见。不据自动正确数或少量完整配对宣布能力修复；后续工作按具体任务另行开展，本节不授权恢复失败、重跑整批或扩展搜索。

### 代码、证据与验证入口

- [100题评测入口](../src/benchmark/memory-wide-pilot.ts)、[对应回归](../tests/unit/benchmark/memory-wide-pilot.test.ts)：固定题单、独立建库、三reader共用上下文、逐请求账本；修复提取`incomplete`误停整批，并通过显式`prepare-unrun`只接续完全未触及的历史，已结算目录不可原地恢复。
- [Reader策略](../src/memory/reader.ts)、[固定上下文实验入口](../src/benchmark/memory-reader-pilot.ts)、[共享预算与请求封装](../src/benchmark/memory-recall-pilot.ts)。新reader清单须显式声明预算，wide清单固定null；旧召回入口默认50万保持兼容。null只取消总tokens上限，不取消输出上限、并发、身份校验、计量与故障边界。
- [公开结果](benchmark/MEMORY_WIDE_100_REPORT.json)、[Memory专题](architecture/MEMORY.md)、[评测协议](benchmark/MEMORY_FACT_PRESERVATION.md)。证据根目录为`.cache/memory-wide-100/`，其内完整中文汇总为`summary.md`，原始最终结果为`unrun-001/report-2bd2b99a-7d24-4c3e-9cee-b184f66b71fc/report.json`。
- 私有证据根`.cache/memory-wide-100/`：`preference-audit-003.json`、`name-gain-audit.json`、`verification.json`、`closing-verification.json`及`frozen-code/`。首批`campaign-001`与接续`unrun-001`的源码身份和消耗分别保留；全部历史失败、unknown、原评分和旧报告继续保存。
- 最近代码验证为`gates-003`串行`typecheck → lint → test → build`通过：1525 tests、1522 pass、3个既有skip、零fail/cancelled。该证据属于上一轮冻结代码；本次仅整理文档，不将它写作本次重新跑过测试。代码、依赖、构建和实验原始记录不改动。

当前检出为`main`，基线`725cc167c5a50260576bee1a51b6e11a176aacee`。Memory reader／广度实验及相关文档仍有未提交改动；保留所有tracked/untracked文件，不reset、清理或覆盖。本轮及本次整理均未提交、推送、合并、修改展示版本或创建Release。下文保留完整结算、过程快照与历史交接，接手时先以上述最终状态为准。

## 100题 Memory 广度实验（2026-11-05）

最终已结算并停止全部模型调用：unrun-001于北京时间23:47:08结束，exec52393退出0，owned Node PID12084已结束。固定100个不同题目均有结果，公开120/300 completed、180 failed、0 skipped；121条回答正文中1条评分失败，42题至少一组完成评分，36题三组均完成。30/30 smoke正确。原／偏好／两阶段自动正确33／32／35（每臂计划100），各完成41／39／40、失败59／61／60。新89库33成功／56失败，另原11完整库只读复用；失败为48服务、5非法JSON、2输出incomplete及1首批停止影响，不把部分库冒充完整库。

共同完成配对单阶段38对+1/-0、两阶段39对+3/-0，不完整62／61对。Agent事后审计三道偏好题九回答严格完整通过0/9，未改自动评分，humanReviewed=false：家具两候选用到风格但未明确使用更换计划；东京已有Suica／TripIt、家种食材樱桃番茄／薄荷事实在库却不在正文。两阶段三题自动yes不能证明完整偏好利用。单阶段Fissionator命名增益有可见名称事实支持，但最终确认不可见；审计分别留存必要事实／引文、上下文与回答SHA，不把来源命中代替事实命中。

本轮3141请求／3141 attempts，峰值并发二，无重发；input8416552／output3005766，已知11422318tokens，60 closed unknown、0 pending，不是完整账单。提取2775请求／10880502已知／48 unknown，选择54／154137／1，回答161／356365／10，评分151／31314／1。首批979请求、3341219已知及20 unknown；接续2162、8081099及40 unknown，父缺口保留且只加总一次。此前建库阶段2205808与旧unknown1另列，不能称为十一库精确独立成本。公开流程（选择＋回答）配对token比单阶段1.075779、两阶段2.336127；能力阶段不按旧1.5上限淘汰，但本轮完整性／计量及偏好利用均未通过。

两批模型运行墙钟9823.074／19766.515秒，包含冷却及身份校验；已完成公开行平均时延原／偏好／两阶段约16.221／13.425／26.049秒，含选择与评分，不是纯模型时延。新33上下文编码合计约451.174秒、user/system CPU5159.622／39.004秒、最大采样RSS492.457MiB；CPU含并发工作、RSS不是峰值，旧11编码trace不重复计。scheduleSettled=true，complete/meteringComplete/adoptionEligible=false，默认继续current，未启动节省或追加能力搜索；仅开发描述，无正式区间或保留集结论。

最终证据 .cache/memory-wide-100/summary.md、summary.json、coverage-supplement.json；原始unrun-001/report-2bd2b99a-7d24-4c3e-9cee-b184f66b71fc/report.json。公开无原文摘要 docs/benchmark/MEMORY_WIDE_100_REPORT.json。preference-audit-003.json绑定九回答，name-gain-audit.json另列；早期001／002审计及所有失败／快照保留。verification.json确认新身份、全部父冻结输入和两份旧reader公开报告未变；frozen-code保留当前251份源输入、完整构建与六份原生运行库。首批wide源码／测试由已记录改动反向恢复，原文件摘要及整体sourceDigest均精确匹配；首批build只保留原摘要，不声称存有原构建字节。未提交、推送、合并、改展示值或创建Release。

修复后最终gates-003串行typecheck→lint→test→build全通过：1525 tests、1522 pass、3既有skip、零fail/cancelled，约1.919／2.239／372.115／2.041秒，受控文件未变。gates-001失败及首批gates-002通过保留，live期间不改源码、测试、依赖或构建；收尾只补文档／结果。收尾182文档路径、959双语项及diff检查通过；closing-verification.json核对源码／测试／依赖门禁后未变、公开分组／类别／配对逐值等于原报告，九条审计绑定原回答且未改评分。另一次只读models元数据HTTP检查不生成回答，不算模型计量请求；详情network-metadata-001.json。

以下为本轮已结束的运行过程快照。

首批campaign-001于北京时间15:16:09启动、17:59:52结束，38题进入调度，公开61完成、53失败、186未运行；不能写成100题已完成。统一exec会话98386已退出0，owned Node PID36808已结束；输出 .cache/memory-wide-100/run.log，原控制收据 live-control.json。prepare／preflight分别约24.383／2.844秒、退出0；预算null，live期间未改源码、测试、依赖或构建。首批sourceDigest `357bd3d35a31ed0970f23a2cd4a9ce597de12bdd02de4795668da0cba93adea2`、buildDigest `84a5b893cbc9d3c23920dd963839fcdc5b3bf391cd16ec09cd71343499b48f45`。

首批停止原因build_or_encoding_failed：2ce6a0f2第44次提取output4096、status=incomplete且input3937，计量完整，但原宿主断言抛普通Error而被wide误作整批异常；另一路7e974930因此止于24/47。cc539528还有一次completed响应非法JSON（独立解析审计extraction-audit-001.json，零生成请求）。全部请求已结算，已知3341219tokens、20条closed unknown、零pending、峰值二；原报告report-3a0c06dd-a571-4bfd-b151-87cb7e8bae03保留。

只修改wide入口／对应测试，提取incomplete或空输出明确标记样本失败，不提高输出上限、不重试。新增显式prepare-unrun新目录，仅接续62题完全未触及历史；父结果、完整账本、通过的smoke及旧故障／身份冻结，计量新旧分列。prototype-unrun-001已prepare/preflight/report成功，零新请求；继承分组、类别、逐题、配对、建库与用量逐值等于首批。定向8/8通过，原其他Memory源码摘要未变。

修复后gates-003串行typecheck／lint／test／build全部通过，约1.919／2.239／372.115／2.041秒；1525 tests、1522 pass、3既有skip、零fail/cancelled，受控文件未变。181文档路径、959双语项及diff检查通过。正式unrun-001已prepare/preflight成功并启动live，TTY exec52393，owned Node PID12084／父7832，日志unrun-run.log、控制收据live-control-unrun.json。新sourceDigest `582d75b7f87022bfd652c163f5ff0bb47d7e8e1365a4e0ae9c24e8df138c706a`、buildDigest `7bbdfb436bd463ceccdf7044841705bf4ae49da9e47c2704ca7e13bb8f65f7f6`，运行中不改源码／测试／依赖／构建。状态命令 `python .cache/memory-wide-100/status.py .cache/memory-wide-100/unrun-001` 合并显示旧数据，不清除旧失败或unknown；不可重用原started根或修复原失败库。全部100题仍未结算。

北京时间23:00仍在运行（progress-20261105T1500.json）：累计91题有结果记录，公开107完成／166失败；新89库28完成／52失败，2805次请求（2473提取），已知10172916tokens、55条closed unknown、零在途；连续六次网络故障后冷却至23:15:00，剩余九题尚未进入。Node PID12084仍存活，没有新run-state，源代码与构建保持冻结。

北京时间21:34运行中快照（progress-20261105T1334.json）保留：累计71题有结果记录，公开86完成／127失败；新89库21完成／39失败，2133次请求（1850提取），已知7736901tokens、43条closed unknown、零在途，连续四次网络故障后冷却至21:41:35。不因监控工具host换代而重启实验。监控cell可能失效，重新读取状态并确认owned进程即可，实际TTY会话仍可访问。全部100个问题及投影后历史均唯一、holdout historyHash交集零，单独只读审计selection-verification-001.json，未新增生成请求。

北京时间17:30:54的运行中快照：smoke30/30正确；公开计划300项中44完成、31失败，25题已有三臂结果记录（失败不等于获得回答）。新89库有6完成、8失败，另两库分别44/47与43/43 session；645次请求，已知2074295tokens，15条closed unknown、1条在途。服务故障累计15次，60至900秒冷却后继续未运行题，部分时段恢复且有新库完成，不重试失败请求。模型列表独立只读检查HTTP200，未生成模型回答；不能据此归因推理端故障。失败部分库、原始账本全部保留，不能当作完整100题测试或完整账单；后续以状态文件与最终report为准。

最终gates-002四门禁全部通过：typecheck／lint／test／build约2.480／2.686／504.720／4.152秒，1523 tests、1520 pass、3既有skip、零fail/cancelled，受控文件在门禁期间未变。首轮gates-001在项目地图数量用例失败（29!==32），1518pass／1fail／3skip、未build，原日志保留。单独复查该组通过；数量上限用例与枚举时间边界分开，内部测试枚举上限30秒，产品默认5秒与独立timeoutMs=0用例不变，新增诊断信息。真实生产空库red探针（固定响应、零真实模型请求）确认完成检查点可不存在facts.json；新增只读空库加载与存储状态／内容摘要复核，空库不再误报文件故障，部分库仍拒绝。

用户要求将11题扩大到100个不同题目，沿用null总预算；已明确选择网络故障后冷却继续尚未运行的题目，保留失败和unknown且不重发失败。当前既有十五项未提交改动全部保留，原摘要／diff保存在 .cache/memory-wide-100/before.json、before.patch。新增benchmark:memory-wide，不修改旧11题入口和历史结果，不提交推送或改展示值。

固定100题、三reader各一次，共300公开回答项，前置10项三臂smoke共30项；不将重复回答计为新题。原11套完整事实／上下文复用，另89题新建独立事实库；仅从development+unused抽样，原holdout的120题及其historyHash簇排除，旧部分库a3045048继续单列不修复。偏好类别非保留池仅10题，其余五类各18题。种子16716、每个historyHash仅选一题；45题属于此前已研究题，新增89套事实库不等于89道盲题。

prototype-001 prepare/preflight已通过，零模型请求；新增89题有4265个历史Session、约43406841正文字符，建库预计数千请求、可能耗时数小时，不因预算不限而扩大到500题。构建输入只含日期、来源、角色与正文；选题及投影先冻结，grader独立，reader不接收类型／答案／gold来源。每库构建成功才生成BGE/MMR上下文，再由三reader共用；部分库不能冒充完整库。已有共享memoryServiceAdmission保持全局请求并发二、60秒指数冷却上限900秒、受限Retry-After，独立样本服务失败／closed unknown保留后继续；鉴权、余额、身份、存储、隔离、清理或未决故障仍停止整批。定向23/23通过，最终四门禁和实测按后续实际证据记录。

## reader 未运行项显式接续（2026-11-05）

已结算：unrun-001 的48/48项全部completed，46 correct、2 wrong（均为原reader家具题），零新增failed/skipped。112次新请求／112 attempts，input181832／output31757，合计213589tokens；新unknown／pending零、峰值并发二，重试／提取／新编码／新smoke请求零。prepare/preflight约7.822／2.367秒，run约309.638秒，stopReason=null。原30/30 smoke和全部旧结果、187请求、两次unknown保留，原公开 MEMORY_READER_REPORT.json 摘要未变，新报告另存 MEMORY_READER_CONTINUATION_REPORT.json。

合并固定99项为97 completed、2旧infra failed、0 skipped，95 correct；原reader31/33，偏好利用／两阶段各32/33，各保留一条旧故障。家具自动评分原reader1/3、两候选各3/3；双方完成配对各新增两条家具正确答案，未见内容回退。九答案绑定SHA的严格Agent证据审计（replacement/style/actionable）完整通过数为0/3、0/3、1/3：多数虽用风格，却未照顾已知更换计划，或将计划新dresser称为现有家具。两阶段三次选中目标事实仍未稳定用好计划状态；自动偏好评分较宽松，分歧保留、humanReviewed=false，不声称完整修复。

reader新旧已知累计input378916／output55983，共434899tokens，另两次旧unknown；历史建库2205808与旧unknown1另列。原／单阶段／两阶段公开流程已知tokens为87749／93210／203677，含旧故障与未知，不作完整配对成本结论。scheduleSettled=true仅指无剩余skipped；complete=false、meteringComplete=false、winner=null，严格审计及计量门槛未通过，不自动采用或启动节省实测；已停止本批模型调用。

gates-001在测试夹具显式response:undefined违反exactOptionalPropertyTypes时首败停止；删除该可选字段后，gates-002串行typecheck→lint→test→build全通过，约2.018／2.612／438.711／1.931秒，1517 tests、1514 pass、3既有skip、零fail/cancelled，门禁期间受控字节一致。新reader通用实现字节与父批次相同；src摘要 `7c92179cdb6aa29f1130528757f4a1f6b0f2504640ea371dbce0ff2bbfccca75`、build摘要 `c9cd2d624fcb1d7a6f2400dcb087cdc98e75ae05e15e5ff4fafc31e2f91aae56`，父身份另存。完整证据 .cache/memory-reader-continue/summary.md、summary.json、furniture-use-audit.json、unrun-001/report-6d0b38a2-7eb6-486c-b66c-8f2db66d2a2f/report.json。收尾仅补文档与公开结果，不改源码／测试／构建，不提交推送或改展示值。

用户明确“现在继续跑”，在已结束父批次基础上接续48个从未发请求的skipped项；保留49 completed、2 failed、30项通过smoke和两条unknown，不重发失败或重评分，null总预算继续。原十四项未提交改动的字节摘要／diff保存在 .cache/memory-reader-continue/before.json、before.patch，全部保留。新增prepare-unrun和新旧账本／源码身份分列；只允许closed服务／unknown停止，不允许pending、失败伪装skipped或completed缺账本。定向11/11通过，含继承unknown不得由新成功洗白的回归。最终门禁和实际实测随后按证据结算；不提交、推送、改展示值或Release。

## 固定上下文 reader 能力与节省实现（2026-11-05）

最终状态：能力实测因网络故障未完成，家具题未运行，无 winner，未启动节省实测；按冻结协议停止本批模型调用，不重试／恢复。证据入口 .cache/memory-reader-capability/summary.md、summary.json、verification.json；原始 capability-001/report-c93bda2c-7651-4006-a571-273c4ee1b0ad/report.json 与全部失败保留。公开脱敏摘要为 docs/benchmark/MEMORY_READER_REPORT.json。

新 reader 定向最终 11/11 通过，含绑定审计及完整阶段计量门槛。gates-001 在 lint 的 no-unsafe-finally 首败停止，未运行 test/build；补明持久化失败必须覆盖回答成功的局部说明后，gates-002 串行 typecheck → lint → test → build 全通过，耗时约 1.823／1.337／420.144／2.459 秒，1517 tests／1514 pass／3 既有 skip／零 fail、cancelled。门禁期间受控字节一致，收尾仅补文档／公开结果，不改变源码、测试、依赖或构建。

prototype-001 零模型调用；正式 prepare／preflight 约 13.776／2.605 秒，均退出0。离线十一库 18/18 必要证据、4/4 锚点、两条杂志证据均保留，家具第23/24条且与current全文相同。sourceDigest `f7e3d5ac30c3023dee1d0a02240337faffb0e1fe6decb52de5dd1cd641c958bb`、buildDigest `b189948582fadc5220878879c6c498f4ae0833ee485fefa0259a7719d06c2b46`，起点 main `725cc167c5a50260576bee1a51b6e11a176aacee`、dirty tree。756份冻结输入均复核未变，无重新编码／提取／修复旧库。

正式30/30 smoke正确；公开99计划项为49 completed且全正确、2 infrastructure failed、48 skipped。固定每组33分母，原reader／偏好利用／选择后偏好分别17/33、16/33、16/33，完成数17／16／16。杂志各组三次均正确；家具各组零完成、三项跳过，不能声称漏答已解决。两条故障是啤酒题 repetition2 的偏好组 judge 与两阶段组 evidence，同时约19秒后报 und_err_socket／transport_failure、usage unknown。没有底层HTTP状态，无法进一步归因。原report中的严格配对缺口是未完成，不是证实的内容回退；双方完成配对未见答错。

UTC04:21:52记录service_error，全部在途已结算，exec4623已结束。187次请求／187 attempts，input197084／output24226，已知221310tokens，另两次未知，不是完整账单；pending零、峰值并发二、重试／提取零。evidence为27请求／已知59331／unknown1，answer为80／148324／unknown0，judge为80／13655／unknown1；reasoning不另加。smoke已知29597、公开阶段已知191713；历史建库2205808和旧unknown1单列。run约872.466秒，exit0仅表示报告落盘，complete=false、meteringComplete=false。逐项时延含身份校验与评分，不是纯模型时延。普通默认未采用候选；只作开发集描述，不报告正式区间。本轮没有提交、推送、合并、展示值或tag／Release改动。

用户批准 reader 三组能力测试，最新预算为显式 null／总 tokens 不限，替换本轮五十万上限；固定十一题各组三次及十项 smoke，完整时 301 请求，之后只在获选时做节省配对。开始时 main 工作区干净，保留已有 BGE/MMR、失败与历史 unknown，不提交推送或改展示值。家具事实已在 24 条中的第 23 条，历史相同请求曾答对，本轮固定召回以检验利用与生成波动，不把干扰／位置假设记为已证明原因。

新增内部 reader 策略与独立 benchmark:memory-reader，通用模块不含开发题实体／标签；证据选择只返回最多八个唯一可读 ID，完整上下文仍发送，每阶段复核权限／身份。独立冻结预算、账本、提示与计划，既有入口默认五十万不变。新增四项不同实体的偏好 smoke，定向首轮 22/22 通过；随后补并发二与一次计量回归。最终门禁、离线和 live 的实际证据见上方结算，不能用实现或受控测试代替能力成绩。

## Memory 未提交改动审阅与主分支交付（2026-11-05）

用户授权审阅全部 Memory 未提交改动，测试通过后提交、推送并合并 main。开始时二十个相关文件均保存原字节、摘要与完整 diff 至 .cache/memory-submit-review/attempt-001；复用当前检出创建 codex/review-memory-semantic-20261105，未丢弃任何旧修改。核对共享召回、模型资产、标签隔离、权限与取消、预算准入、冻结输入、公开结果与双语文档。默认 current、8000 字符整条正文及原 SDK 语义不变，不重新运行付费实验。

依赖审阅发现 Sharp/libvips 的精确平台包和 ONNX 引入的四个 Blue Oak 包尚未有许可证审阅。读取实际包声明／许可证及官方注册元数据，核对所有锁定平台包的发布 integrity 与 lock 一致，仅在现有许可审阅清单追加十八条精确包／版本／表达式，保留上游 notices、source links 和动态库可替换性要求，不放宽全局 SPDX 规则或授权任意重建二进制。已安装及全部锁定平台元数据检查通过。此前英文文案 CRLF 拦截也核对为与 HEAD／已批准 LF 文本完全相同，仅补其精确 CRLF 摘要，不修改原文或泛化例外。

本轮完整安全扫描 security-001 已通过，包含完整历史／当前凭据、官方依赖审计、许可证及锁 SBOM；scan.success=true、unreviewedSecrets=0。旧扫描失败继续保留，不改写为通过。179 个文档路径、959 项双语及暂存 diff 检查通过。

最终 gates-001 串行 typecheck → lint → test → build 全通过：1506 tests、1503 pass、3 个既有 skip、零 fail／cancelled；约 5.210／2.371／353.815／2.129 秒。所有受控文件在门禁期间字节一致。实际暂存范围为原二十项及两份安全审阅 JSON，共二十二个文件。门禁后只补本交接并重查文档与 diff，源码、测试、依赖、公开实验 JSON 均未变化。远端 PR 和合并后主分支 CI 按实际 GitHub 状态另行核对，不用本地通过代替。

首个提交 f9a16be 已推送并创建 PR #32。PR 首轮安全扫描拒绝新公开报告三项 tokenizer SHA-256；本地提交前扫描不包含尚未进入 Git 历史的 docs，故先前通过不能覆盖该新历史命中。security-002 在新提交历史上重现，核对三项均等于冻结公开模型资产，不是凭据；仅追加该报告 LF／CRLF 两份精确文件摘要，未更改报告、全局扫描规则或模型代码。首轮失败日志保留，修正后安全检查及最终四门禁另存新轮次。 修正后 security-003 全部通过。最终 gates-002 串行四门禁全部通过：1506 tests、1503 pass、3 个既有 skip、零 fail／cancelled，约 1.719／1.206／336.346／1.980 秒；受控文件在门禁期间未变。收尾仅补本交接、文档／双语及 diff 检查，不改变公开报告、模型实现、测试或依赖。

GitHub 推送提示的默认分支一百零二条 high／critical 告警全部来自五份固定 Chalk 历史评测 package-lock，根应用清单零条；只读明细在 dependabot-manifests-002.json。未改写历史夹具或把此类告警宣称已清除。实验的历史源码／构建身份、68982 与 68027 两轮消费和旧失败均保留，不把本次提交验证称为重新实测。提交使用 [skip publish]，Test 保持 PR／main 触发，Release 仍只手动触发，不改展示值、tag 或 Release。


## BGE／MMR 原因排查与新实测（2026-11-05）

用户要求继续查清两条杂志证据低排名原因并换方案；通过后直接用 50 万 input+output 实测。用户同时持续授权后续同范围 Memory 小样本按已有预算直接使用 tokens，不重复询问，默认每独立批次仍为 50 万，不扩成全量或无限额。起点仍为 main，已有十九个未提交文件全部保存原字节和 diff 至 .cache/memory-semantic-diagnosis/before，不提交、推送或合并。

诊断与全部失败保存在 .cache/memory-semantic-diagnosis。E5 问句／词项查询加陈述与引文时，Architectural Digest 名次 99→39、National Geographic 22→12；仅引文反而更差。全精度 E5 仍为 63／21，量化为 99／22；最长 239 tokens，无分窗截断；617/619 条分词往返一致。小型成对重排能逐值复现官方 Berlin 示例，但杂志题不改善，保留该失败。BGE small 仍漏掉目标；BGE base 加词项查询使两个目标进入前八，但直接装入有重复占用。词项 TF-IDF 新颖性原型也未补齐，记录为失败。

选择 BGE base q8／CLS／768 维与固定 lambda=0.7 的 MMR：current 全部原文保持前缀，只对前八候选追加；新政策 semantic-model-gain 与旧 E5 政策分开，模型资产不能混用。共享路径原型正文 7939 字符、两条目标都进入，仍不等于十一题门禁或 QA 成绩。方法选择受已知开发题影响，不是盲测。新增矩阵、内容变更／取消及新政策回归；定向三十项通过。后续已按以下记录完成最终门禁、冻结与实测。


最终 gates-001 串行 typecheck → lint → test → build 全通过：1506 tests、1503 pass、3 个既有 skip、零 fail／cancelled；约 1.738／1.237／361.873／1.987 秒，门禁期间受控文件摘要一致。prepare-bge／preflight 均退出 0，约 131.288／1.631 秒。身份冻结后实验期间没有修改候选。

正式 bge-pilot-001：current／protected 为必要证据 16/18，BGE 直接相关性为 17/18，BGE/MMR 为 18/18；全部四锚点保留、必要证据零损失。新候选逐题 current ID、顺序与全文原样保留，十一题 current 上下文与上一轮逐字一致。MMR 杂志正文 7939 字符，两个目标都进入，selected=semantic-protected-bge-mmr，已通过 semantic-model-gain 后自动 live，无再次询问。

新实测已完整结算，统一 exec 97744 退出 0，run 墙钟约 129.954 秒。六项双臂 smoke 12/12 正确；公开 22 项全部 completed，current 9/11、MMR 10/11，唯一配对增益为杂志题，无原正确题回退。候选答 2（The New Yorker、Architectural Digest），说明 Forbes 已取消、National Geographic 是单期购买；基线答 1。木乃伊两组均 4，最低总售价两组均 $5,150。新 68 次请求均一次 attempt、可靠结算；input 62473／output 5554，合计 68027 tokens，unknown／pending／重试／提取全零，峰值并发二。answer 34 请求／61951 tokens，judge 34／6076；推理不额外重复相加。新 50 万上限剩余 431973，不为花完预算追加重复。

配对公开回答 tokens current／MMR 为 28104／29295，比约 1.042378；本轮完整性、计量、正确数严格增加、原正确题无回退和成本条件均满足，report.adoptionEligible=true。普通默认继续 current，新本地模型仍是显式候选；不据此自动下载资产或宣称保留集升级。两组唯一共同错题 57f827a0 的上下文和实际请求 SHA 均相同（`5e930a8c35057250c36c9a489358f1af64f7c796e6da1ff868f0270e1b85e4f1`），均未提及已可见的 mid-century modern dresser 偏好；不重跑、改分或用之前 10/11 冒充本轮基线。固定开发题、一次重复、自动评分未人工复核，不报告正式区间。

新本地选择编码合计 121.004 秒、user/system CPU 1441.514／3.750 秒，最大采样 RSS 582.9 MiB；RSS 不是峰值，缓存复用、加载与固定 smoke 编码范围见 summary。公开每行回答＋评分平均时延 current 7.117／MMR 6.302 秒，不能由单次样本断言性能优势。完整报告为 bge-pilot-001/report-c8b3cead-04f6-4cd7-bb03-276799db941a/report.json 与 offline.json；主入口 .cache/memory-semantic-diagnosis/summary.md、summary.json、critical-answers.json、paired-audit.json、residual-failure.json。公开无历史正文摘要见 docs/benchmark/MEMORY_BGE_MMR_REPORT.json，保留旧公开报告。

冻结 sourceDigest `f244cc2d01019025b405a82490b2eafcfe6473214361dab5ef70031660ac257e`、buildDigest `c8c25607dccfd5ecf9cb547b0218f886ef37e46881c9450a710c96f64fbf91fb`，模型 revision `4d6cd88e18e51a5e020c2c305726d76ada9c03cf`。上一轮 676 个冻结输入与原 663 个父子输入均未变；历史建库已知 2205808、旧 unknown 1 单列，不迁为本批新消耗。此前完整安全扫描的 CRLF 摘要失败仍保留，本轮未改例外或把它记为通过。

已补双语新入口、Memory／评测协议、PLAN、DECISIONS 和本交接；收尾只补文档与结果，功能、测试、依赖及构建保持冻结身份。未提交、推送、合并、改展示值或创建 tag／Release；未启动保留集或全量，无运行中实验请求。


## 本地语义补充候选与杂志题筛选（2026-11-05）

用户批准固定 E5 ONNX 本机语义补充方案，离线补齐两条杂志证据且保护全部基线后才使用新 50 万 input+output 预算。实现 semantic-protected-075／080、显式模型准备与 prepare-semantic，不覆盖旧清单或改普通默认。已读原协议、旧结果与当前 main，开始时工作区干净。

真实原生加载初次 ERR_DLOPEN_FAILED；本机系统 VC++ DLL 较旧，隔离 Node 目录尝试也失败。用本机 Office 附带、签名 Valid 的三份微软 VC++ DLL 补充至 ONNX binding 自有目录后加载成功；没有替换系统或旧依赖文件。相关副本、摘要与两次失败保留在 .cache/memory-semantic-tools；实际运行库进入实验输入摘要。模型资产在 .cache/memory-semantic-assets/e5-small-q8-002，准备时首次父目录缺失的失败保留。

杂志原型两阈值均未补齐目标：正文 7948 字符，National Geographic 排第 22、Architectural Digest 第 99；不改阈值或上限，不据此启动付费模型。定向首轮 24/25 通过，一项合成 fixture 使用空引文而被既有 schema 正确拒绝，修正 fixture 后通过；后续 26/26 通过。完整门禁与十一题正式离线结果待本轮后续记录，不能用原型或旧实验代替。 新增缓存身份回归后定向 27/27 通过。首次依赖审计有 Sharp 三项 high，定向 override 到上游修复 0.35.5 后 audit-002 为 high／critical 零、metadata low 一项但 advisories 为空，保留该不一致且不声称零漏洞；十二项 expanded 离线 proof-002 在新锁下通过。根锁及两份 evaluator 锁一致，渲染器保持原有精确值。


最终 gates-001 串行 typecheck → lint → test → build 全通过：1503 tests、1500 pass、3 个既有 skip、零 fail／cancelled；约 1.947／1.315／455.465／3.815 秒。门禁前后所有受控文件摘要一致。之后仅补文档及离线结果，不改变已验证源码、测试、依赖或构建。

正式 semantic-offline-001 prepare／preflight／report 均退出 0，prepare 约 187.0 秒。十一套完整库、a3045048 部分库单列；current、旧 protected、semantic-protected-075／080 均为必要证据 16/18、四锚点 4/4，两语义配置新增零、丢失零，全部基线 ID／顺序／正文完整保留。十一题 current 上下文与上一轮 protected-pilot-001 逐字一致。杂志题两配置均 7948 字符，Architectural Digest 名次 99／余弦约 0.784281，National Geographic 名次 22／约 0.800292，均在固定前八名外；不降低门槛或补刊物词典。selected=null、空计划，run --live 明确在读取凭据前拒绝，无 started.json／requests，新 API／提取请求、tokens、unknown／pending 全零。新 50 万预算未消费，不声称已解决语义漏匹配或产生新 QA 成绩。

本地选择编码合计约 161.662 秒、user/system CPU 1819.265／8.531 秒，最大采样 RSS 792.4 MiB；后者不是峰值，两个阈值共用实例缓存，加载及固定 smoke 编码另计。完整事实、原文、角色／时间、排名与逐题得失在 report-6223e68d-965b-4d90-85bc-64ef5feef5c6/offline.json；汇总入口 .cache/memory-semantic-recall/summary.md 与 summary.json。663 个旧输入摘要未变，历史建库已知 2205808、旧 unknown 1 继续单列。

冻结 sourceDigest `8542c11d8e3e6c5ccbd1574e528c7515cf75051780692c15f818e36ee3b29569`、buildDigest `350acc09aa337736f81a5f48f596f32f7e089e9097eb9e579d4a1fa588feae22`；模型 revision `761b726dd34fb83930e26aab4e9ac3899aa1fa78`，五份资产及原生运行库进入输入清单。真实合成编码检查通过，未把固定开发题的原型排名当作独立盲测。

额外完整安全扫描不记为通过：scan-001 缺少必填输出参数而失败；scan-002 下载工具遇 UND_ERR_RES_CONTENT_LENGTH_MISMATCH；scan-003 完成 secrets 阶段后拒绝既有 en.json 的 CRLF 原字节摘要。核对其 LF 内容与 HEAD 完全相同且摘要已批准，其他命中均为已批准合成 fixture；原始失败、脱敏报告及 security-scan-003-analysis.json 保留，未改无关文件、放宽例外或跳过规则。scan-003 未执行后续 audit／license／SBOM；单独官方依赖 audit-002 高危与严重为零，low 元数据缺少明细的局限仍保留。

已同步双语入口、Memory 专题、评测协议、PLAN、DECISIONS；普通默认继续 current。没有提交、推送、合并、改展示值或创建 tag／Release；不启动保留集、全量或新参数搜索。后续若研究其他模型或查询表达，应建立新方案与证据目录，不能把本轮失败改成通过。


## 剩余六文件审阅与交付（2026-11-04）

用户授权检查剩余六个未提交文件，修正问题、跑测试后提交／推送并合并 main。基于已合并的 MCP 修复 d50932d，在当前检出创建 codex/review-bing-mcp-20261104；没有 stash、reset 或丢弃旧修改。初始六文件原字节摘要和完整 diff 保存在 `.cache/bing-mcp-review-20261104/attempt-001/`，本轮同时补本条交接。

原改动包含 Bing a1 点击链接解码与来源去重、双语说明、公网读取边界回归，以及 MCP 45 组重定向测试分别创建／关闭 dispatcher。已核对 createMcpHttp 与 runtime 的策略失败回调；独立客户端与生产永久退役连接语义一致，全部目标、状态码、HTTP 方法、禁止下一跳和凭据断言保留，仅将注释明确为生产行为。

审阅新增两个确实失败的边界回归：带凭据的 Bing 包装 URL 会在解码后绕过原 URL 凭据检查；不正确的 Base64 填充也可能因移除等号后比较而被接受。修复前 web 定向为 16 tests、14 pass、2 fail，原日志 review-red-001.log 保留。现在包装和目标均拒绝 URL 凭据，编码只接受无填充或正确填充形式；保留标准及 URL-safe 字母、UTF-8 和最大 URL／载荷边界。新增正常填充与 Unicode 正例，底层公网读取校验不变，不声称原缺口已经造成安全事件。

修复后 focused-001 的 Web／MCP 安全定向组 31/31 通过，零失败／跳过，约 14.2 秒；包含全部 45 个重定向组合、外层和目标凭据、Base64 填充、Unicode、私网目标拒绝及来源去重。178 个文档路径、959 项双语检查及 diff 检查通过。最终串行门禁保存在 gates-001，当前成功的定向证据不替代完整门禁。

最终 gates-001 串行 typecheck → lint → test → build 全通过：1495 tests、1492 pass、3 个既有 skip、零 fail／cancelled；约 1.967／1.405／391.802／2.075 秒。全部受控文件在门禁前后字节一致。之后只补本条交接、重查文档与双语，不改变已验证的代码或测试；提交包含原六个文件及交接共七个文件，PR／main 结果仍须按远端实际记录核对。

命令、SDK、依赖及展示值保持兼容；本轮没有模型请求、实验重跑或 tag／Release。提交使用 [skip publish]，保留 PR 与 main 全部 CI；最终门禁及远端结果按实际执行另行记录。


## MCP 清理与主分支 CI 修复（2026-11-04）

用户授权检查 main CI、修复两项本地 MCP 清理失败，测试通过后提交、推送并合并。基于 main d3246c4 建立独立 codex/fix-mcp-cleanup-20261104 检出；原六个 Bing／MCP 未提交文件保存字节摘要并保留，不进入本次变更。PR #29 已实际合并，不能再将当时的本地 gates-003 失败称作通过。

主分支 Test 41839888873 实际为 Windows PTY cancellation 的裸 PID 退出断言失败（1482 tests、1470 pass、1 fail、11 skip）；Linux portable 和 security 成功。此前本地两项默认沙箱 MCP discovery/filter 的 hook 清理失败仍保留。无负载串行 32 项及四并发 132 项固定 MCP／PTY 复现未报错，不能据此清除旧失败。原生管道 EPIPE 注入在已确认进程退出时重现相同上层 MCP unresolved 错误，退出凭据为 confirmed_exited；旧日志没有底层错误，不能断言原两次均由 EPIPE 触发。

stdio close 现在依据 owned terminate 凭据处理通信／启动错误；真正 unknown 和清理故障仍失败。runtime 将 transport 的资源关闭 Promise 独立于 SDK 引用保存，SDK onclose 清除 transport 后也必须等待并传播失败。新增五项受控 MCP 回归，修复前四项失败、修复后五项全通过；同一真实 EPIPE 注入修复后关闭成功，未追加模型请求。

PTY 透传既有 cleanupStatus 字段；未知凭据回调与用户取消共用一次有界清理，避免重复关闭控制台。新增三项受控回归验证提前控制台退出不能提前结算、未知状态继续失败及正常退出等待。Windows 真集成将原始 PID／创建身份与 Job 退出凭据绑定，保留不配合的 detached 后代覆盖；不以可能失效的裸 PID 操作清理，也不把旧 CI 断言失败确认为 PID 复用。首轮定向 17/18 通过，unknown 触发重复 kill 的用例失败；修正共享清理后 18/18 通过。

关联 MCP／PTY／进程完成回归 focused-001 全部通过：80 tests、80 pass、零 fail／skip，约 19.6 秒；typecheck、lint、178 个文档路径和 959 项双语检查通过。最终串行四门禁另存 gates-001，以实际收尾结果记录，不沿用旧主分支或定向测试代替。

首轮 gates-001 四门禁全通过：1490 tests、1487 pass、3 个既有 skip，约 1.936／1.346／392.786／2.015 秒。收尾审阅新增已关闭控制台拒绝再次 kill 的受控场景，原收尾路径误报 cleanupFailed（定向 2 pass／1 fail）；现仅在控制台尚未退出时执行关闭，仍等待同一 Job 凭据。该两行修正后的最终四门禁另存 gates-002，不将首轮结果套用于更新后的代码。

最终 gates-002 串行 typecheck → lint → test → build 全通过：1490 tests、1487 pass、3 个既有 skip、零 fail／cancelled，约 1.980／1.453／410.121／1.921 秒。两项原生 MCP 用例及 PTY 退出、后代与受控回归均通过，门禁前后全部受控文件字节一致。收尾仅补本条交接和检查文档，不改变已验证的源码、测试或依赖；提交及合并后的远端 CI 仍按实际 GitHub 结果另行核对。

本轮证据位于 `.cache/mcp-cleanup-fix-20261104/attempt-001/`，包含原 main CI 日志、复现、修复前回归及后续门禁。当前未改展示值、依赖或实验结果；不创建 tag 或 Release。提交使用 [skip publish]，保留全部 CI；只有最终检查通过才合并。


## 主分支合并交付（2026-11-04）

用户明确授权合并此前已推送的 Memory 优化与 README 实验结果。本批通过 [PR #29](https://github.com/VinceTree/Everpeace/pull/29) 进入主分支，包含 b30f993、45b1bf7、7ff8c35；旧 PR #27 仅覆盖更早交付。先在独立检出同步 main。首轮 CI 的 Linux portable 因 Go Session 测试错误地要求 Windows 文件读取成功而失败；保留真实工具往返、Session 恢复、三次请求及 45 tokens 断言，在非 Windows 明确检查 FILE_ACCESS_UNAVAILABLE。安全扫描因静态英文文案与合成脱敏 fixture 的完整文件摘要变化而拒绝；核对内容后只追加两份精确摘要，不扩大路径或规则例外。生产代码、默认策略和依赖不变；须在修正后的 Windows 全量、Linux portable、安全扫描及 Required checks 成功后合并，不绕过保护。

首轮 Windows 另有两项测试失败：召回并发检查以固定 5ms 假定两个 provider 已同时进入，取消检查将冷 PowerShell 启动计入 12 秒取消时限。改为 provider 双请求事件屏障，以及 ready 后的单调取消计时；取消仍限定 12 秒，并新增确认进程树退出断言，整体 30 秒仅容纳启动与后续命令。原 29b81e4 的重新检查与本地四门禁均已通过；上述两个测试修正仍须独立再跑最终四门禁和 PR Required checks，不能沿用此前成功。

5c7938a 的本地 gates-002 四门禁全通过（1482 tests、1479 pass、3 skip），PR 的 Linux 与安全通过；Windows 仅余 memory-batch 的同类 10ms 并发峰值假设失败，原日志保留为 ci-004-windows.log。该用例也改为双 provider 进入屏障，保留四请求排队、峰值二、缓存、unknown 恢复及用量断言；移除不再使用的 delay 导入。已扫描其余 Memory 正向并发断言，服务暂停测试的等待仅用于持有许可时不得准入的负向检查。最终本地四门禁另存 gates-003，不把此前通过算作新提交验证。

既有 Bing／MCP 六个未提交文件保持原字节并留在本地，不进入 PR。本轮不启动模型请求或新实验，不修改默认检索、展示值、tag 或 Release；使用 [skip publish]，保留 CI。原实验冻结摘要与结果仍绑定原身份，合并不构成重新实测。实际合并状态与 SHA 以 PR 和远端 main 为准，检查及工作区保留收据在 `.cache/memory-fact-preservation/merge-main-001/`。


## README 实测与外部对照公开摘要（2026-11-04）

用户在代码推送后要求同步 README 的本轮结果并与其他 harness 对比。代码已通过前述独立提交门禁并推送，代码提交为 45b1bf724a1283d6fc911eebae8254991154b0b2。新增中英文 Memory 实测段与 docs/benchmark/MEMORY_RECALL_REPORT.json，公开逐题标签、完整分母、冻结源码／构建摘要、用量、唯一同输入评分差异及未默认采用结论；不公开历史正文、凭据或本机路径。

本地小样本继续为 current 10/11、protected 9/11，68982 新 tokens、无新 unknown/pending，未重新提取。已按原始公开 Hindsight 文件 SHA 186cf0b05a5cbdd8223cea4336d5585a11677f774ddb7c743637c1e9c19a5222 对齐相同 11 个问题 ID 及逐字相同题面，外部标签为 11/11；全量 473/500。公开 manifest 的压缩 SHA d0bcc75fb4060f0a395239a353d2066d3f7d252bbe16d674c951d9855deaf9cf 与原收据一致。仅重算公开输出，不是重跑系统或同条件比赛，历史语料身份仍未核对。

已重新读取 Hindsight、Mastra、Zep、DS Harness 固定 revision、OpenCode、Claude Code 的一手页面。Mastra 分类计数微平均为 468/500＝93.60%，作者六类宏平均 94.87% 另列；Zep 为 451/500＝90.2%。README 同时列出回答／评分模型与上下文口径，明确 11 题开发子集、500 题发布成绩、字符与 token 预算不能直接排名。完整 DS Harness／OpenCode／Claude Code 仅对照文档机制，同条件实际分数标为未运行；Go 只是本轮模型服务。

本轮只修改文档和公开 JSON，不启动新模型请求，不改代码、依赖、默认策略或展示值。沿用刚完成的代码四门禁；另核对文档链接、双语、逐题和各汇总数字、公开数据摘要与 Git 范围：178 个文档路径／链接、959 项双语和暂存 diff 检查通过。本轮未重复 test/build，不将历史通过冒充新执行。继续使用 [skip publish] 提交推送，不打 tag 或创建 Release，Bing／MCP 的原有修改保持本地。


## 提交交付：事实来源与证据保护（2026-11-04）

用户已明确要求提交并推送。本次提交包含 Memory 事实捕获、消息来源回读、BM25／保护式聚合、独立计量实验入口、所需兼容端点接入与回归；共 85 个相关文件。Bing 网页解析及其文档／测试和原 MCP 测试调整留在工作区，未混入本次提交。双语入口同步说明普通完成对话捕获事实、编码经验仍要求 verified。

对实际暂存树建立独立临时检出验证，不依赖工作区内未提交的网页／MCP 修改。21 项 Python 回归通过。首轮 submit-001/gates-001 的全量测试为 1482 tests、1478 pass、1 fail、3 skip，未执行 build；失败为以固定 20ms 假设 provider 已准入的取消测试。两个相关用例改为等待模拟 provider 真实进入事件，保留用量、取消、禁止后续准入断言，定向 12/12 通过；只改变测试同步，不改变生产模型行为。

修正后 submit-001/gates-002 串行 typecheck → lint → test → build 全通过：1482 tests、1479 pass、3 个既有 skip、零 fail/cancelled；四项约 1.988／1.28／425.045／1.996 秒。177 个文档路径／链接、959 项双语与 diff 检查通过。验证后的提交内容仅补本条交接，功能、测试、manifest 和依赖保持与验证树一致。日志和冻结树收据在 `.cache/memory-fact-preservation/submit-001/`。

当前默认继续使用 current；protected 保留为已验证候选。此前真实 reader 的 68 次请求与 68982 tokens 仍绑定其原冻结身份，不迁移为本次提交的重新实测；本轮提交验证没有新模型请求。提交目标为当前 codex/source-candidate-evidence-2026-11-01 分支，使用 [skip publish]，不使用 [skip ci]，不改展示值、不创建 tag 或 Release。工作流核对：Release 仅手动触发；Test 在 PR 或 main 推送时运行。本条交接与代码一并提交，提交 SHA 见 Git 记录。


## 本轮：先保护基线证据，再以新授权运行 reader（2026-11-04）

用户明确要求继续优化证据聚合，优先解决木乃伊数量、最低售价丢失；离线筛选后直接使用 50 万 input+output tokens 做小样本预测，不再询问。新增 protected：current 的全部条目和顺序原样保留，再用空余正文预算补充局部词项关联事实。无主题词典、标签输入、模型提取或来源 ID 前缀关系推断，正文仍为 8000 字符整条装入。生产默认继续 current；本轮 QA 未满足默认采用条件。

本轮显式新增 prepare-protected／preservation-repair 验收，独立于原 prepare／evidence-gain；这是按本次“先修复丢失再实测”目标建立的修复验收，不把无新增证据伪装为通过旧门槛。protected-offline-001 在十一套完整库中保留全部 current 条目，恢复旧 aggregate 两条丢失并保留四个锚点，16／18 必要证据、相对 current 新增零。a3045048 部分库继续单列；旧 aggregate 仍为 14／18。原型与设计在 protected-design-001.json、protected-prototype-001.json，均零模型调用。

19 项定向回归通过，覆盖数量／最低价／否定／时间、完整基线前缀、预算、两跳有界关联、修复政策与旧增益政策并存。首次局部原型未获得新增必要证据，保留该结果；不声称修复已提升 QA。聚合关联只可能在剩余空间添加事实，也可能带来无关上下文，须以同身份 reader 实测判断。

protected-gates-001 串行四门禁全部通过：1485 tests、1482 pass、3 个既有 skip、零 fail/cancelled；约 1.70／1.20／433.92／2.20 秒，exec 50977 已退出 0。最终 sourceDigest `7bb6d184a8d0f3d20bc60874f841d418a3b873c87354c1ed7a241928c54cd657`、buildDigest `bd73fc02cff0ae511c890528f9e386d5dc62c388248e94bc26aac1566b90354d`；门禁、prepare／preflight、实际请求及收尾身份均一致。

正式新批次 `.cache/memory-fact-preservation/protected-pilot-001/` 已结算，exec 92893 退出 0。六项 smoke 双臂 12/12 正确；公开 22 项全部 completed，无失败或跳过。current 10/11、protected 9/11；木乃伊两组均答对 4，最低总售价均答对 $5,150（$5,000＋至少 $150）。新 68 请求全部可靠结算，input 62315／output 6667，共 68982 tokens，reasoning 不另加；新 unknown／pending 均零，峰值并发二，墙钟约 126.2 秒。answer 34 请求 63002 tokens，judge 34 请求 5980；提取请求零。配对公开回答 current／protected 为 28784／29507，比例约 1.0251；50 万总预算未耗尽，不追加重试。

唯一评分回退 57f827a0：两组完整上下文相同，实际回答请求 SHA 均为 `5e930a8c35057250c36c9a489358f1af64f7c796e6da1ff868f0270e1b85e4f1`。current 回答包含 mid-century modern dresser，protected 的这次生成未提及该偏好。不能将同输入的单次生成差异归因为聚合，但原分数与采用失败保留。仅猫名、杂志题正文发生变化；杂志仍未补齐语义缺口，两组均答 1、标准 2。没有复跑、改分或缩小分母；固定开发题一次重复、自动评分未人工复核，不给正式区间或保留集升级结论。

主交付 summary.md、critical-answers.json、regression-audit.json、verification.json；完整报告在 `report-3b444203-4e87-4ba2-acda-c5eb1cc08972/report.json`，offline.json 保留修复政策及逐题得失。核验 663 个原输入文件字节摘要未变；11 题 baseline ID、顺序和正文前缀全部保留，四锚点引文可见，两个旧丢失全部恢复。父子旧已知 2205808 与 unknown 1 单列，不作为本批新消耗，不清除历史缺口。

已更新双语 README、Memory／评测协议、PLAN、DECISIONS 与交接；不提交、推送、改版本或启动保留集／全量。下一步若继续改进，需要解决杂志题等词项之外的证据关联，并用重复采样研究同输入输出变化；该建议不自动启动新请求。最终 177 个文档路径／链接、959 项双语及 diff 检查通过；收尾再次核对当前身份与全部证据文件摘要一致。本轮实验已结束，无运行中实验进程。


## 本轮：本地词项与多会话聚合未通过离线筛选（2026-11-04）

用户批准本地检索路线及新的 50 万 input+output tokens reader 实验预算；live 以必要证据正增益且无损失为前提。当前已实现共享 current／terms／aggregate 选择器、独立 benchmark:memory-recall 的 prepare／preflight／run --live／report 入口及回归。生产默认继续 current，不重新建库、不访问保留集、不恢复旧失败；本轮真实模型与提取请求均零。

初步消融 aggregation-design-001：11 个完整事实库，a3045048 的部分库单列。固定审计表 evidence-audit-001.json 共 18 条必要证据，current 16／18、terms 16／18、aggregate 14／18；锚点分别 4／4、4／4、3／4。terms 没有新增必要证据；aggregate 丢失 18dcd5a5 的 Mummies (4): 与 91b15a6e 的梳妆台至少 $150。按已批准筛选规则，两候选均不进入 live。来源计数求和 124／116／174，不能将来源数量增加当作证据改善。

杂志题的 current／terms 正文为 6728／1499 字符，但必要证据均只命中 New Yorker 与 Forbes 取消；Architectural Digest 与 National Geographic 购买事实仍未进入。购买不等于订阅。旧报告所称来源覆盖下降，在该题具体是 gold 来源集合替换、命中数量仍为三；不能凭来源数量判断关键证据完整。

首次定向回归暴露 unknown 响应虽然关闭 gate、仍可被包装器返回的问题，已显式拒绝停止后的返回；初次失败输出保留在本聊天工具记录，无真实请求。新增实际项目 hash 路径读取，避免枚举同 store 其他项目；因此 aggregation-gates-001 运行期间发生源码变化，只作中间证据，最终必须另从 typecheck 串行重跑四门禁。首轮实际全部通过：1481 tests、1478 pass、3 个既有 skip、零 fail/cancelled，约 1.70／1.23／410.09／2.37 秒；因为源码变化，不作为最终身份门禁。最终 aggregation-gates-002 从 typecheck 串行重跑全部通过：1482 tests、1479 pass、3 个既有 skip、零 fail/cancelled；四门禁约 2.06／1.22／407.13／2.19 秒。exec 97717／36204 均已退出 0，无运行中实验进程。

最终交付 `.cache/memory-fact-preservation/aggregation-replay-001/summary.md`、cases.json、audit.json、selection.json、manifest.json 与 verification.json；详细逐题报告为 `report-1b880409-2da9-4f3f-8a4d-7e3b49521654/offline.json`。prepare／preflight／report 实际执行通过；手动调用 run --live 验证无合格候选时在读取凭据前拒绝，live-guard.log 保留预期拒绝，started.json 与 requests 均不存在。本轮真实模型、提取及新 tokens 均零，QA 正确率为 null，50 万授权额度未消费且不自动用于下一轮。

最终 sourceDigest `e95ab51a125e1f222c271d85e9801d438201d629cd9271558c647df960ab755c`、buildDigest `1ef1201a8e943984a5ae161e5bfeae146d0e431a1579d87e021c47a52937badf`；门禁前后源码一致，最终清单与构建一致。663 个原输入文件摘要未变；current 的 11 题 ID 与完整正文和 recall-replay-002 逐字节一致。父子 631 条请求唯一、全部 settled／openRequests=0；已知 2205808 与旧 unknown 1 保留，不计入本批新消耗。verification.json 冻结证据文件摘要与门禁结果。

已同步中英文命令、Memory 专题、评测协议、PLAN、DECISIONS 和交接；最终 177 个文档路径／链接、959 项双语及 diff 检查通过；收尾再次核对当前身份及全部证据文件摘要一致。本轮没有提交、推送、修改版本。下一步若继续研究，应优先考察必要证据约束或语义缺口；当前通用来源惩罚不能默认启用。上述为后续建议，不自动授权新实验。


## 本轮实验速览（2026-11-04）

已完成用户要求的顺序：先补跑 pilot-002 的 skipped，再优化召回。评测沿用本机 Go／deepseek-v4.1-flash；原批次与失败记录完整保留。本轮没有提交、推送或发布。

| 阶段 | 实际结果 | 计量与证据 |
| --- | --- | --- |
| 原排序下补跑 | 11/11 skipped 完成；合并后 Memory 6/12 正确、BM25 4/12 正确，原 2 个 failed 保留；共同完成十题为 6/10 对 4/10 | 新增 272 请求、985484 tokens；父子累计已知 2205808，父 unknown 1 保留，新增 unknown／pending 均零。原始记录在 `.cache/memory-fact-preservation/pilot-003-skipped/` |
| 新 BM25 排序离线回放 | 木乃伊数量 213→15、奶精偏好 353→6，均进入 8000 字符正文；Luna／啤酒锚点仍保留 | 复用 11 个完整事实库，1 个部分库单列；模型／提取请求均零。报告在 `.cache/memory-fact-preservation/recall-replay-002/summary.md` |
| 最终工程验证 | typecheck → lint → test → build 全通过；1466 pass、3 个既有 skip、零 fail | `.cache/memory-fact-preservation/recall-gates-001/`；最终身份与输入摘要见 `recall-replay-002/verification.json` |

必须区分：补跑问答成绩属于旧排序，不能记为新排序的 QA 成绩。新排序只通过离线召回验证；gold Session 总覆盖 16→17，但 `1a8a66a6` 来源覆盖下降，尚不能证明普遍质量提升或达到保留集升级门槛。当前没有运行中的实验进程，不自动重试旧 failed、清零 unknown、重新建库或启动付费／保留集／全量实验。

下一步建议是审查多 Session 的覆盖下降与证据聚合；如需真实回答验证，另建与当前新身份一致的批次，并按用户后续明确授权执行。下面保留详细实施、故障、验证与历史批次记录，历史“运行中”文字不代表当前进程状态。

## 当前：skipped 已全部接续，BM25 召回候选完成离线验收

用户最新要求先继续 skipped，再优化召回。新增 prepare-skipped 只运行原 11 skipped（Memory 5、BM25 6），13 条 completed／failed 与六项通过 smoke 带父来源保留，原 2 failed 未重试。父请求必须关闭；父 unknown 只保留披露，不清零，子批次新错误仍严格停止。父子输入、报告和账本摘要冻结；两个批次各自的 200 万预算与用量分开，不重复累计。

pilot-003-skipped 已完整结算，exec 29710 退出 0：11/11 新项 completed，无新增失败／跳过／unknown／pending。272 次新请求、985484 known tokens；父子累计 known 2205808，父 unknown 1 保留。合并公开 24 项为 22 completed／2 failed／0 skipped：fact-memory 10 completed、6 correct／12，bm25-history 12 completed、4 correct／12；双方成功十题为 6/10 对 4/10。新增 Memory 3/5、BM25 0/6。该成绩属于原子串排序，父子评测源码不同，不是新排序 QA 或正式质量门槛结果；仍无正式区间。analysis-003-skipped/report.md 区分本批请求消耗与父 known／unknown，并按 retainedFrom 读取原事实；settlement-verification.json 冻结接续收据。

接续候选 sourceDigest 4a9feb674c9940b66a25ffd921022da065e405fb9c043f88e43e0b7a0db9fe31，buildDigest 09361a982dbf05df9e03a17689e71ab363ecb71aa63536abbb11f0650ea7e793；启动和结算一致。skip-gates-001 的 test 曾出现两项 Windows ProcessCleanupError（context-pruning 首项、file-attachments 缺失路径项），1461 pass／2 fail／3 skip，未 build 或调用模型。相关两文件串行复查 16/16 通过约 11.3 秒；未改无关实现或删覆盖，根因未确定，日志保留。skip-gates-002 从 typecheck 重跑全部通过：1466 tests、1463 pass、3 个既有 skip、零 fail/cancelled；约 2.49／1.55／466.42／3.47 秒。exec 22912、15848 分别已退出 1／0，均不再运行。

确认该批次关闭后才改生产 Memory：src/memory/retrieval.ts 共享完整词项 BM25 k1=1.2、b=0.75，NFKC、小写、英文功能词过滤、Han Unicode 双字片段和路径／标识符；先过滤 active／到期／来源资格，再统计当前范围词频；相关性优先，原元数据只处理同分。保持 8000 字符整条正文、提取、事实、来源和公开 SDK。bm25-history 原文基线未改。ranking-prototype-001.mjs 与 recall-design-001.json 保存首个原型／既定参数，recall-baseline-sources-001 保存原排序源码，不污染或覆盖已运行实验。

replay-memory-recall.mjs 只读现有父子事实，先召回再读取标签，使用共享生产 snapshot；事实及结果输入摘要前后一致，零模型／零提取／零新 QA。最终 recall-replay-002 覆盖 11 个完整库，1 个部分库单列。目标和引文进入正文：木乃伊 213→15、奶精 353→6，Luna 3→1、啤酒 1→1 仍保留。gold Session 总覆盖 16→17，但 1a8a66a6 的来源覆盖下降，保留为限制，不能称为通用质量提升。初版 recall-replay-001 原样保留；其 summary id 为事实 ID，002 已独立加 questionId，排名和结果不变。

最终 recall-gates-001 串行四门禁通过，约 2.17／2.81／484.46／4.03 秒；1469 tests、1466 pass、3 个既有 skip、零 fail/cancelled，exec 35797 已退出 0。Memory 定向回归 107/107 通过。最终 sourceDigest b67d0f4867e9f10d7736d4b3498761d093ba55b525b1b68f09c22b0ab85fc142、buildDigest 360a6244705cf33e0c90619b3b81f6ae09e6a27b800e55e4be611aea7ae1f751；主交付 recall-replay-002/summary.md、report.md、replay.json、identity.json。verification.json 已核对来源／构建一致、四锚点引文进入预算、原输入摘要不变，父子 631 请求唯一且全部关闭、旧 unknown 1 保留；排序阶段零模型／零提取请求。

召回优化阶段没有追加付费请求、重新提取、改变旧问答或自动启动新批次。新排序尚无真实 QA 结果，不宣称通过保留集正式升级门槛；未提交、推送或改版本。中英文命令、Memory／评测专题、PLAN、DECISIONS 已同步；最终 177 个文档路径／链接、959 项双语及 diff 检查通过。

## 当前：pilot-002 已因网络错误停止，修复后效果分析完成

用户授权先跑六项 smoke，再做同一 12 题 Memory／BM25 对照。本轮新独立目录 .cache/memory-fact-preservation/pilot-002/，authorization.json 登记 200 万 input+output 上限；旧清单与旧实验保持原状，不继承无限额。来源链已验证候选 sourceDigest e027e0576aaa25b056c66ec1b1736bc30e823da88fc820ffcada31cd24192420、buildDigest d7ff552f92f84febf16873fff4fa9adb92a99af3bb266da1c689074187d2115f，启动、运行中与收尾身份一致，生产源码和提示未改。四门禁沿用同身份 source-gates-002；本轮只增加离线分析脚本及文档，没有重新构建或付费重试。

exec session 59776 已退出 0 并写出 run-state；exit 0 不是实验完整。北京时间 2026-11-04 16:31:41，57f827a0 的回答请求网络错误 und_err_socket／transport_failure 触发 service_error 全局停止；该请求 settled、usage incomplete，未知用量一次。a3045048 的在途构建可靠结算后受全局停止影响，保留失败；pending 零。没有自动重试、续跑或扩预算，也未启动保留集、全量或新编码 pilot。

六项 smoke 6/6 正确，6025 tokens。公开计划 24 项全部有状态：11 completed、2 failed、11 skipped。Memory 5 completed／2 failed／5 skipped、3 correct／12；BM25 6 completed／0 failed／6 skipped、4 correct／12。双方成功配对 5 题：Memory 3/5、BM25 4/5，独对 0／1，均错 1，均对 3；不能称为全 12 题结果或质量提升。自动评分未人工复核，不报告正式区间。

359 次请求：extract 324、answer 18、judge 17，峰值并发二，墙钟约 19.2 分钟。已知 input/output 为 903327／316997，共 1220324 tokens，另有一次未知，不是精确总消耗；reasoning 已包含于 output。提取 1189761、回答 27421、评分 3142；提取约占已知 97.5%。Memory 失败样本已知消耗 234139，未知回答仍另列。共同成功五题计量完整：Memory build/answer/judge 为 952801／12335／1072，BM25 为 0／10183／913；单独回答 tokens 比约 1.21。一次建库答一道题的实验成本不能外推长期生产查询成本。

已完整构建 6 套历史，另 1 套 9/53 个 Session；存储事实 4236，拒绝无效事实 67。没有再次因单条引文无效而整题失败。Luna 事实第 3、啤酒类型第 1，均被召回并答对。木乃伊题保存 Mummies (4):，却排第 213，14 条召回事实只取到 gold Session 的背景；奶精偏好已存却排第 353，22 条召回漏掉关键原料和低糖省钱目标。两例为已存未召回；等权子串匹配让常用词命中压过关键实体，是有证据的机制解释，尚未验证替代排序收益。生产来源工具已实现，但无工具 reader 未测其收益。

只读产物：analysis-002/ 的 report.md、summary.json、cases.json；comparison-003/ 的 effect-analysis.md 为主要中文结论，comparison.json／selected-evidence.json 为可复算汇总，case-audit.json 与 reproduce-audit.mjs 复现四个锚点，逐题共享生产 snapshot 回放 ID 与原请求一致。comparison-002 为补齐配对成本前的中间分析，保留；comparison-selfcheck-001 是旧批次自比较自检，无模型调用。新 scripts/benchmark/compare-memory-fact-pilots.py 实际账本复算通过。一次交接写入遇 Windows OSError 22，原文件完整后用 apply_patch 完成，不是模型服务故障。

下一步建议仅离线回放现有事实的检索排序及来源上下文，确认有效再另行授权少量 reader；没有自动实施新生产策略或启动新批次。预算未耗尽不等于允许重试未知请求。最终 177 个文档路径／链接、959 项双语和 diff 检查通过；comparison-003/verification.json 冻结请求及分析文件摘要，复核 359 requests＝359 attempts、无重复消费、无未决请求，保留一项 unknown；与启动 manifest 的源码／构建身份一致。

## 当前：事实来源链完成，离线证据与最终门禁通过

用户批准实施“事实 → 实际消息 → 原文回读”，本轮仅离线，不继承旧预算、不重跑旧失败、不启动保留集或全量。原 015 的两个 pending 和首轮 pilot 的失败继续保留。沿用既有 dirty checkout，未提交、推送或改版本。

宿主历史服务新增 beginMessageCapture／resolveMessages，以独立的本轮边界绑定实际 context_append 消息，按完整顺序、角色、脱敏正文核对。真实事件引用沿用原 history 格式；模型工具 prepared-step EOF 不变。source 与引文 UTF-8 偏移贯通 FactSource、事实、队列和恢复，最终助手消息落盘后才绑定；原始消息时间与导入时间分开。共同消息投影保留布局，分窗不拆 Unicode 代理对，裁剪或脱敏改变来源时明确降级未绑定。memory_lookup 保持旧字段，新增 lookup.sourceStatus／read，旧 ID 和搜索回退兼容。提取提示、无效引文逐条拒绝及排序保持现状。

新增 source-chain.test.ts、共享离线 fixture 和 scripts/benchmark/prove-memory-sources.mjs。固定响应验证真实 Session/Memory 存储，覆盖姓名、助手建议、数量、重复正文、状态更新、重启、压缩、跨 Session、UTF-8 分页及失效来源；不报告模型 QA 成绩。新增宿主扫描不完整／不扩大工具边界测试和来源布局归一化回归。定向组第一轮 152 项：151 pass、1 个既有 symlink skip；之后补充归一化回归进入完整门禁。初次定向发现测试响应只返回 output_text 而没有持久化的 message，修正为真实协议响应后来源链通过；初次 typecheck 缺 titlePending 的 fixture 已补齐。

首轮完整门禁 .cache/memory-fact-preservation/source-gates-001/ 全部通过：1464 tests、1461 pass、3 个既有 skip，零 fail/cancelled。复查发现同正文不同轮次会在旧捕获队列身份中碰撞，已将宿主事件引用纳入新任务身份，旧无绑定任务保持兼容；新重复对话／同版本幂等回归通过。最终候选 source-gates-002/ 从 typecheck 串行重跑全部通过：typecheck／lint／test／build 约 1.74／1.25／336.54／1.90 秒，1465 tests、1462 pass、3 个既有 skip、零 fail/cancelled。本轮外部模型请求为零。

离线证据目录 .cache/memory-fact-preservation/source-chain-001/：report.md 为中文报告，evidence.json 冻结源码／构建身份与 fixture 摘要，history-reads.json 保留实际历史工具返回。13 个场景中精确绑定 7、重启压缩后的精确回读 1、搜索回退 1、来源不可用 4；真实工具记录有 9 次正确原文回读、4 次预期 not_found、7 次证明宿主捕获不扩大模型 EOF 的空搜索，回读不一致零。来源不可用是合成的预期拒绝场景，不是生产故障计数。固定响应验证机制，qaAccuracy=null，不宣称模型质量提升。

最终 sourceDigest `e027e0576aaa25b056c66ec1b1736bc30e823da88fc820ffcada31cd24192420`，buildDigest `d7ff552f92f84febf16873fff4fa9adb92a99af3bb266da1c689074187d2115f`。提取提示与 pilot-001 冻结 extraction 字符串一致；新候选没有 live QA。next-plan.json 仅准备相同六项 smoke 与 12 题两组（24 回答项），tokenBudget=UNAUTHORIZED、liveAuthorized=false、executableCampaign=false，不能直接执行。不启动保留集或全量；后续真实模型验证须有独立新预算。



## 当前：全量已停止，事实修复与门禁完成；首轮实测失败已定位

用户已批准停止 015、先修复后仅跑 12 题／200 万 input+output tokens；这替换下文等待全量的历史顺序。015 已停止，不自动恢复。Ctrl+C 使原进程退出但未写出正常 run-state，保留两个 pending，不能称为有序结算全部请求。只读收尾快照 `.cache/memory-analysis/go-flash-native-015/user-stop-001/`：549/4500 有终态，已知 campaign 含祖先 31450440 tokens，诊断另计 211，已关闭 unknown 22，pending 2；72 编码结果仍保留。停止说明为同父目录 user-stop-receipt.json，原请求标记不改写。原报告已离线更新，旧分析等待器 PID 29748 已关闭。

生产新增 `src/memory/facts.ts`，普通对话由宿主 no_changes、无验证债务及完整跟踪判为 conversation_completed，仅捕获事实；verified 可在同请求产生事实与经验。独立事实文件使用原控制锁、事务、epoch 与租约，项目 clear 会同时删除事实；读取与旧 memory_lookup 兼容。事实包含角色、引文、消息／事件时间和来源查询，不伪造 event ID 或编码 verified。候选不再通过模型概括；严格解析区分空与非法，提取后显式阻断 unknown 写入，旧 extracted 与新 bundle 检查点保持兼容。事实/原文摘录进入统一 snapshot 预算，完整原文仍通过已有 Session 工具读取。

新增小样本入口 `pnpm benchmark:memory-pilot` 与离线报告脚本 `scripts/benchmark/report-memory-fact-pilot.py`。当前 `.cache/memory-fact-preservation/pilot-001/` 已冻结 12 题×2组、六项合成 smoke 及 200 万总预算，真实请求已结束（exec 41520 已退出 0）。不读取保留集，不跑全量，不自动重跑；unknown／存储失败和 smoke 错误停止新请求。该首轮运行时的源码、构建及提取提示保持冻结；后续修改仅为新的离线候选，不能把其结果套用到首轮。首轮源码摘要 `68201187c51630aabb0394b0fbfd49d98ad53cfbe007825b87b531253c05c62b`，构建摘要 `9fba896aa81680b80c7fd76e3efa0b0985e5d98c8cc34b64afe814f0ce24f26d`。

首轮模型证据：六项 smoke 均 completed/correct，5840 tokens；公开 24 项全部有终态，fact-memory 0 completed／12 failed（MemoryExtractionError），BM25 12 completed／5 correct。合计 407959 tokens，全部计量完整、无 pending／unknown，峰值并发二；phaseUsage 和组别成本在 `.cache/memory-fact-preservation/analysis-001/summary.json`，中文报告 report.md、逐题 facts 与来源 cases.json。第一轮不能证明质量提升；事实组没有到达回答阶段，双方成功配对为零，不能报告条件正确率。未运行保留集或全量，也未追加模型实验。

已从收据定位模型引用省略 Markdown 或以省略号拼接原文，导致首轮严格引用校验拒绝整个窗口。第二候选只改变此处理：拒绝无支持的单条事实、保留其他有效事实，rejectedFacts 随 bundle、capture 状态和 benchmark checkpoint 记录；非法 JSON／整体结构错误仍不是空提取。对应单元回归通过。首轮 facts.ts 副本保存在 analysis-001/source，首轮模型证据不覆盖。

离线重放 `.cache/memory-fact-preservation/replay-quotes-001/replay.json` 经当前生产提取器回读首轮已捕获收据：12 个历史前缀，1376 条接受、16 条拒绝，零模型调用；完整历史为零，没有计算 QA 正确率，也不能替代第二候选的 live 验证。第二候选四门禁 `.cache/memory-fact-preservation/gates-005/` 串行全部通过：typecheck／lint／test／build 约 2.17／1.40／463.48／2.77 秒，1460 tests、1457 pass、3 个既有 skip、零 fail/cancelled；不再自动启动新的付费批次，后续模型验证需按计划单独登记预算。最终源码摘要 `2339bca524ae7600019a86fb9842b2003e4fde33c825edd6232ce1e02e6b3b21`，构建摘要 `08d6966c441c976fca0b2a548ab53d36314277a820c6d8ae1b13fca5351215b9`；该候选尚无新的 live QA 成绩。最终核验收据 `.cache/memory-fact-preservation/verification-final.json`。

首轮候选四门禁 `.cache/memory-fact-preservation/gates-004/` 串行全部通过：typecheck／lint／test／build 约 3.70／1.62／481.29／5.02 秒；1460 tests，1457 pass、3 个既有 skip、零 fail/cancelled。此前定向捕获测试发现去掉合并后的 unknown 写入边界缺口，已补显式检查；成功 fixture 补齐可靠 usage，原缺失用量用例保留。旧 no_changes 的 workflow、runtime 和 TUI 断言更新为独立完成对话分类，仍不等于 verified。

保留所有中间失败：gates-001 在补齐恢复与准入边界时中断；gates-002 发现候选去重元数据比较及旧 no_changes 预期问题后停止；gates-003 完整跑完为 1456 pass／1 fail／3 skip，失败为 TUI 旧预期，未 build；修复后 gates-004 从 typecheck 完整重跑通过。原生隔离测试较慢，不删减覆盖。离线准备的 14 个 Python 回归、177 个文档链接、959 项双语与 diff 检查通过；最终文档更新后再核对。


## 事实保留优化：离线准备已完成，生产接入待原批次结算

2026-11-04 用户批准实施通用 Memory 优化，覆盖当前工作区普通完成对话，仍保留编码经验 verified 准入。用户计划同时明确：015 结算前只做独立用例、离线重放及候选清单，之后才修改生产源码与重新构建。本轮遵守此时序；**完整优化尚未完成**。待办仍包括严格解析与确定性保留的生产接入、事实存储与普通对话捕获、消息来源定位、检索融合、工具兼容、生命周期回归、四门禁及新预算下的 live 评测。没有新的模型请求。

新增 `scripts/benchmark/prepare-memory-facts.py`（prepare／verify）、`tests/fixtures/memory-fact-preservation.json`（24 个合成任务）、`tests/unit/benchmark/memory_fact_preparation_test.py`；协议入口 [事实保留优化](benchmark/MEMORY_FACT_PRESERVATION.md)。只新增 scripts／fixtures／测试与文档，未修改本次开始时的 src、native、dist、package.json、锁文件或 SDK。当前生产 sourceDigest 仍为 `eb972c8da229a10cc7d4384451b63a042b12e7848a675b66ea921e058a2aea7a`，buildDigest 为 `24832ffbe27968433eaa7ac0b034a7c68ebe73961bd618af6566c2609731327e`；prepare 读取预检实际身份并核对。

有效准备目录 `.cache/memory-fact-preservation/preparation-002/`：整组历史划分为开发 60、保留 120、unused 320；开发六类各 10，保留六类各 20，所有已审计题都在开发侧，无缺额或超额。开发 300 回答项、保留 360 模板项、合成 48 任务项均 not_started；保留模板中的 SELECTED 尚未绑定候选。构建输入与问题及 grader 引用分离，16 个生成 JSON 有 SHA 收据；新预算 UNSET，productionIntegrated/liveReady 均 false。保留集后续如被逐题审阅或调优，必须登记失效，不能继续称为未审阅保留集。

从 snapshot-005 的冻结副本重放 5971 条有响应的提取收据：4289 合法空、1665 合法非空、13 结构不符、4 非法 JSON。合法候选的全部来源出现次数得到保留；重放未模拟生产 store、容量、跨轮冲突、提交或 reader。真实啤酒 `16c90bf4`／重复 2／历史 41 的 pilsner/lager 在离线规则中保留，原合并没有保留。这不证明原先未提取的 Luna 已修复，也不证明回答正确率提升。

14 项 Python 回归通过，typecheck、lint、177 个文档路径／链接、959 项双语及 diff 检查通过。全量 test/build 尚未重跑：pretest 会重建原生文件，build 会改写仍运行批次绑定的 dist；用户明确要求结算后再做。第一次 prepare 因把上游对象摘要误当文件字节摘要而拒绝，零模型调用、未创建准备目录；已改用 Node 精确核验 JSON.stringify 摘要。preparation-001 是验证器完善期间的中间产物，保留原状；002 才是最终准备产物。

既有模型进程和收尾分析等待器继续运行；本轮最后一次日志读取显示 504/4500 项已结算，stopReason 为 null，run-state 尚未生成。这只是运行中快照。没有增加自动生产改造进程，原收尾等待器仅负责分析，不会实现或启动新候选。

2026-11-04：当前 Go／DeepSeek Memory 批次 015 仍在运行，编码 pilot 已完成。用户已批准保留失败和全部用量缺口继续未运行项，并进一步批准离线差距分析与完整 harness 分层对标。新阶段报告已交付，不修改生产 Memory、不重试旧失败、不新增模型实验；阶段快照不代表全部问答完成。原始 usage 停止记录见 [历史交接](archive/HANDOFF-2026-11-04-memory-usage-stop.md)。本轮既有 live 批次 task／campaign 上限仍为 null；未授权提交、推送、改展示版本、tag 或 Release。

沿用分支 `codex/source-candidate-evidence-2026-11-01`，HEAD `b30f993`，展示版本 `0.6.0-rc.4`。保留已有 Go、网页与文档改动。此前 Go smoke、历史失败和已知部分用量见 [上一交接](archive/HANDOFF-2026-11-04-go-smoke.md)，不与本轮混为正式对照。

## Memory 差距分析交付

用户批准的分析已实现，报告入口 [Memory 差距分析](benchmark/MEMORY_GAP_ANALYSIS.md)，来源矩阵 `docs/benchmark/memory-comparison-sources.json`。新脚本 `scripts/benchmark/analyze-memory.py` 与离线生产投影 helper 保存在 scripts/benchmark，未进入冻结生产源码摘要；public SDK、provider 和生产 Memory 均未修改。

有效快照 `.cache/memory-analysis/go-flash-native-015/snapshot-005/` 固定公开结果集合于北京时间 13:41:41：450/4500 已结算，4050 未结算。no-memory 151 completed／14 correct；learned-memory 135 completed／14 failed／10 correct；BM25 150 completed／82 correct。主配对 149 组来自 50 个独立问题：Memory 10/149、BM25 82/149；双方成功子集 135 组为 10/135 对 70/135，描述性差异 -44.44 pp，不报告正式区间。共同子集来源覆盖 72/253 对 164/253；Memory active 最大 41、review／归档零，不能把失败首先归因于容量。

138 条 learned 审计记录来自固定种子抽取的 46 个独立问题，六类可用／抽取数量为 6／8／2／10／10／10；三次重复和全部三组均保留。信号包括 65 条 gold Session 提取均为空、1 条已提取的啤酒类型在 merge 丢失、3 条木乃伊数量锚点未保留、14 条基础设施失败、7 条正确、48 条未确定。Luna 三次均未提取；啤酒 repetition2 的候选日志保留 pilsner/lager，但 merge 仅生成食谱规则，active 条目中未保留，不能误称 active 漏召回。AI 审计未人工复核，字面未命中不自动推断语义丢失。

账本在结果固定后的读取区间采样：015 及祖先已知累计 27288546 tokens，独立诊断另计 211；累计已关闭 unknown 为 15，当次账本 pending 为零（不是后续实时保证）。共同成功子集的 Memory／BM25 已知 tokens 为 19646510／310720，含建库与评分，不能外推生产单次查询成本。on/off 编码分别 36/36 passed，tokens 2984099／2705527；首轮验证全通过、diagnosticRounds 全零，工具失败 20／21、同任务重复工具失败均零。混合源码、短合成序列不支持长期生产率结论。

外部 Hindsight 逐题文件保存于 `.cache/memory-analysis/external-source-001/`：500 行、473 correct；压缩 SHA `d0bcc75fb4060f0a395239a353d2066d3f7d252bbe16d674c951d9855deaf9cf` 与发布方 manifest 一致，解压 JSON SHA `186cf0b05a5cbdd8223cea4336d5585a11677f774ddb7c743637c1e9c19a5222`。reader Gemini 3.1 Pro Preview、judge Gemini 2.5 Flash-Lite，平均上下文 43624.5 tokens。500 个 ID 和题面相同不证明历史语料相同。Mastra 宏平均 94.87% 与公开计数重算的微平均 93.6% 分列；其他模型和数据条件缺项保留，开发者材料不标第三方复现。

冻结副本 `replay-005/` 的统计（剔除读取时间）完全相同，cases、投影、全部状态、外部矩阵逐字节一致，`verification-001.json` 留证；覆盖 4500 公开项与 72 编码项。7 个 Python 回归通过，typecheck、lint、176 个文档文件链接、959 项双语与 diff 检查通过。没有重跑全量 test/build：pretest 会重建原生二进制，build 会改写 dist，可能破坏仍运行批次的冻结身份；本轮仅新增分析脚本、测试与文档。前述生产完整门禁仍是历史证据，不能写成此次重新执行。

收尾分析已通过隐藏本机进程启动，PID 29748；记录 `.cache/memory-analysis/go-flash-native-015/follow-completion.json`、stdout `.log` 和 `.err`。它只等待现有批次 run-state，然后用同一脚本产生新目录 `settlement-001/`，不调用模型、不恢复或重试实验。故障停止也生成明确不完整快照。实验继续运行，当前阶段不能宣称全量已完成。

准备过程保留 snapshot-001（首次证据文本目录未创建导致失败、零模型请求），snapshot-002/003/004 为分析器完善中的独立快照；005 与 replay-005 才是本次交付复算对照。每份只读原始实验、独立输出，不覆盖任何旧结果。

## 本轮修复与接续

旧 Session 仅证明最后 usage 为 null，没有原始终态，无法判定旧漏报发生在哪一层，也不能补回该请求消耗。独立诊断两次 streaming、两次 buffered，四次全部计量完整，input/output 148／54，共 202 tokens；证据在 `.cache/go-usage-repair/diagnostic-001/` 与 summary.json，另计于正式实验之外。

Go 专用流边界对未计量终态继续 drain，只接受同 ID／状态后续终态的实际 usage；没有实际计量仍 unknown，不重复 inference。RequestExecutor 保留受限协议 ID、终态和固定 error code，checkout worker 把完整请求账本原子写到隔离 sessionsRoot/request-ledgers。未知用量／服务故障只停新准入，其他在途请求先结算，用户取消同时取消在途。非法评分或已计量 incomplete 样本保留失败并继续。

新增显式 prepare --continue-from：父批次只读并冻结摘要，保留整条四任务链都 verified、独立验收通过且计量完整的结果。当前选择旧批次九条完整链，共 36 项；其余链从初始代码和空 Memory 开始。旧 1 次失败与历史 unknown 不删除，合计消耗持续 incomplete；跨源码身份编码结果只作为合成完成证据。公开 4,500 项全部使用新候选。编码 artifact 改为按链／任务存放，已完成 answer 检查点可直接恢复评分。

012 候选 `.cache/memory-bench/go-flash-native-012/` 已完成编码阶段，包含固定数据与 continuation。009／010 是零模型请求的中间准备候选；009 门禁启动后补齐账本落盘与来源链验证，源码身份已过期，不能用于 live；中断后团队回归持续等待，显式结束该测试，原日志保留 1 项被终止失败，不能算作通过。011 重跑完整门禁时，MCP 重定向测试一次返回通用 HTTP 错误，保留 1439 项／1435 pass／1 fail／3 skip 的原日志，未执行 build 或模型实验。独立本地 HTTP 诊断 300 次未复现；测试改为每个永久策略失败情形使用独立连接，保留全部 45 种组合断言；MCP 15 项定向回归通过。012 再次从 typecheck 开始执行完整门禁。最终候选 typecheck → lint → test → build 全通过，1439 项中 1436 pass／3 个既有 skip／零失败；四门禁耗时约 1.40／0.95／396.37／1.65 秒。十二项 fixture proof 与原生 sandbox 探针通过。sourceDigest `fc4767b716a16701f90b6a1449cde3d2b1523fa50482a3301055758c006c3a88`，buildDigest `b0afd5e5d9dfe071ec685be83e5ff2e60f0208d398c0cff405963ad4078dc0d4`。174 个文档路径／链接及 959 项双语检查通过。

012 真实 smoke 已通过，十次请求均 complete，input/output 3828／534，共 4362 tokens，最大并发 2，评分均合法 yes/no。编码共 72/72 passed、0 failed、0 skipped：保留 008 的完整链 36 项，新跑 36 项全部通过；359 次新请求全部计量完整。新编码 input/output 为 2709310／94365，共 2803675 tokens；408 reasoning 已包含在 output。编码跨源码身份，只作合成闭环完成证据，不推断统一候选的配对效果。

012 于北京时间 08:31:32 以 storage_failed 自动停止，exec session 35586 已退出 1。公开问答实际仅 3 项：no-memory 1 completed（答错）、learned-memory 与 BM25 各 1 infrastructure failed，其余 4497 未开始。Memory merge 的模型请求尚未发出，账本可靠结算 rejected／零消耗，无新增 unknown；首次原子 rename 失败的已 fsync 暂存文件保留。该旧错误未记录底层 code，不能断言当时具体占用来源。公开及 smoke 共 15 次实际请求、1 次拒绝，全部已结算，input/output 12676／1010，共 13686 tokens。012 新阶段共 2817361 tokens；连同 008 已知消耗共 5738736，另加独立诊断 202，已知合计 5738938 tokens，旧 1 次 unknown 仍保留。

独立 Windows 文件锁诊断 `.cache/go-usage-repair/storage-probe-001/` 复现 EPERM／rename；修复后 probe-002 先记录 EPERM，再在锁解除后成功提交同一暂存文件，模型请求数为零。仅对 Windows EPERM／EBUSY／EACCES 作 10／25／50／100／200 ms 有界等待，不删旧证据、不重发模型；永久失败保留操作／错误码，持久化后重新检查取消。新增存储与取消回归通过。

013 的四门禁运行到一半时补齐永久账本故障的 executor 准入锁定与 worker.storageFailed 传播；1439 pass／3 skip／零测试失败，但源码摘要变化被拒绝，零模型请求，不能算作最终候选验证。

当前 `.cache/memory-bench/go-flash-native-014/` 冻结父批次 012，保留全部 72 项 verified 编码结果；新 coding 阶段只引用旧结果，新增模型编码任务为零。RequestExecutor 将持久化故障转为 PersistenceError，拒绝该 executor 后续请求；无论故障发生于 provider 前后都不重发，已知计量仍保留，worker 独立传播 storageFailed。新增定向回归通过。

014 typecheck → lint → test → build 全通过，1444 项中 1441 pass／3 个既有 skip／零失败；四门禁耗时约 1.42／0.90／394.90／1.54 秒。十二项 fixture proof 和原生 sandbox 探针通过。sourceDigest `475887b7ebbd0d3dbd80879c33bab0992f7248e7dfa5f401f0172c05e48929d0`，buildDigest `6094f9c88182d102f63220127a0dc09531428a5d0c2ee2aba4e3413dc54b1661`。014 的十次真实 smoke 均计量完整，共 4377 tokens、最大并发 2、评分合法；coding/live-result.json 引用全部 72 项通过结果，新增编码 attempts／tokens 均为零。

014 全量公开问答于北京时间约 08:54:49 启动，09:14:45 以 service_error 自动停止；统一 exec session 75263 已退出 1。全部在途请求已结算，无 pending。公开清单最终为 56/4500 completed、2 infrastructure failed、4442 skipped，自动评分正确 14 项。两条故障同属问题 031748ae 的 learned-memory：repetition2／history34 提取约 6.37 秒后失败，repetition1／history43 合并约 60.04 秒后失败；两条均为 transport_failure／usage null，不是已成功响应的 usage 解析遗漏。底层 HTTP 状态未被当时账本保存，不能断言具体服务代码或原始原因。

014 共 1282 次模型请求，其中 1280 计量完整、2 次 unknown；input/output 为 2825860／75639，共 2901499 tokens，reasoning 为零，观察到 cache 输入 1726464。新 storage 修复后未再遇到存储／清理／隔离失败，实际峰值并发 2。report.json／report.md／campaign-usage.json 已自动生成最终不完整报告，包含完整 4500 个公开计划项与 72 个编码计划项；主／次比较正式区间均为 null，不声称 Memory 有效。未人工复核。

独立诊断 `.cache/go-usage-repair/diagnostic-002/` 在约 09:19 完成：Go 模型列表 HTTP 200、包含冻结模型；唯一一条新的合成小请求约 1.22 秒成功，input/output 8／1，共 9 tokens，计量完整，清理完成。没有重发任何失败样本。本轮两次独立诊断合计 211 tokens；014 及全部历史 campaign 已知 8640235，含诊断总计已知 8640446 tokens，累计 3 次未知用量（008 一次、014 两次），不能作为完整账单。

普通 resume 按冻结协议继续禁止：unknown 不清零、不自动重试。已准备 `.cache/go-usage-repair/continuation-proposal-001.json`，核对 56 completed＋2 failed＋4442 remaining＝4500，保留父证据 SHA-256 和原调度顺序，编码无需重跑。草案请求允许服务故障结算后保留全部缺口与失败，只继续未运行项，正式区间继续禁用；鉴权、存储、清理、隔离与身份故障仍需停止。用户已明确选择“允许按新规则继续剩余项”，允许修改严格停止规则；新候选仅继续 4442 项，保留 56 completed 和 2 failed，编码保留 72 项通过。新规则不清除历史 unknown、不重试失败，正式区间固定禁用；新候选尚待最终门禁和 live。旧 012 的 3 项公开结果及旧 unknown 都保留原目录。

新增获批接续候选 `.cache/memory-bench/go-flash-native-015/`：冻结 `continue-unrun` 策略，保留父公开 56 completed／2 failed、72 项编码通过，仅执行剩余 4442 项；四门禁 typecheck → lint → test → build 全通过，耗时约 1.42／0.93／358.71／1.54 秒。1452 项测试中 1449 pass、3 个既有 skip、零失败；fixture proof 与原生 sandbox 探针通过。sourceDigest `eb972c8da229a10cc7d4384451b63a042b12e7848a675b66ea921e058a2aea7a`，buildDigest `24832ffbe27968433eaa7ac0b034a7c68ebe73961bd618af6566c2609731327e`。真实 smoke 十次均 complete，input/output 3809／515，共 4324 tokens、峰值并发二；编码 72 项结果全部保留，新增编码请求为零。北京时间约 11:05，公开累计 63 项结算（61 completed／2 个原 failed），剩余 4437；新增请求 24 条，其中两条当时在途，已知新增 15096 tokens，含诊断及历史累计已知 8655542、累计 unknown 仍为 3。该数字是运行中快照，不是最终消耗。进程 exec session 35397 仍运行，live.log 保留调度；状态脚本 `.cache/go-usage-repair/status-continuation.mjs` 只读采样，report 命令不调用模型，最终会由 runner 自动生成报告。继承场景没有新编码流水时，冻结文件缺席并核对所有结果均来自已验证链，禁止以后补写改变证据。

015 后续运行快照（北京时间约 11:12）：公开 81/4500 已结算，79 completed／2 个原 failed，剩余 4419；编码 72/72 passed。当前 441 条新请求检查点中两条在途，新增已知 input/output 945215／30751，共 975966 tokens；含历史与独立诊断累计已知 9616412，已结算 unknown 仍为 3、没有新增服务 pause。实验仍运行，不能声称已完成。运行中 report 的 unknownRequests 同时列出 pending；永久用量缺口应按已 settled 且 usage incomplete 区分，最终报告需等全部在途结算。新文档／diff 检查及 174 文件链接、959 项双语检查通过。

## 实现与配置

新增 `pnpm benchmark:memory-batch` 的 prepare／preflight／run／resume／report，协议见 [Memory 批量评测](benchmark/MEMORY_BATCH.md)。公开 adapter 复用生产内部提取／候选整理，独立 store 不创建虚假 verified job。生产验证准入、epoch、租约和提交检查保持原边界。

固定 Go 地址 `https://opencode.ai/inference/go/openai/v1`，原始模型 `deepseek-v4.1-flash`，登记 ID `9e850e73-381d-42ef-b89f-193f931c4442`，显式 deepseek profile。Key 仅由 AuthStorage／系统 keyring 读取，不写入配置、命令或日志。主任务 high、输出 32,768；Memory 保留生产 800／关闭推理，评分关闭推理／输出 16。

LongMemEval-S cleaned 全量 500 题，三组各三次，共 4,500 个问答计划项；learned-memory 构建独立重复，不按分数调整策略。原始文件 277,383,467 字节，SHA-256 `d6f21ea9d60a0d56f34a05b609c79c88a451d2ae03597821ea3d5a9678c3a442`。六类分布为 70／56／30／133／78／133（用户／助手／偏好／时间／更新／跨会话）。共 23,867 个历史 Session，三次构建对应 71,601 次提取，合并另计。13 个题目的历史 ID 有重复，保留原记录，用历史序号隔离并映射回来源。

代码 pilot 保留三个四任务序列、on/off 各三次，共 72 项。新 Session 保留同链代码及允许的 Memory；显式关闭个人 Skills、LSP、Session 历史，MCP／网页关闭。仅宿主验证与外部验收同时通过才捕获，零空闲延迟属于评测设置。

## 父批次验证与停止记录

最终候选 `.cache/memory-bench/go-flash-native-008/` 已取得 `preflight.json` 与 `preflight.sha256`。typecheck → lint → test → build 全通过，耗时约 1.39／0.89／332.98／1.52 秒。全量 1432 项中 1429 pass、3 个既有平台／环境 skip，零失败／取消。十二项 fixture proof 和生产原生 sandbox 探针也通过。执行身份 sourceDigest `8e93638e47872e9ed54e16f4ff1039a6152d89fbcbe1b4df3a216ced94e3b63a`，buildDigest `7fb2272a09a27f2934ae64f5d18c278234687aa26f979c6bb9bb7300a33641e1`。后续执行持续核对该身份。

真实合成 smoke 已通过，最大并发为 2；10 次请求全部计量完整，共 4447 input+output tokens，其中提取 2、合并 4、回答 2、评分 2。未使用公开评分题调参。编码 pilot 实际执行 37/72 项，36 passed、1 failed，其余 35 项因 usage_unknown 跳过。on 已执行 20 项且全部通过，off 已执行 17 项、16 通过；两组不完整且未配齐，不能据此判定 Memory 收益。公开问答为 0/4500，未启动。

失败点为 numeric-policy／repetition2／off／stage1，开始于 01:43:19，约 27.9 秒后停止。该任务六次模型请求中一次 `coding:missing_usage`，Session 最后一次 `usage_recorded` 为 null；runner 终态 stopped／usage_limited，计量 incomplete，功能验收未完成。pilot 的真实停止原因是 usage_unknown；顶层 run-state 只保存通用 Error，须结合 coding/live-result.json 和 coding-live.log 定位。没有检测到清理、存储或隔离故障；记录的工具调用失败共 18 次，请求重试和流恢复均为零。

已知用量：编码 input/output 为 2828043／88885，共 2916928；smoke 为 3859／588，共 4447。本轮合计已知 input/output 为 2831902／89473，共 2921375 tokens，另有一次请求用量未知，因此不是完整消耗或账单。共 382 次模型请求（编码 372、smoke 10），其中 381 次计量完整。编码记录中的 733 reasoning tokens 已包含在 output，不重复相加。详见 campaign-usage.json、coding/live-result.json、report.json；原始记录保留，不自动重发未知用量请求。统一 exec session 23595 已退出，退出码为 1。

新定向回归覆盖标签隔离、并发二、未知／未决请求禁止恢复、已结算响应重用、已知失败重试、裁剪与冲突 review；既有 Memory hardening／恢复回归也通过。此前全量候选分别 1429/1430/1431 项，均零失败、三个既有平台／环境 skip；它们不代替当前最终候选的门禁。日志保留在 `.cache/memory-implementation/` 及各候选的 `gate-*.log`。

准备／诊断历史全部零模型请求：001 有目录与连接错误；002 的解析器错误拒绝上游重复历史 ID；003 保存固定数据缓存；004 在 live 前被新实现取代；005 的预检托管器锁住 pretest 的编译目标，已改为宿主开发检查启动；006 检查通过但源码身份过期而拒绝；007 源码一致、全部检查通过，但准备构建与最终构建摘要不同而拒绝。原记录保留。008 将门禁后的实际构建冻结为执行身份，同时拒绝任何源码变化，不修改原 manifest；preflight 收据另存 hash，所有真实请求前先核对它。

文档路径／链接和 959 项双语文案检查通过。实际运行后应补充本交接的最终门禁、smoke、编码与公开问答状态；结果完整性和 Memory 效果分别判断，不因实验启动就记为成功。
