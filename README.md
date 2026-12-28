# 笺读 · Android 外刊英语精读

**发现文章 → 自主选文 → 下载全文 → 离线精读**

笺读是一款面向英语学习者的中文阅读器，适用于 Android 手机和平板。出门前挑几篇感兴趣的文章放进书架，通勤时断网也能逐段读原文、点词查义、收藏例句、写笔记；下次打开，从上次读到的地方继续。

**Android 8.0（API 26）及以上** · 当前版本 **0.5.1**（`versionCode` 15）

[最新发布 v0.5.1](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1) · [界面预览](#界面预览) · [快速开始](#快速开始) · [主要用法](#主要用法) · [版本记录](#版本记录) · [从源码构建](#从源码构建) · [测试与验证](#测试与验证)

> **当前版本说明**　当前版本 **0.5.1**（`versionCode` 15，修复包，[已发布 v0.5.1](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1)）：单词小测下调难度并让入口在设置页与学习概览显眼可见、退出中途保留进度并可继续；EPUB 兼容普通 `DOCTYPE` 声明，报错改为中文可操作提示；书架与合订本新增管理模式，可多选 / 全选删除文章与原刊、拆分单篇可单独删除，删除前显示预计释放空间；端上翻译增加断行连字符与碎句预处理、长句分段、刊名 / 专名保护与术语表后处理；外刊目录支持本地缓存、过期后台刷新、ETag 条件请求、失败退避与内置快照兜底，限流时改用缓存目录并给出更新时间。0.5.0 已发布为 [`v0.5.0`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.0)；0.4.9 及更早版本说明见历史记录。本地验证结果与未验证项见 [CHANGELOG.md](CHANGELOG.md) 的 0.5.1 条目。完整历史见 [CHANGELOG.md](CHANGELOG.md)。
>
> v0.5.1 发布页提供 `app-debug.apk`（调试签名，可直接安装试用）、`app-release-unsigned.apk`（未签名，需自行签名后安装）和 `app-debug-androidTest.apk`（设备级测试）；v0.5.0、v0.4.9 及更早版本发布页同样提供对应附件，也可[从源码构建](#从源码构建)。v0.2.0、v0.3.0、v0.4.0 的发布页各提供以版本命名的调试 APK 与源码包，校验值见[核验下载文件](#核验下载文件)。

## 核心亮点

- **六个外刊来源，自主选文**　NASA、Our World in Data、MIT News、JSTOR Daily 与美国国会图书馆文化 / 教学博客；可按主题、来源、难度和关键词组合筛选，文章卡片直接展示简介与 1–5 星难度。
- **离线精读**　下载全文后断网可读，自动记录并续读进度；支持左右翻页与上下滚动，字号、行距和三种纸张背景可调。
- **点词查义**　内置 58,226 个词头、32,411 条词形映射的离线词库，阅读时点词即可查看中文词义、词性与例句。
- **留下学习痕迹**　内置 3 篇带注释与练习的原创精选、5 篇笺读双语短文；支持生词本、例句书签与笔记，以及「今天 / 近 7 天 / 近 30 天」学习概览。
- **单词水平小测**　约 2 分钟自适应估出词汇水平（最多 30 题，可跳过、可在设置中重测；0.5.1 起更保守的先验与更易的起始题，普通四级水平用户前几题更容易答对，退出中途保留进度，设置页和学习概览都有明确入口），只存本机；结果用于 ±0.7 星文章难度个人校准与选篇推荐的目标星级带，查词与读后反馈可继续微调。
- **导入自己的阅读材料**　支持 TXT、DOCX、PPTX、EPUB 与文字型 PDF，也可粘贴文章链接或从 Android 浏览器分享给笺读。
- **外刊杂志合订本**　从 GitHub 公开仓库 `awesome-english-ebooks` 浏览《经济学人》《纽约客》《大西洋月刊》《连线》的往期目录，下载 EPUB 或 PDF 后先在设备本机预览选篇，勾选确认后才把所选篇目保存到书架离线精读；EPUB 按原文版式与被引用图片呈现，PDF 提取所选章节文字重排；目录本地缓存 6 小时、过期后台刷新，内置一份目录快照，GitHub 限流时继续使用缓存目录并显示更新时间。
- **删除与批量管理**　书架「管理」可多选 / 全选删除文章，合订本原刊与拆分单篇都有明确删除入口；删除前显示预计释放空间并二次确认，删单篇不影响原刊补选，删原刊不影响已入库单篇。
- **本机优先**　目录、正文、进度、书签与生词保存在本机，没有云端同步；文件解析在设备上完成。

## 重要功能

### 设备本机整段翻译

整段翻译是阅读辅助方面的重要功能，主线仍是「发现文章 → 自主选文 → 下载全文 → 离线精读」；项目的核心卖点是六个外刊来源与自主选文、断网可用的离线精读、点词查义，以及笔记与学习记录。整段翻译用于降低长文和生词的阅读门槛，不替代原文精读。

- **覆盖范围**　3 篇原创精选和 5 篇笺读双语短文自带配套译文；六个来源下载的文章、链接导入的文章、本地文档与外刊杂志合订本，均可在设备上生成整段中文译文，在线文章的中文标题也由同一能力逐篇翻译。
- **使用方式**　两种阅读模式都可在段首点 ①、② 等序号选中段落（选中后序号高亮）。「左右翻页」模式下，在正文区域**上滑**查看整段原文与译文，在译文弹层**下滑**关闭并返回原文；左右滑动仍用于翻页，跨页时可点顶部「第几段 · 接上页」选中续段。「上下滚动」模式下，选中段落后**左滑或右滑**都能呼出译文，若以左滑打开则**右滑**关闭，若以右滑打开则**左滑**关闭；竖直滑动照常滚动正文。再次点选段号或顶部状态可取消选择；打开和关闭译文保留当前页、滚动位置、段落选择与阅读进度，关闭后即可继续正常阅读。
- **本机处理与边界**　翻译由 Google ML Kit 在设备上完成，正文不上传到第三方翻译服务；首次使用需点「下载模型并翻译」，模型下载仅在 Wi-Fi 下进行，模型就绪后可离线使用。翻译前会做文本预处理（修复断行连字符、合并碎行、保留复合词），长句按句与从句分段翻译再拼回，内置常见刊名与专名术语表（如《经济学人》《纽约客》、NASA、MIT）做占位保护与后处理；端上模型能力有上限，词义选择、语序与长难句逻辑仍可能不准确，机器翻译仅供辅助，请结合原文判断；该依赖会明显增大通用调试 APK 的体积。

## 界面预览

截图由对应版本的 `web/` 网页界面在 Chrome 模拟视口中回放项目内置样本或本地测试样本生成，**不是 Android 真机或模拟器截图**；仓库目前没有设备实拍截图。点击图片可查看大图。

<p align="center">
  <strong>外刊杂志合订本（v0.4.2）</strong><br>
  <a href="docs/screenshots/v0.4.2/ebooks.png"><img src="docs/screenshots/v0.4.2/ebooks.png" width="220" alt="v0.4.2 外刊杂志弹层：四刊切换、往期目录与 EPUB / PDF 下载按钮"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.2/ebooks-narrow.png"><img src="docs/screenshots/v0.4.2/ebooks-narrow.png" width="180" alt="v0.4.2 在 320 像素窄屏下的外刊杂志弹层"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.2/discover-narrow.png"><img src="docs/screenshots/v0.4.2/discover-narrow.png" width="180" alt="v0.4.2 发现页头部的外刊杂志入口"></a>
</p>

<p align="center">
  <strong>学习概览、发现页与书签笔记</strong><br>
  <a href="docs/screenshots/v0.4.0/home.png"><img src="docs/screenshots/v0.4.0/home.png" width="210" alt="v0.4.0 书架：学习概览可切换今天、近7天、近30天"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/discover.png"><img src="docs/screenshots/v0.4.0/discover.png" width="210" alt="v0.4.0 发现页：主题、来源和难度筛选，卡片展示简介与星级"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.1/bookmark-note.png"><img src="docs/screenshots/v0.4.1/bookmark-note.png" width="210" alt="v0.4.1 书签页显示带笔记的书签和修改按钮"></a>
</p>

<details>
<summary><strong>更多界面</strong>：整段译文、跨页选段、平板横屏与 v0.1.0–v0.3.0 历史画面</summary>

<br>

<p align="center">
  <strong>横向翻页（v0.4.0 示例）：选段与整段译文</strong><br>
  <a href="docs/screenshots/v0.4.0/paragraph-selected.png"><img src="docs/screenshots/v0.4.0/paragraph-selected.png" width="190" alt="v0.4.0 中点选段号①后提示下滑查看译文，0.4.3 起改为上滑查看、下滑关闭"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/paragraph-translated.png"><img src="docs/screenshots/v0.4.0/paragraph-translated.png" width="190" alt="整段译文弹层显示第1段的中文译文和英文原文"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/continuation-label.png"><img src="docs/screenshots/v0.4.0/continuation-label.png" width="190" alt="翻到下一页后顶部显示第1段·接上页，可直接选择跨页段落"></a>
</p>

<p align="center">
  <strong>近 7 天学习概览与平板横屏</strong><br>
  <a href="docs/screenshots/v0.4.0/study-7-days.png"><img src="docs/screenshots/v0.4.0/study-7-days.png" width="190" alt="v0.4.0 切到近7天后的学习概览与继续阅读卡片"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/tablet.png"><img src="docs/screenshots/v0.4.0/tablet.png" width="420" alt="v0.4.0 平板横屏的书架与学习概览"></a>
</p>

<p align="center">
  <strong>v0.3.0 界面</strong><br>
  <a href="docs/screenshots/v0.3.0/home.png"><img src="docs/screenshots/v0.3.0/home.png" width="24%" alt="v0.3.0 书架：学习概览标题旁显示今天日期，尚未提供统计周期切换"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/discover.png"><img src="docs/screenshots/v0.3.0/discover.png" width="24%" alt="v0.3.0 发现页：六个来源、主题与难度筛选，卡片展示简介和星级"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/discover-narrow.png"><img src="docs/screenshots/v0.3.0/discover-narrow.png" width="20%" alt="v0.3.0 在 320 像素窄屏下的发现页"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/downloads.png"><img src="docs/screenshots/v0.3.0/downloads.png" width="20%" alt="v0.3.0 书架下载分类中已保存的文章卡片"></a>
</p>

<p align="center">
  <strong>v0.2.0 书架与发现页</strong><br>
  <a href="docs/screenshots/bookshelf.png"><img src="docs/screenshots/bookshelf.png" width="42%" alt="v0.2.0 书架，显示今日精读 A River Needs Room 和按来源分类的文章库"></a>
  &emsp;
  <a href="docs/screenshots/discover.png"><img src="docs/screenshots/discover.png" width="42%" alt="v0.2.0 发现文章，可搜索 NASA 目录、预览摘要和下载全文"></a>
</p>

<p align="center">
  <strong>v0.1.0 平板书架</strong><br>
  <a href="docs/screenshots/v0.1.0/tablet.png"><img src="docs/screenshots/v0.1.0/tablet.png" width="600" alt="平板横屏书架，左侧是导航栏，右侧是今日精读和双栏文章库"></a>
</p>

<p align="center">
  <strong>v0.1.0 阅读原文与点词查义</strong><br>
  <a href="docs/screenshots/v0.1.0/reader.png"><img src="docs/screenshots/v0.1.0/reader.png" width="276" alt="阅读 A River Needs Room 的第一段英文原文"></a>
  &emsp;
  <a href="docs/screenshots/v0.1.0/dictionary.png"><img src="docs/screenshots/v0.1.0/dictionary.png" width="276" alt="点选 banks，查看语境义“河岸”、词典释义和例句"></a>
</p>

<p align="center">
  <strong>v0.1.0 练习、解析与夜间翻页</strong><br>
  <a href="docs/screenshots/v0.1.0/quiz.png"><img src="docs/screenshots/v0.1.0/quiz.png" width="276" alt="阅读理解练习，答题后显示正确选项和中文解析"></a>
  &emsp;
  <a href="docs/screenshots/v0.1.0/night.png"><img src="docs/screenshots/v0.1.0/night.png" width="276" alt="夜间模式下的英文正文、翻页按钮和阅读进度"></a>
</p>

</details>

## 快速开始

### 安装

**系统要求**：Android 8.0（API 26）及以上。仓库中的 APK 均为调试签名或未签名构建产物，尚未在 Android 真机或模拟器上验证安装和升级；页面的 JavaScript 与 CSS 均以 Android System WebView 92 为基线（由 `node tests/consistency.cjs` 静态校验），需要 WebView 92 或更高版本；版本过旧时应用会在启动页显示中文升级提示，而不是白屏。

> **签名与升级**　从 v0.4.3 起，发布构建改用固定的调试密钥签名（与 0.2.0 / 0.3.0 / 0.4.0 相同，证书 SHA-256 指纹 `f994eb3d…36ba`），密钥由 GitHub 仓库 Secret 注入，源码与提交记录不含明文密钥。因此 **0.2.0 / 0.3.0 / 0.4.0 / 0.4.3 起各版本可直接覆盖升级到 0.5.1**，应用数据保留。此前 v0.4.1、v0.4.2 由 GitHub Actions 临时生成密钥签名，证书与旧版不一致，安装这两个版本的用户无法直接更新到 0.4.3 及之后的版本，需先备份数据并卸载重装。

> **APK 体积说明**　v0.4.4 沿用压缩打包：通用 APK 对四个 ABI 的翻译原生库启用 DEFLATE 压缩，`app-debug.apk` 约 **34.2 MiB**，`app-release-unsigned.apk` 约 **31.2 MiB**，均保留全部 ABI、包名、权限与签名方式。安装时由 Android 系统解压原生库（解压后约 59.7 MiB），安装后占用本机存储会大于下载体积。

| 版本 | 发布附件 | 说明 |
| --- | --- | --- |
| [v0.5.1](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1) | `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk` | 修复包：单词小测下调难度、入口在设置页与学习概览可见、退出保留进度；EPUB 兼容普通 DOCTYPE 声明与中文报错；书架 / 合订本管理模式支持多选 / 全选删除并显示预计释放空间，拆分单篇可单独删除；翻译增加预处理、长句分段与术语表；目录本地缓存、后台刷新、ETag 条件请求、失败退避与内置快照兜底；版本 0.5.1 / `versionCode` 15。本地验证结果与未验证项见 [CHANGELOG.md](CHANGELOG.md) 的 0.5.1 条目。 |
| [v0.5.0](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.0) | `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk` | 单词水平小测与个性化难度（只存本机，可跳过 / 重测）；新难度算法三因素校准（切点 15 / 32 / 52 / 60，个人校准 ±0.7 星，推荐目标星级带）；外刊合订本与本地 EPUB / PDF 预览选篇、推荐预选与中文副题简介翻译；移除原刊与已选单篇解耦；修复发现页仅简介待译时的模型下载与重试入口；版本 0.5.0 / `versionCode` 14。本地验证结果与未验证项见 [CHANGELOG.md](CHANGELOG.md) 的 0.5.0 条目；已发布 `v0.5.0`，发布资产与校验值见该发布页。 |
| [v0.4.9](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.9) | `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk` | 新增本机学习数据 JSON 导出 / 导入（校验、覆盖确认、失败回滚，超 8 MB 自动仅元数据）；供应链锁定（Actions 提交 SHA、Gradle Wrapper 校验和、`packageManager`、`engines`、每周 Dependabot）；Chrome 路径多平台探测。 |
| [v0.4.8](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.8) | `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk` | 外刊合订本下载与单篇拆分新增实时进度；单篇阅读并入主阅读器，支持点词、注释、整段翻译、段落编号与按篇进度，移除独立 `#rich` 视图。 |

> 更早版本（v0.4.6 及以前）的发布附件与详细说明不再在此表重复列出，请见 [CHANGELOG.md](CHANGELOG.md) 与[版本记录](#版本记录)。

1. 在对应发布页的 Assets 中下载 APK。可先[核对 SHA-256](#核验下载文件)，如不一致请停止安装并重新下载。
2. 用手机或平板的文件管理器打开 APK。系统提示「允许来自此来源的应用」时，只给可信的下载工具或文件管理器临时授权，安装后可关闭；设备有管理限制时请遵循设备规定。
3. 点「安装」并打开笺读。可先断网[试读内置文章](#用一分钟试读第一段)，再联网刷新目录。

### 从旧版本覆盖升级

- **先保留资料。** 文档和阅读记录保存在本机，没有云端同步。请保留原始文档，重要笔记另行留存；卸载或清除应用数据会删除本机文章、阅读进度、书签、笔记和生词。
- **从 0.2.0 / 0.3.0 / 0.4.0 / 0.4.3 / 0.4.4 / 0.4.5 / 0.4.6 / 0.4.7 / 0.4.8 / 0.4.9 / 0.5.0 升级。** 保留旧应用，直接打开 0.5.1 的 `app-debug.apk` 并选「更新」。这些版本与 0.5.1 使用同一把签名密钥，`versionCode` 从 2 / 3 / 4 / 7 / 8 / 9 / 10 / 11 / 12 / 13 / 14 升至 15，正常覆盖安装会保留应用数据。若提示签名冲突，先核对安装包来源，切勿为解决冲突直接卸载旧版。
- **从 0.1.0 升级。** 若安装的是[本仓库发布的 0.1.0](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.1.0)，保留旧应用，打开新版 APK 并选「更新」。两版应用 ID 与签名证书相同，`versionCode` 从 1 升至 2，正常覆盖安装会保留应用数据。
- **从 0.4.1 / 0.4.2 升级需重装。** 这两个版本由 GitHub Actions 临时生成的密钥签名，证书与 0.4.3 及之后的版本不同，无法直接覆盖更新。请先记下重要笔记、导出所需内容，卸载旧版后再安装 0.5.1（卸载会清除本机数据）；升级前可用 0.4.9 的「数据备份与迁移」导出到本机文件。
- **找回旧文。** 打开「历史」检查进度，再到「书架」→「下载」查找原来「更新」里的文章。旧版从订阅源批量保存文本，部分文章可能只有摘要；支持补全的文章可点「管理文章」→「补全正文」并确认。补全会沿用原文章记录、进度和书签，正文变化后定位可能略有偏移。

### 用一分钟试读第一段

1. 在书架找到 **A River Needs Room**，点「开始阅读」。
2. 在第一段找到 *Engineers straightened bends, lined banks with concrete…*，点虚线下的 **banks**。词卡显示原形 **bank**、词性「名词」和词典义「银行、堤、岸」；句中讲工程师用混凝土砌护河道两侧，「精选注释」给出语境义「河岸」。
3. 点「加入生词本」留待复习；用词卡下方的书签图标收藏原句，或点铅笔图标写笔记。关闭词卡即可回到原文；收藏后可在「段落与书签」或「书签」页点铅笔图标，为这条书签写下自己的笔记。
4. 读完点右下角「练习」，选择答案后查看中文解析；下次从「接着读」或「历史」恢复进度。

> 「精选注释」针对文章中的具体用法预先编写。其他词根据本地搭配、词形和词性规则给出推测或常用词典义，可能误判；导入及下载的文章没有逐词人工注释，也不会自动生成练习。内置词库有 58,226 个词头和 32,411 条词形映射，多义词、专名和专业术语可能释义不准或未收录，请结合上下文核对。

## 主要用法

| 你想读什么 | 从这里开始 |
| --- | --- |
| 科技、经济、社会、教育与人文 | 在「发现」刷新六个在线目录，按来源、主题和难度选文。 |
| 浏览器里看到的外刊 | 在「书架」点「添加外刊」粘贴链接，或将下列来源的公开文章分享给笺读。 |
| 《经济学人》《纽约客》等杂志合订本 | 在「发现」或「添加外刊」点「外刊杂志」，选一刊与往期，下载 EPUB 或 PDF 合订本，预览并勾选想要的篇目后才存到「书架 · 下载」离线阅读。 |
| 离线双语短文 | 在「发现」选择来源「笺读双语」，预览并保存自带整段译文的短文。 |
| 自己的讲义或阅读材料 | 从书架导入 TXT、DOCX、PPTX、EPUB 或文字型 PDF，按习惯调整字号、行距和翻页方式。 |
| 一篇带讲解的短文 | 无需联网，打开「精选」中的 3 篇原创文章，结合语境注释和 6 道带中文解析的练习题自测。 |

### 从六个在线目录选文

| 来源与官方订阅 | 可以读到什么 |
| --- | --- |
| [NASA](https://www.nasa.gov/feed/) | 航天任务、地球科学、天文与航空科普 |
| [Our World in Data](https://ourworldindata.org/atom.xml) | 用数据解读经济、人口、健康和环境变化 |
| [MIT News](https://news.mit.edu/rss/feed) | 科研发现、工程技术与校园故事 |
| [JSTOR Daily](https://daily.jstor.org/feed/) | 历史、文学、文化与社会研究 |
| [美国国会图书馆 · 文化](https://blogs.loc.gov/loc/feed/) | 馆藏中的文学、艺术与历史 |
| [美国国会图书馆 · 教学](https://blogs.loc.gov/teachers/feed/) | 如何把地图、照片和历史文献用于课堂 |

1. **发现文章。** 在「书架」点「添加外刊」→「从发现选文」，或直接打开「发现」。点右上角「刷新」获取六个在线目录，每个来源最多取 40 篇并交错展示；也可先选一个来源，只刷新这一份。刷新失败的来源保留旧目录，其他来源正常更新；仅选「笺读双语」时，刷新只重新读取本机选文。
2. **自主选文。** 默认选中「全部」。横向点选经济、社会、教育、科技、人文，再选文章来源和一至五星难度，还可搜索标题或摘要，列表即时显示同时符合条件的文章。「全部」只清除分类，刷新保留所有筛选；点「预览」可看当前文章的摘要，预览不会请求正文网页。
3. **下载全文。** 点某篇文章的「下载全文」，或点「多选」勾选后点「下载所选」。应用依次访问所选文章网页，提取并保存正文；已知的相同链接会去重。单篇失败不影响其余文章，可单独「重试」或「移除」；中断后重新打开应用，需手动重试。
4. **离线精读。** 看到「已下载 · 阅读」后即可断网。到「书架」→「下载」打开文章，点英文单词看中文词义，给例句加书签，把生词留到「生词本」复习。

> **出发前看一眼书架。** 「发现」里能看到摘要，表示目录已缓存；要离线读正文，请确认文章已出现在「书架」的「下载」分类里。

### 文章卡片、简介与难度

「发现」「书架」「历史」和继续阅读卡片直接展示简短介绍与难度。精选和笺读双语有逐篇编写的中文简介，在线文章优先使用原站摘要，旧版下载和链接导入的文章可从正文提取导语；目录仅有标题时，展示来源方向和可提取的标题关键词。在线文章的中文标题由设备逐篇翻译并显示，首次使用需确认下载英中模型（仅 Wi-Fi）；发现页在线文章的副标题与简介同样由设备排队翻译并随目录缓存，只有标题已译而简介待译时也会显示模型下载与重试入口；刷新后仅当链接和英文标题都没变时，才沿用缓存译名。选篇预览中的中文副题与简介由独立翻译队列逐篇补齐，模型未就绪不阻塞选篇与阅读。

**统一难度标准（0.5.0）**：由词汇、句法、篇章三维特征加权得出 0–100 分。词汇维度基于 ECDICT 分级词表（MIT）与 NAWL 学术词表（CC BY-SA 4.0）计算纲外词率与学术词率，句法维度看平均句长与长句率，篇章维度看句间衔接与段落结构。分数达到 15、32、52、60 分时依次升一星：一星简单、二星较易、三星适中、四星较难、五星有挑战；分类结合标题、源站标签与来源判断。目录附有完整正文时直接按正文计算；只有摘要或标题时难度标注「预估」，不把摘要长度当作全文词数，旧版保存的片段也标注「预估」。下载后按本机正文重新计算，阅读时间按每分钟 100 词向上取整。

**单词水平小测与个性化**：在「设置」中可随时开始约 2 分钟的单词水平小测（也可跳过，之后从书架邀请卡或设置再测）。小测在本机用 3PL IRT 自适应选题（四选一，含伪词检测乱猜），最多 30 题，真实题答满 6 题且估计标准误低于 0.3 可提前结束；起点可选四级 / 六级 / 考研。结果只存本机，不会上传或同步；完成小测后，文章星级按个人词汇水平做 ±0.7 星内的校准，选篇推荐的目标星级带同样随水平调整，阅读时查词与读后反馈可继续在受限范围内微调估算；在设置中重测或清除测试记录即可恢复未校准结果。未参加小测不影响任何功能。星级只反映文本特征与个人词汇水平对照，供选文参考。

### 链接导入与下载范围

在「书架」点「添加外刊」→「粘贴文章链接」，在「发现」点「粘贴链接」，或从 Android 浏览器把链接分享给笺读。核对地址后点「下载全文到书架」，应用才会请求文章页；点「用浏览器打开原文」则由外部浏览器访问。

六个来源均支持粘贴和分享可识别的 HTTPS 公开英文文章链接：NASA 支持 `www.nasa.gov` 和 `science.nasa.gov`；Our World in Data 和 JSTOR Daily 支持站点根目录下用短横线分词的文章地址；MIT News 支持年份下的文章；国会图书馆支持文化和教学博客中按年、月发布的文章。图表、数据工具或栏目页不适合导入。「下载全文」会提取文章文字并按阅读设置重新排版，不保存图片、视频和原网页布局；需要这些内容时请联网查看原文。

网页结构变化可能导致提取不全。内容太短、响应截断、响应超过 4 MiB 或正文超过 65 万字符时，下载可能失败；遇到缺段或下载失败，请打开原文核对。

### 下载外刊杂志合订本

在「发现」右上角或「书架」→「添加外刊」中打开「外刊杂志」。这里从 GitHub 公开仓库 [`hehonghui/awesome-english-ebooks`](https://github.com/hehonghui/awesome-english-ebooks) 获取各刊公开合订本的目录和文件，版权归原出版方所有；下载后先在设备本机预览选篇，未勾选的篇目不保存、不生成拆分记录。确认选篇后 EPUB 保留原书样式与被引用图片（阅读时仅以 `blob:` 加载本地图片），PDF 提取所选章节文字重排。

| 刊物 | 仓库目录 | 期号目录 | 可下载格式 |
| --- | --- | --- | --- |
| 经济学人 The Economist | `01_economist` | `te_YYYY.MM.DD` | `.epub`、`.pdf` |
| 纽约客 The New Yorker | `02_new_yorker` | `YYYY.MM.DD` | `.epub`、`.pdf` |
| 大西洋月刊 The Atlantic | `04_atlantic` | `YYYY.MM.DD` | `.epub`、`.pdf` |
| 连线 Wired | `05_wired` | `YYYY.MM.DD` | `.epub` |

1. **打开目录。** 弹层列出四刊及各自最新一期，目录缓存在本机，6 小时内再次打开先用缓存秒开并在后台刷新；点「刷新」可强制复验（`nocache=1`，带 ETag 条件请求，未变更时 304 不耗 GitHub 配额），点「加载往期」可按日期追加更早的期号，每刊最多保留 4 期。网络层对同一目录路径的新鲜期内请求（3 分钟）直接命中本地或磁盘缓存、并发请求合并、5xx/超时自动退避重试最多 2 次（300ms、900ms）；403/429 限流不重试不空等。某刊最新目录无可下载文件（如上游目录错名）时会自动顺延尝试下一期。某个来源刷新失败时保留它的上次目录并给出提示。
2. **下载与预览选篇。** 每期列出可用的 `.epub`、`.pdf` 文件与大小。点某个格式即可下载：应用优先通过 GitHub Contents API 的原始媒体地址获取，失败时回退到该仓库的原始文件地址（最大 64 MB），随后在本机解析。EPUB 按书脊顺序读取篇目；PDF 适合文字型文件，最多 400 页。文件超过 64 MB 会在请求前提示且不发起下载，Wired 只提供 EPUB，MOBI 等格式不在支持范围。下载完成后先进入「预览选篇」：列出每篇的标题、栏目、难度星级与分数、词数、预计时长、英文简介与中文副题/简介（有则显示，无则提示待译），按可解释的规则（难度适中、头条篇目、篇幅适中、栏目多样）默认预选最多 5 篇，也可自由勾选或取消；**未选篇目不写入书架、不生成拆分记录**。带可靠大纲的 PDF 同样进入预览选篇；没有可靠大纲的 PDF 整本保存并明确提示未拆分。
3. **保存与阅读。** 确认选篇后仅提取所选篇目：EPUB 按原文顺序拆出正文、样式与被引用图片（阅读时仅以 `blob:` 加载本地图片），清理脚本、事件属性与远程资源；普通 `DOCTYPE`（含 PUBLIC 声明）的 EPUB 可正常解析，含自定义实体或内部声明的 EPUB 仍拒绝并给出中文提示；PDF 按所选章节提取文字。提取可看到进度并可取消，取消不写入半成品；完成后所选篇目进入书架「下载」（本地导入的 EPUB 为「导入」），以「合订本选篇」列表呈现，可逐篇阅读、查词、收藏、写笔记并记录进度。原刊仅保留轻量卡片、预览与已选篇索引；同一路径已保存时直接打开，不会重复下载；不同格式可分别保存。本地导入的 EPUB 或 PDF 可选整本保存，按阅读字号重排文字，正文上限 65 万字符；下载的 PDF 没有可靠大纲时整本保存，正文上限 150 万字符。
4. **按需补选与移除原刊。** 在原刊的「管理」中可「继续阅读已选篇目 / 调整选篇 / 合订本选篇 / 移除原刊」。调整选篇时已入库篇目锁定不可取消，补选只合并新增、不覆盖旧行、不重复保存，也不需要重新联网下载；原刊文件与预览保留在本机（IndexedDB `jiandu-intake`）直到移除原刊。移除原刊只删除原刊卡片、原刊自身进度/书签、预览与原始文件，**已入库单篇及其阅读进度、书签与生词不受影响，仍可离线阅读**；移除后无法再补选或重拆，如需其它篇目请重新下载或导入原刊。移除前会显示可释放的大小并二次确认。旧版已拆分的 EPUB 仍保留「重新拆分」入口（需联网重新下载该期后替换旧结果）。
5. **失败与限流。** EPUB 缺少目录、没有可提取正文、解析失败或网络错误会在弹层内联提示，可直接重试。目录与文件请求共用 GitHub 匿名限额（约每小时 60 次）；被限流时会保留已有目录、显示缓存目录的更新时间，并在退避期内跳过自动刷新（指数退避 60 秒起、最长 15 分钟，手动刷新仍可强制复验）；接口返回 403 / 429 时会尝试回退到原始文件地址。文件下载超时 250 秒（Java 网络层 255 秒兜底），目录请求超时 25 秒。界面会区分限流、文件已移除、超时与网络错误分别提示；收到 404 时清理该期过期缓存并提示刷新目录。同一时间只处理一本，下载时可关闭弹层继续其他操作，保存完成或失败会弹出提示。
6. **离线兜底。** 本机缓存与 Java 磁盘缓存都不可用时，使用随包内置的目录快照（`web/catalog-snapshot.js`，含四刊期号列表与最新一期文件信息，显示快照生成时间），联网后自动刷新为最新目录；内置快照由 `tools/build_catalog_snapshot.py` 生成，不随上游更新自动变化。

> 合订本目录随仓库更新变化，往期文件是否仍可下载取决于上游仓库；如某期文件已移除或改名，界面会提示对应格式不可用、文件已移除或下载失败，并清理过期目录缓存。电子书的翻译、词义与难度计算方法与在线文章相同；提取的正文可能包含原文件中的推广页、目录或广告文字，请以原出版方版本为准。

### 阅读设置与操作

| 想做什么 | 在哪里操作 |
| --- | --- |
| 翻页或滚动 | 阅读页右上角「Aa」→「翻页方式」→「左右翻页」，左右滑动或点底部箭头翻页；想连续阅读就选「上下滚动」。 |
| 看整段译文 | 两种模式都先点段首的 ①、② 等序号选中段落。「左右翻页」时上滑查看展开的译文，在译文弹层下滑关闭；左右滑动仍翻页，跨页可点顶部「第几段 · 接上页」选中续段。「上下滚动」时选中后左滑或右滑均可打开译文，反向滑回关闭，竖直滑动照常滚动正文。打开或关闭译文不改变当前段落位置和阅读进度；再次点选段号或顶部状态可取消选择。覆盖范围与模型说明见[设备本机整段翻译](#设备本机整段翻译)。 |
| 放大文字、调整行距 | 在「Aa」里用 A− 和 A+ 调节字号，范围为 15 至 34；行距有紧凑、标准和宽松三档。 |
| 换背景 | 在「Aa」的「纸张」中选择暖白、羊皮纸或夜间。 |
| 记住阅读位置 | 阅读时自动记录进度；点顶部书签图标可另存位置，之后从「书签」回到原文。字号和屏幕宽度变化时，页数也会变化。 |
| 给收藏的句子写笔记 | 点顶部书签图标或词卡里的书签图标收藏原句，再到「段落与书签」或「书签」页点铅笔图标，笔记会和原句保存在一起。 |
| 查找和复习 | 书架可搜索标题、主题和正文，或按精选、导入、下载筛选；手机底部和平板宽屏左侧都有「历史」「书签」「生词本」。 |
| 删除文章 / 批量删除 | 书架或文章库右上角「管理」进入管理模式，可多选或全选后删除，删除前显示预计释放空间并二次确认；拆分单篇（合订本选篇）在列表每行有删除按钮，可单独删除；长按文章卡片也可进入删除。 |

整段译文的覆盖范围、模型下载与翻译边界见[设备本机整段翻译](#设备本机整段翻译)。

### 学习概览怎么算

书架默认显示**今天**，也可以切换到**近 7 天**或**近 30 天**。每个周期都包含今天，按设备本地自然日汇总已有的每日记录；返回书架、切回前台或跨日时更新。

- **阅读时长**只累计正文在前台显示的时间，切到后台或打开词卡、设置等弹窗时暂停；跨午夜的时间分别计入两天。
- **阅读词数**按文章和可见英文词的位置去重。同一天回翻不重复计数，跳过的部分不计，同一个词出现在不同位置分别计数。
- **完成篇数**在阅读进度到达末尾或主动完成时记录，每篇每天最多一次；重新打开已完成的文章不会自动再计一次。跨日重读时，新一天的阅读词数和实际完成次数分别计入当天。
- **连续学习**和**待复习**不随所选周期变化。连续天数按有阅读记录的相邻日期计算，今天还没开始阅读时保留截至昨天的连续天数；待复习是生词本当前已到期的词条数，点它可以进入生词本。

### 导入本地资料

点书架右上角「添加外刊」→「导入本地文档」→「从设备选择文件」，在 Android 系统文件选择器中选一份文档。成功后，可在文章库的「导入」分类中找到正文。

| 格式 | 适用内容与限制 |
| --- | --- |
| DOCX | 提取 Word 正文。旧版 DOC 请先另存为 DOCX。 |
| PPTX | 按幻灯片提取文字，最多 400 页。旧版 PPT 请先另存为 PPTX。 |
| PDF | 最多 400 页，适合能选中文字的文件。**纯扫描件或图片型 PDF 需先自行做 OCR 文字识别**，再导入可搜索的 PDF 或导出的 TXT。 |
| EPUB | 最多 20 MB。读取书目与篇目后先进入「预览选篇」，可勾选想要的篇章或整本保存（整本按阅读字号重排文字，不保留原版排版与图片）；加密或没有可提取正文的文件会给出提示。 |
| TXT | 推荐 UTF-8，也可读取常见 GBK 文本；出现乱码时先转成 UTF-8 再导入。 |

每份文件不超过 **20 MB**，提取后的正文不超过 **65 万字符**，超限请分篇导入。PDF 若带可靠大纲会列出章节供预览选篇，仅提取所选章节；没有大纲时按整本导入并提示「未拆分」。应用按阅读字号重排文字，不保留图片、动画和原页面布局；多栏 PDF、复杂表格或特殊字体可能出现错行、缺字，可先转成纯文本。大文件的解析速度受设备内存影响。

## 版本记录

按时间从新到旧排列，完整说明与对应提交见 [CHANGELOG.md](CHANGELOG.md)。

| 版本 | `versionCode` | 提交与标签 | 主要变化 | 发布附件 |
| --- | --- | --- | --- | --- |
| [0.5.1](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1) | 15 | [`b1ae0c4`](https://github.com/ONEmengred/JianDu-Android/commit/b1ae0c49f4a261367f218c562002cceee0e06b70)（标签 `v0.5.1` 指向同一提交，已发布） | 0.5.1 修复包：单词小测下调难度并让入口在设置页与学习概览显眼可见、退出中途保留进度；EPUB 兼容普通 `DOCTYPE` 声明并改中文可操作提示；书架与合订本新增管理模式可多选 / 全选删除、拆分单篇可单独删除，删除前显示预计释放空间；端上翻译增加断行连字符与碎句预处理、长句分段、刊名 / 专名保护与术语表后处理；外刊目录本地缓存、过期后台刷新、ETag 条件请求、失败退避、内置快照兜底与限流提示。 | [v0.5.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1) |
| [0.5.0](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.0) | 14 | [`4a44a09`](https://github.com/ONEmengred/JianDu-Android/commit/4a44a09ffc5ec048a9e41d3db5ae868f4d93619f)（标签 `v0.5.0` 指向同一提交，已发布） | 单词水平小测（本机 3PL IRT、最多 30 题、可跳过/重测）与个性化难度校准；新三维难度算法与 ECDICT/NAWL 分级词表；外刊合订本与本地 EPUB / PDF 大纲预览选篇、推荐预选、副题简介翻译队列、按需补选、移除原刊与已选单篇解耦；发现页仅简介待译时的模型下载与重试入口。 | [v0.5.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.0) |
| [0.4.9](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.9) | 13 | [`81a67ab`](https://github.com/ONEmengred/JianDu-Android/commit/81a67abffdea37bb599f54c967971f3ca51f0746)（标签 `v0.4.9` 指向同一提交，已发布） | 新增本机学习数据 JSON 导出/导入（校验格式版本、覆盖前确认、失败回滚；正文与图片字节随备份导出，超 8 MB 自动仅元数据并在界面注明；不联网）；供应链锁定（Actions 按提交 SHA、Gradle Wrapper 校验和、`packageManager`、`engines`、Dependabot）；Chrome 路径多平台探测；版本 0.4.9。 | [v0.4.9 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.9)（`app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`） |
| 0.4.8 | 12 | [`be082ca`](https://github.com/ONEmengred/JianDu-Android/commit/be082ca11fab4f350c86fb14cdced39f334c89ad)（标签 `v0.4.8` 指向同一提交，已发布） | 外刊合订本下载与拆分新增实时进度（下载完成保证 100%，拆分逐章让出主线程并支持取消）；单篇阅读并入主阅读器，支持点词、注释、整段翻译、段落编号与按篇进度，移除独立 `#rich` 视图。 | [v0.4.8 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.8)（`app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`） |
| 0.4.7 | 11 | 已发布（`4622e5a`） | 新增外刊合订本「单篇阅读」（A8）：本机把已保存 EPUB 按书脊拆分为单篇，正文、样式与本地图片存入 IndexedDB，Shadow DOM 阅读视图仅允许 `blob:` 图片与安全链接白名单，支持字号、按篇进度、篇内锚点、离线重载与重新拆分；修复重新拆分记录顺序并取消移除中途的拆分；顺手清理未使用代码、重复属性与文档/测试门禁。 | [v0.4.7 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.7)（`app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`） |
| 0.4.6 | 10 | [`831d5cb`](https://github.com/ONEmengred/JianDu-Android/commit/831d5cb1e8e0a9f1dca025eb414455e3331ecb0c)（标签 `v0.4.6` 指向同一提交） | 新增 `android:dataExtractionRules`，Android 12+ 同时禁止云备份与设备间迁移，补齐「本机优先、无云端同步」的隐私承诺并消除 lint 警告；同步源码包清单与一致性测试。其余功能与 0.4.5 相同，不含单篇阅读。 | [v0.4.6 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.6)（`app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`） |
| 0.4.5 | 9 | [`a8d511c`](https://github.com/ONEmengred/JianDu-Android/commit/a8d511c79f0cf38869ca3539a5f1469854fc732a)（标签 `v0.4.5` 指向同一提交；父提交 `8f2c41b` 含全部应用内容，`a8d511c` 仅追加 CI 固定 JDK 17） | 发布工作流增加测试门禁、版本变化判断、标签一致性与已存在 Release 防覆盖；新增 Android/WebView 设备级测试源码、旧版 WebView 升级提示、Gradle Wrapper、版本/来源一致性测试；电子书已知长度分配优化与网络错误中文提示；feed 重定向同主机同路径白名单；翻译模型仅限 Wi-Fi 下载；学习记录保存失败提示与删除回退。 | [v0.4.5 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.5)（`app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`） |
| 0.4.4 | 8 | [`eacb1fb`](https://github.com/ONEmengred/JianDu-Android/commit/eacb1fb916f6bcd86aeabd869b63487fec503805)（标签 `v0.4.4` 指向同一提交） | 修复外刊杂志下载：下载改走 GitHub Contents API 原始媒体通道并在失败时回退原始文件地址；区分限流、文件已移除、超时与网络错误，文件已移除时清理过期目录缓存；文件下载超时 250 秒。其余功能与 0.4.3 相同。 | [v0.4.4 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.4)（`app-debug.apk`、`app-release-unsigned.apk`） |
| 0.4.3 | 7 | [`87ce1e7`](https://github.com/ONEmengred/JianDu-Android/commit/87ce1e7df73d930e59470c1d2869552adda7fc1f)（标签 `v0.4.3` 指向同一提交；交互调整在 [`607e102`](https://github.com/ONEmengred/JianDu-Android/commit/607e102d18d1cb667d5f3150db344830f8fd59a5)） | 调整段落翻译交互：左右翻页选段后上滑查看、下滑关闭；上下滚动模式显示段号，点选后左滑或右滑打开译文，左开右关、右开左关；打开和关闭均保留段落位置与阅读进度。改用与旧版一致的固定密钥签名，可从 0.2.0 / 0.3.0 / 0.4.0 直接覆盖升级。 | [v0.4.3 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.3)（`app-debug.apk`、`app-release-unsigned.apk`） |
| 0.4.2 | 6 | [`d68ed0d`](https://github.com/ONEmengred/JianDu-Android/commit/d68ed0dd82dc421c3c3602f2ace9e7a3e9c1aa44)（标签 `v0.4.2` 指向同一提交） | 新增「外刊杂志」：从 GitHub 公开仓库 `awesome-english-ebooks` 浏览并下载《经济学人》《纽约客》《大西洋月刊》《连线》的 EPUB / PDF 合订本，本机解析并保存到「书架 · 下载」。 | [v0.4.2 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.2)（`app-debug.apk`、`app-release-unsigned.apk`） |
| 0.4.1 | 5 | [`e801e22`](https://github.com/ONEmengred/JianDu-Android/commit/e801e22a2a4b8e910af30917157c8b1fa5e60fd8)（标签 `v0.4.1` 指向 [`757511b`](https://github.com/ONEmengred/JianDu-Android/commit/757511bc3a8d40ee9a6d86ccd75789bd559167ac)） | 书签笔记（写下、修改、清除，仅存本机）；词卡同步书签状态，避免重复收藏同一句。 | [v0.4.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.1)（`app-debug.apk`、`app-release-unsigned.apk`） |
| 0.4.0 | 4 | [`8b07f4a`](https://github.com/ONEmengred/JianDu-Android/commit/8b07f4aa05fe92a5603d2367e32bcef77b26bdc9)（标签 `v0.4.0`） | 学习概览支持今天 / 近 7 天 / 近 30 天；发现页刷新与标题回填改进；横向翻页支持在续页选择跨页段落；重做翻页与下滑手势判定。 | [v0.4.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.0)（`JianDu-0.4.0-debug.apk`、`JianDu-0.4.0-source.zip`） |
| 0.3.0 | 3 | [`80325e6`](https://github.com/ONEmengred/JianDu-Android/commit/80325e6382c21296229fca0017dfdb51b31abdcb)（标签 `v0.3.0`；功能准备 [`6c0ea1d`](https://github.com/ONEmengred/JianDu-Android/commit/6c0ea1d037b93190102236bcd189c8ee03150a1e)） | 扩充到六个外刊来源；添加外刊与链接导入；文章卡片展示简介和统一难度；发现页组合筛选；学习概览；横向翻页整段译文；5 篇笺读双语短文。 | [v0.3.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.3.0)（`JianDu-0.3.0-debug.apk`、`JianDu-0.3.0-source.zip`） |
| 0.2.0 | 2 | [`e6d6be4`](https://github.com/ONEmengred/JianDu-Android/commit/e6d6be4) | 自选 NASA 文章、下载后离线精读，支持导入本地文档。 | [v0.2.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.2.0)（APK、源码包） |
| 0.1.0 | 1 | [`f04db6a`](https://github.com/ONEmengred/JianDu-Android/commit/f04db6a) | 首个试用版（预发布）：3 篇内置原创文章、点词查义、生词本与练习。 | [v0.1.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.1.0)（预发布） |

> v0.3.0 源码包包含应用源码、资源、测试与构建脚本，但不含 `agents.md` 和 `docs/` 截图；需要完整快照可检出 `80325e6`。v0.4.0 源码包与对应提交内容一致。

## 联网与本机数据

从当前源码构建的调试 APK，其合并后的清单声明网络访问（`INTERNET`）、网络状态（`ACCESS_NETWORK_STATE`）和应用自身的动态接收器权限；源码清单本身只声明 `INTERNET`，其余权限由翻译依赖合并引入。刷新在线目录、下载、补全正文或重试时，应用向相应来源发出 HTTPS 请求，源站会收到相应的请求地址、网络地址及客户端信息；打开或刷新「外刊杂志」时，应用访问 GitHub API 列出公开仓库 `hehonghui/awesome-english-ebooks` 的目录，下载合订本时优先访问 GitHub Contents API 的原始媒体地址，失败时回退到 GitHub 原始文件地址，GitHub 会收到相应的请求信息。首次下载翻译模型需要访问 Google 服务。文件解析和英中翻译在本机完成。

目录缓存（含外刊期号目录）、待重试文章信息、已保存正文、单词水平小测结果（`jd.wordtest` 等 `jd.*` 键）和学习记录使用 IndexedDB 与 localStorage 存在应用本地，没有云端同步；应用内提供「数据备份与迁移」：把 `jd.*` 设置、文档库与单篇库导出为本机 JSON 文件，之后再导入恢复，全程不联网。外刊合订本与本地导入的可选篇文档：原始文件与篇目预览保存在 IndexedDB `jiandu-intake` 中（直到移除原刊），已选篇目正文保存为单篇记录；不带选篇预览的整本文档仅保存提取出的文字正文与刊物、期号、格式等元数据，不保存原始 EPUB / PDF 文件。备份不包含 `jiandu-intake` 中的原刊原始文件与预览；卸载应用会清除全部本机数据。清单声明 `allowBackup="false"` 与 `dataExtractionRules`，并在 Android 12+ 同时禁止云备份和设备间迁移，不把应用数据交给 Android 自动备份或换机迁移。存储配额不足时界面会明确提示并保留内存状态以便清理空间后重试，移除文章时索引与正文跨存储失败会回滚；但仍建议在卸载应用或切换设备前先记下重要笔记与生词。移除书架文章会一并清除该文的阅读进度和书签，生词仍保留；移除外刊原刊只删除原刊自身数据，已经加入书架的篇目及其进度、书签与生词保留。

## 核验下载文件

以下校验信息对应 **v0.2.0、v0.3.0、v0.4.0** 发布附件：应用 ID 均为 `cn.jiandu.reader`，目标 API 为 `35`；版本分别为 `0.2.0`、`0.3.0`、`0.4.0`，`versionCode` 分别为 `2`、`3`、`4`。下列 SHA-256 对应各发布页上的同名附件。v0.4.1、v0.4.2、v0.4.3 和 v0.4.4 的 `app-debug.apk`、`app-release-unsigned.apk` 由发布工作流构建，暂未在此固定 SHA-256；下载后可用同一命令查看摘要。

```text
549ab0fc2461daea2ff1d4ac66536fe12548191716f04f80c54ae8e27675b168  JianDu-0.2.0-debug.apk
4a904326162d3ad801f2be1d7769f2151c19f2027f838d6c13e8664767f37efd  JianDu-0.2.0-source.zip
0aaba11163165849d85e6ba6c9ea6b482bb867100df6d36acd8a5655878424ba  JianDu-0.3.0-debug.apk
ae0d9468c114f32305c511e1da1aaa93701afe7757c4497f54771337b5b00fe0  JianDu-0.3.0-source.zip
1cc0ee5c545825e32bc0d6d0460575c5e3c683247942b2601648ea0f95585ce2  JianDu-0.4.0-debug.apk
90392d38e5903abeb9bf97383406fb7cf3faa3a558f750495829e68c88edf8da  JianDu-0.4.0-source.zip
```

在下载目录用 Windows PowerShell 运行对应命令，比较结果时忽略字母大小写；将文件名替换为要核验的附件即可。

```powershell
Get-FileHash -Algorithm SHA256 .\JianDu-0.2.0-debug.apk
Get-FileHash -Algorithm SHA256 .\JianDu-0.2.0-source.zip
```

## 从源码构建

要体验本文介绍的功能，请检出 `main` 分支：

```sh
git clone --branch main --single-branch https://github.com/ONEmengred/JianDu-Android.git
cd JianDu-Android
```

如需复现旧版，可使用 [v0.2.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.2.0)、[v0.3.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.3.0) 或 [v0.4.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.4.0) 标签，或对应的发布源码包。`v0.4.4` 标签指向本次 0.4.4 修复，`v0.4.3` 标签指向含签名修复的 `87ce1e7`（交互调整在 `607e102`），`v0.4.2` 标签对应 `d68ed0d`，`v0.4.1` 标签指向包含发布工作流的 `757511b`（应用代码与 `e801e22` 相同），也可按[版本记录](#版本记录)中的提交哈希检出。工程含 Android 客户端、网页界面、词典分片、解析库、测试代码、六份导入样本和第三方许可；构建 APK 无需运行 Node.js 或重新生成词典。

1. 准备 JDK 17、Android SDK Platform 35 和 Build Tools 35.0.0。项目使用 Android Gradle Plugin 8.7.2，并附带 Gradle Wrapper 8.9（`gradlew` / `gradlew.bat`）。
2. 将 `JAVA_HOME`、`ANDROID_HOME` 分别指向 JDK 和 Android SDK；在项目根目录直接运行仓库自带的 `gradlew`（Windows 用 `gradlew.bat`；POSIX 上若文件缺少可执行位，用 `sh gradlew`），也可使用本机 Gradle 8.9。首次构建通常需要联网获取依赖，已有完整缓存时可加 `--offline`。
3. 在项目根目录运行构建命令：

```sh
sh gradlew --no-daemon :app:assembleDebug
```

构建产物为 `app/build/outputs/apk/debug/app-debug.apk`。设备级 instrumentation 测试位于 `app/src/androidTest/java/cn/jiandu/reader/ReaderActivityTest.java`，本地可先编译：

```sh
sh gradlew --no-daemon :app:assembleDebugAndroidTest
```

连接真机或模拟器后可运行 `sh gradlew --no-daemon :app:connectedDebugAndroidTest`。将 Android SDK 的 `build-tools/35.0.0` 加入 `PATH` 后，可运行签名及清单检查：

```sh
apksigner verify --verbose --print-certs app/build/outputs/apk/debug/app-debug.apk
aapt dump badging app/build/outputs/apk/debug/app-debug.apk
aapt dump permissions app/build/outputs/apk/debug/app-debug.apk
```

源码包不含签名密钥。其他机器会使用各自的调试密钥，生成的文件摘要可能与发布附件不同，签名不同时也无法直接覆盖安装。要按固定清单打包当前源码，可用 Python 3.10 或更新版本运行 `python tools/package-source.py dist/JianDu-main-source.zip`。清单包含 `tests/notes.cjs` 等 `pnpm test` 所需的文件，解压后的工程可直接运行测试；目标已存在时会停止，以免覆盖旧文件。

### 自动发布 APK

`.github/workflows/release.yml` 分为 `test` 与 `build-and-release` 两个任务，触发来源为推送 `main`、`pull_request`、推送 `v*` 标签或手动触发。`test` 不经过版本门禁，所有触发都会运行 `pnpm test`（19 个脚本）与 Java 离线网络客户端测试；`build-and-release` 依赖 `test`，并仅在非 PR 且满足发布条件时构建、上传。

- **推送 `main`**：比较本次推送前提交与当前 `app/build.gradle` 的 `versionName` / `versionCode`，只有实际变化才构建并发布 `v{versionName}`；普通文档、测试或代码提交仍会跑测试，但不会重建或覆盖已有 Release。
- **推送 `v*` 标签 / 手动触发**：标签必须等于 `v{versionName}`；手动触发只能从 `main` 分支运行。目标 Release 已存在时一律失败停止，不提供覆盖选项。
- **构建与校验**：`sh gradlew --no-daemon :app:assemble :app:assembleDebugAndroidTest`；上传前验签（证书指纹 `f994eb3d…36ba`），上传不带 `--clobber`，上传后按名称、存在性并重新下载核对每个 APK 的 SHA-256；若目标标签已存在，仅在其指向本次构建提交时才创建 Release，否则失败。
- **并发与权限**：全局只读 `contents: read`，仅发布任务声明 `contents: write`；发布任务按固定 concurrency 串行执行，不取消进行中的发布；checkout 不保留凭据。
- **现状**：0.5.1 已发布为 [`v0.5.1`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.1)（由 [运行 52263829959](https://github.com/ONEmengred/JianDu-Android/actions/runs/52263829959) 创建，标签指向 [`b1ae0c4`](https://github.com/ONEmengred/JianDu-Android/commit/b1ae0c49f4a261367f218c562002cceee0e06b70)，资产为 `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`，`versionCode` 15）；0.5.0 已发布为 [`v0.5.0`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.5.0)（由 [运行 52253491781](https://github.com/ONEmengred/JianDu-Android/actions/runs/52253491781) 创建，标签指向 [`4a44a09`](https://github.com/ONEmengred/JianDu-Android/commit/4a44a09ffc5ec048a9e41d3db5ae868f4d93619f)，资产为 `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`，`versionCode` 14）；0.5.1 为本地开发中的版本（`versionCode` 15），提交推送后由工作流创建 `v0.5.1`。0.4.9 已发布为 [`v0.4.9`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.9)（由 [运行 52055776878](https://github.com/ONEmengred/JianDu-Android/actions/runs/52055776878) 创建，标签指向 [`81a67ab`](https://github.com/ONEmengred/JianDu-Android/commit/81a67abffdea37bb599f54c967971f3ca51f0746)，资产为 `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`，`versionCode` 13）。0.4.6 已发布为 [`v0.4.6`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.6)（标签指向 [`831d5cb`](https://github.com/ONEmengred/JianDu-Android/commit/831d5cb1e8e0a9f1dca025eb414455e3331ecb0c)，由 [运行 51354492377](https://github.com/ONEmengred/JianDu-Android/actions/runs/51354492377) 创建）；0.4.7 已发布为 [`v0.4.7`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.7)；0.4.8 已发布为 [`v0.4.8`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.8)（由 [运行 51548940306](https://github.com/ONEmengred/JianDu-Android/actions/runs/51548940306) 创建，标签指向 [`be082ca`](https://github.com/ONEmengred/JianDu-Android/commit/be082ca11fab4f350c86fb14cdced39f334c89ad)，资产为 `app-debug.apk`、`app-release-unsigned.apk`、`app-debug-androidTest.apk`；本地 `npm test` 与 `lintDebug` / `assembleDebug` / `assembleDebugAndroidTest` 通过）；0.4.5 由 [`a8d511c`](https://github.com/ONEmengred/JianDu-Android/commit/a8d511c79f0cf38869ca3539a5f1469854fc732a) 发布为 [`v0.4.5`](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.5)；工作流已在 [运行 51237806101](https://github.com/ONEmengred/JianDu-Android/actions/runs/51237806101) 实际跑通，`sh gradlew` 构建与 Wrapper 下载亦已由 CI 验证（build-and-release 固定 `setup-java@v6` 的 Temurin JDK 17，避免 Gradle 8.9 解析 Java 25 字节码失败）。Actions 自 0.4.9 起按提交 SHA 固定（`actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1` v7、`actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880` v6、`gradle/actions/setup-gradle@e8fca55a592a1b6a1217db26eec54c8faaf5aceb` v6，保留版本注释），Gradle Wrapper 增加官方 `distributionSha256Sum`，`package.json` 声明 `packageManager: pnpm@11.28.5` 与 `engines.node >=20`，`.github/dependabot.yml` 每周检查 npm、gradle 与 github-actions。

## 测试与验证

| 范围 | 结果与边界 |
| --- | --- |
| Android 构建与静态检查 | 调试与发布构建、APK v2 签名验证通过，已检查包名、`versionCode` / `versionName`、权限与四个 ABI；Java 网络客户端离线与 `--live` 测试通过。 |
| 学习概览 | 覆盖前后台与弹窗计时、跨午夜与夏令时、可见词去重、跳读、完成篇数、复习到期和重载。 |
| 段落翻译与手势 | 在 320×568 与 390×844 视口核对跨页的 ① 和 ②、点选与取消；左右翻页验证上滑打开、下滑关闭、左右滑动仍翻页；上下滚动验证段号可见、左滑或右滑均可打开、仅反方向滑回关闭、竖直滑动不误触、不改变滚动位置与进度；模拟模型通道验证下载确认、长段分片、切段和延迟响应。 |
| 阅读交互 | Chrome 模拟了 390×844、844×390、320×640 和 1100×810 四种视口；点词、中文词性、字号、翻页、立即返回、重载续读、书签与书签笔记、词笔记、生词复习、答题和搜索测试通过。 |
| 文档导入 | TXT、GBK、DOCX、PPTX、文字 PDF、扫描件提示、重新加载和移除测试通过；EPUB 预览选篇、PDF 大纲拆篇、按需补选、移除原刊与已选篇解耦见 `tests/intake.cjs`、`tests/split.cjs`、`tests/pdfsplit.cjs`。 |
| 发现与离线阅读 | 验证分类、来源、难度交集、保留条件刷新、搜索、逐篇预览和下载、多选、失败重试、链接确认、去重、中断恢复与旧文补全；回放六个来源的目录与文章样本，测试部分来源刷新失败、旧缓存、下载前后评级、窄屏与离线重载。 |
| 外刊杂志合订本 | 在 Chrome 中以模拟 `/api/ebooks`、`/api/ebook` 和真实格式的 EPUB、PDF 样本验证四刊目录与往期、8 次目录请求与缓存复用、320px 窄屏、64 MB 上限不发请求、EPUB 按书脊顺序提取正文并去脚本 / 导航、PDF 经 Importer 解析、内联失败与重试、网关超时提示、404 文件移除提示与过期缓存清理、离线刷新保留缓存、重载后目录与已保存状态仍在；0.5.0 起下载后先进入预览选篇（推荐预选最多 5 篇、未选篇目不写入、副题简介翻译队列），确认后仅提取所选篇目并保存原刊预览与原始文件，支持按需补选（不覆盖旧行、不需要重新联网）、移除原刊后已入库单篇与进度书签生词保留；`tests/split.cjs` 用合成 EPUB 验证 Shadow DOM 原文渲染、blob 配图、安全链接白名单与篇内锚点/不支持链接提示、滚动进度与切篇恢复、字号、重新拆分替换、离线重载、移除中途拆分取消与清理；另用真实《经济学人》《纽约客》EPUB 检查解析耗时和正文长度。0.5.1 起 `tests/epubcompat.cjs` 补测普通 `DOCTYPE`（含 PUBLIC 声明）兼容与内部实体 / 自定义声明仍被拒绝；`tests/ui051.cjs` 补测书架管理模式多选 / 全选删除、拆分单篇删除、长按删除、释放空间提示，以及目录限流时保留缓存、内置快照兜底、缓存更新时间提示与「刷新」带 `nocache=1`。 |
| 难度与单词小测 | `tests/difficulty.cjs` 用 25 组特征 fixture 验证切点、单调性、锚点与估算标记；校准语料不入库。`tests/wordtest.cjs` 验证 3PL IRT 引擎、伪词检测、提前结束、本机保存与清除、个性化星级偏移、推荐目标星级带以及设置页与书架邀请卡交互；0.5.1 起小测下调难度（更保守的先验与更易的起始题），设置页与学习概览均有明确入口，退出中途保留进度并可继续。 |
| Java 网络客户端 | JDK 17 下验证了地址、响应类型、大小与超时限制，实测六个在线目录和七篇文章的 HTTPS 请求；`EbookClientTest` 覆盖目录与文件路径白名单、API 原始媒体地址、MIME、魔数、64 MB 上限与超时异常，加 `--live` 时请求真实目录并通过 API 原始媒体通道下载一期 EPUB 校验魔数（实测 5,964,008 B）；回退到原始文件地址的通道因当前网络限制未实测。0.5.1 起 `EbookClientTest` 另覆盖目录缓存新鲜期、ETag 304、并发合并、重试退避、限流元数据与磁盘持久化；`tests/translation.cjs` 覆盖断行连字符、碎句合并、长句分段、专名占位保护与术语表后处理。 |

复测网页功能需另装 Node.js、pnpm 和 Chrome；本次使用 Node.js 24 和 corepack 提供的 pnpm 12.29.0（发布工作流与 `package.json` 的 `packageManager` 固定使用 pnpm 11.28.5，`engines` 要求 Node.js >=20）。若 Chrome 未安装在 Windows 的默认位置，将环境变量 `CHROME` 设为浏览器可执行文件的完整路径；`tests/imports.cjs` 也按 `CHROME` 优先，其次探测 Windows / macOS / Linux 的常见 Chrome 安装路径，找不到时给出明确中文报错。在解压后的项目根目录运行：

```sh
pnpm install --frozen-lockfile
pnpm test
```

这会依次执行 `tests/study.cjs`、`tests/notes.cjs`、`tests/storage.cjs`、`tests/ebooks.cjs`、`tests/split.cjs`、`tests/imports.cjs`、`tests/reader.cjs`、`tests/discovery.cjs`、`tests/sources.cjs`、`tests/bilingual.cjs`、`tests/backup.cjs`、`tests/consistency.cjs`、`tests/difficulty.cjs`、`tests/intake.cjs`、`tests/pdfsplit.cjs`、`tests/epubcompat.cjs`、`tests/wordtest.cjs`、`tests/ui051.cjs`、`tests/translation.cjs`，截图保存在 `previews/`。常规测试使用本地数据，不访问外刊网站；外刊实录响应不随源码分发。NASA 回放可同时设置 `FEED_FIXTURE`、`NASA_MOTION_FIXTURE` 和 `NASA_SCIENCE_FIXTURE`，分别指向含下述两篇文章的 RSS 快照、*Basic Object Motion* 网页和 *Geminid Meteors over MAGIC Telescopes* 网页。Our World in Data 回放可将 `OWID_FIXTURE` 指向 *How much development aid is spent on climate change?* 的网页快照；没有相应样本时会跳过该组回放。

Java 客户端可用 JDK 17 独立复测。以下命令只运行离线测试，在第二条命令末尾追加 `--live` 才会请求六个在线目录、两篇 NASA 文章和其他来源各一篇文章；`EbookClientTest` 加 `--live` 会请求真实外刊目录并下载一期 EPUB：

```sh
javac -encoding UTF-8 -d build/client-test app/src/main/java/cn/jiandu/reader/AppInfo.java app/src/main/java/cn/jiandu/reader/NasaClient.java tests/NasaClientTest.java
java -cp build/client-test cn.jiandu.reader.NasaClientTest
javac -encoding UTF-8 -d build/client-test app/src/main/java/cn/jiandu/reader/AppInfo.java app/src/main/java/cn/jiandu/reader/EbookClient.java tests/EbookClientTest.java
java -cp build/client-test cn.jiandu.reader.EbookClientTest
```

## 已知限制与取舍说明

以下为 0.4.5 / 0.4.6 / 0.4.7 / 0.4.8 / 0.4.9 / 0.5.0 / 0.5.1 审查后保留的产品与安全取舍，改动均按最小、可回退原则执行：

- **代码取舍**：本机学习数据导出/导入（0.4.9 新增）采用单文件 JSON 备份，覆盖 `jd.*` 设置与 IndexedDB 文档 / 拆篇的元数据与正文、图片字节；单份默认上限 8 MB，超过时只导出元数据并在界面注明，导入后同 id 的旧正文与图片保留；导入校验格式版本、覆盖前确认、失败按快照回滚，全程不发起网络请求。合订本单文件上限 64 MB、解压总量 32 MB、正文 150 万字符与按词生成 DOM 的渲染边界保留（理由：EPUB/PDF 需随机访问与流式解析改造改动面大，超限会给出中文提示并拒绝，避免设备 OOM）；EPUB 单篇阅读采用「重新下载后按篇拆分成本机记录」而非边下载边解析的流式管线，拆分时整本解压上限 64 MB 且仅读取被引用的本地图片，拆分结果占用本机 IndexedDB 存储；`web/app.js` 单文件全局状态机不重构（理由：跨全部阅读与导入流程，重构易引入回归）。
- **安全边界取舍**：`minSdk 26` 保留，系统 WebView 主版本低于 92 时显示原生中文升级提示而非降低下限；`allowBackup="false"`（配合 `dataExtractionRules` 禁止 Android 12+ 云备份与设备间迁移）、`allowContentAccess=false` 与 feed/电子书路径白名单保持不放宽；CSP 保留 `style-src 'unsafe-inline'`（页面依赖动态样式，移除会破坏排版）；Actions 自 0.4.9 起按提交 SHA 固定并保留版本注释，Gradle Wrapper 校验和由 Dependabot 与一致性测试守护；`setTextZoom(100)` 保留（应用内已提供字号控制，避免系统缩放撑破固定版式）；翻译模型下载已限 Wi-Fi（`requireWifi()`），下载并发/取消逻辑未改。
- **数据验证与回放**：真实外网回归可用上述 Java `--live` 命令复测（2026-12-23 实测六个在线目录、七篇文章与一期《经济学人》EPUB 均成功）；真实站点页面与网络失败实录响应不随源码分发（是否纳入 fixture 待后续决策），`tests/discovery.cjs` 在无外部快照时跳过可选回放，常规测试全部使用合成样本。
- **设备测试源码**：`app/src/androidTest/java/cn/jiandu/reader/ReaderActivityTest.java` 随源码提供，发布页同时提供编译好的 `app-debug-androidTest.apk`；设备级运行不在本次验证范围，由使用者按需执行。
- **单篇阅读（0.4.7 / 0.4.8）**：旧版合订本首次拆分与「重新拆分」都需要联网重新下载该期 EPUB；整本解压上限 64 MB、条目 800、CSS 2 MB，拆分结果（正文、样式、被引用图片）保存到本机 IndexedDB 并占用额外空间，存储不足会以中文提示且不覆盖旧结果；不从 EPUB 中执行脚本、表单或远程资源，阅读视图统一在主阅读器 `#flow`（`.richArticle`）中呈现，仅以 `blob:` 载入本地图片，`mailto:` / `tel:` 及非白名单链接只给提示不打开；旧版整本拆分进度保存在本机 `jd.richHistory`，0.5.0 起移除原刊只删除原刊自身数据，已入库单篇及其进度、书签与生词保留；下载与拆分进度条由 0.4.8 新增；以上行为仅在桌面 Chrome 无头测试中验证，尚未在真机 Android WebView 上验证。
- **预览选篇与原刊解耦（0.5.0）**：下载或导入 EPUB / PDF 后，原始文件字节与篇目预览保存在 IndexedDB `jiandu-intake`，占用本机存储并在移除原刊后释放；确认选篇时按原文件重新提取所选篇目，取消提取不写入半成品。移除原刊后不再支持补选或重拆，需重新下载或导入原刊；旧版已拆分的 EPUB 仍保留联网「重新拆分」入口。PDF 仅在存在可靠大纲时预览拆篇，无大纲整本导入并提示未拆分；PDF 解析依赖 PDF.js，扫描件需先自行 OCR。整本与预览提取的文字上限 150 万字符、本地导入 65 万字符。原刊原始文件与预览不包含在 0.4.9 的数据备份格式中。
- **难度校准与词测（0.5.0）**：难度算法基于校准语料（25 篇锚点与外部样本，语料不入库）确定权重与切点 [15,32,52,60]；校准显示低难组与高难替代组存在分布倒挂，4★ 以上对高难组偏保守，切点与权重已按校准结果折中，后续可用更多高难样本再校准。星级是文本特征与个人词汇水平的参考，不等同于标准化考试等级。单词小测题库为内置本机数据，4 选 1 自适应最多 30 题，真实题答满 6 题且标准误 < 0.3 可提前结束；伪词检测乱猜后估计向先验收缩并调高标准误；结果与校准偏移只存本机 `jd.*`，可跳过、重测或清除；未在真机 Android WebView 上验证。
- **0.5.1 修复包取舍**：单词小测下调了先验均值（四级 −1.6、六级 −0.9、考研 −0.5）、前 3 题改为当前 θ 下最可能答对的真实题（先易后难，第 4 题起恢复自适应）并提高答错权重至 1.35，伪词检测减为第 8、16、24 题最多 3 个，让普通四级水平用户前几题更容易建立信心（测试内 300 次模拟前 2 题正确率 0.758）；能力估计仍是本机 3PL IRT 近似，不代表标准化考试等级；中途退出会保留本次作答与进度（`jd.wordtest.progress`），设置页与学习概览均可继续或重测。题库最易题 b≈−1.97，四级起点实际起始难度下移约 0.37 而非名义偏移 1.2。EPUB 仅放宽普通 `DOCTYPE`（含 PUBLIC 声明）与常见媒体类型声明，含内部实体 / 自定义实体声明、脚本、事件属性与远程资源的内容仍被拒绝。目录缓存由 Java 侧 3 分钟新鲜期与磁盘缓存（`ebook-http`，最多 32 条）和 JS 侧 6 小时 TTL 共同构成；ETag 条件请求未变更时 304 不耗 GitHub 配额；限流退避 60 秒起最长 15 分钟，退避期内跳过自动刷新，手动刷新仍会发起条件请求；内置快照为构建时生成（`tools/build_catalog_snapshot.py`），不随上游自动更新，联网后自动刷新。翻译仍使用 ML Kit 端上英中模型，预处理、分段与术语表只能改善格式与常见专名，词义、语序与长难句质量仍受端上模型上限约束；可选升级路径为更大端上模型、联网翻译或混合策略（需另行决策隐私与费用取舍）。删除操作不可撤销，移除原刊后无法再补选或重拆，需重新下载或导入；以上行为仅在桌面 Chrome 无头测试与 Java 离线测试中验证，尚未在真机 Android WebView 上验证。

## 贡献

欢迎在 GitHub 提交 Issue 反馈问题，或通过 Pull Request 贡献改进。

- 提交改动前请运行 `pnpm test`（含版本一致性检查）；涉及 Android 构建时，请同时确认 `sh gradlew --no-daemon :app:assembleDebug`（Windows 可用 `gradlew.bat`）和签名、清单检查通过。
- 反馈问题时请注明版本、设备或浏览器环境、复现步骤；涉及下载或解析问题，请附上公开文章链接，**不要提交个人文档、签名密钥或其他隐私信息**。
- 修改界面或交互时，请同步更新对应预览截图与 [CHANGELOG.md](CHANGELOG.md)。

## 许可与来源

三篇精选文章及练习、五篇笺读双语短文均为原创练习材料。外刊文章来自 NASA、Our World in Data、MIT News、JSTOR Daily 及美国国会图书馆的文化和教学博客；外刊杂志合订本通过 GitHub 公开仓库 [`hehonghui/awesome-english-ebooks`](https://github.com/hehonghui/awesome-english-ebooks) 获取，版权归原出版方所有，应用仅在本机提取和保存文字正文供个人学习，使用时请遵守源站与出版方的条款。设备英中翻译使用 Google ML Kit Translation 17.0.3；离线词库基于 ECDICT，经 npm 包 `ecdict` 0.0.4 取材并筛选；难度分级词表基于 ECDICT（MIT）与 New Academic Word List（NAWL，CC BY-SA 4.0），见 [web/tiers/README.md](web/tiers/README.md)；单词水平小测题库（`web/wordbank.js`，480 条真实词 + 60 条伪词）的释义与分级取自 ECDICT（MIT）与上述分级词表（含 NAWL 派生内容，CC BY-SA 4.0），伪词为脚本确定性生成，构建方式见 `tools/build_wordtest.py`。

仓库未附统一的项目级许可证文件；内置第三方组件及其许可文件如下：

| 组件 | 许可 | 源码中的许可文件 |
| --- | --- | --- |
| ECDICT 与 npm 数据包 | MIT | `web/lex/LICENSE-ECDICT.txt`、`web/lex/LICENSE-npm.txt` |
| NAWL 学术词表（New Academic Word List） | CC BY-SA 4.0 | `web/tiers/README.md` |
| 单词小测题库 `web/wordbank.js` | 衍生自 ECDICT（MIT）与分级词表（含 NAWL 派生内容，CC BY-SA 4.0） | `tools/build_wordtest.py`、`web/tiers/README.md` |
| fflate 0.8.2 | MIT | `web/vendor/LICENSE-fflate.txt` |
| PDF.js 4.10.38 | Apache 2.0 | `web/vendor/LICENSE-pdfjs-dist.txt` |
