# Everpeace

[公开接口契约](docs/COMPATIBILITY.md) · [贡献指南](CONTRIBUTING.zh-CN.md) · [常见问题](docs/FAQ.md) · [安装状态](docs/INSTALLATION.md) · [候选变更](docs/RELEASE_NOTES.md)

宿主显示使用 `--lang auto|en|zh-CN`、`EVERPEACE_LANG` 和 `/language`；`--accessible` 提供追加式 TTY 交互，重定向自动化使用 `exec --json`。[核心体验历史验收快照](docs/core-experience/STATUS.md)。


**候选版本 0.6.0-rc.4。** 加固后的工作区文件后端要求 Windows 与本地 NTFS，其他平台明确报告文件访问不可用。[本轮验收与限制](docs/HANDOFF.md)；真实模型安全评测继续暂停。

**在终端中规划、修改并验证你的 Node.js / TypeScript 项目。**

[English](README.md) · [使用指南](docs/USAGE.zh-CN.md) · [实测展示](#真实调用验证改动) · [开发文档](docs/README.md)

[![Test](https://github.com/VinceTree/Everpeace/actions/workflows/test.yml/badge.svg)](https://github.com/VinceTree/Everpeace/actions/workflows/test.yml)
[![Apache-2.0](https://img.shields.io/badge/license-Apache--2.0-blue)](LICENSE)

Everpeace 是 DeepSeek 优先、Windows 优先，面向个人 Node.js / TypeScript 开发的 coding harness，通过终端 CLI、`everpeace exec` 和 TypeScript SDK 使用。它把模型、项目规则、代码工具、隔离命令、持久 Session 和宿主验证接成编码闭环。默认由单个 Agent 搜索代码、提出计划、修改文件，再运行项目声明的检查。

先审阅计划和改动，再由宿主检查结果：重新发现 `typecheck → lint → test → build`，按顺序执行存在的检查，首败停止，最多进行三轮修复。缺少检查、证据过期、取消和用量不完整都会明确保留。

持久 Goal 的完整目标持续进入当前模型上下文，压缩后也会重新提供。完成须经过目标审计，并由宿主对同一个仍活动的目标与编码回合接受验证，运行中追加需求会使旧意图失效；阻塞须以同一原因跨三个连续宿主回合报告，重复工具调用不能充当额外回合。

## 开始使用

准备 **Node.js 22+**、Git、**pnpm 10.30.3** 和 Windows 本地 NTFS 工作区。源码编译还需要 MinGW-w64 g++ 或 Visual Studio C++ Build Tools。保留 optional dependencies，以使用随包代码搜索。

```powershell
git clone https://github.com/VinceTree/Everpeace.git
cd Everpeace
pnpm install --frozen-lockfile
pnpm files:build
pnpm dev
```

启动后输入 `/login`，选择 DeepSeek，输入遮罩显示的 API Key，再选择服务返回的原始模型 ID。也支持 OpenAI、OpenCode Go 和自定义 HTTPS Responses 端点，能力按实际端点识别。密钥保存在系统凭据库，不写入项目或 Session。

使用 OpenCode Go 时，在登录向导选择对应预设及模型列表返回的 Flash 原始 ID。预设地址为 `https://opencode.ai/inference/go/openai/v1`，模型发现使用 Go 独立的列表路径；请求携带 Everpeace 客户端身份及稳定的 `x-opencode-session`。Go 仍按兼容端点采用保守默认能力，认证后的 Responses、工具和计量须经真实调用验收。模型供应和工作区区域设置见 [Go 官方文档](https://opencode.ai/v2/docs/console/go/)。

模型连接支持 `HTTP_PROXY`、`HTTPS_PROXY` 与 `NO_PROXY`，同名小写变量优先。端点需要代理时，在启动 CLI 前设置；仅设置 `ALL_PROXY` 不生效。这些设置作用于模型请求，模型 shell 仍遵守 sandbox 网络策略。

Windows 沙箱命令沿用宿主 pnpm 工具链：保留显式 `PNPM_HOME`，未设置时在启动前固定宿主默认位置。

中转明确支持 DeepSeek Responses 契约时，可设置 `/model profile deepseek`，再设置 `/reasoning high`。`/status` 显示协议配置、能力来源和实际发送的推理值。这属于用户配置，不能证明中转兼容；未知端点默认采用保守设置，`/model profile auto` 恢复按地址识别。完整推理项在工具轮次之间保留。实验性的提示与工具反馈优化默认关闭，须先通过任务质量与实际 token 用量对比。

网页读取保留有界的来源链接列表，搜索结果宽泛时，Agent 可以沿官方网站的实际导航继续读取并核验引用。受支持的 Bing 点击链接会解析为目标网址，便于发现来源；网页读取仍检查公共网络边界。

```text
/login
/plan
解释请求预算的执行路径，并提出一个聚焦的回归修复计划。
```

审阅或修订计划，批准后显式开始执行。`/diff` 审阅改动，`/status` 查看请求设置和用量，`/resume` 恢复 Session。`/doctor` 进行本地诊断；`/doctor --live` 先预览有界探测，显式开始后可能产生费用。宿主 TUI 支持英文与简体中文自动选择和切换。

使用构建后的 CLI：

```powershell
pnpm build
pnpm link --global
everpeace
```

`pnpm build` 先清理生成的 `dist` 再编译；`dist` 被重定向时拒绝构建，类型错误不生成新产物。修复错误并重新构建后再运行 CLI。

当前源码版本：**0.6.0-rc.4**（源码预发布）。

## 网页工作台

运行 `everpeace web`，在本机浏览器用「添加工作区」选择要打开的本地文件夹。工作台使用 Everpeace 标识，与终端共用已注册模型和工作区会话。刷新页面可以接回正在运行的任务和待处理审批。

用 `everpeace web --no-open` 只打印访问链接，在源码目录中可运行 `pnpm dev web`。在启动工作台的终端按 Ctrl+C 结束服务。界面复用了 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness/tree/4b399c39a6d1479cd84ca591b4d7c88e24d38a96/packages/client) 采用 MIT 许可证的组件源码和样式。

用 `--model <注册 ID 或模型名>` 指定本次启动中新会话的默认模型。已有会话沿用保存的模型。模型菜单按供应商分组，包括 OpenCode Go。

如果已注册 OpenCode Go 的 `deepseek-v4.1-flash`，直接运行 `everpeace web` 会优先把它设为新会话默认模型。这样浏览器工作台的模型请求会经过 Everpeace 后端，再由 OpenCode Go Responses 路由发送；已有会话仍沿用各自保存的模型。显式传入 `--model` 会覆盖这个默认选择。

已启用且获信任的 MCP 服务会自动启动。其他服务等待授权期间，任务直接使用模型和当前可用工具。可在终端用 `/mcp` 管理启动授权。

按下方命令准备上游资源后，`everpeace web` 会打开 DeepSeek Harness 编码工作台，使用 Everpeace 的运行时、模型和会话。准备资源后执行 `pnpm build`，会把原版资源纳入 `dist` 及基于该构建产生的安装包。可用 `--harness-client <资源目录>` 指定另一个已准备的目录。没有准备资源的源码目录或安装包会打开 Everpeace 随包工作台。功能接入进度见 [工作台说明](docs/architecture/STATE_AND_UI.md#本地网页工作台)。

上游客户端的会话菜单支持重命名、置顶、归档和分支，也可以从某轮已结束的回复创建分支。右侧栏可以浏览和预览当前会话所属工作区的文件。通用设置会保存外观、字体与浏览器语言，下次启动时恢复。

在侧栏点击「添加工作区」打开其他本机目录。Windows 上的 Everpeace 选择器支持常用位置、路径导航、搜索和文件详情。确认文件夹后即可将其打开为工作区。会话使用所属工作区的文件和权限设置。重启会恢复你已选择的工作区及其顺序。从侧栏移除工作区后，会话进入「未分组」，任务、文件和聊天记录都保留。

输入 `@` 可引用工作区文件、目录和历史会话。通过输入框的「+」菜单里的「文件」操作，可上传单个不超过 32 KiB 的 UTF-8 文本文件。已发送的文件会在会话中显示。

同一入口可添加最多四张 JPEG、PNG、WebP 或 GIF 图片，每张不超过 4 MiB。OpenCode Go `deepseek-v4.1-flash` 与 DeepSeek `deepseek-flash` 支持图片输入。Everpeace 将长边缩放至最多 1024 像素，GIF 保留首帧。刷新后可点击会话里的图片重新查看。

输入 `/` 可查找已安装的 Skill。选中 Skill，或在消息开头输入 `/skill-name`，即可加载对应说明。点击已发送消息里的 Skill 名称，可在侧栏查看文档。重名可在终端通过 `/skills` 检查并处理。

用 `/plan` 进入只读计划模式，也可以在命令后直接写需求开始起草。审阅时可以在侧栏查看全文、要求修改或选择「同意执行」。执行仍遵守工具审批并运行项目检查。用 `/plan off` 退出计划模式。

上游会话会记录每轮是完成、停止还是失败。刷新页面或重新打开会话时，会恢复已记录的结算结果，包括验证及清理失败。

原版工作台支持跨工作区并行运行多个会话。一个会话运行时，可以到另一个会话发送任务，再切回来继续查看输出或处理审批。停止按钮只作用于当前页面显示的会话。

运行中发送的消息会进入队列。可以编辑纯文本消息、移除消息，或用「插话发送」在下一安全检查点将消息应用到当前编码任务。刷新或重启工作台后仍可看到待发送消息。任务停止或失败后，再发一条消息即可继续队列。

打开「会话面板」可以查看后台命令。展开任务可查看实时输出，连续点击两次停止按钮可取消该任务。只要工作台服务仍在运行，刷新浏览器后也能查看最近的任务及已保留的输出。

用输入框的「访问模式」选择工作区策略允许的「进行询问」「仅可查看」「工作区内修改」或「完全权限」。完全权限需要在确认弹窗勾选确认，仅对当前工作台进程中的会话生效。通用设置可保存其他档位作为新会话默认值。运行中切换权限会先停止当前任务并撤销待处理审批，再应用新模式。

用 `/goal <目标>` 启动持续编码任务。在目标栏可编辑、暂停、恢复或清除。可在目标后加 `--tokens <数量>` 和 `--rounds <轮次>` 设置上限，达到轮次上限后可用 `/goal edit --rounds <轮次>` 调高。工作台重启后会恢复目标状态，等用户明确继续。

右侧工作区文件面板可以用文件资源管理器或检测到的其他桌面应用打开工作区。文件预览支持定位文件，也可以选择 Windows 返回的文件关联程序。Everpeace 在启动本机进程前会按已登记工作区复核目标路径。

「自动化任务」面板会为工作区 Session 保存延迟、一次性和周期性提示。任务可以创建、编辑、暂停、立即运行和删除。UTF-8 文本文件继续以内联附件发送，其他文件按有界二进制引用接收并显示在 Session 中。支持文件输入的 Responses 模型会在请求边界读取二进制正文，Session JSONL 只保存引用。

插件管理面板读取工作区绑定的本地 profile，展示随 Harness 前端携带的 UI 插件，可启停并在刷新后应用。市场索引需要显式配置 HTTPS 地址；未配置时不访问远程市场。

```sh
npm install --prefix .cache/deepseek-stock-client --ignore-scripts --no-audit --no-fund --save-exact @deepseek-ai/dsh-web-app@0.2.3-alpha.2 @deepseek-ai/dsh-base@0.2.3-alpha.2
node scripts/prepare-harness-client.mjs .cache/deepseek-stock-client/node_modules .cache/deepseek-stock-client/public
pnpm dev web
```

已注册 OpenCode Go 的 `deepseek-v4.1-flash` 时，可直接运行 `pnpm dev web`，也可以用 `pnpm dev web --model deepseek-v4.1-flash` 显式选择。

## 真实调用，验证改动

| 独立历史计划 | 成功／计划 | 失败 | 超时／错误／取消／跳过 | Unknown Usage |
| --- | --- | --- | --- | --- |
| 初始工具验收 | 7 / 13 | 6 | 0 / 0 / 0 / 0 | 5 |
| 后续工具验收 | 5 / 7 | 2 | 0 / 0 / 0 / 0 | 2 |
| 独立重试计划 | 1 / 2 | 1 | 0 / 0 / 0 / 0 | 1 |

这些是既有 `grok-4.6` 中转运行。不同源码／构建候选分别展示；缺评测摘要或人工介入记录均标为**证据不足**。另三份计划缺少汇总，结果未知。这不是当前候选或 DeepSeek 的成绩。[逐次证据与缺失记录](docs/benchmark/PUBLIC_REPORT.md)。新增九类任务已有离线评分器证明，本轮真实模型运行次数为零。

根到目标目录的规则、`@` 文件附件和按需项目地图帮助 Agent 理解代码。编辑基于当前文件观察，提供绑定权限的预览和拒绝并发覆盖的 undo。Session、fork 和上下文检查点在恢复时保留工作与验证债务。

配置 MCP 的工具、资源和 prompts，以及本地 Skills，可以扩展 Agent。Learned Memory 保存偏好与经过验证的经验；公共网页访问检查重定向与网络边界。搜索的首选服务不可用时，会依次尝试中国区 Bing 和 DuckDuckGo。配置和完整限制见 [使用指南](docs/USAGE.zh-CN.md)。

新完成对话中的事实可绑定宿主来源引用。`memory_lookup` 返回可直接调用 `session_event_read` 的参数；旧条目保留搜索查询。精确数量、历史推荐和时间更新应回读原消息。来源链离线核验命令为 `node --import tsx scripts/benchmark/prove-memory-sources.mjs <新证据目录>`，详见 [Memory 协议](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

Memory 可以从正常完成的对话捕获带归属的事实；可复用编码经验仍须来自已验证轮次。使用 `/remember <偏好>` 单独保存长期偏好；通过 `/memory candidates` 或 `everpeace memory candidates list` 本地查看、接纳、纠正或拒绝冲突候选，操作前预览受影响规则。清空用户 Memory 对所有工作区生效，清空项目 Memory 仅影响当前工作区。

MCP stdio 程序需要独立启动信任，默认在原生工作区沙箱运行并禁止联网。`/mcp trust <server>` 审阅启动身份，`/mcp reconnect` 启动或重载，`/mcp revoke <server>` 撤销访问。`/mcp mode <server> host` 明确选择宿主用户权限并撤销旧信任，启动前必须重新审阅授权。程序或入口脚本字节变化需要重新授权，动态启动器每次启动均确认。Windows host stdio 需要已核验的可执行程序和 argv；`.cmd`/`.bat` 入口请显式配置解释器。远程 MCP 必须使用 HTTPS，本机回环 HTTP 需要独立例外，重定向均拒绝。缺少启动批准时，非交互 CLI/SDK 返回 `interaction_required`（退出码 5）。

MCP 进程启动前的沙箱准备失败会保留启动原因，连接可以正常关闭；已启动进程仍须确认清理完成。

默认搜索使用 DOM 选择器；`/web` 可明确选择 Brave LLM Context，密钥只保存在系统凭据库，保存不发请求。`/doctor --live` 先预览有界流式、工具、用量与取消诊断，默认 Cancel。`/cost` 显示用户定价的估算、未知／不完整计量和任务预警；请求 Token 预算不是费用上限。[安全与诊断契约](docs/architecture/SECURITY_AND_DIAGNOSTICS.md)。

`/privacy` 展示持久化、保留策略和清理预览。首次设置推荐 30 天，复核预览后才生效；已有设置保持原样。`/history no-save` 不保存下一次输入历史，Session 仍保存对话。疑似秘密输入提供遮罩、授权原文或取消；原文也不写输入历史。删除 Session 同步清理关联历史，旧未关联记录使用 `/history clear` 单独清理。`everpeace privacy --help` 提供本地 CLI；`/perf` 展示实际时间和 Token，项目 Memory 在 90 天后暂停召回等待 `/memory` 审查。[隐私契约](docs/architecture/SECURITY_HARDENING.md)。

漏洞请通过 [GitHub 私密报告](https://github.com/VinceTree/Everpeace/security/advisories/new) 提交，支持范围与协调披露见 [SECURITY.md](SECURITY.md)。依赖审计、脱敏秘密扫描、许可证策略及绑定候选的 SBOM 证据是合并和发布必需检查。

## Memory 实测与外部对照

广度实验使用 `pnpm benchmark:memory-wide prepare <新目录> <preparation目录> <reader源目录> <BGE模型目录>`，然后执行preflight、run --live和report。固定100个非保留集不同问题，每reader一次，共300公开回答计划项；复用11套冻结事实库、尝试新建89套。所有阶段计量，总token预算显式不限额。用户确认的服务政策会在故障后冷却并继续未运行样本，保留失败和未知用量；不重试失败、不运行保留集或默认采用。[协议](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

旧提取输出停止后，`pnpm benchmark:memory-wide prepare-unrun <新目录> <已结算wide源目录>` 可准备独立批次，只处理完全未触及的题目。通过的smoke、旧失败、unknown与源码身份原样保留，提取输出截断仍计为建库失败。提示与token上限保持固定，再按preflight/run/report执行，不能覆盖既有证据。

100题调度已结算：120/300回答项完成、180失败、零跳过；42题至少一组完成评分，36题三组均完成。原／偏好／两阶段reader的自动正确数为33/100、32/100、35/100，各完成41／39／40项。这不是完整100题能力比较；已知11422318tokens，另60次用量未知。Agent事后审计仍发现偏好利用缺口，其中两题的必要事实未被召回；默认不变，未启动节省实测。[结果与局限](docs/benchmark/MEMORY_WIDE_100_REPORT.json)。

用户明确要求的接续已完成48项未运行回答，新消耗213589tokens，无新增未知用量。家具偏好自动评分为原reader 1/3、两候选各3/3；严格证据审计仍发现未使用更换计划、或把计划家具当作现有的情况。合并公开分数为31/33、32/33、32/33，两条历史基础设施失败和未知请求保留，未默认采用或启动节省实测。[接续报告](docs/benchmark/MEMORY_READER_CONTINUATION_REPORT.json)。

用户明确要求继续停止的reader实验时，使用 `pnpm benchmark:memory-reader prepare-unrun <新目录> <停止的reader目录>`，然后执行preflight、run --live和report。仅调度没有请求记录的skipped项，保留已完成回答、失败和未知用量，新消耗单列；不重试failed或清除历史缺口。剩余调度结算不代表计量完整或满足采用条件。

首轮固定上下文能力实测**未完成**：30项smoke全部通过，公开99项中49项完成且正确、2项网络故障失败、48项跳过。杂志各组三次均正确，家具题尚未运行。已知消耗221310 input+output tokens，另两次请求用量未知。未重试，没有获选候选或节省实测；这些开发集结果不能证明偏好利用改善。[公开报告](docs/benchmark/MEMORY_READER_REPORT.json)。

显式固定上下文 reader 实验使用 `pnpm benchmark:memory-reader prepare <新目录> <已结束BGE目录> --budget null`，然后执行 `preflight`、`run --live` 和 `report`。亦支持显式正整数 token 上限；缺少预算会被拒绝。使用相同冻结证据、三次重复，对比原 reader、偏好利用及证据 ID 选择后回答。合格候选可通过 `prepare-economy <新目录> <能力目录> <已审计report.json>` 进入保持质量的成本对照。普通 Memory 默认不变。详见[协议](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

本轮使用固定且已审阅的 **11 道 LongMemEval-S 开发题**，通过 OpenCode Go 调用 `deepseek-v4.1-flash` 回答与评分，每组一次，**召回正文上限 8000 字符**。测量对象是不开工具的事实记忆 reader，不是完整编码 harness。运行前单列一个不完整事实库，复用其余完整库，没有重新提取。

| 本地策略 | 正确／计划 | 正确率 | 公开题回答 tokens |
| --- | ---: | ---: | ---: |
| 当前 BM25 事实检索——默认 | 10 / 11 | 90.91% | 28,784 |
| 保护式证据聚合——实验候选 | 9 / 11 | 81.82% | 29,507 |

两组都答对了 **4 具木乃伊**及 **最低总售价 $5,150**（项链 $5,000＋梳妆台至少 $150）。保护式聚合找回旧聚合丢失的两条事实，保留全部当前策略条目；必要证据覆盖仍为 **16/18**，相对当前 BM25 没有新增命中。本轮 QA 未满足默认采用条件，候选**未设为默认**。唯一评分回退发生于**上下文及实际请求摘要完全相同**的两次不同生成，不能据这一次结果建立检索导致退化的因果结论。

**22 个公开回答项全部完成**；六项 smoke 双臂 **12/12** 正确。新增总计 **68 次请求、68,982 input+output tokens**（输入 62,315＋输出 6,667），包含 smoke 和评分，**新增 unknown／pending 均为零**。这是回答／评分阶段的新用量，不含历史建库成本。历史未知用量独立保留。成绩来自开发题的自动评分，未经人工评分复核，不报告正式置信区间。[逐题结果与冻结条件](docs/benchmark/MEMORY_RECALL_REPORT.json)。

**外部记忆系统参考——实验条件不同，不作为统一排行榜：**

| 系统／一手来源 | 公开证据 | 回答模型／评分模型 | 该运行报告的上下文 |
| --- | --- | --- | --- |
| [Hindsight](https://benchmarks.hindsight.vectorize.io/) · [公开输出清单](https://github.com/vectorize-io/agent-memory-benchmark/blob/main/blob-manifest.json) | 已复算**相同问题 ID 的 11/11**；全量 **473/500（94.6%）** | Gemini 3.1 Pro Preview／Gemini 2.5 Flash-Lite | 全量均值 **43,624.5 tokens** |
| [Mastra Observational Memory](https://mastra.ai/research/observational-memory) | 分类计数合计 **468/500（93.60%）**；作者 **94.87%** 为六类宏平均 | gpt-5-mini／GPT-4o；观察记录使用 Gemini 2.5 Flash | 均值约 **30k tokens** |
| [Zep](https://www.getzep.com/research/) | **451/500（90.2%）** | GPT-5.4／GPT-5.4 | 中位数 **4,408 tokens** |

Hindsight 的 11 个 ID 及题面与本轮一致，但**尚未证明历史语料相同**。外部运行的模型、评分器和上下文预算均不同；这里只核查公开成绩，没有独立复现。Hindsight 与其榜单发布方同属一个组织。500 题成绩不是本轮 11 题子集成绩，tokens 也不能与字符预算直接换算；这些数据不能证明跨系统质量、费用或延迟优势。

完整编码 harness 目前只进行已公开机制的对照：

| Harness／一手来源 | 相关机制 | 本轮同条件实测 |
| --- | --- | --- |
| [DS Harness session query](https://github.com/deepseek-ai/deepseek-harness/blob/639ed015397290b3745d163aafe02ffee4aa3f84/packages/session-query/session-query/README.md) | 精确事件读取、有界来源上下文及关系追踪 | 未运行 |
| [OpenCode](https://opencode.ai/docs/config/#compaction) | 可配置压缩、裁剪及保留上下文预算 | 未运行；Go 仅用作模型服务 |
| [Claude Code](https://code.claude.com/docs/en/memory) | 持久规则、auto memory 短索引与按需主题文件 | 未运行 |

Everpeace 生产环境已有 `memory_lookup` 和 Session 原文读取工具，但本轮 reader 没有启用它们。[对照方法与证据限制](docs/benchmark/MEMORY_GAP_ANALYSIS.md) · [当前交接](docs/HANDOFF.md)。

## 自动执行同一工作流

```powershell
everpeace exec "修复失败测试并运行项目检查" -C C:\projects\my-app --model deepseek-flash --token-budget 100000 --json
```

`exec` 与终端共用权限、工具、Session 存储、验证和清理，遇到需要用户交互的步骤会停止。`--plan` 只分析，不实施；`--resume <session-id>` 在新 fork 中继续。JSONL 消费者需要同时检查最终事件和进程退出码，包括取消及输出管道故障。

```typescript
import { runTask } from 'everpeace/sdk';

const result = await runTask({
  prompt: '修复失败测试并运行项目检查',
  workspacePath: 'C:/projects/my-app',
  model: 'deepseek-flash',
  tokenBudget: 100_000,
});
console.log(result.classification);
```

SDK 使用已注册凭据，不在任务参数中接收 API Key。[完整选项、事件与退出码](docs/USAGE.zh-CN.md#非交互执行)。

## 可选多 Agent 协作

用 `/team on` 启用协作，再打开 `/team` 配置角色模型、限制或查看成员。主 Agent 可委派调查、编码和审查；默认共三个 Agent，即主 Agent 加两个成员。配置仅空闲时修改。`Ctrl+C` 取消团队并等待清理。

```powershell
everpeace exec "完成两个独立修改并验证项目" --team --max-agents 3 --worker-model <已注册模型ID> --json
```

SDK 在 `runTask` 加入 `team: { maxAgents: 3, models: { worker: '<已注册模型ID>' } }`。角色未配置时继承主模型。编码成员使用以当前工作区字节为起点的隔离 Git worktree，支持未提交修改；整合保护用户并发编辑，最终成功只由根项目完整检查决定。Plan 仅允许只读成员。默认共享限制为 96 次 provider attempts、30 分钟，根任务更严格限制优先。

协作 JSONL 使用 schema v2，普通执行保留 v1。中断、失败或冲突的产物留待 `/team` 显式继续或清理。[完整配置、恢复与限制](docs/USAGE.zh-CN.md#多-agent-协作)。当前工程 fixture 不代表真实模型更快、更省或成功率更高。

## 控制与边界

- 模型 shell 在固定原生 sandbox 中执行，Windows 通过 MXC 运行 PowerShell。sandbox 或 LSP 网络探针失败会阻止启动。可选语言服务器需事先安装并显式配置。
- 多文件修改采用持久条件恢复。`everpeace recover-batch <工作区>` 查看保留批次，指定 ID 并交互审阅后恢复。16 MiB 文件支持小范围补丁，补丁载荷仍限 512 KiB；`/verify --package <相对路径>` 显式检查子包。Windows 使用已核验的 Job 进程所有者，清理不明会阻止后续任务。详见[可靠性边界](docs/architecture/RELIABILITY_HARDENING.md)。
- 文件工具拒绝重解析点和多重硬链接目标。更新保全原文件，在禁止并发写入/删除的句柄内核对原始字节，以不覆盖方式安装；路径可能短暂不存在。`everpeace recover-file <工作区> <相对备份路径>` 恢复保留的原版本，用户后续保存会阻止恢复。
- 敏感读取在进入模型上下文和 Session 前提供遮罩、本次原文授权或拒绝；授权原文后，Web/MCP 外传逐次确认。模型 shell 默认禁网，启用后每个进程单独授权。Plan 分别显示工作区写入、公网访问和敏感外传状态。[安全边界与剩余风险](docs/architecture/SECURITY_HARDENING.md)。
- 验证脚本变化或恢复缺少可信基线需要审阅；拒绝后任务保持未验证。
- 恢复的验证债务即使没有已知变更路径也会保留，须通过当前授权的完整检查；工作区追踪不可用时仍为未验证。
- `Ctrl+C` 取消活动任务并等待清理；空闲时先清草稿，再退出。用户直接输入的 `!` 命令在独立宿主 PTY 中运行，独占终端输入，不进入模型上下文。
- 调整终端大小时保留输入草稿并重排历史；输入框忽略鼠标、焦点和光标位置回报。
- 请求预算包含重试、压缩与修复。未知用量会阻止有界任务继续请求，推理 token 是输出 token 的组成部分。token 预算不是严格账单上限。
  请求失败且用量未知时保留安全 HTTP 状态和错误类别，不记录供应商错误正文或请求头。

审批按键、终端操作和集成配置见 [使用指南](docs/USAGE.zh-CN.md)。更广泛的编码质量、稳定性和成本仍须通过实测衡量。[开发状态](docs/HANDOFF.md) · [DeepSeek 实测准备](docs/benchmark/READINESS.md)。

[官方 DeepSeek 实验协议](docs/benchmark/CODING_COMPETITIVENESS.md) 准备十二项上游任务、串行等预算配对、固定 dsh 对照及 Memory、网页、性能 pilot。准备和离线证明不调用模型；官方编码成功率、策略收益及成本尚未实测。

## 开发与贡献

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

按上述顺序执行门禁，首败停止，另跑 `git diff --check`。开发从 [AGENTS.md](AGENTS.md) 和 [文档地图](docs/README.md) 开始。可复现问题请提交到 [GitHub Issues](https://github.com/VinceTree/Everpeace/issues)。

[离线性能对照](docs/benchmark/LOCAL_PERFORMANCE.md) 使用固定 fixture 和保留样本，比较 CLI 新进程启动、Session 恢复、历史搜索与项目扫描。CLI 帮助耗时不代表终端首 prompt，本机结果不外推模型或跨平台收益。

`pnpm benchmark:memory-batch <prepare|preflight|run|resume|report> <绝对证据目录>` 提供 [Go／DeepSeek Memory 批量评测](docs/benchmark/MEMORY_BATCH.md)。真实执行需要 `--live` 和用户授权，未知用量禁止续跑；报告使用适配的 DeepSeek 评分，不代表官方 GPT-4o 基准成绩。

使用 `prepare <新绝对证据目录> --fact-memory` 可在全量数据上评测当前带说话者和引文的事实管线。清单冻结管线选择，六项记忆 smoke 通过后才进入编码 pilot 和公开题。省略标志保留历史仅提取经验的协议；接续不能混合两种管线的公开结果。

其他数据集使用 [Bash 记忆评测队列](docs/benchmark/MEMORY_SUITE.md)：准备固定来源的完整问答集，在当前 S 批次完成后轮流执行各数据集的批次。覆盖 Oracle/M、LoCoMo、PersonaMem 和 MemoryAgentBench，并明确评分差异；V2 仍待多模态支持。用 `bash scripts/benchmark/run-memory-suite.sh status <队列目录>` 查看进度。共享历史建库及三次回答属于独立协议，不与多次独立建库混算。

离线差距分析使用 `python scripts/benchmark/analyze-memory.py --campaign <批次目录> --output <新分析目录>`（Python 3.10+、现有 Node/tsx）。快照保存在 campaign 外，不调用模型。追加 `--replay <快照目录>` 只从冻结字节复算；`--wait-for-stop` 等待当前批次结算后分析一次。[结果、对比条件与限制](docs/benchmark/MEMORY_GAP_ANALYSIS.md)。

事实保留实验的离线准备使用 `python scripts/benchmark/prepare-memory-facts.py prepare --campaign <批次目录> --snapshot <分析快照> --output <新准备目录>`，之后用 `python scripts/benchmark/prepare-memory-facts.py verify --root <准备目录>` 校验。输出数据划分、候选重放证据和合成任务；准备本身不运行生产捕获或模型；下方受限 pilot 入口用于验证已实现候选。[协议与限制](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

事实记忆小样本在四门禁后使用 `pnpm benchmark:memory-pilot prepare <新绝对目录> <准备目录> <基线目录>`，随后 `pnpm benchmark:memory-pilot run <绝对目录> --live`。固定 12 道开发题、两组和六项 smoke，共享 200 万 token 上限，不启动保留集或全量。

明确授权后，可用 `pnpm benchmark:memory-pilot prepare-skipped <新绝对目录> <已结束父批次目录>` 仅接续 skipped，再对新目录运行 `--live`。已完成项、失败项和通过的 smoke 保留；父批次未知用量继续披露。

BGE base／MMR 实验使用 `pnpm benchmark:memory-recall prepare-bge-model <新模型目录>` 与 `prepare-bge <新目录> <父批次> <子批次> <语义审计JSON> <模型目录>`，然后沿用 `preflight`、`run --live` 和 `report`。完整保留基线证据，比较直接相关性与 MMR 的补充效果；模型资产仍须显式准备，普通默认继续 `current`。 本轮配对实测 22 项全部完成：`current` 9/11、BGE/MMR 10/11，原正确题无回退；恢复了杂志证据，含 smoke 与评分共用 68027 input+output tokens，满足预设实验采用条件。结果来自已研究开发题的一次重复，不是保留集验证。[公开结果](docs/benchmark/MEMORY_BGE_MMR_REPORT.json)。

本地语义召回为显式实验候选。先执行 `pnpm benchmark:memory-recall prepare-model <新模型目录>`，再执行 `prepare-semantic <新目录> <父批次> <子批次> <语义审计JSON> <模型目录>`，之后使用 `preflight`、`run --live` 和 `report`。固定 E5 ONNX 模型在本机 CPU 编码，完整保留 BM25 基线；审计要求的两条遗漏事实必须同时补齐才允许实测。普通默认仍为 `current`，不隐式下载模型；Windows 需要兼容的 VC++ 运行库。 此前 E5 离线两个阈值均保留 16/18 条必要证据，但两条遗漏的杂志事实均未找回，未通过实测门禁，新增 API tokens 为零。见[评测协议](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

编码器资产清单绑定已审阅的运行时。升级 Transformers.js 后，用上述命令在新目录准备资产；旧清单会被拒绝，历史实验文件保留原状。

聚合丢失修复使用 `pnpm benchmark:memory-recall prepare-protected <新绝对目录> <已结束父批次> <已结束子批次> <必要证据审计JSON>`。该入口显式冻结修复验收：保留全部基线条目并找回审计丢失后进入已授权实测，另报实际证据增益；默认采用仍须满足问答质量和成本条件。

冻结事实库召回实验使用 `pnpm benchmark:memory-recall prepare <新绝对目录> <已结束父批次> <已结束子批次> <必要证据审计JSON>`，然后执行 `preflight <目录>`、`run <目录> --live` 和 `report <目录>`。它比较本地召回候选且不重新提取；默认 prepare 模式要求必要证据增加且无损失，并在明确授权及新设 50 万 token 预算下实测，否则止于离线。见[实验协议](docs/benchmark/MEMORY_FACT_PRESERVATION.md)。

Learned Memory 现在在既有上下文预算内以本地 BM25 排序可读事实与证据。可用 `node --import tsx scripts/benchmark/replay-memory-recall.mjs <父批次> <子批次> <锚点审计JSON> <新输出目录>` 复用已存事实做召回回放，不调用模型或重新提取。

已结束的小样本可用 `python scripts/benchmark/compare-memory-fact-pilots.py --before <旧批次目录> --after <新批次目录> --output <新分析目录>` 离线比较。命令只读已有账本，保留失败和跳过项，不调用模型。

获得修复后继续的授权后，`prepare <新目录> --continue-from <已停止目录>` 冻结父批次证据并保留完整通过验证的编码链。失败尝试和未知用量继续可见，新候选重新通过 preflight 与 smoke；默认公开问答全部使用新候选。

用户批准协议变更后可追加 `--continue-unrun`，保留全部已结算公开结果，只执行未开始项。服务故障保留失败且不重试；未决请求仍禁止恢复，历史计量持续不完整，正式置信区间禁用。

采用 [Apache 2.0](LICENSE) 许可证，由 [VinceTree](https://github.com/VinceTree) 维护。

## 网络与源码安装保障

公共网页和远程 Skill 请求将校验过的 DNS 地址绑定到实际连接，包括 HTTP/HTTPS 代理 CONNECT。代理只读取宿主 HTTP_PROXY、HTTPS_PROXY、NO_PROXY，兼容小写变量。代理基础设施属于受信任边界；暂不支持 SOCKS/PAC，失败不回退直连，HTTPS 证书校验始终开启。[网络边界](docs/architecture/NETWORK.md)。

源码安装使用 pnpm 和固定 node-pty 补丁。依次运行 `pnpm files:build`、`pnpm install:verify`、`pnpm build`、`pnpm files:smoke`、`pnpm process:smoke` 和 `pnpm install:smoke`。`pnpm install:clean` 在干净源码副本重新编译原生文件与进程组件；`pnpm files:verify` 验证原生竞争故障注入。打包器要求经过摘要核验的 Windows 文件与进程组件，记录其摘要并拒绝分发故障注入程序；普通 npm/pnpm pack 仍被拒绝。正式可移植打包和消费者安装须另行验收，npm registry 发布仍待完成。

Node 22 CI 在 Windows 执行完整测试，在 Linux 执行可移植的隐私/网络/供应商测试。本候选的 Linux/macOS 工作区文件访问不可用，可移植测试不代表原生文件支持。正式 Release 仍须专用 Windows 和安装包验收，源码推送不会创建 Release。[Windows Runner 指南](docs/WINDOWS_RUNNER.md)。开发门禁按 `typecheck → lint → test → build` 首败停止，再核验文案、文档和安装；付费测试另需数值授权。

Hosted Windows 不执行嵌套原生沙箱用例；专用原生验收强制执行，包括 MCP 发现、过滤和启动隔离。host MCP 的协议及清理用例仍在 hosted Windows 执行。
