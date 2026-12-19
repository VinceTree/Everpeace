# Memory 多数据集批次队列

此入口执行本仓库事实记忆的跨数据集诊断。它不改变正在运行的 LongMemEval-S，也不把新协议分数混入旧批次。数据来源与固定 revision 见 [目录清单](../../scripts/benchmark/memory-suite-catalog.json)，当前启动状态只在 [HANDOFF](../HANDOFF.md) 维护。

## 协议

- 每份已接入数据使用全部发布的 QA 行；保留重复上下文行，以分片、行号及题号区分，不按模型表现筛选。
- 三臂为 no-memory、learned-memory facts、bm25-history。三次回答复用同一历史的事实库，测回答波动；它不是三次独立提取实验。每组库按原始历史顺序构建，早期问题必须在加入后续历史前完成。标准答案只进入评分，不进入建库和回答。
- 每批最多 25 题，每题九次回答；各数据集轮流取一批，整队列同时只执行一批，模型请求最多并发二。大型历史的首次建库可能明显长于随后批次。
- 提取、snapshot、回答、请求计量均复用生产模块。提取保留生产默认窗口、输出上限和超时；每批最长 24 小时，准备单个资源及投影最长一小时。总 token budget 为显式 null，仍记录已知用量、未知请求和失败。
- Bash 是入口，Node 负责调度、认证和证据；Python 只处理数据与离线指标。下载通过项目公共 HTTP 边界，逐跳验证，流式写入；LongMemEval-M 按 JSON 对象流式解析，不将整个文件读入内存。

## 评分与范围

