# 笺读 · 版本记录

本文件记录 `main` 分支 0.3.0 以来的版本变化，较早的 0.1.0、0.2.0 仅列概要。应用 ID 为 `cn.jiandu.reader`，目标 API 为 `35`。

> **发布状态**　截至 2026-12-28，GitHub Releases 最新为 `v0.5.1`；`v0.5.1` 由 `.github/workflows/release.yml` 在 [运行 52263829959](https://github.com/ONEmengred/JianDu-Android/actions/runs/52263829959) 创建，标签指向 [`b1ae0c4`](https://github.com/ONEmengred/JianDu-Android/commit/b1ae0c49f4a261367f218c562002cceee0e06b70)，资产为 `app-debug.apk`（36,215,520 B，SHA-256 `5eb6d0cd170c3afd433166b19cb9fd7ccb791a839a34916c18a95f6f56712181`）、`app-release-unsigned.apk`（33,065,801 B，SHA-256 `34b6f06bed9a29dfba4568a842049084801f1af690e1c0a6a48eee0d62a99552`）和 `app-debug-androidTest.apk`（10,462 B，SHA-256 `2335f4b984631b884218d9c851d9675fc2ddb3592f5070c4bcee8be07a6da3e4`）；`v0.5.0` 由 `.github/workflows/release.yml` 在 [运行 52253491781](https://github.com/ONEmengred/JianDu-Android/actions/runs/52253491781) 创建，标签指向 [`4a44a09`](https://github.com/ONEmengred/JianDu-Android/commit/4a44a09ffc5ec048a9e41d3db5ae868f4d93619f)，资产为 `app-debug.apk`（36,192,876 B，SHA-256 `d1fc10d757c59a67d015b2c6724bf34ffff0952a1224da2c5827eabcd6bf71c2`）、`app-release-unsigned.apk`（33,046,789 B，SHA-256 `d6ea915218d9f98fbc83a993e131cc995da7c05ddbfa4bfa69a4549004533594`）和 `app-debug-androidTest.apk`（10,454 B，SHA-256 `8229f937139e32764eb091ac4f7dfa2e7fc6d8b7ef458730702a00fad4a3387b`）；`v0.4.9` 由 `.github/workflows/release.yml` 在 [运行 52055776878](https://github.com/ONEmengred/JianDu-Android/actions/runs/52055776878) 创建，标签指向 [`81a67ab`](https://github.com/ONEmengred/JianDu-Android/commit/81a67abffdea37bb599f54c967971f3ca51f0746)，资产为 `app-debug.apk`（35,844,364 B，SHA-256 `9e1a4ffa497e58105032fb9a985cb46da6a966ed0e4e014df4570170aacefd99`）、`app-release-unsigned.apk`（32,755,429 B，SHA-256 `e978772cf02298e0b5d36ed52581966a6c6e0ee07adbe10831c1c5e5624ba5ba`）和 `app-debug-androidTest.apk`（10,454 B，SHA-256 `4bcc3405596bb35f543f713c31216ea53df795c9bf8fdc9bfc700a858987c3a9`）；`v0.4.8` 由 `.github/workflows/release.yml` 在 [运行 51548940306](https://github.com/ONEmengred/JianDu-Android/actions/runs/51548940306) 创建，标签指向 [`be082ca`](https://github.com/ONEmengred/JianDu-Android/commit/be082ca11fab4f350c86fb14cdced39f334c89ad)，资产为 `app-debug.apk`（35,837,494 B，SHA-256 `b8964a23…30702`）、`app-release-unsigned.apk`（32,749,383 B，SHA-256 `98d258b4…adc87d7`）和 `app-debug-androidTest.apk`（10,486 B，SHA-256 `c1809f09…29a93`）。已有版本： `v0.4.7`、`v0.4.6`、`v0.4.5`、`v0.4.4`、`v0.4.3`、`v0.4.2`、`v0.4.1`、`v0.4.0`、`v0.3.0`、`v0.2.0` 和 `v0.1.0`（预发布）。`v0.4.5` 由 `.github/workflows/release.yml` 在 [运行 51237806101](https://github.com/ONEmengred/JianDu-Android/actions/runs/51237806101)（手动从 `main` 触发，`setup-java@v6` 固定 Temurin JDK 17）创建，标签指向 [`a8d511c`](https://github.com/ONEmengred/JianDu-Android/commit/a8d511c79f0cf38869ca3539a5f1469854fc732a)（应用内容与父提交 `8f2c41b` 相同，`a8d511c` 仅追加 CI JDK 17 修复；此前 `51236370595` 因未固定 JDK 17 触发 Java 25 字节码错误失败），资产为 `app-debug.apk`（调试签名，35,819,019 B，证书指纹 `f994eb3d…36ba`）、`app-release-unsigned.apk`（未签名，32,733,667 B）和 `app-debug-androidTest.apk`（10,454 B）；CI 用 `sh gradlew` 构建成功，Wrapper 已实际运行。`v0.4.4` 由 `.github/workflows/release.yml` 在推送 `main` 时自动创建，标签指向 `eacb1fb`（本次下载修复提交），资产为 `app-debug.apk`（调试签名，35,814,107 B，约 34.2 MiB，证书指纹 `f994eb3d…36ba`）和 `app-release-unsigned.apk`（未签名，32,729,195 B，约 31.2 MiB），没有源码包附件。`v0.4.3` 由 `.github/workflows/release.yml` 在推送 `main` 时自动创建，标签指向含签名修复的 `87ce1e7`（交互调整在 `607e102`），资产为 `app-debug.apk`（调试签名，35,813,539 B，约 34.2 MiB，证书指纹 `f994eb3d…36ba`，与 0.2.0 / 0.3.0 / 0.4.0 相同）和 `app-release-unsigned.apk`（未签名，32,728,775 B，约 31.2 MiB），没有源码包附件。`v0.3.0` 和 `v0.4.0` 为指向对应源码提交的附注标签，发布页各提供以版本命名的调试 APK 与源码包。`v0.4.2` 由 `.github/workflows/release.yml` 在推送 `main` 时自动创建，标签指向包含 0.4.2 应用代码的 `d68ed0d`，资产为 `app-debug.apk`（调试签名，约 34.2 MiB）和 `app-release-unsigned.apk`（未签名，约 31.2 MiB），没有源码包附件；两份 APK 已由后续构建优化提交用原生库压缩打包重新构建，标签仍指向 `d68ed0d`。`v0.4.1` 同样由工作流发布，标签指向 `757511b`（应用代码与 `e801e22` 相同，其后提交只增加发布工作流）。`v0.4.6` 由 `.github/workflows/release.yml` 在 [运行 51354492377](https://github.com/ONEmengred/JianDu-Android/actions/runs/51354492377)（推送到 `main` 时因版本变化自动触发）创建，标签指向 [`831d5cb`](https://github.com/ONEmengred/JianDu-Android/commit/831d5cb1e8e0a9f1dca025eb414455e3331ecb0c)，资产为 `app-debug.apk`（调试签名，35,819,678 B，SHA-256 `d744b3b0…5fb69`）、`app-release-unsigned.apk`（未签名，32,734,571 B，SHA-256 `8f0acab8…c39245`）和 `app-debug-androidTest.apk`（10,458 B，SHA-256 `1cf57c21…44047`）；该版本只含备份策略，不含单篇阅读（见 0.4.7）。界面预览见 [README 的界面预览](README.md#界面预览)。

## 0.5.1 — 2026-12-28

`versionCode` 15 · 已发布（`v0.5.1`，提交 `b1ae0c49f4a261367f218c562002cceee0e06b70`；以下验证结果为发布前本地实测，未验证项见末尾）

### 单词小测难度与入口

- 下调小测难度（`web/wordtest.js`）：先验均值下调（四级 −1.6、六级 −0.9、考研 −0.5），前 3 题改为从当前 θ 下最可能答对的真实题（先易后难）开始，第 4 题起恢复 Fisher 信息选题；答错权重提高至 1.35 让能力估计更敏感地下移；伪词检测位置改为第 8、16、24 题（最多 3 个），普通四级水平用户前几题更容易答对建立信心。测试内 300 次模拟（四级起点，θ_user=-1.2）：前 2 题正确率 0.758、前 3 题 0.730、真实题正确率 0.585、平均总题数 28.9、平均伪词 2.96、平均 θ −1.84、平均目标星级 1.90。
- 入口可见与中途保留进度：设置页与学习概览都提供「单词水平测试」入口，显示当前估计水平与「继续测试 / 重测」按钮；首次跳过或中途退出后仍可在学习概览与设置页显眼处找到入口；作答进度保存在本机 `jd.wordtest.progress`，退出不丢，可继续作答；`forget()` 同时清除结果、校准与进度（`web/app.js`、`web/wordtest.js`）。
- `tests/wordtest.cjs` 补充参数与起始题正确率断言、典型四级用户 300 次模拟、单题答错下移、进度保存/模块重载恢复/同题续答/完成清除、`start` 清旧进度与 `clearProgress`/`forget` 行为，以及首页学习概览与设置页入口显示进度、刷新后保留、两处 resume 回到下一题、答完切为当前估计与重测的 UI 断言（共 26 项检查）。

### EPUB 内容声明兼容

- `web/splitter.js`、`web/ebooks.js`：放宽普通 `DOCTYPE`（含 PUBLIC 声明）与常见媒体类型声明的兼容，修复《经济学人》等 EPUB 报「电子书使用了不支持的内容声明」的问题；仍拒绝内部实体 / 自定义实体声明、脚本、事件属性与远程资源，不回退安全基线；报错改为中文可操作提示。
- 新增 `tests/epubcompat.cjs`：覆盖普通 DOCTYPE 兼容与内部实体 / 自定义声明仍被拒绝。

### 删除入口与批量管理

- `web/app.js`、`web/styles.css`：书架与文章库右上角「管理」进入管理模式，可多选 / 全选后删除，删除前显示预计释放空间并二次确认；长按文章卡片也可进入删除；合订本选篇列表每行新增删除按钮，可单独删除。
- 保持阶段 B 解耦：删单篇不影响原刊补选状态，删原刊不影响已选单篇及其进度、书签、生词。
- 新增 `tests/ui051.cjs`：覆盖管理模式多选 / 全选删除、拆分单篇删除、长按删除与释放空间提示。

### 翻译预处理与质量

- `web/translation.js`（保持 `translate(text, download, valid)` 签名）：翻译前预处理（修复断行连字符、合并碎行、保留段落分隔、清理弯引号与多余空白）、长句按句 / 子句切分后分块翻译再拼回、刊名与常见专名占位保护、术语表后处理（The Economist→《经济学人》等，NASA / MIT / BBC 首次全称）。
- `web/intake.js`：`introEn` 若只是 `subtitleEn` 的截断副本则清空，避免同一导语重复翻译；`web/discovery.js`：简介优先取 standfirst / dek，源变化时重译。
- 新增 `tests/translation.cjs`：覆盖预处理、分段、占位保护与术语表后处理。端上 ML Kit 模型质量上限仍在，可选升级路径见 README 已知限制。

### 外刊目录限流韧性

- `EbookClient.java`、`ReaderActivity.java`：目录响应本地缓存（3 分钟新鲜期、磁盘缓存 `ebook-http` 最多 32 条）、ETag 条件请求（304 不耗配额）、并发请求合并、5xx / 超时退避重试最多 2 次（300ms、900ms，共用 25 秒预算）、限流（429 或 403 且剩余配额为 0）不重试；`/api/ebooks?nocache=1` 强制复验；响应头 `X-Ebook-Cache` / `X-Ebook-Cached-At`；新增只读 `/api/ebook-cache`。
- `web/app.js`、`web/ebooks.js`：目录先用缓存秒开并在后台刷新；失败退避 60 秒起最长 15 分钟，退避期内跳过自动刷新；限流时保留缓存并显示缓存目录更新时间；手动刷新带 `nocache=1`；最新目录无可下载文件时顺延尝试下一期；新增内置快照 `web/catalog-snapshot.js`（`tools/build_catalog_snapshot.py` 生成）离线兜底；报错文案改为中文并说明当前用的是缓存目录及更新时间。
- `tests/EbookClientTest.java` 新增缓存 / 304 / 并发合并 / 重试退避 / 限流 / 磁盘持久化断言；`tests/ui051.cjs` 覆盖限流保留缓存、快照兜底与刷新带 `nocache=1`。

### 文档、版本与打包

- 版本升至 **0.5.1 / `versionCode` 15**：`app/build.gradle`、`package.json`、`AppInfo.java`、`ReaderActivityTest.java`、`README.md`、`CHANGELOG.md`。
- `package.json` 的 `test` 脚本新增 `tests/epubcompat.cjs`、`tests/ui051.cjs`、`tests/translation.cjs`（共 19 个脚本）；`tools/package-source.py` 清单加入 `web/catalog-snapshot.js`、`tests/epubcompat.cjs`、`tests/ui051.cjs`、`tests/translation.cjs`、`tools/build_catalog_snapshot.py`。
- README 更新当前版本说明、版本记录、外刊合订本流程（缓存 / 快照 / DOCTYPE 兼容 / 删除入口）、翻译与词测说明、测试清单、已知限制与许可说明。

### 本地验证（发布前）

- `corepack pnpm test`（19 个脚本）：**211 条 PASS、0 失败、退出码 0**；其中 `consistency` PASS（0.5.1 / versionCode 15、6 个订阅源、4 种外刊、WebView 92 条 CSS 基线），`difficulty` 4/4、`intake` 24/24、`pdfsplit` 38/38、`wordtest` 26/26、`ui051` 6/6、`epubcompat` 5 项、`translation` 8 项。
- Java 离线测试（JDK 17）：`javac` 退出码 0；`NasaClientTest` PASS（目录、文章地址、媒体类型、大小与超时），`EbookClientTest` PASS（路径 / 类型 / 魔数 / 目录大小上限，以及目录缓存新鲜期、ETag 304、并发合并、重试退避、限流、磁盘持久化）。
- Android：`gradle -I D:/tools/init-mirrors.gradle --no-daemon --offline lintDebug assembleDebug assembleDebugAndroidTest` → **BUILD SUCCESSFUL in 32s**，退出码 0。`app-debug.apk` 36,215,608 B（SHA-256 `960d60580fe594c107e2c4a5cb16b62fdab4ec835655eca36c5d065f3746fa7c`），`app-debug-androidTest.apk` 14,443 B（SHA-256 `a9ce66956d1fe7f419607e349ef236782718d917ad1bae16371ae06dcf412146`）。
- APK 核对：`cn.jiandu.reader`、versionCode 15、versionName 0.5.1、minSdk 26 / targetSdk 35；权限 INTERNET、ACCESS_NETWORK_STATE 与 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`（与 0.5.0 一致）；ABI arm64-v8a / armeabi-v7a / x86 / x86_64；签名证书 SHA-256 `f994eb3ddae27eb1413e3c679e1e30c10c5e748f4bb77805d73ad6f59a5236ba`（与 0.4.3 起一致）。
- 未验证项：真机 Android WebView 实测（小测难度与进度、EPUB 声明兼容、删除与批量管理、翻译质量、目录限流）；《经济学人》等真实 EPUB 未在 0.5.1 下重新下载验证，仅以合成样本覆盖 DOCTYPE 兼容与内部实体拒绝。
- 发布：提交 `b1ae0c49f4a261367f218c562002cceee0e06b70` 已推送至 `origin/main`，GitHub Actions [运行 52263829959](https://github.com/ONEmengred/JianDu-Android/actions/runs/52263829959) 通过并创建 `v0.5.1`（标签指向同一提交）；Release 资产：`app-debug.apk` 36,215,520 B（SHA-256 `5eb6d0cd170c3afd433166b19cb9fd7ccb791a839a34916c18a95f6f56712181`）、`app-release-unsigned.apk` 33,065,801 B（SHA-256 `34b6f06bed9a29dfba4568a842049084801f1af690e1c0a6a48eee0d62a99552`）、`app-debug-androidTest.apk` 10,462 B（SHA-256 `2335f4b984631b884218d9c851d9675fc2ddb3592f5070c4bcee8be07a6da3e4`）。本地构建的 `app-debug.apk` 与 CI 重新构建的 Release 资产字节不同，以 Release 资产及其 SHA-256 为准。

## 0.5.0 — 2026-12-28

`versionCode` 14 · 已发布（`v0.5.0`，提交 `4a44a09ffc5ec048a9e41d3db5ae868f4d93619f`；以下验证结果为发布前本地实测，未验证项见末尾）

### 单词水平小测与个性化难度

- 新增 `web/wordtest.js`（`window.WordTest`）：本机 3PL IRT 自适应四选一单词水平小测，最多 30 题；起点可选四级 / 六级 / 考研；真实题答满 6 题且估计标准误低于 0.3 可提前结束；第 4、10、17、24 题强制插入伪词检测乱猜，伪词只计正确率、不计入能力估计，猜题时估计向先验收缩并调高标准误；答题耗时权重、先验、网格与参数边界均在模块内常量中。
- 新增 `web/wordbank.js`（内置题库，480 条真实词 + 60 条伪词）与 `tools/build_wordtest.py`（题库构建脚本，说明来源与许可）；`web/index.html` 在 `app.js` 之前加载 `wordtest.js`（题库按需加载）。
- 个性化：完成小测后 `personalize(difficulty)` 按个人能力给出 ±0.7 星内的校准分与星级，选篇推荐的目标星级带同步随能力调整；阅读查词（每次 −0.015、下限 −0.3）与读后反馈（easy +0.12 / just 0 / hard −0.12、累计限 ±0.6）在受限范围内继续微调估算；`jd.wordtest` 与 `jd.wordtest.cal` 仅存在本机，可跳过、重测或清除，未参加不影响任何功能。
- `web/app.js`：设置页新增「单词水平小测」入口与重测 / 清除；书架顶部新增小测邀请卡（可跳过，跳过状态持久保存在本机，清除小测记录后重新显示）；小测弹层支持起点选择、逐题作答、进度、回看结果；星级展示统一经 `difficulty()` 渲染，文章卡片/目录/书架/统计与预览的难度都按个性化结果计算。

### 新难度算法与分级词表

- 新增 `web/difficulty.js`（`window.Difficulty`，`analyze(text, opts)` → `{score, level, estimated, dims:{vocabulary,syntax,discourse}, features}`）：词汇维度基于 ECDICT 分级词表（MIT）与 NAWL 学术词表（CC BY-SA 4.0）统计纲外词率与学术词率，句法维度取平均句长与长句率，篇章维度取句间衔接与段落结构；短文本与摘要按词数向 50 分收缩并标注「预估」；切点 `[15,32,52,60]` 对应一至五星；支持个人 `offset/weight` 个性化校准。
- 新增分级词表分片 `web/tiers/a–z.js` + `info.js`（ECDICT 分级词头/词形 17,436 / 20,674 条，NAWL 学术词头约 1,058 条，共 26 个按需加载分片）与 `tools/build_tiers.py`（从 npm `ecdict` 与 NAWL 源生成，可复现）及 `web/tiers/README.md`（来源与许可说明）。
- `web/nasa.js`、`web/discovery.js`、`web/app.js` 接入新算法：目录完整正文直接按正文计算；仅有摘要或标题时标「预估」；旧版保存的片段也标「预估」；下载后按本机正文重算。`web/difficulty.js` 提供 `Difficulty.isReady()` / `Difficulty.load()`，就绪后供各模块动态加载词表。
- 新增校准语料（不入库）与 `.dsh/calibrate.cjs` 跑分脚本：25 篇锚点与外部样本（内含精选 + 双语 + NASA/MIT/JSTOR/WIRED/Aeon/Quanta）；权重与切点经多轮实验确定为词汇 45% / 句法 30% / 篇章 25%，切点 `[15,32,52,60]`；校准发现低难组与高难替代组分布倒挂，4★ 以上对高难组偏保守，作为已知限制记录。
- 新增 `tests/difficulty.cjs` 与 `tests/fixtures/difficulty.json`（25 组特征→期望星级区间与单调性，受版权保护全文不入库）。

### 外刊合订本 / 本地 EPUB / PDF 预览选篇

- 新增 `web/intake.js`（`window.Intake`，IndexedDB `jiandu-intake`）：保存原刊原始字节（sources）与篇目预览/选择（books）；提供 `buildPreviews`、`recommend` / `applyRecommendations`（默认预选最多 5 篇：难度适中、头条篇目、篇幅适中、栏目多样，带推荐理由）、`queueItems` / `drainBook` / `cancelTranslation` / `isTranslating`（副题与简介独立翻译队列，按篇持久化、可从中断处续译）、`getBook/putBook/deleteBook/listBooks` 等接口。
- 新增 `web/pdfsplit.js`（`window.PdfSplit`，`inspect` / `extract`）：PDF.js 文字层提取，最多 400 页、正文上限 150 万字符；仅当存在至少 2 条非空且严格递增的大纲标题时视为可靠，进入预览选篇并按所选章节提取；无可靠大纲整本保存并提示未拆分；扫描件、加密、超限给出中文提示。
- `web/splitter.js` 新增 `indexEpub`（仅书目与篇目索引，不生成 HTML）与 `splitEpubSelectedAsync`（按所选 href 提取正文、样式与被引用本地图片，带阶段进度与取消检查）；旧 `splitEpub` / `splitEpubAsync` 保留兼容。
- `web/ebooks.js` 与 `web/app.js`：下载合订本后先进入「预览选篇」，未选篇目不写入书架、不生成拆分记录；确认选篇后仅提取所选篇目并合并保存（已入库篇目锁定不可取消、补选只增不覆盖旧行、无需重新下载），原刊仅保留轻量卡片、预览与原始文件直到移除原刊；本地导入新增 EPUB（≤20 MB）与带可靠大纲的 PDF 预览选篇，导入 EPUB 可选整本保存（重排文字）。
- 移除原刊与已选单篇解耦：`removeDoc` 对合订本/选篇文档只删除原刊卡片、原刊自身进度/书签、`jiandu-intake` 中的原始文件与预览以及配置索引，已入库单篇及其进度、书签、生词保留；`hydrateSplits` / `registerSplitDocs` 对无原刊的孤儿单篇继续注册并从正文回填难度；移除确认弹层显示可释放大小并说明已选篇目保留；旧版已拆分合订本仍保留联网「重新拆分」。
- `web/index.html` 增加 `intake.js` / `pdfsplit.js` 脚本与 EPUB 文件选择；`web/styles.css` 增加选篇列表、进度、摘要与难度维度样式。
- 发现页仅简介待译修复（`web/discovery.js`）：`results()` 的模型下载提示与「下载模型并翻译」按钮改为按可见列表中是否存在缺译标题或简介（与 `translateTitles` / `fillTranslationQueue` 同一判定）；`translateTitles()` 首个待译任务（含简介）携带 `download`，后续任务不再重复；简介翻译成功后清理下载类提示，保留失败提示；`tests/discovery.cjs` 新增简介-only 待译下载与缓存用例。

### 文档、版本与打包

- 版本升至 **0.5.0 / `versionCode` 14**：`app/build.gradle`、`package.json`、`AppInfo.java`、`ReaderActivityTest.java`、`README.md`、`CHANGELOG.md` 与 `tests/consistency.cjs` 同步。
- README：更新快速开始、版本表、签名升级说明、文章卡片与难度（三维算法 + 个性化 + 词测）、外刊合订本流程（预览选篇 / 按需补选 / 原刊解耦）、本地导入格式、版本记录、联网本机数据、自动发布与测试清单、已知限制、许可与来源。
- `tools/package-source.py` 的源码包清单加入阶段 A–C 新增文件（`web/difficulty.js`、`web/tiers/*`、`web/intake.js`、`web/pdfsplit.js`、`web/wordtest.js`、`web/wordbank.js`、`tests/difficulty.cjs`、`tests/intake.cjs`、`tests/pdfsplit.cjs`、`tests/wordtest.cjs`、`tests/fixtures/difficulty.json`、`tools/build_tiers.py`、`tools/build_wordtest.py`），`package.json` 的 `test` 脚本同步列为 16 个脚本。
- 适配测试：`tests/ebooks.cjs`、`tests/split.cjs` 改向预览选篇新流程；新增 `tests/intake.cjs`、`tests/pdfsplit.cjs`、`tests/wordtest.cjs`；`tests/discovery.cjs`、`tests/sources.cjs` 适配新难度与简介翻译。

### 本地验证结果

- `corepack pnpm test`：16 个测试脚本全部通过（exit 0；日志 185 行 PASS、0 FAIL）；其中 `difficulty` 4/4、`intake` 24/24、`pdfsplit` 38/38、`wordtest` 19/19、`consistency` 通过（`0.5.0 (14), 6 feed sources, 4 ebook publications, WebView 92 CSS baseline`）。
- Java 离线测试（JDK 17）：`NasaClientTest`、`EbookClientTest` 均 PASS（exit 0）。
- Android 离线构建 `gradlew.bat --offline lint assembleDebug assembleDebugAndroidTest`：BUILD SUCCESSFUL（70 tasks，10 executed / 60 up-to-date）；`app-debug.apk` 36,243,056 B，SHA-256 `9B41F25F3762F65721354D064E94BDCF35895B7833ED380BEC9D85C3C8B395A4`，调试证书 SHA-256 `f994eb3d…36ba`；`app-debug-androidTest.apk` 14,434 B，SHA-256 `ABF5EF10FA42F3C3F9935EB80D20E944A62F61604FB91F50111452F265432733`；`aapt` 核对 package `cn.jiandu.reader`、versionCode 14 / versionName 0.5.0、minSdk 26 / targetSdk 35。
- `py -3 tools/package-source.py`：147 个文件、3,079,160 B，包含阶段 A–C 新增文件。
- 未验证：Android 真机 / 模拟器运行（本机无可用设备），真实网页联网抓取与真实 ML Kit 模型下载（仅由离线 fixture 与 mock 覆盖）。

## 0.4.9 — 2026-12-27

`versionCode` 13 · 已发布（`v0.4.9`，提交 `81a67abffdea37bb599f54c967971f3ca51f0746`；以下验证结果为发布前本地实测，未验证项见末尾）

### 学习数据导出 / 导入

- 新增 `web/backup.js`（`window.JDBackup`）：单文件 JSON 备份导出本机 `jd.*` 设置（`prefs` / `history` / `marks` / `words` / `scores` / `splitDocs` / `ebooks` / `study` 等）与 IndexedDB 文档（`docs`）、拆篇（`jiandu-split` 的 `issues` / `articles`）元数据；正文与图片字节（`assets[].bytes` 以 Base64 表示）在体积可控时一并导出。单份备份默认上限 8 MB，超过时自动改为仅元数据并在界面与文件内注明，导入后本机同 id 文章的正文与图片保留。
- 导入先校验格式与版本（`format=jiandu-backup`、`app=jiandu`、`formatVersion=1`、字段类型、`jd.` 前缀、id 唯一、Base64 合法性等），本机已有数据时先弹层确认覆盖；导入失败按导入前快照回滚 localStorage、`docs` 与拆篇数据，界面显示中文失败原因。导出与导入均在本机完成，不发起任何网络请求。
- `web/index.html` 在 `app.js` 之前加载 `backup.js` 并新增隐藏的文件选择框；`web/app.js` 在「关于」弹层增加「数据备份与迁移」入口，导出文件名为 `jiandu-backup-YYYYMMDD-HHmm.json`，导入成功后刷新页面生效。
- 新增 `tests/backup.cjs`：覆盖导出 → 清空 → 导入往返（含 `Uint8Array` 图片资产）、覆盖前确认与取消、11 类非法/篡改备份拒绝且不改本机数据、超 8 MB 自动仅元数据与旧正文保留、拆篇写入失败与 localStorage 写入失败两类回滚、以及真实页面的导出下载与导入确认流程。

### 供应链锁定

- `.github/workflows/release.yml` 中三个第三方 Action 按提交 SHA 固定并保留版本注释：`actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1`（v7）、`actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880`（v6）、`gradle/actions/setup-gradle@e8fca55a592a1b6a1217db26eec54c8faaf5aceb`（v6，标签 `v6` 的附注标签对象为 `34200a0…`，此处取其指向的提交）。
- `gradle/wrapper/gradle-wrapper.properties` 增加 `distributionSha256Sum=d725d707bfabd4dfdc958c624003b3c80accc03f7037b5122c4b1d0ef15cecab`（Gradle 8.9 `gradle-8.9-bin.zip` 官方 SHA-256，来源 `https://services.gradle.org/distributions/gradle-8.9-bin.zip.sha256`）。
- `package.json` 增加 `packageManager: "pnpm@11.28.5"`（与工作流 `corepack prepare pnpm@11.28.5 --activate` 一致）与 `engines.node: ">=20"`；`tests/consistency.cjs` 增加对应断言。
- 新增 `.github/dependabot.yml`：`npm`、`gradle`、`github-actions` 三个生态每周（`weekly`）检查更新。

### Chrome 路径探测

- `tests/imports.cjs` 的 `launch` 改为异步：`CHROME` 环境变量优先，其次按平台探测 Windows / macOS / Linux 常见 Chrome 安装路径，全部找不到时抛出明确中文错误提示；原有导入测试在 Windows 默认路径下继续通过。

### 文档与版本

- 版本升至 **0.4.9 / `versionCode` 13**：`app/build.gradle`、`package.json`、`AppInfo.java`、`ReaderActivityTest.java`、`README.md`、`CHANGELOG.md` 与 `tests/consistency.cjs` 同步。
- README：快速开始版本表只保留最近 3 版（0.4.9、0.4.8、0.4.7）并指向 CHANGELOG；0.4.8 状态行回填为已发布口径（`be082ca`、`v0.4.8`）；新增 0.4.9 当前版本说明与 `版本记录` 行；更新自动发布章节、测试脚本清单与「已知限制与取舍说明」中已过时的描述。
- `tools/package-source.py` 的源码包清单加入 `.github/dependabot.yml`、`web/backup.js`、`tests/backup.cjs`。

### 本地验证结果

- 网页与一致性测试：`corepack pnpm test`（pnpm 11.28.5）退出码 0，12 个脚本全部通过，共 89 条 PASS、0 条 FAIL、0 条 SKIP（含 `tests/backup.cjs` 12 条 PASS；末行 `PASS consistency: 0.4.9 (13), 6 feed sources, 4 ebook publications, WebView 92 CSS baseline`）；pnpm 依赖校验显示 `Lockfile passes supply-chain policies`、`Lockfile is up to date`、`Already up to date`。
- Java 离线测试：JDK 17.0.21 下 `javac -encoding UTF-8` 编译并运行，`NasaClientTest` 输出 `PASS Java feed and article destinations, media types, size limit and deadline`，`EbookClientTest` 输出 `PASS Java ebook paths, types, magic bytes and catalog size limit`（均未加 `--live`，未联网）。
- Android 构建与静态检查：`gradlew.bat --no-daemon :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest`（JDK 17、Android SDK build-tools 35.0.0）输出 `BUILD SUCCESSFUL`（70 个任务）；`app/build/reports/lint-results-debug.txt` 为 `No issues found.`。
- APK 校验：`app/build/outputs/apk/debug/app-debug.apk` 35,844,380 字节（34.18 MiB）；`app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk` 14,435 字节（0.01 MiB）；`aapt dump badging` 显示 `package: name='cn.jiandu.reader' versionCode='13' versionName='0.4.9'`、`sdkVersion:'26'`、`targetSdkVersion:'35'`、`application-label:'笺读'`；`apksigner verify --print-certs` 证书 SHA-256 指纹为 `f994eb3ddae27eb1413e3c679e1e30c10c5e748f4bb77805d73ad6f59a5236ba`（与既有签名一致）。
- 源码打包脚本：`tools/package-source.py` 输出临时 ZIP 成功（107 个文件、2,726,371 字节），包含 `.github/dependabot.yml`、`web/backup.js`、`tests/backup.cjs`。
- 尚未验证：真实 Android 设备/模拟器上的 instrumentation 与 WebView 交互；GitHub Actions / Release 的实际运行（本次未提交、未推送、未打标签，未创建任何 Release）；Dependabot 在 GitHub 侧的实际运行；Gradle Wrapper 校验和在全新下载时的实际校验（本地已有 Gradle 8.9 发行包缓存）；macOS / Linux 上真实 Chrome 路径（脚本内逻辑已实现，只在本机 Windows 实测）。

## 0.4.8 — 2026-12-24

`versionCode` 12 · 本次提交（推送 `main` 后由 `.github/workflows/release.yml` 创建 `v0.4.8`；以下为本地验证结果，设备级运行与 GitHub Actions/Release 行为不在本次验证范围）

### 下载与拆分进度

- `EbookClient` 为每个下载路径记录实时进度（`ProgressInputStream` 统计已读字节、`DOWNLOADS` 映射保存 `loaded/total`，读取结束后清理），并修复 `readBody` 遇到 0 字节读取时的处理；`ReaderActivity` 新增白名单接口 `/api/ebook-progress?path=…`，先用 `EbookClient.fileUrl(path)` 校验路径，再返回进度 JSON（无下载时返回 0/-1）。
- `web/ebooks.js` 的 `download(path,onProgress)` 每 250ms 轮询进度，过滤并发/跨主机造成的回退读数；下载完成时强制回报 `loaded === total`，保证进度条到达 100%。`web/app.js` 新增统一任务进度条（原地更新，不重建整个弹层），合订本下载、拆分进度与状态文字共用。
- `web/splitter.js` 新增生成器 `splitEpubSteps` 与异步 `splitEpubAsync`：按书脊逐章让出主线程，报告解压/解析/拆分阶段与当前篇数，并在章节间检查取消；同步 `splitEpub` 接口保持兼容。

### 单篇阅读统一到主阅读器

- 移除独立的 `#rich` 视图及其专用样式，单篇拆分文章现在在主阅读器 `#flow` 中以 `.richArticle` 呈现：保留段落编号、点词查义、注释、整段翻译、字号与按篇进度；原文链接继续走 `Nasa.permalink` 白名单，图片仅加载本机 `blob:` 地址，段落翻译与点词交互和普通文章一致。
- `web/app.js` 增加 `renderRichArticle` / `tokenizeRichText` / `followRichLink` / `openDocObject`，拆分文档与普通文档共用 `openDoc` 与阅读状态；`hydrateSplits` 在启动时恢复已拆分的篇目与进度；拆分/移除/重新拆分继续在单个 IndexedDB 事务内完成。
- `web/index.html` 移除 `#rich` 容器；`web/styles.css` 移除 `#rich*` 规则，改为 `#flow .richArticle` 排版与任务进度条样式；`tests/consistency.cjs` 同步断言主阅读器与单篇阅读结构；`tests/split.cjs` 大幅扩展，覆盖进度条、完成 100%、统一点词/翻译阅读视图、离线恢复与安全边界。

### 本地验证结果

- 网页与一致性测试：`corepack pnpm test` 退出码 0，11 个脚本全部 PASS，末行 `PASS consistency: 0.4.8 (12), 6 feed sources, 4 ebook publications, WebView 92 CSS baseline`。
- Java 离线测试：`NasaClientTest` 与 `EbookClientTest` 均通过。
- Android 构建与静态检查：`sh gradlew --no-daemon :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest` 通过（本地 JDK 17，`BUILD SUCCESSFUL in 41s`），lint 报告 `No issues found.`。
- APK 校验：`aapt dump badging` 确认 `versionCode='12'`、`versionName='0.4.8'`；`apksigner verify --print-certs` 证书 SHA-256 `f994eb3d…36ba`；debug APK 35,837,510 B，androidTest APK 14,466 B。
- 尚未验证：真实 Android 设备/模拟器上的 instrumentation 与 WebView 交互；`v0.4.8` Release 及资产由 `.github/workflows/release.yml` 在本次推送到 `main` 后创建，未在本地手动创建或覆盖任何 Release。

## 0.4.7 — 2026-12-23

`versionCode` 11 · 本次提交（推送 `main` 后由 `.github/workflows/release.yml` 创建 `v0.4.7`；以下为本地验证结果，设备级运行与 GitHub Actions/Release 行为不在本次验证范围）

### 外刊合订本单篇阅读（A8）

- 新增 `web/splitter.js`：在设备本机把 EPUB 按书脊顺序拆分为单篇文章，保留段落、标题、列表、表格、图片与版式；清理脚本、事件属性、表单控件、远程资源（`http:`/`https:`/协议相对/`data:` 等）与危险 URL，只引用 EPUB 内存在的本地图片。限制整本解压总量 64 MB、条目数 800、CSS 2 MB，超限给出中文提示；不发起任何网络请求。
- `web/app.js` 在已保存的 EPUB 管理弹层提供「拆分为单篇阅读 / 单篇阅读 / 重新拆分」：重新下载该期 EPUB（不保存原文件），拆分结果存入本机 IndexedDB（`jiandu-split` 存储），并生成篇目列表；新增 Shadow DOM 原文阅读视图 `#rich`（`<article class="richArticle">`，脚本与事件被 `guardRich` 再次过滤，图片只允许 `blob:`，链接仅允许 `https:`/`http:`/`mailto:`/`tel:`/`#`），支持逐篇切换、字号调节（默认 21px，设置 `richSize`）、按篇滚动进度（`jd.richHistory`）与离线重载；移除合订本时清除拆分记录与进度。
- `web/index.html` 加载 `splitter.js`，CSP 的 `img-src` 增加 `blob:`（用于阅读时把本机图片字节转成 Object URL）；`web/styles.css` 增加单篇阅读与篇目列表样式；`ReaderActivity` 现有资源白名单已覆盖 `/splitter.js` 与 `/web` 静态资源，无需新增 Java 权限或依赖。
- 新增 `tests/split.cjs`（合成 EPUB：两篇文章、1×1 PNG、远程图片、内联脚本、`javascript:` 与 `https:` 链接、CSS 远程 `@import`），验证保存、拆分、Shadow DOM 渲染、blob 图片、安全链接白名单、篇内锚点与不支持链接提示、滚动进度、切篇与滚动恢复、字号、离线重载、重新拆分替换与移除中途拆分取消与清理；`package.json` 的 `test` 脚本纳入 `tests/split.cjs`（共 11 个脚本）；`README.md` 与 `tools/split_ebook_README.md` 说明限制与行为。`tools/split_ebook.py` 为对应的本地预处理参考脚本，不随 APK 运行。
- **打磨**：修复重新拆分时旧记录清理与新记录写入的顺序问题（现在先删除旧篇目再写入新篇目，全部在同一 IndexedDB 事务中完成，任一步失败或存储不足会回滚并保留旧结果）；管理弹层按钮改为「重新拆分」并真正重新下载、替换；移除合订本时会取消正在进行中的下载/拆分，完成后不再弹出篇目列表或提示成功；阅读视图支持篇内脚注锚点（`#id`）跳转，`mailto:`/`tel:` 及其他非已收录来源链接只给提示不打开；切篇前保存上一片进度，原文图片加载后重新对齐滚动位置；存储配额不足时给出中文提示而非通用失败；`index.html` 为 `#rich` 补充无障碍标签，原文 `<article>` 标注 `lang="en"`。
- **顺手整理（不改变现有功能）**：移除未使用的 `inView`（`web/app.js`）与 `elementChildren`（`web/splitter.js`）；去掉 `KEEP_ATTR` 中重复的 `fill-opacity`；`web/splitter.js` 复用单个 `TextDecoder`；`.gitignore` 增加 `.workbuddy/`；`tests/consistency.cjs` 增加单篇阅读装载顺序、`#rich` 视图、CSP `img-src`/`connect-src`/`object-src`、源码包清单，以及「`package.json` 的 `test` 脚本必须覆盖全部 `tests/*.cjs`」等回归检查；清理 `ReaderActivityTest` 未使用的 `android.app.Instrumentation` 导入。
- **已知边界**：首次拆分与重新拆分都需要联网重新下载该期 EPUB；拆分会占用本机 IndexedDB 空间（图片会按被引用图片逐一保存）；仍是「整本解压后拆分」，未改为流式边下边解；真实设备的 Android WebView 交互未在本次验证（仅桌面 Chrome 无头 Playwright 测试）。

### 本地验证结果

- 网页与一致性测试：`npm test` 退出码 0，11 个脚本全部 PASS（79 条，含 `PASS split reader: Shadow DOM rendering, offline restore, navigation, cleanup and security` 与 `PASS consistency: 0.4.7 (11), 6 feed sources, 4 ebook publications, WebView 92 CSS baseline`）。
- Android 构建与静态检查：`gradle --no-daemon --stacktrace :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest` 退出码 0（`BUILD SUCCESSFUL in 56s`），lint 报告 `No issues found.`；debug APK 35,833,166 B 与 androidTest APK 14,431 B 均生成。
- APK 校验：`aapt dump badging` 确认 `versionCode='11'`、`versionName='0.4.7'`；`apksigner verify --print-certs` 证书 SHA-256 `f994eb3d…36ba`；用 Python `zipfile` 检查 APK，确认 `assets/splitter.js`、`assets/app.js`、`assets/index.html`、`assets/styles.css` 已打包，`assets/app.js` 含 `splitEbook`、`richPrev`、`function guardRich` 与「已从书架移除」等 A8 代码，`assets/index.html` 含 `src="splitter.js"`、`id="rich"` 与 `img-src` 的 `blob:`，且 `assets/app.js` 不再含未使用的 `function inView`、`assets/splitter.js` 不再含 `function elementChildren` 且 `fill-opacity` 仅出现 1 次。
- 源码包：`py -3 tools/package-source.py .dsh/src-047.zip` 输出 `.dsh\src-047.zip: 104 files, 2706602 bytes`，清单文件全部存在、无重复（临时 ZIP 已删除）。
- 尚未验证：真实 Android 设备/模拟器上的 instrumentation 与 WebView 交互；`v0.4.7` Release 及资产由 `.github/workflows/release.yml` 在本次推送到 `main` 后创建，未在本地手动创建或覆盖任何 Release。

## 0.4.6 — 2026-12-23

`versionCode` 10 · 提交 [`831d5cb`](https://github.com/ONEmengred/JianDu-Android/commit/831d5cb1e8e0a9f1dca025eb414455e3331ecb0c) · 发布标签 [`v0.4.6`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.6) 指向同一提交（Actions 运行 [51354492377](https://github.com/ONEmengred/JianDu-Android/actions/runs/51354492377) 成功；本版本只含 Android 12+ 数据提取与备份策略，不含单篇阅读）

### Android 12+ 数据提取与备份策略

- 新增 `app/src/main/res/xml/data_extraction_rules.xml`，在 `<cloud-backup>` 与 `<device-transfer>` 中排除 `root`、`file`、`database`、`sharedpref`、`external` 全部数据域；`AndroidManifest.xml` 声明 `android:dataExtractionRules="@xml/data_extraction_rules"` 并标注 `tools:targetApi="33"`，保留 `allowBackup="false"`、`fullBackupContent="false"` 等既有属性。
- 此前 `allowBackup="false"` 在 Android 12+ 仅约束云备份，不阻止设备间迁移（D2D）；该补充使「本机优先、无云端同步」的隐私承诺覆盖换机迁移，并消除 lint 的 `DataExtractionRules` 与 `UnusedAttribute` 警告。
- `tools/package-source.py` 的 `FILES` 加入新 XML 资源；`tests/consistency.cjs` 断言 manifest 备份策略与两个区块的五域排除；`README.md` 同步说明。

### 本地验证结果

- 网页与一致性测试：`corepack pnpm test` 退出码 0，10 个脚本全部 PASS（68 条，含 `PASS consistency: 0.4.6 (10), 6 feed sources, 4 ebook publications, WebView 92 CSS baseline`）。
- Android 构建与静态检查：`gradle --no-daemon --stacktrace :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest` 退出码 0，lint 报告 `No issues found.`（0 errors / 0 warnings）；debug 与 androidTest APK 均生成。
- APK 校验：`apksigner verify` 通过（v2 签名，证书 SHA-256 `f994eb3d…36ba`）；`aapt dump badging` 确认 `versionCode='10'`、`versionName='0.4.6'`、`minSdk 26`、`targetSdk 35`；`tools/package-source.py` 清单 100 项全部存在、无重复。

## 0.4.5 — 2026-12-22

`versionCode` 9 · 提交 [`a8d511c`](https://github.com/ONEmengred/JianDu-Android/commit/a8d511c79f0cf38869ca3539a5f1469854fc732a) · 发布标签 [`v0.4.5`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.5) 指向同一提交（应用内容与父提交 `8f2c41b` 相同，`a8d511c` 仅追加 CI 固定 JDK 17；Actions 运行 [51237806101](https://github.com/ONEmengred/JianDu-Android/actions/runs/51237806101) 成功；以下验证除 CI 与 Wrapper 外均为本地结果；设备级运行不在本次验证范围）

### 发布与安全边界

- **发布门禁**：`.github/workflows/release.yml` 拆分为 `test`（所有 `main` push、PR、标签与手动触发都会运行，不受版本门禁影响）和依赖它的 `build-and-release`。`test` 运行 `pnpm test`（10 个脚本）与 Java 离线网络客户端测试；发布任务再执行 `sh gradlew --no-daemon :app:assemble :app:assembleDebugAndroidTest`，保留签名证书指纹（`f994eb3d…36ba`）。
- **避免覆盖已发布版本**：推送 `main` 时仅当 `app/build.gradle` 的 `versionName` / `versionCode` 相对推送前提交确有变化才自动发布；推送 `v*` 标签时必须等于 `v{versionName}`；手动触发仅允许从 `main` 分支。目标 Release 已存在时一律失败停止，不提供覆盖选项或 `--clobber`；上传前若同名标签已存在，必须指向本次构建提交才允许关联创建 Release。全局只读权限，仅发布任务写 Release，checkout 不保留凭据；上传后重新下载核对每个 APK 的 SHA-256。工作流保持串行。
- **静态检查修复**：将 API 27 才支持的 `windowLightNavigationBar` 移入 `values-v27/styles.xml`（API 26 原本忽略该属性，外观不变），把旧 WebView 升级提示移入字符串资源，消除 lint 的 `NewApi` 错误与 `SetTextI18n` 警告。
- **保持不变**：`minSdk 26`、应用 ID、固定签名密钥方式、WebView 壳 + `web/` 本地静态应用、CSP、feed/电子书路径白名单、ML Kit 唯一实现依赖、包名与权限不变。

### 兼容、内存与来源

- **旧版 WebView 提示**：新增 `AppInfo` 集中 Java 版本与 User-Agent 常量；`ReaderActivity` 启动时检查系统 WebView 主版本，低于 92 时显示中文升级提示页，避免现代 JavaScript 语法导致白屏。`minSdk 26` 保持不变（仅提示）。
- **电子书内存与错误提示**：`EbookClient.readBody` 在已知 `Content-Length` 时按精确大小分配并校验响应完整，避免同时持有增长缓冲区和最终副本；未知长度仍沿用上限保护。前端把浏览器网络失败统一映射为中文「下载失败，请检查网络后重试」，不直接显示英文 `Failed to fetch`。
- **Feed 重定向白名单**：`NasaClient.allowed(address, true)` 允许配置 feed 重定向到同一主机、同一路径并带查询参数（或尾斜杠）的 HTTPS 地址，继续拒绝其他主机、路径、用户信息、非 443 端口、片段与 `..`；文章和电子书路径规则未放宽。
- **版本与来源一致性**：新增 `tests/consistency.cjs` 校验 `build.gradle`、`AppInfo`、`package.json`、README/CHANGELOG 的版本、Java/JS 来源目录与正则覆盖，并纳入 `pnpm test` 与源码包清单。关于页版本改为从 Android User-Agent 读取，不再硬编码。
- **Gradle Wrapper**：生成 Gradle 8.9 Wrapper（`gradlew`、`gradlew.bat`、`gradle/wrapper/*`），构建与 CI 改用 `sh gradlew`（Windows 用 `gradlew.bat`，避免 Windows 提交缺少可执行位导致失败），并纳入源码包清单；不再要求系统预装 Gradle。本地因无法下载 Gradle 8.9 分发包未直接运行 Wrapper（本地构建仍由系统 Gradle 8.9 完成），但 GitHub Actions 运行 51237806101 已通过 `sh gradlew` 成功构建，Wrapper 分发下载与执行已由 CI 验证。

### 存储与翻译

- **学习记录保存失败**：`web/study.js` 的保存操作返回是否成功；配额不足时不再静默吞错，由 `web/app.js` 首次提示「学习记录未能保存到本机，请清理存储空间」，下一次成功写入后恢复。
- **存储错误提示优先**：`web/app.js` 的 `toast` 支持错误级提示，`save()` 失败时的中文错误在 4.5 秒内不会被随后的成功提示覆盖；内存状态保留以便清理空间后再次保存，刷新后仍回到上次成功写入的数据。学习记录失败提示在持续失败且间隔超过 4.5 秒后再次显示；新增 `tests/storage.cjs` 模拟 localStorage 配额错误，覆盖书签保存失败、恢复后重试落盘与学习记录失败提示。
- **移除文章的跨存储一致性**：先从 localStorage 写入更新后的历史/书签索引，再删除 IndexedDB 文档正文；任一步失败会回滚索引并提示，成功后才更新界面。
- **翻译模型下载**：`TranslationChannel` 的下载条件由无约束改为 `requireWifi()`，与界面提示一致；下载确认流程与取消能力保持现状（模型下载取消/并发限制仍为已知待改进项）。

### 设备级与自动化测试

- **Android instrumentation 测试源码**：新增 `app/src/androidTest/java/cn/jiandu/reader/ReaderActivityTest.java`（仅使用 SDK 自带 JUnit3 / `ActivityInstrumentationTestCase2`，不新增依赖），覆盖 WebView 单实例与加固设置、UA 版本、本地首页 JS 就绪与分享文本桥接、越界 asset 不返回 200、版本/最低 WebView 常量。本地完成编译，设备级运行不在本次验证范围。
- **单元/网页测试**：`NasaClientTest` 增加 feed 重定向正反例与 WebView 版本解析断言；`EbookClientTest` 增加已知长度读取与不完整响应断言；`tests/study.cjs` 增加配额失败与恢复用例；`tests/storage.cjs` 增加保存错误提示优先级与重试用例；`tests/ebooks.cjs` 增加断网抓取中文提示用例。

### 取舍与边界说明（2026-12-23 复核）

- **代码取舍**：`web/app.js` 单文件全局状态机未重构（793 行，改动面大易回归）；本地数据导出/备份不实现（仅修复静默失败与索引/正文跨存储回滚，新增格式与恢复 UI 风险大于收益）；64 MB 整文件入内存与 1.5M 字符 DOM 渲染上限保留（仅优化已知长度分配，流式改造需随机访问 EPUB/PDF，超限有中文提示）；CSP 的 `style-src 'unsafe-inline'` 保留（页面依赖动态样式）；Actions 仍使用主版本标签而非提交 SHA 锁定；`setTextZoom(100)` 保留（应用内已提供字号控制）；翻译下载的并发/取消未改动（已限 Wi-Fi）。
- **安全边界取舍**：`minSdk 26` 保留，系统 WebView 主版本低于 92 时仅显示原生中文升级提示而非降低下限；`allowBackup="false"`（配合 `dataExtractionRules` 禁止 Android 12+ 云备份与设备间迁移）、`allowContentAccess=false` 与 feed/电子书路径白名单保持不放宽。
- **外网来源与回放数据**：2026-12-23 以 JDK 17 复跑 `NasaClientTest --live`（6 个在线目录 + 7 篇文章全部成功）与 `EbookClientTest --live`（经 GitHub Contents API 下载《经济学人》EPUB 5,964,008 B 并校验魔数），未发现站点改版导致白名单或解析失效；真实站点与网络失败实录响应不随源码分发（fixture 是否纳入待后续决策），`tests/discovery.cjs` 无外部快照时跳过可选回放，常规测试使用合成样本。
- **设备测试源码**：`app/src/androidTest/java/cn/jiandu/reader/ReaderActivityTest.java` 随源码提供，发布页同时提供编译好的 `app-debug-androidTest.apk`；设备级运行不在本次验证范围，由使用者按需执行。

### 本地验证结果

- 网页与一致性测试：`corepack pnpm test` 退出码 0，输出 68 条 PASS；覆盖全部 10 个脚本，`tests/consistency.cjs` 报告 `0.4.5 (9), 6 feed sources, 4 ebook publications`。
- Java 离线测试：JDK 17 下编译并运行 `NasaClientTest`、`EbookClientTest`，两者退出码 0，覆盖 feed 重定向白名单与电子书已知长度/不完整响应。
- Android 构建与静态检查：`gradle --no-daemon --stacktrace :app:lintDebug :app:assembleDebug :app:assembleDebugAndroidTest` 退出码 0；lint 为 `0 errors, 2 warnings`（均为既有 AndroidManifest 属性提示），debug 与 androidTest APK 均生成。首次 lint 暴露的 `NewApi` 错误与 `SetTextI18n` 警告已通过上述资源调整修复。
- APK 校验：`apksigner verify` 通过（v2 签名，证书 SHA-256 `f994eb3d…36ba`）；`aapt dump badging` 确认包名 `cn.jiandu.reader`、`versionCode 9`、`versionName 0.4.5`、`minSdk 26`、`targetSdk 35`；test APK 清单包含 `android.test.InstrumentationTestRunner`（targetPackage `cn.jiandu.reader`）；APK 内含 `assets/index.html` 与 ML Kit 库。
- 工作流与源码清单：`.github/workflows/release.yml` 通过 YAML 解析（14 个步骤：测试 4、发布 10）；`tools/package-source.py` 的 99 个清单文件全部存在、无重复，且可成功打包为本地临时 ZIP（2,669,721 B，未保留）。
- 后续验证：GitHub Actions 与 Release 流程已在 [运行 51237806101](https://github.com/ONEmengred/JianDu-Android/actions/runs/51237806101) 实跑成功并创建 [`v0.4.5`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.5)（`sh gradlew` 成功构建，Wrapper 亦已实际运行）；设备级运行不在本次验证范围，由使用者按需执行。

## 0.4.4 — 2026-12-16

`versionCode` 8 · 提交 [`eacb1fb`](https://github.com/ONEmengred/JianDu-Android/commit/eacb1fb916f6bcd86aeabd869b63487fec503805) · 发布标签 `v0.4.4` 指向同一提交

### 发布

- 推送到 `main` 后，GitHub Actions 工作流「Publish APKs to GitHub Release」构建并发布 `v0.4.4`，上传 `app-debug.apk`（35,814,107 B）与 `app-release-unsigned.apk`（32,729,195 B）两个资产。`app-debug.apk` 为调试签名，证书 SHA-256 指纹 `f994eb3d…36ba`，可直接覆盖升级 0.2.0 / 0.3.0 / 0.4.0 / 0.4.3；`app-release-unsigned.apk` 未签名，需自行签名后才能安装。本地构建通过 `aapt` 检查包名 `cn.jiandu.reader`、`versionCode` 8、`versionName` 0.4.4 与权限，4 个 ABI 的 `libtranslate_jni.so` 均保留，`apksigner` v2 签名验证通过；尚未在 Android 真机或模拟器上验证安装、覆盖升级与 WebView 实际下载。

### 修复

- **外刊杂志下载通道**：此前目录与搜索访问 `api.github.com`，下载却访问 `raw.githubusercontent.com`；在部分网络下只有 API 可达，表现为目录能打开、点下载后提示「下载失败，请检查网络后重试」。现在 `EbookClient.getFile()` 优先通过 GitHub Contents API 的原始媒体格式（`Accept: application/vnd.github.raw+json`，带 `?ref=master`）获取文件，目录与下载统一使用 `api.github.com` 通道；接口不可用、类型异常或触发匿名限流（403 / 429）时回退到 `raw.githubusercontent.com` 原始文件地址。
- **响应类型与校验**：文件下载类型检查新增 `application/vnd.github.raw+json`，仍保留文件路径白名单、64 MB 大小上限、EPUB / PDF 魔数校验与同路径重定向校验（API 通道仅允许保持 `?ref=master` 的同路径跳转）。
- **错误区分与超时**：`EbookClient` 新增 `TimeoutError`；`ReaderActivity` 将 404 映射为 404、403 / 429 映射为 429、超时映射为 504，其余网络或校验失败仍为 502。前端按状态分别提示：429「GitHub 请求过于频繁，请稍后重试」、404「文件已不在仓库中，请刷新目录后重试」、超时「下载超时，请检查网络后重试」，仅真正的连接 / 校验失败显示通用「下载失败，请检查网络后重试」。前端文件下载超时 250 秒，Java 网络层总超时由 240 秒调整为 255 秒兜底，避免 Java 先超时而被误报为普通网络失败。
- **过期目录缓存**：下载收到 404 时清理该期号的目录缓存并标记需要刷新，避免继续点击已从上游移除的文件；界面文案更新为「目录与下载共用 GitHub 匿名请求限额（约每小时 60 次）」。

### 测试与文档

- 更新 `tests/EbookClientTest.java`：新增 API 文件地址、原始媒体 MIME、超时异常检查；`--live` 实测通过 API 原始媒体通道下载 5,964,008 字节的《经济学人》EPUB 并通过魔数校验。
- 更新 `tests/ebooks.cjs`：补充网关超时（504）与文件移除（404）的提示与过期缓存清理测试，原有 502 内联失败重试、EPUB / PDF 解析、缓存与离线重载测试保持通过。
- README 同步当前版本、下载通道、限流与超时说明、升级路径与验证范围；`app/build.gradle`、`package.json`、Java `User-Agent` 与关于页同步升至 0.4.4。

## 0.4.3 — 2026-12-16

`versionCode` 7 · 交互调整提交 [`607e102`](https://github.com/ONEmengred/JianDu-Android/commit/607e102d18d1cb667d5f3150db344830f8fd59a5) · 发布标签 `v0.4.3` 指向含签名修复的 [`87ce1e7`](https://github.com/ONEmengred/JianDu-Android/commit/87ce1e7df73d930e59470c1d2869552adda7fc1f)

### 发布

- 推送到 `main` 后，GitHub Actions 工作流「Publish APKs to GitHub Release」构建并发布 `v0.4.3`，上传 `app-debug.apk` 与 `app-release-unsigned.apk` 两个资产。`app-debug.apk` 为调试签名，可安装试用；`app-release-unsigned.apk` 未签名，需自行签名后才能安装。本地构建通过 `aapt` 检查包名、`versionCode` 7、`versionName` 0.4.3 与权限，并通过 `apksigner` v2 签名验证；尚未在真机或模拟器上验证安装、升级与新手势。

### 交互调整

- **左右翻页模式**：点段首序号选中段落后，在正文区域**上滑**呼出该段整段译文；译文弹层展开时**下滑**关闭并返回原文界面。左右滑动仍用于翻页，未选中段落时上滑或下滑不会误开译文。
- **上下滚动模式**：段落序号也在正文段首显示。点击段号（或顶部状态）选中段落，**左滑或右滑**均可呼出该段译文，并记录打开方向：左滑打开时须右滑关闭，右滑打开时须左滑关闭；同向滑动不关闭。竖直滑动仍由正文滚动处理，不拦截、不改变段落选择。
- **位置与进度保留**：打开和关闭译文只切换底部弹层，不翻页、不跳转、不改滚动位置；关闭后保留段落高亮、编号选中状态与顶部状态，可再次滑动呼出或继续阅读。顶部阅读标签固定单行显示，避免切换文案时挤占正文高度；阅读进度仍按当前页或滚动偏移保存。
- **手势边界**：首次明显移动锁定方向，折返超过阈值、多指触控或 `touchcancel` 不触发动作；从「第几段 · 接上页」状态按钮开始的滑动只用于选段，不翻页。翻页模式下译文内容滚离顶部时下滑先滚动译文，回到顶部（或从遮罩开始下滑）再关闭；竖向模式只接受与打开方向相反的横向滑动来关闭。

### 签名与升级修复

- **统一发布签名**：此前 v0.4.1、v0.4.2 由 GitHub Actions 临时生成调试密钥签名，证书各不相同，与 0.2.0 / 0.3.0 / 0.4.0（本机调试密钥，证书指纹 `f994eb3d…36ba`）不一致，导致从旧版直接覆盖升级会报签名冲突。本次把签名密钥以 Base64 存入仓库 Secret（`SIGNING_KEYSTORE_BASE64`、`SIGNING_STORE_PASSWORD`、`SIGNING_KEY_ALIAS`、`SIGNING_KEY_PASSWORD`），构建时从 Secret 读取并让 `app-debug.apk` 使用同一把密钥签名，源码、配置、日志与提交记录均不含明文密钥；`app-release-unsigned.apk` 仍保持未签名，供检查与自行签名。
- **签名自检**：发布工作流在构建后对已签名 APK 运行 `apksigner verify --print-certs`，若证书 SHA-256 指纹不等于旧密钥的 `f994eb3d…36ba` 则直接失败，防止再次发布签名不兼容的包；未签名包跳过校验。
- **升级兼容**：v0.4.3（`versionCode` 7）用旧密钥签名，可直接覆盖升级 0.2.0 / 0.3.0 / 0.4.0，应用数据（文章、进度、书签、笔记、生词）保留。已安装 Actions 版 0.4.1 / 0.4.2 的用户因证书不同仍会冲突，需先备份并重装。未提供 Secret 时 Gradle 回退到本机默认调试密钥，仅用于本地开发测试。

### 测试与文档

- 更新 `tests/bilingual.cjs`：左右翻页验证上滑打开、下滑关闭、短滑/斜滑/折返/多指/取消不误触、横向滑动仍翻页及跨页选段；上下滚动验证段号可见、左滑或右滑均可打开、左开右关与右开左关、同向与竖向滑动不关闭、未选段落不响应，并在打开/关闭前后比对滚动偏移、百分比与本地阅读记录，确认位置和进度不变。
- README 更新当前版本、整段翻译操作说明与验证范围；关于页、`package.json`、`app/build.gradle`（`versionCode` 7、`versionName` 0.4.3）与 Java `User-Agent` 同步升至 0.4.3。

## 0.4.2 — 2026-12-16

`versionCode` 6 · 提交 [`d68ed0d`](https://github.com/ONEmengred/JianDu-Android/commit/d68ed0dd82dc421c3c3602f2ace9e7a3e9c1aa44) · 发布标签 `v0.4.2` 指向同一提交

### 发布

- 推送到 `main` 后，GitHub Actions 工作流「Publish APKs to GitHub Release」构建并发布 `v0.4.2`，上传 `app-debug.apk` 与 `app-release-unsigned.apk` 两个资产。`app-debug.apk` 为调试签名，可安装试用；`app-release-unsigned.apk` 未签名，需自行签名后才能安装。尚未在真机或模拟器上验证安装和升级。

### 构建优化

- 在 `app/build.gradle` 启用 `packaging.jniLibs.useLegacyPackaging = true`，将四个 ABI 的 `libtranslate_jni.so`（原始合计 59.70 MiB）由未压缩存储改为 DEFLATE 压缩打包：调试 APK 由 69,365,247 B（66.15 MiB）降至 35,812,751 B（34.15 MiB，减少 32.00 MiB / 48.4%）；未签名发布包由 68,230,615 B（65.07 MiB）降至 32,728,071 B（31.21 MiB，减少 33.86 MiB / 52.0%）。
- 保持单一通用 APK 与 `arm64-v8a`、`armeabi-v7a`、`x86`、`x86_64` 四个 ABI，包名、`versionCode`/`versionName`、权限、签名方式、网页资源与界面逻辑均不变；清单设置 `android:extractNativeLibs="true"`，安装时由系统解压原生库，因此安装后占用本机存储高于下载体积，首次启动可能有少量解压开销。
- 已通过调试/发布完整构建、`aapt` 版本与 ABI 检查、`apksigner` v2 签名验证和 `zipalign -P 16` 对齐校验；仍需在 Android 真机或模拟器上验证压缩 APK 的安装、覆盖升级与翻译运行。

### 新增

- **外刊杂志合订本**：在「发现」右上角和「添加外刊」菜单新增「外刊杂志」弹层，从 GitHub 公开仓库 [`hehonghui/awesome-english-ebooks`](https://github.com/hehonghui/awesome-english-ebooks) 浏览并下载《经济学人》《纽约客》《大西洋月刊》《连线》的公开合订本（EPUB / PDF；Wired 仅 EPUB；MOBI 等格式不支持）。
- **目录与往期**：每刊最多保留 4 期，目录缓存在本机 6 小时；「刷新」重新拉取最新目录，某个来源失败时保留它的旧目录；「加载往期」按日期追加更早的期号；被限流（HTTP 403 / 429）时提示稍后再试。
- **本机解析与保存**：EPUB 按 OPF 书脊顺序提取各章正文（跳过脚本、样式、导航、图表等非正文元素），PDF 复用导入解析（最多 400 页）；文件上限 64 MB、正文上限 150 万字符，超限会在请求前或解析时提示。解析成功后以「下载」分类存入书架，记录刊物、期号、格式、路径与来源，同一路径已保存时直接打开，不重复下载。
- **Java 网络层**：新增 `EbookClient`，通过 `/api/ebooks` 与 `/api/ebook` 代理 GitHub Contents API 与原始文件请求，校验仓库目录和文件路径白名单、响应类型、魔数（EPUB 的 ZIP 头或 PDF 头）、重定向前缀与大小上限，目录超时 25 秒、文件超时 240 秒，UA 更新为 `JianDu/0.4.2`。

### 兼容与边界

- 只保存提取出的文字正文与元数据，不保存原始 EPUB / PDF 文件、图片和原版排版；电子书正文可能包含原文件自带的推广页或目录文字。
- 旧的文章、书签笔记与阅读进度不受影响；移除已保存的合订本会一并清除其进度和书签。
- 电子书下载与目录缓存在设备本机完成，访问 GitHub 时源站会收到相应请求信息；匿名访问 GitHub API 约每小时 60 次，文件下载不计入该限额。

### 测试与文档

- 新增 `tests/ebooks.cjs` 并纳入 `pnpm test`，在 Chrome 中模拟 `/api/ebooks`、`/api/ebook` 与真实格式的 EPUB、PDF 样本，覆盖四刊目录、8 次目录请求与缓存复用、320px 窄屏、64 MB 上限不发请求、EPUB 书脊顺序与去脚本 / 导航、PDF 经 Importer 解析、失败内联提示与重试、离线保留缓存、加载往期、重载持久化与损坏 EPUB 拒绝。
- 新增 `tests/EbookClientTest.java`，离线检查路径白名单、MIME、魔数和读取上限，`--live` 请求真实目录并下载一期 EPUB 校验魔数。
- README 补充「下载外刊杂志合订本」、版本说明、预览图与验证说明；`tools/package-source.py` 文件清单加入新源码与测试；`package.json` 与 `app/build.gradle` 的版本号升至 0.4.2（`versionCode` 6）。

## 0.4.1 — 2026-12-16

`versionCode` 5 · 应用代码提交 [`e801e22`](https://github.com/ONEmengred/JianDu-Android/commit/e801e22a2a4b8e910af30917157c8b1fa5e60fd8) · 发布标签 `v0.4.1` 指向 [`757511b`](https://github.com/ONEmengred/JianDu-Android/commit/757511bc3a8d40ee9a6d86ccd75789bd559167ac)

### 发布

- 推送到 `main` 后，GitHub Actions 工作流「Publish APKs to GitHub Release」构建并发布 `v0.4.1`，上传 `app-debug.apk` 与 `app-release-unsigned.apk` 两个资产。`app-debug.apk` 为调试签名，可安装试用；`app-release-unsigned.apk` 未签名，需自行签名后才能安装。尚未在真机或模拟器上验证安装和升级。

### 新增

- **书签笔记**：在「段落与书签」或「书签」页点铅笔图标，可以为收藏的原句写下、修改或清除笔记（最多 500 字符）。笔记按纯文本保存，只存在本机，和原书签放在一起。
- **书签列表提示**：列表显示「X 个书签 · Y 条笔记」，有笔记的书签标出「有笔记」并展示笔记摘要；书签仍可点击跳回原句。
- **词卡书签状态**：当前句已收藏时，词卡里的书签按钮显示已收藏状态（「移除原句书签」），再次点击可移除，不会重复添加同一句书签。

### 兼容与修复

- 没有 `note` 字段的旧书签可以正常读取；清除笔记只删除 `note` 字段，书签本身和跳转位置保留。
- 笔记内容按纯文本渲染并自动转义，窄屏下长笔记换行显示，不撑破页面布局。

### 测试与文档

- 新增 `tests/notes.cjs` 并纳入 `pnpm test`，覆盖从正文目录和书签页添加、编辑、清空、重载持久化、跳回原句、旧书签兼容、窄屏换行和词卡状态。
- README 补充书签笔记的操作说明；`package.json` 与 `app/build.gradle` 的版本号升至 0.4.1。

## 0.4.0 — 2026-12-15

`versionCode` 4 · 提交 [`8b07f4a`](https://github.com/ONEmengred/JianDu-Android/commit/8b07f4aa05fe92a5603d2367e32bcef77b26bdc9) · 标签 `v0.4.0` 指向同一提交

### 发布

- 发布页提供 `JianDu-0.4.0-debug.apk`（调试签名，`versionCode` 4）和 `JianDu-0.4.0-source.zip`（91 个文件，与提交内容一致）。调试签名与 v0.2.0 相同，可直接覆盖升级；尚未在真机或模拟器上验证安装和升级。

### 新增与改进

- **学习概览统计周期**：书架的学习概览可切换「今天」「近 7 天」「近 30 天」。每个周期都包含今天，按设备本地自然日汇总已有的每日阅读时长、阅读词数和完成篇数；连续学习天数和待复习数量不随所选周期变化。
- **横向翻页整段翻译**：翻到下一页时，顶部可显示「第 N 段 · 接上页」，点按即可选中从上一页延续过来的段落；底部状态也会随当前可见段落更新为「第 N 段 · 下滑翻译」或「第 N 段 · 接上页」，已选段落翻离屏幕后自动取消。
- **翻页与下滑手势判定**：阅读页手势在首次明显移动时锁定方向，折返超过阈值、中途换向、多指触控或触摸取消都不会误触发翻页或翻译；从顶部「接上页」标签开始的滑动只用于选中段落，不会翻页。
- **发现页刷新与标题**：未限定来源或只选「笺读双语」时，刷新会重新读取内置选文；已选中的文章只在仍存在于本地或当前目录时保留；目录中的中文标题逐篇回填，已保存文章的中文标题只在标题仍与当前目录一致时沿用，避免旧译名错配。
- **文章卡片**：发现页卡片把来源和日期放到卡片底部，中文标题未就绪时显示明确的占位提示，难度与简介保持统一展示。

### 测试与文档

- 扩充学习统计、发现页筛选刷新与翻译回填、整段翻译与手势边界测试，覆盖 7 天/30 天汇总、跨页选段、折返滑动、多指与取消手势。
- README 同步更新学习概览周期、文章卡片和手势说明。

## 0.3.0 — 2026-12-15

`versionCode` 3 · 提交 [`80325e6`](https://github.com/ONEmengred/JianDu-Android/commit/80325e6382c21296229fca0017dfdb51b31abdcb)（功能准备：[`6c0ea1d`](https://github.com/ONEmengred/JianDu-Android/commit/6c0ea1d037b93190102236bcd189c8ee03150a1e)，2026-12-14） · 标签 `v0.3.0` 指向 `80325e6`

### 发布

- 发布页提供 `JianDu-0.3.0-debug.apk`（调试签名，`versionCode` 3）和 `JianDu-0.3.0-source.zip`（83 个文件，含应用源码、资源、测试与构建脚本；不含 `agents.md` 和 `docs/` 截图）。调试签名与 v0.2.0 相同，可直接覆盖升级；尚未在真机或模拟器上验证安装和升级。

### 新增

- **六个外刊来源**：在 NASA、Our World in Data 之外加入 MIT News、JSTOR Daily、美国国会图书馆文化博客与教学博客。统一来源识别、链接规范化和正文提取；每个来源目录最多取 40 篇，交错展示；支持按来源单独刷新，某个来源失败时保留它的旧目录，其余来源正常更新。
- **添加外刊**：书架「添加外刊」支持从发现选文、粘贴文章链接、从浏览器分享链接，以及导入本地 TXT、DOCX、PPTX 和文字型 PDF。六个来源的公开 HTTPS 文章链接都可粘贴或分享导入；确认后才请求文章页；相同文章链接去重；多选下载按队列逐篇进行，单篇失败可重试或移除。
- **文章卡片简介与统一难度**：发现、书架、历史和继续阅读卡片直接显示简介和 1–5 星难度。所有来源共用一套按英文平均句长和长词占比（至少 7 个字母的词占全部英文词的比例，13/18/24/31 分界）计算的标准；有完整正文时直接按正文计算，只有摘要、标题或旧版保存片段时标注「预估」，下载全文后按本机正文重算，阅读时间按每分钟 100 词向上取整。
- **发现页组合筛选**：主题（经济、社会、教育、科技、人文）、来源、难度与标题/摘要搜索可叠加；「全部」只清除主题；刷新保留筛选条件；预览只展示已知摘要或缓存信息，不请求正文页面。
- **学习概览（按天）**：显示当天阅读时长、阅读词数、完成篇数、连续学习天数和待复习数量。只累计正文在前台显示的时间，打开词卡或弹窗、切到后台时暂停；阅读词数按可见英文词的位置去重。
- **横向翻页整段译文**：左右翻页模式下点段首的 ①、② 等序号选中段落，再向下滑动查看整段译文。3 篇精选文章和 5 篇原创「笺读双语」短文使用内置译文；其他英文文章通过 Google ML Kit 在设备本机翻译，首次使用需确认下载英中模型。
- **设备翻译通道**：新增 `TranslationChannel.java`，通过应用内页面与系统 WebView 之间的受限消息通道调用设备翻译。

### 测试与文档

- 新增 `tests/sources.cjs`、`tests/study.cjs`、`tests/bilingual.cjs`；`NasaClientTest` 覆盖六个目录地址、响应类型与七篇实录文章。
- 版本号升至 0.3.0；源码打包清单更新为 `tools/package-source-030.py`。

## 较早版本

- **0.2.0** — 2026-12-14，标签 [`v0.2.0`](https://github.com/ONEmengred/JianDu-Android/tree/v0.2.0)，提交 `e6d6be4`：支持自选 NASA 文章、下载全文后离线精读，以及导入本地文档；GitHub Releases 提供调试 APK 与源码包。
- **0.1.0** — 2026-12-13，标签 [`v0.1.0`](https://github.com/ONEmengred/JianDu-Android/tree/v0.1.0)，提交 `f04db6a`：首个试用版（预发布），内置 3 篇原创文章、点词查义、生词本和练习。

## 文档与工具维护 — 2026-12-16

不改变应用功能，补充 0.3.0、0.4.x 的版本记录与界面预览：

- 新增本文件，以及 `docs/screenshots/v0.3.0/`、`docs/screenshots/v0.4.0/`、`docs/screenshots/v0.4.1/` 下的 Chrome 模拟视口预览图（由对应版本的网页资源与本地样本生成，不是真机截图）。
- README 更新版本说明、界面预览和发布状态，整理 v0.4.1 工作流 APK、v0.2.0 附件与 0.3.0 / 0.4.0 的发布记录。
- 源码打包脚本改名为 `tools/package-source.py`，文件清单加入 `tests/notes.cjs`，使按当前源码打出的压缩包也能运行完整的 `pnpm test`。
- 为 `80325e6` 和 `8b07f4a` 创建 `v0.3.0`、`v0.4.0` 附注标签并发布 GitHub Release，上传对应调试 APK 与源码包；README 与本节同步补充发布链接、安装说明和校验值。
