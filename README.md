# 笺读 · Android 外刊英语精读

**发现文章 → 自主选文 → 下载全文 → 离线精读**

笺读是一款面向英语学习者的中文阅读器，适用于 Android 手机和平板。出门前，先挑几篇感兴趣的英文文章保存到书架。通勤时断网也能逐段读原文、点词查义、收藏例句、写笔记。下次打开时，从上次读到的地方继续。

> **版本说明**　本文介绍 `main` 分支的 **0.4.1**（`versionCode` 5）。0.4.1 为收藏的句子增加书签笔记，并让词卡同步显示书签状态；0.4.0 带来了学习概览的「今天 / 近 7 天 / 近 30 天」统计周期、发现页刷新与筛选改进，以及横向翻页时在续页直接选择跨页段落；0.3.0 扩充到六个外刊来源，在文章卡片上展示简介和统一难度。各版本变化详见 [CHANGELOG.md](CHANGELOG.md)。
>
> 体验当前版本：[v0.4.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.1) 提供发布工作流构建的 `app-debug.apk`（调试签名，可直接安装试用）和 `app-release-unsigned.apk`（未签名，需自行签名后才能安装），也可[从源码构建](#从源码构建)。0.3.0 与 0.4.0 也各有独立标签和发布页，提供以版本命名的调试 APK 与源码包。下方顶部的下载链接以已发布的 v0.2.0 附件为例；v0.2.0、0.3.0、0.4.0 的附件校验值见[核验下载文件](#核验下载文件)。

[下载 0.2.0 调试版 APK](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.2.0/JianDu-0.2.0-debug.apk) · [版本说明](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.2.0) · [安装与升级](#安装与升级) · [下载源码包](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.2.0/JianDu-0.2.0-source.zip) · [从源码构建](#从源码构建)

| 你想读什么 | 从这里开始 |
| --- | --- |
| 科技、经济、社会、教育与人文 | 在「发现」刷新六个在线目录，按来源、主题和难度选文。 |
| 浏览器里看到的外刊 | 在「书架」点「添加外刊」粘贴链接，或将下列来源的公开文章分享给笺读。 |
| 离线双语短文 | 在「发现」选择来源「笺读双语」，预览并保存自带整段译文的短文。 |
| 自己的讲义或阅读材料 | 从书架导入 TXT、DOCX、PPTX 或文字型 PDF，按习惯调整字号、行距和翻页方式。 |
| 一篇带讲解的短文 | 无需联网，打开「精选」中的 3 篇原创文章，结合语境注释和 6 道带中文解析的练习题自测。 |

## 界面预览

以下截图由对应版本的 `web/` 网页界面在 Chrome 模拟视口中回放项目内置样本或本地测试样本生成，**不是 Android 真机或模拟器截图**；仓库目前没有设备实拍截图。点击可查看大图。各版本条目见 [CHANGELOG.md](CHANGELOG.md)。

### v0.4.x

<p align="center">
  <strong>学习概览周期、书架与发现页</strong><br>
  <a href="docs/screenshots/v0.4.0/home.png"><img src="docs/screenshots/v0.4.0/home.png" width="210" alt="v0.4.0 书架：学习概览可切换今天、近7天、近30天"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/study-7-days.png"><img src="docs/screenshots/v0.4.0/study-7-days.png" width="210" alt="v0.4.0 切到近7天后的学习概览与继续阅读卡片"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/discover.png"><img src="docs/screenshots/v0.4.0/discover.png" width="210" alt="v0.4.0 发现页：主题、来源和难度筛选，卡片展示简介与星级"></a>
</p>

<p align="center">
  <strong>横向翻页：续页选段与整段译文</strong><br>
  <a href="docs/screenshots/v0.4.0/paragraph-selected.png"><img src="docs/screenshots/v0.4.0/paragraph-selected.png" width="190" alt="点选段号①后提示下滑查看译文"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/paragraph-translated.png"><img src="docs/screenshots/v0.4.0/paragraph-translated.png" width="190" alt="整段译文弹层显示第1段的中文译文和英文原文"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.0/continuation-label.png"><img src="docs/screenshots/v0.4.0/continuation-label.png" width="190" alt="翻到下一页后顶部显示第1段·接上页，可直接选择跨页段落"></a>
  &emsp;
  <a href="docs/screenshots/v0.4.1/bookmark-note.png"><img src="docs/screenshots/v0.4.1/bookmark-note.png" width="190" alt="v0.4.1 书签页显示带笔记的书签和修改按钮"></a>
</p>

<p align="center">
  <strong>平板横屏</strong><br>
  <a href="docs/screenshots/v0.4.0/tablet.png"><img src="docs/screenshots/v0.4.0/tablet.png" width="560" alt="v0.4.0 平板横屏的书架与学习概览"></a>
</p>

### v0.3.0

<p align="center">
  <a href="docs/screenshots/v0.3.0/home.png"><img src="docs/screenshots/v0.3.0/home.png" width="26%" alt="v0.3.0 书架：学习概览标题旁显示今天日期，尚未提供统计周期切换"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/discover.png"><img src="docs/screenshots/v0.3.0/discover.png" width="26%" alt="v0.3.0 发现页：六个来源、主题与难度筛选，卡片展示简介和星级"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/discover-narrow.png"><img src="docs/screenshots/v0.3.0/discover-narrow.png" width="21.5%" alt="v0.3.0 在 320 像素窄屏下的发现页"></a>
  &emsp;
  <a href="docs/screenshots/v0.3.0/downloads.png"><img src="docs/screenshots/v0.3.0/downloads.png" width="21.5%" alt="v0.3.0 书架下载分类中已保存的文章卡片"></a>
</p>

<details>
<summary>查看 v0.2.0 与 v0.1.0 的历史截图</summary>

以下为已发布的 v0.2.0 书架和发现页，以及 Android 0.1.0 试用版在 Chrome 模拟视口中的画面；部分入口与当前版本不同。

<p align="center">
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
  <strong>v0.1.0 练习与解析、夜间翻页</strong><br>
  <a href="docs/screenshots/v0.1.0/quiz.png"><img src="docs/screenshots/v0.1.0/quiz.png" width="276" alt="阅读理解练习，答题后显示正确选项和中文解析"></a>
  &emsp;
  <a href="docs/screenshots/v0.1.0/night.png"><img src="docs/screenshots/v0.1.0/night.png" width="276" alt="夜间模式下的英文正文、翻页按钮和阅读进度"></a>
</p>

</details>

## 版本记录

按时间从新到旧排列，完整说明与对应提交见 [CHANGELOG.md](CHANGELOG.md)。

| 版本 | `versionCode` | 提交 | 主要变化 | 发布附件 |
| --- | --- | --- | --- | --- |
| 0.4.1 | 5 | [`e801e22`](https://github.com/ONEmengred/JianDu-Android/commit/e801e22a2a4b8e910af30917157c8b1fa5e60fd8)（标签 `v0.4.1` 指向 [`757511b`](https://github.com/ONEmengred/JianDu-Android/commit/757511bc3a8d40ee9a6d86ccd75789bd559167ac)） | 书签笔记（写下、修改、清除，仅存本机）；词卡同步书签状态，避免重复收藏同一句。 | [v0.4.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.1)（`app-debug.apk`、`app-release-unsigned.apk`） |
| 0.4.0 | 4 | [`8b07f4a`](https://github.com/ONEmengred/JianDu-Android/commit/8b07f4aa05fe92a5603d2367e32bcef77b26bdc9)（标签 `v0.4.0`） | 学习概览支持今天 / 近 7 天 / 近 30 天；发现页刷新与标题回填改进；横向翻页支持在续页选择跨页段落，重做翻页与下滑手势判定。 | [v0.4.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.0)（`JianDu-0.4.0-debug.apk`、`JianDu-0.4.0-source.zip`） |
| 0.3.0 | 3 | [`80325e6`](https://github.com/ONEmengred/JianDu-Android/commit/80325e6382c21296229fca0017dfdb51b31abdcb)（标签 `v0.3.0`；功能准备 [`6c0ea1d`](https://github.com/ONEmengred/JianDu-Android/commit/6c0ea1d037b93190102236bcd189c8ee03150a1e)） | 扩充到六个外刊来源；添加外刊与链接导入；文章卡片展示简介和统一难度；发现页组合筛选；学习概览；横向翻页整段译文；5 篇笺读双语短文。 | [v0.3.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.3.0)（`JianDu-0.3.0-debug.apk`、`JianDu-0.3.0-source.zip`） |
| 0.2.0 | 2 | [`e6d6be4`](https://github.com/ONEmengred/JianDu-Android/commit/e6d6be4) | 自选 NASA 文章、下载后离线精读，支持导入本地文档。 | [v0.2.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.2.0)（APK、源码包） |
| 0.1.0 | 1 | [`f04db6a`](https://github.com/ONEmengred/JianDu-Android/commit/f04db6a) | 首个试用版（预发布）：3 篇内置原创文章、点词查义、生词本与练习。 | [v0.1.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.1.0)（预发布） |

## 从六个在线目录选文

| 来源与官方订阅 | 可以读到什么 |
| --- | --- |
| [NASA](https://www.nasa.gov/feed/) | 航天任务、地球科学、天文与航空科普 |
| [Our World in Data](https://ourworldindata.org/atom.xml) | 用数据解读经济、人口、健康和环境变化 |
| [MIT News](https://news.mit.edu/rss/feed) | 科研发现、工程技术与校园故事 |
| [JSTOR Daily](https://daily.jstor.org/feed/) | 历史、文学、文化与社会研究 |
| [美国国会图书馆 · 文化](https://blogs.loc.gov/loc/feed/) | 馆藏中的文学、艺术与历史 |
| [美国国会图书馆 · 教学](https://blogs.loc.gov/teachers/feed/) | 如何把地图、照片和历史文献用于课堂 |

### 把文章带到地铁上

1. **发现文章**　在「书架」点「添加外刊」→「从发现选文」，或直接打开「发现」。点右上角「刷新」获取六个在线目录，每个来源最多取 40 篇，交错展示。也可先选一个来源，只刷新这一份。刷新失败的来源保留旧目录，其他来源正常更新。仅选「笺读双语」时，刷新只重新读取本机选文。
2. **自主选文**　默认选中「全部」。横向点选经济、社会、教育、科技、人文，再选文章来源和一至五星难度，还可以搜索标题或摘要。列表即时显示同时符合条件的文章。「全部」只清除分类，刷新保留所有筛选。点「预览」可看当前文章的摘要，预览不会请求正文网页。
3. **下载全文**　点某篇文章的「下载全文」，也可以点「多选」，勾选后点「下载所选」。应用依次访问所选文章的网页，提取并保存正文。已知的相同链接会去重。某一篇失败不影响其余文章，可单独「重试」或「移除」。中断后重新打开应用，需手动重试。
4. **离线精读**　看到「已下载 · 阅读」后就可以断网了。到「书架」→「下载」打开文章，点英文单词看中文词义，给例句加书签，把生词留到「生词本」复习。

> **出发前看一眼书架。** 「发现」里能看到摘要，表示目录已缓存。要离线读正文，请确认文章已出现在「书架」的「下载」分类里。

### 如何读懂文章卡片？

「发现」「书架」「历史」和继续阅读卡片直接展示简短介绍与难度。精选和笺读双语有逐篇编写的中文简介，在线文章优先使用原站摘要，旧版下载和链接导入的文章可从正文提取导语。目录仅有标题时，展示来源方向和可提取的标题关键词。在线文章的中文标题由设备逐篇翻译并显示，首次使用需确认下载英中模型。刷新后仅当链接和英文标题都没变时才沿用缓存译名。

**同一套标准适用于各来源的英文文章。** 一星简单、二星较易、三星适中、四星较难、五星有挑战。分数为平均每句英文词数加上 40 倍长词占比（长度至少 7 的词占全部英文词的比例）。分数达到 13、18、24、31 时依次升一星。星级只反映文本特征，供选文参考。

分类结合标题、源站标签与来源判断。目录附有完整正文时直接按正文计算。只有摘要或标题时难度标注「预估」，不把摘要长度当作全文词数。旧版保存的片段也标注「预估」。下载后按本机正文重新计算，阅读时间按每分钟 100 词向上取整。

### 已经有文章链接了？

在「书架」点「添加外刊」→「粘贴文章链接」，在「发现」点「粘贴链接」，或从 Android 浏览器把链接分享给笺读。核对地址后点「下载全文到书架」，应用才会请求文章页。点「用浏览器打开原文」则由外部浏览器访问。

### 离线保存了什么？

以上六个来源都支持粘贴和分享可识别的 HTTPS 公开英文文章链接。NASA 支持 `www.nasa.gov` 和 `science.nasa.gov`，Our World in Data 和 JSTOR Daily 支持站点根目录下用短横线分词的文章地址，MIT News 支持年份下的文章，国会图书馆支持文化和教学博客中按年、月发布的文章。图表、数据工具或栏目页不适合导入。「下载全文」提取文章文字并按阅读设置重新排版。图片、视频和原网页布局不会保存，需要这些内容时请联网查看原文。

网页结构变化可能导致提取不全。内容太短、响应截断、响应超过 4 MiB 或正文超过 65 万字符时，下载可能失败。遇到缺段或下载失败，请打开原文核对。

## 安装与升级

**需要 Android 8.0（API 26）及以上版本。** 仓库中的 APK 均为调试签名构建或未签名构建产物，尚未在 Android 真机或模拟器上验证安装和升级。最新 [v0.4.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.1) 提供由发布工作流构建的 `app-debug.apk`（调试签名，可直接安装试用）与 `app-release-unsigned.apk`（未签名，需自行签名后才能安装）；v0.1.0（预发布）、v0.2.0、v0.3.0 和 v0.4.0 另行提供以版本命名的调试 APK 与源码包。建议将系统 WebView 更新至设备可用的最新版本。

### 首次安装

- **v0.4.1**：在 [v0.4.1 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.1) 的 Assets 中下载 `app-debug.apk`（调试签名，可直接安装试用）；`app-release-unsigned.apk` 未签名，需自行签名后才能安装。发布页由 `.github/workflows/release.yml` 自动创建，没有随附源码包附件，源码可按[版本记录](#版本记录)检出或用 `tools/package-source.py` 打包。
- **v0.4.0 / v0.3.0**：在 [v0.4.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.4.0) 或 [v0.3.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.3.0) 下载对应的 `JianDu-版本号-debug.apk` 试用，源码包为 `JianDu-版本号-source.zip`。两者的调试签名与 v0.2.0 相同，可直接覆盖升级。
- **v0.2.0 / v0.1.0**：以下步骤以已发布的 v0.2.0 附件为例。`v0.1.0` 为预发布，附件名以 `JianDu-0.1.0-` 开头，安装前同样应确认来源。

1. 在 [v0.2.0 发布页](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.2.0) 的 Assets 中下载 `JianDu-0.2.0-debug.apk`。可先[核对 SHA-256](#核验下载文件)，如不一致请停止安装并重新下载。
2. 用手机或平板的文件管理器打开 APK。若系统提示「允许来自此来源的应用」，只给可信的下载工具或文件管理器临时授权，安装后可关闭。设备有管理限制时请遵循设备规定。
3. 点「安装」并打开笺读。可以先断网[试读内置文章](#用一分钟试读第一段)，再联网获取目录。

### 从 0.1.0 覆盖升级

- **先保留资料。** 文档和阅读记录保存在本机，没有云端同步。请保留原始文档，重要笔记另行留存。卸载或清除应用数据会删除本机文章、阅读进度、书签、笔记和生词。
- **直接更新。** 如果安装的是[本仓库发布的 0.1.0](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.1.0)，保留旧应用，打开新版 APK 并选「更新」。两版应用 ID 和签名证书相同，`versionCode` 从 1 升至 2，正常覆盖安装会保留应用数据。若提示签名冲突，先核对安装包来源，切勿为解决冲突直接卸载旧版。
- **找回旧文。** 打开「历史」检查进度，再到「书架」→「下载」找原来「更新」里的文章。旧版从订阅源批量保存文本，部分文章可能只有摘要。支持补全的文章可点「管理文章」→「补全正文」并确认。补全会沿用原文章记录、进度和书签，正文变化后定位可能略有偏移。

## 用一分钟试读第一段

1. 在书架找到 **A River Needs Room**，点「开始阅读」。
2. 在第一段找到 *Engineers straightened bends, lined banks with concrete…*，点虚线下的 **banks**。词卡显示原形 **bank**、词性「名词」和词典义「银行、堤、岸」。句中说工程师用混凝土砌护河道两侧，因此精选注释给出「河岸」。
3. 点「加入生词本」留待复习。用词卡下方的书签图标收藏原句，或点铅笔图标写笔记。关闭词卡就能回到原文。收藏后打开「段落与书签」或「书签」页，点铅笔图标可以给这条书签写下自己的笔记。
4. 读完点右下角「练习」，选择答案后查看中文解析。下次从「接着读」或「历史」恢复进度。

「精选注释」针对文章中的具体用法预先编写。其他词根据本地搭配、词形和词性规则给出推测或常用词典义，可能误判。导入及下载的文章没有逐词人工注释，也不会自动生成练习。内置词库有 58,226 个词头和 32,411 条词形映射，多义词、专名和专业术语可能释义不准或未收录，请结合上下文核对。

## 学习概览怎么算？

书架默认显示**今天**，也可以切换到**近 7 天**或**近 30 天**。每个周期都包含今天，按设备本地自然日汇总已有的每日记录。返回书架、切回前台或跨日时更新。

- **阅读时长**只累计正文在前台显示的时间，切到后台或打开词卡、设置等弹窗时暂停。跨午夜的时间分别计入两天。
- **阅读词数**按文章和可见英文词的位置去重。同一天回翻不重复计数，跳过的部分不计，同一个词出现在不同位置分别计数。
- **完成篇数**在阅读进度到达末尾或主动完成时记录，每篇每天最多一次。重新打开已完成的文章不会自动再计一次。跨日重读时，新一天的阅读词数和实际完成次数分别计入当天。
- **连续学习**和**待复习**不随所选周期变化。连续天数按有阅读记录的相邻日期计算。今天还没开始阅读时，保留截至昨天的连续天数。待复习是生词本当前已到期的词条数，点它可以进入生词本。

## 按自己的习惯读

| 想做什么 | 在哪里操作 |
| --- | --- |
| 翻页或滚动 | 阅读页右上角「Aa」→「翻页方式」→「左右翻页」。左右滑动或点底部箭头即可翻页。想连续阅读就选「上下滚动」。 |
| 看整段译文 | 在「左右翻页」模式点段首的 ①、② 等序号，再在正文区域下滑，就能看到整段原文和译文。跨页时也可点顶部「第几段 · 接上页」选中续段。再次点选可取消。左右滑动仍翻页，翻离该段后自动取消选择。 |
| 放大文字、调整行距 | 在「Aa」里用 A− 和 A+ 调节字号，范围为 15 至 34。行距有紧凑、标准和宽松三档。 |
| 换背景 | 在「Aa」的「纸张」中选择暖白、羊皮纸或夜间。 |
| 记住阅读位置 | 阅读时自动记录进度。点顶部书签图标可另存位置，之后从「书签」回到原文。字号和屏幕宽度变化时，页数也会变化。 |
| 给收藏的句子写笔记 | 点顶部书签图标或词卡里的书签图标收藏原句，再到「段落与书签」或「书签」页点铅笔图标，笔记会和原句保存在一起。 |
| 查找和复习 | 书架可搜索标题、主题和正文，或按精选、导入、下载筛选。手机底部和平板宽屏左侧都有「历史」「书签」「生词本」。 |

3 篇精选和 5 篇笺读双语短文自带配套译文。其他英文文章使用 Google ML Kit 在设备上翻译，首次需点「下载模型并翻译」，建议连接 Wi-Fi。模型就绪后可离线使用。机器翻译可能有误，请结合原文判断。

## 导入自己的资料

点书架右上角「添加外刊」→「导入本地文档」→「从设备选择文件」，在 Android 系统文件选择器中选一份文档。成功后，可在文章库的「导入」分类中找到正文。

| 格式 | 适用内容与限制 |
| --- | --- |
| DOCX | 提取 Word 正文。旧版 DOC 请先另存为 DOCX。 |
| PPTX | 按幻灯片提取文字，最多 400 页。旧版 PPT 请先另存为 PPTX。 |
| PDF | 最多 400 页，适合能选中文字的文件。**纯扫描件或图片型 PDF 需先自行做 OCR 文字识别**，再导入可搜索的 PDF 或导出的 TXT。 |
| TXT | 推荐 UTF-8，也可读取常见 GBK 文本。出现乱码时，先转成 UTF-8 再导入。 |

每份文件不超过 **20 MB**，提取后的正文不超过 **65 万字符**。超限请分篇导入。应用按阅读字号重排文字，不保留图片、动画和原页面布局。多栏 PDF、复杂表格或特殊字体可能出现错行、缺字，可先转成纯文本。大文件的解析速度受设备内存影响。

## 联网与本机数据

从当前源码构建的调试 APK，其合并后的清单声明网络访问（`INTERNET`）、网络状态（`ACCESS_NETWORK_STATE`）和应用自身的动态接收器权限（源码清单本身只声明 `INTERNET`，其余权限由翻译依赖合并引入）。刷新在线目录、下载、补全正文或重试时，应用向相应来源发出 HTTPS 请求。源站会收到相应的请求地址、网络地址及客户端信息。首次下载翻译模型需要访问 Google 服务。文件解析和英中翻译在本机完成。

目录缓存、待重试文章信息、已保存正文和学习记录使用 IndexedDB 与 localStorage 存在应用本地，没有云端同步。移除书架文章会一并清除该文的阅读进度和书签，生词仍保留。

## 核验下载文件

以下校验信息对应 **v0.2.0、v0.3.0、v0.4.0** 发布附件：应用 ID 均为 `cn.jiandu.reader`，目标 API 为 `35`；版本分别为 `0.2.0`、`0.3.0`、`0.4.0`，`versionCode` 分别为 `2`、`3`、`4`。下列 SHA-256 对应各发布页上的同名附件。v0.4.1 的 `app-debug.apk` 和 `app-release-unsigned.apk` 由发布工作流构建，暂未在此固定 SHA-256；下载后可用同一命令查看摘要。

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

要体验本文介绍的功能，请检出 `main` 分支。

```sh
git clone --branch main --single-branch https://github.com/ONEmengred/JianDu-Android.git
cd JianDu-Android
```

如需复现旧版，可使用 [v0.2.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.2.0)、[v0.3.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.3.0) 或 [v0.4.0](https://github.com/ONEmengred/JianDu-Android/tree/v0.4.0) 标签或对应的发布源码包。`v0.4.1` 标签指向包含发布工作流的 `757511b`（应用代码与 `e801e22` 相同），也可按[版本记录](#版本记录)中的提交哈希检出。工程含 Android 客户端、网页界面、词典分片、解析库、测试代码、六份导入样本和第三方许可。构建 APK 无需运行 Node.js 或重新生成词典。

1. 准备 JDK 17、Gradle 8.9、Android SDK Platform 35 和 Build Tools 35.0.0。项目使用 Android Gradle Plugin 8.7.2，未附 Gradle Wrapper。
2. 设置 `JAVA_HOME` 和 `ANDROID_HOME` 分别指向 JDK 和 Android SDK，将 Gradle 的 `bin` 目录加入 `PATH`。首次构建通常需要联网获取依赖，已有完整缓存时可加 `--offline`。
3. 在项目根目录运行构建命令。

```sh
gradle --no-daemon :app:assembleDebug
```

构建产物为 `app/build/outputs/apk/debug/app-debug.apk`。将 Android SDK 的 `build-tools/35.0.0` 加入 `PATH` 后，可运行签名及清单检查。

```sh
apksigner verify --verbose --print-certs app/build/outputs/apk/debug/app-debug.apk
aapt dump badging app/build/outputs/apk/debug/app-debug.apk
aapt dump permissions app/build/outputs/apk/debug/app-debug.apk
```

源码包不含签名密钥。其他机器会使用各自的调试密钥，生成的文件摘要可能与发布附件不同，签名不同时也无法直接覆盖安装。要按固定清单打包当前源码，可用 Python 3.10 或更新版本运行 `python tools/package-source.py dist/JianDu-main-source.zip`。清单包含 `tests/notes.cjs` 等 `pnpm test` 所需的文件，解压后的工程可直接运行测试；目标已存在时会停止，以免覆盖旧文件。

### 自动发布 APK

`.github/workflows/release.yml` 在推送到 `main` 或 `v*` 标签时运行 `gradle --no-daemon :app:assemble`，收集 `app/build/outputs` 下全部 `*.apk` 并逐个上传为对应 Release 的资产。推送到 `main` 时按 `app/build.gradle` 的 `versionName` 使用 `v{versionName}` 标签（当前为 `v0.4.1`）；推送标签时直接发布到该标签；也可在 Actions 页面手动触发并指定标签。Release 不存在时会自动创建；同名资产使用 `gh release upload --clobber` 覆盖；上传后工作流会核对 Release 资产列表包含本次构建的全部 APK。未配置正式签名时，`assemble` 会同时产出 `app-debug.apk` 和 `app-release-unsigned.apk`，两者都会上传。

## 已做的验证与复测方法

| 范围 | 结果与边界 |
| --- | --- |
| Android 构建与静态检查 | 调试构建和 APK v2 签名验证通过，已检查包名和合并后的权限。 |
| 学习概览 | 覆盖前后台与弹窗计时、跨午夜与夏令时、可见词去重、跳读、完成篇数、复习到期和重载。 |
| 横向整段翻译 | 在 320×568 视口核对跨页的 ① 和 ②、点选与取消、下滑和横滑。模拟模型通道验证下载确认、长段分片、切段和延迟响应。 |
| 阅读交互 | Chrome 模拟了 390×844、844×390、320×640 和 1100×810 四种视口。点词、中文词性、字号、翻页、立即返回、重载续读、书签与书签笔记、词笔记、生词复习、答题和搜索测试通过。 |
| 文档导入 | TXT、GBK、DOCX、PPTX、文字 PDF、扫描件提示、重新加载和移除测试通过。 |
| 发现与离线阅读 | 验证分类、来源、难度交集、保留条件刷新、搜索、逐篇预览和下载、多选、失败重试、链接确认、去重、中断恢复与旧文补全。回放六个来源的目录与文章样本，测试部分来源刷新失败、旧缓存、下载前后评级、窄屏与离线重载。 |
| Java 网络客户端 | JDK 17 下验证了地址、响应类型、大小与超时限制，实测六个在线目录和七篇文章的 HTTPS 请求。 |
| 尚待设备确认 | Android 系统分享、文件选择器、实际 WebView 手势、设备联网、模型下载与翻译质量、安装和升级。 |

复测网页功能需另装 Node.js、pnpm 和 Chrome，本次使用 Node.js 24 和 pnpm 11.28.5。若 Chrome 未安装在 Windows 的默认位置，将环境变量 `CHROME` 设为浏览器可执行文件的完整路径。在解压后的项目根目录运行

```sh
pnpm install --frozen-lockfile
pnpm test
```

这会依次执行 `tests/study.cjs`、`tests/notes.cjs`、`tests/imports.cjs`、`tests/reader.cjs`、`tests/discovery.cjs`、`tests/sources.cjs` 和 `tests/bilingual.cjs`。截图保存在 `previews/`。常规测试使用本地数据，不访问外刊网站。外刊实录响应不随源码分发。NASA 回放可同时设置 `FEED_FIXTURE`、`NASA_MOTION_FIXTURE` 和 `NASA_SCIENCE_FIXTURE`，分别指向含下述两篇文章的 RSS 快照、*Basic Object Motion* 网页和 *Geminid Meteors over MAGIC Telescopes* 网页。Our World in Data 回放可将 `OWID_FIXTURE` 指向 *How much development aid is spent on climate change?* 的网页快照。没有相应样本时会跳过该组回放。

Java 客户端可用 JDK 17 独立复测。以下命令只运行离线测试，手动在第二条命令末尾追加 `--live` 才会请求六个在线目录、两篇 NASA 文章和其他来源各一篇文章。

```sh
javac -encoding UTF-8 -d build/client-test app/src/main/java/cn/jiandu/reader/NasaClient.java tests/NasaClientTest.java
java -cp build/client-test cn.jiandu.reader.NasaClientTest
```

## 内容与第三方许可

三篇精选文章及练习、五篇笺读双语短文均为原创练习材料。外刊来自 NASA、Our World in Data、MIT News、JSTOR Daily 及美国国会图书馆的文化和教学博客，使用时请保留出处并遵循源站的使用条款。设备英中翻译使用 Google ML Kit Translation 17.0.3。离线词库基于 ECDICT，经 npm 包 `ecdict` 0.0.4 取材并筛选。

| 组件 | 许可 | 源码中的许可文件 |
| --- | --- | --- |
| ECDICT 与 npm 数据包 | MIT | `web/lex/LICENSE-ECDICT.txt`、`web/lex/LICENSE-npm.txt` |
| fflate 0.8.2 | MIT | `web/vendor/LICENSE-fflate.txt` |
| PDF.js 4.10.38 | Apache 2.0 | `web/vendor/LICENSE-pdfjs-dist.txt` |