| 数据集 | 实际覆盖 | 指标与限制 |
| --- | --- | --- |
| [LongMemEval](https://github.com/xiaowu0162/LongMemEval) Oracle、M | 固定文件全部题目；S 由依赖批次执行 | 原评分提示、DeepSeek judge；不当作原论文 GPT 评分复现 |
| [LoCoMo](https://github.com/snap-research/locomo) | 当前发布集的全部五类 QA | 按类别计算词干 F1、多答案 F1 或拒答命中；保留发布的 BLIP caption。没有运行原图、事件摘要或多模态生成任务 |
| [PersonaMem-v1](https://github.com/bowen-upenn/PersonaMem) 32K、128K、1M | 每份 CSV 全部题目；历史严格取 `[:end_index_in_shared_context]` | 单一选项命中。发布的初始 persona 作为有归属的历史数据保留，不作为系统指令 |
| [MemoryAgentBench](https://github.com/HUST-AI-HYZ/MemoryAgentBench) | 四个发布分片的全部 QA，包括全部上下文长度设置 | 检索/冲突用 normalized substring match，分类/推理用 normalized exact match，LongMemEval 子集用 DeepSeek judge。使用无损 12,000 字符分块及明确的简答提示，属于适配诊断协议 |
| MAB 摘要、推荐子任务 | 保留全部题目并运行 | 摘要为 token F1，推荐为严格标题 Recall@5；分别**不同于**官方 LLM 摘要指标和模糊标题匹配，报告不得合称官方 MAB 复现 |
| [LongMemEval-V2](https://github.com/xiaowu0162/LongMemEval-V2) | 登记为 blocked，无模型请求 | 需要验证多模态 reader 与评分流程；不丢弃图片、也不自动切换到其他供应商 |

无日期的 PersonaMem/MAB 使用明确标记的 1970 起始顺序时间，满足事实存储时间字段约束；正文说明其不是事件日期。LoCoMo 的发布日期转换为 ISO 格式。逐题结果保留类别，status 按数据集、臂和指标汇总，不将不同指标平均成一个“记忆正确率”。PersonaMem 的负数截止索引严格遵循官方 Python 切片语义，`-1` 表示排除最后一条；同时保存原索引和实际截止点。

## 安装与启动

在已经安装本仓库 Node 依赖、完成生产代码四门禁、且有准备好的 facts 模式 LongMemEval-S 批次时运行。不要在活动批次中重新安装 Node 依赖、修改源码或重建 dist。

```bash
python -m venv .cache/memory-suite-python
# POSIX: .cache/memory-suite-python/bin/python
# Windows Git Bash: .cache/memory-suite-python/Scripts/python.exe
PYTHON=.cache/memory-suite-python/Scripts/python.exe
"$PYTHON" -m pip install -r scripts/benchmark/memory-suite-requirements.txt
bash scripts/benchmark/run-memory-suite.sh prepare \
  .cache/memory-suite/shared-facts-001 \
  .cache/memory-longmemeval/facts-001 "$PYTHON"
bash scripts/benchmark/run-memory-suite.sh run .cache/memory-suite/shared-facts-001 --live
```

prepare 必须使用不存在的目录；部分失败的准备目录也保留。prepare 不读取 keyring、不调用模型。它冻结原始下载 SHA、投影 SHA、生产代码及构建身份、脚本、依赖清单、模型登记和执行计划。模型继续使用依赖批次的原始 DeepSeek ID/端点，凭据仅在执行模型批次时通过 `AuthStorage` 读取。

prepare 的 Python 路径后可再传一个旧准备目录作为下载缓存。只复用 URL 匹配且 SHA 校验通过、有完整收据的原始文件；投影与计划全部重新生成。部分下载不自动信任或复用。大文件的断点修复必须检查响应 Content-Range，并用固定上游发布的完整 SHA 校验合并结果后才能作为完整缓存。

run 会先等依赖批次进程退出、零停止原因、完整公开计划、编码全部完成且本阶段计量完整、smoke 通过后才执行。使用接续批次时同时检查已验证继承链和本次编码行；历史失败/未知用量保存在新清单的 historicalLineage，不变成完整历史计量。只看到 PID 消失或退出码 0 不算满足依赖。依赖失败则队列失败并保留原因，不绕过。Windows 使用 Git Bash 和 Windows Node；不要用 WSL Node 混用 Windows 的 node_modules/keyring。

## 状态、暂停与失败

```bash
bash scripts/benchmark/run-memory-suite.sh status .cache/memory-suite/shared-facts-001
# 当前批结束后暂停；等待依赖时也可暂停，不取消在途请求。
bash scripts/benchmark/run-memory-suite.sh pause .cache/memory-suite/shared-facts-001
# 必须等状态 paused 且进程退出；归档暂停标记后续接。
bash scripts/benchmark/run-memory-suite.sh resume .cache/memory-suite/shared-facts-001 --live
# 立即取消；可能留下未知计量，不能承诺能够恢复。
bash scripts/benchmark/run-memory-suite.sh stop .cache/memory-suite/shared-facts-001
```

运行锁防止重复队列。恢复逐批跳过可靠完成项；未知、未结算、已有失败批次、未来历史污染或身份变化均拒绝执行，不自动重试失败或抹掉账本。硬超时先请求取消，等待最多 30 秒清理，再终止所拥有的 worker；保留不完整证据。需要修复代码时先让当前批次结算，再使用新候选与新证据根，不在旧根重写成功。

如果队列在等待 S 时以 `blocked_dependency_failed` 退出，先用正式接续入口为 S 建立新批次。新 S 通过 preflight 后，用它作依赖重新准备新队列根。此时可以使用带下载收据的校验缓存，重新生成投影和计划，并在启动队列前复核全题覆盖。旧队列保留原依赖、退出原因和账本。

证据结构：

- `manifest.json`/`manifest.sha256`：冻结目录、完整计划、协议和身份。
- `state.json`、`launches/`：队列状态、PID、每次启动与退出。
- `benchmarks/<id>/raw/`：原始资源、下载收据；`inputs/` 与 `grader/` 分别保存模型输入与标签；`stores/` 保存各历史的记忆。
- `batches/<batch>/requests/`：每请求账本；`answers/`、`scores.json`、`result.json`、`heartbeat.json` 和 worker 日志用于复核。
- status 的 knownTokens 为已有批次结算的已知 token，不是实时账单总额；活动请求及无法结算请求仍应查原始账本。

脚本离线检查可独立执行，不会启动 live：

```bash
node --import tsx --test scripts/benchmark/memory-suite.test.mjs
"$PYTHON" scripts/benchmark/memory-suite-data-test.py
bash -n scripts/benchmark/run-memory-suite.sh
```

这些检查验证排队、完整覆盖、流式解析、过去/未来隔离、生产事实管线复用和未知用量停止；它们不证明跨数据集模型效果，也不替代生产代码四门禁。
