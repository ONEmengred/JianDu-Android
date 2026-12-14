# 笺读 · Android 外刊英语精读

**发现文章 → 自主选文 → 下载全文 → 离线精读**

笺读是一款面向英语学习者的中文阅读器，适用于 Android 手机和平板。出门前，先在 Wi-Fi 下挑几篇感兴趣的 NASA 科普文章。通勤时打开书架，断网也能逐段读原文、点词查义、收藏例句、写笔记。下次打开时，从上次读到的地方继续。

[下载 0.2.0 调试版 APK](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.2.0/JianDu-0.2.0-debug.apk) · [版本说明](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.2.0) · [安装与升级](#安装与升级) · [下载源码包](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.2.0/JianDu-0.2.0-source.zip) · [从源码构建](#从源码构建)

| 你想读什么 | 从这里开始 |
| --- | --- |
| 最近发布的英文科普 | 在「发现」里搜索 NASA 文章标题和摘要，自己决定下载哪几篇。 |
| 自己的讲义或阅读材料 | 从书架导入 TXT、DOCX、PPTX 或文字型 PDF，按习惯调整字号、行距和翻页方式。 |
| 一篇带讲解的短文 | 无需联网，打开「精选」中的 3 篇原创文章，结合语境注释和 6 道带中文解析的练习题自测。 |

## 界面预览

在「书架」打开已保存的文章，或在「发现文章」里预览摘要、下载全文。点击截图可查看大图。

<p align="center">
  <a href="docs/screenshots/bookshelf.png"><img src="docs/screenshots/bookshelf.png" width="42%" alt="书架，显示今日精读 A River Needs Room 和按来源分类的文章库"></a>
  &emsp;
  <a href="docs/screenshots/discover.png"><img src="docs/screenshots/discover.png" width="42%" alt="发现文章，可搜索 NASA 目录、预览摘要和下载全文"></a>
</p>

<details>
<summary>查看平板书架与精读功能（Android 0.1.0 试用版的 Chrome 模拟预览）</summary>

以下是旧版在 Chrome 模拟视口中的画面，部分入口与当前版本不同。

<p align="center">
  <strong>平板书架</strong><br>
  <a href="docs/screenshots/v0.1.0/tablet.png"><img src="docs/screenshots/v0.1.0/tablet.png" width="600" alt="平板横屏书架，左侧是导航栏，右侧是今日精读和双栏文章库"></a>
</p>

<p align="center">
  <strong>阅读原文与点词查义</strong><br>
  <a href="docs/screenshots/v0.1.0/reader.png"><img src="docs/screenshots/v0.1.0/reader.png" width="276" alt="阅读 A River Needs Room 的第一段英文原文"></a>
  &emsp;
  <a href="docs/screenshots/v0.1.0/dictionary.png"><img src="docs/screenshots/v0.1.0/dictionary.png" width="276" alt="点选 banks，查看语境义“河岸”、词典释义和例句"></a>
</p>

<p align="center">
  <strong>练习与解析、夜间翻页</strong><br>
  <a href="docs/screenshots/v0.1.0/quiz.png"><img src="docs/screenshots/v0.1.0/quiz.png" width="276" alt="阅读理解练习，答题后显示正确选项和中文解析"></a>
  &emsp;
  <a href="docs/screenshots/v0.1.0/night.png"><img src="docs/screenshots/v0.1.0/night.png" width="276" alt="夜间模式下的英文正文、翻页按钮和阅读进度"></a>
</p>

</details>

## 把一篇 NASA 文章带到地铁上

1. **发现文章**　打开「发现」，首次点「获取文章目录」，以后点「刷新目录」。应用从 [NASA 官方 RSS](https://www.nasa.gov/feed/) 获取最近最多 40 条标题、摘要、日期和链接。刷新失败时，上一次的目录仍可用。
2. **自主选文**　试着搜索 `Moon` 或 `Mars`，点「预览」看摘要和原文地址。搜索只查当前目录，打开「发现」、搜索和预览都不会请求文章网页。
3. **下载全文**　点某篇文章的「下载全文」，也可以点「多选」，勾选后点「下载所选」。应用依次访问所选文章的网页，提取并保存正文。已知的相同链接会去重。某一篇失败不影响其余文章，可单独「重试」或「移除」。中断后重新打开应用，需手动重试。
4. **离线精读**　看到「已下载 · 阅读」后就可以断网了。到「书架」→「下载」打开文章，点英文单词看中文词义，给例句加书签，把生词留到「生词本」复习。

> **出发前看一眼书架。** 「发现」里能看到摘要，表示目录已缓存。要离线读正文，请确认文章已出现在「书架」的「下载」分类里。

### 已经有文章链接了？

在「发现」右上角点「粘贴链接」→「确认链接」，或从 Android 浏览器把链接分享给笺读。核对地址后点「下载全文到书架」，应用才会请求文章页。点「用浏览器打开原文」则由外部浏览器访问。

### 离线保存了什么？

目前在线选文仅支持 `https://www.nasa.gov/` 和 `https://science.nasa.gov/` 下可识别的公开文章。「下载全文」会从文章页提取段落、小标题和列表文字，按阅读设置重新排版。图片、视频和原网页布局不会保存，需要这些内容时请联网查看原文。

网页结构变化可能导致提取不全。内容太短、响应截断、响应超过 4 MiB 或正文超过 65 万字符时，下载可能失败。遇到缺段或下载失败，请打开原文核对。

## 安装与升级

**需要 Android 8.0（API 26）及以上版本。** 本次提供的是调试签名 APK，供试用。尚未在 Android 真机或模拟器上验证安装和升级。建议将系统 WebView 更新至设备可用的最新版本。

### 首次安装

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
3. 点「加入生词本」留待复习。用词卡下方的书签图标收藏原句，或点铅笔图标写笔记。关闭词卡就能回到原文。
4. 读完点右下角「练习」，选择答案后查看中文解析。下次从「接着读」或「历史」恢复进度。

「精选注释」针对文章中的具体用法预先编写。其他词根据本地搭配、词形和词性规则给出推测或常用词典义，可能误判。导入及下载的文章没有逐词人工注释，也不会自动生成练习。内置词库有 58,226 个词头和 32,411 条词形映射，多义词、专名和专业术语可能释义不准或未收录，请结合上下文核对。

## 按自己的习惯读

| 想做什么 | 在哪里操作 |
| --- | --- |
| 翻页或滚动 | 阅读页右上角「Aa」→「翻页方式」→「左右翻页」。左右滑动或点底部箭头即可翻页。想连续阅读就选「上下滚动」。 |
| 放大文字、调整行距 | 在「Aa」里用 A− 和 A+ 调节字号，范围为 15 至 34。行距有紧凑、标准和宽松三档。 |
| 换背景 | 在「Aa」的「纸张」中选择暖白、羊皮纸或夜间。 |
| 记住阅读位置 | 阅读时自动记录进度。点顶部书签图标可另存位置，之后从「书签」回到原文。字号和屏幕宽度变化时，页数也会变化。 |
| 查找和复习 | 书架可搜索标题、主题和正文，或按精选、导入、下载筛选。手机底部和平板宽屏左侧都有「历史」「书签」「生词本」。 |

## 导入自己的资料

点书架右上角「＋ 导入」→「从设备选择文件」，在 Android 系统文件选择器中选一份文档。成功后，可在文章库的「导入」分类中找到正文。

| 格式 | 适用内容与限制 |
| --- | --- |
| DOCX | 提取 Word 正文。旧版 DOC 请先另存为 DOCX。 |
| PPTX | 按幻灯片提取文字，最多 400 页。旧版 PPT 请先另存为 PPTX。 |
| PDF | 最多 400 页，适合能选中文字的文件。**纯扫描件或图片型 PDF 需先自行做 OCR 文字识别**，再导入可搜索的 PDF 或导出的 TXT。 |
| TXT | 推荐 UTF-8，也可读取常见 GBK 文本。出现乱码时，先转成 UTF-8 再导入。 |

每份文件不超过 **20 MB**，提取后的正文不超过 **65 万字符**。超限请分篇导入。应用按阅读字号重排文字，不保留图片、动画和原页面布局。多栏 PDF、复杂表格或特殊字体可能出现错行、缺字，可先转成纯文本。大文件的解析速度受设备内存影响。

## 联网与本机数据

APK 只声明 `android.permission.INTERNET` 权限。应用在你刷新目录、下载、补全正文或重试时向 NASA 发出 HTTPS 请求。源站会收到相应的请求地址、网络地址及客户端信息。通过系统选择器导入的文档在本机解析，应用不会上传文档、生词和学习笔记。目录缓存、待重试文章信息、已保存正文和学习记录使用 IndexedDB 与 localStorage 存在应用本地，没有云端同步。移除书架文章会一并清除该文的阅读进度和书签，生词仍保留。

## 核验下载文件

应用 ID 为 `cn.jiandu.reader`，版本为 `0.2.0`，`versionCode` 为 `2`，目标 API 为 `35`。下列 SHA-256 对应发布页上这两个同名附件。

```text
549ab0fc2461daea2ff1d4ac66536fe12548191716f04f80c54ae8e27675b168  JianDu-0.2.0-debug.apk
4a904326162d3ad801f2be1d7769f2151c19f2027f838d6c13e8664767f37efd  JianDu-0.2.0-source.zip
```

在下载目录用 Windows PowerShell 运行对应命令，比较结果时忽略字母大小写。

```powershell
Get-FileHash -Algorithm SHA256 .\JianDu-0.2.0-debug.apk
Get-FileHash -Algorithm SHA256 .\JianDu-0.2.0-source.zip
```

## 从源码构建

可以下载 [0.2.0 源码包](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.2.0/JianDu-0.2.0-source.zip)，解压后进入包含 `settings.gradle` 的 `JianDu` 目录。也可以直接检出 [v0.2.0 标签](https://github.com/ONEmengred/JianDu-Android/tree/v0.2.0)。

```sh
git clone --branch v0.2.0 --single-branch https://github.com/ONEmengred/JianDu-Android.git
cd JianDu-Android
```

两种方式获取的应用源码、资源和测试一致。附件保留了打包时的说明，最新安装与升级指南见[标签下的 README](https://github.com/ONEmengred/JianDu-Android/blob/v0.2.0/README.md)。工程含 Android 客户端、网页界面、词典分片、解析库、测试代码、六份导入样本和第三方许可。构建 APK 无需运行 Node.js 或重新生成词典。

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

源码包不含签名密钥。其他机器会使用各自的调试密钥，生成的文件摘要可能与发布附件不同，签名不同时也无法直接覆盖安装。要按固定清单打包当前源码，可用 Python 3.10 或更新版本运行 `python tools/package-source-020.py dist/JianDu-0.2.0-source.zip`。目标已存在时会停止，以免覆盖旧文件。

## 已做的验证与复测方法

| 范围 | 结果与边界 |
| --- | --- |
| Android 构建与静态检查 | 调试构建和 APK v2 签名验证通过。已检查包名、版本、权限、ZIP 完整性，并逐一比对 46 个网页资源与源文件，含 26 个词典分片。 |
| 阅读交互 | Chrome 模拟了 390×844、844×390、320×640 和 1100×810 四种视口。点词、中文词性、字号、翻页、立即返回、重载续读、书签、笔记、生词复习、答题和搜索测试通过。 |
| 文档导入 | TXT、GBK、DOCX、PPTX、文字 PDF、扫描件提示、重新加载和移除测试通过。 |
| 发现与离线阅读 | 浏览器模拟目录和文章响应，验证手动刷新、搜索预览、单篇与多选、失败重试、链接确认、去重、中断恢复与旧文补全。另用已保存的 NASA 响应回放出 10 条目录和两篇正文，断网重载后逐段比对到末句。 |
| Java 网络客户端 | JDK 17 下验证了地址、响应类型、大小与超时限制，并单独实测了 NASA 订阅源和两篇文章的 HTTPS 请求。 |
| 尚待设备确认 | 系统分享、文件选择器、实际 WebView、设备联网、覆盖安装和触摸手势需要在 Android 设备上验证。 |

复测网页功能需另装 Node.js、pnpm 和 Chrome，本次使用 Node.js 24 和 pnpm 11.28.5。若 Chrome 未安装在 Windows 的默认位置，将环境变量 `CHROME` 设为浏览器可执行文件的完整路径。在解压后的项目根目录运行

```sh
pnpm install --frozen-lockfile
pnpm test
```

这会依次执行 `tests/imports.cjs`、`tests/reader.cjs` 和 `tests/discovery.cjs`。截图保存在 `previews/`。常规测试使用本地模拟数据，无需访问 NASA。源码包不含 NASA 的实录响应。可选回放需要同时设置 `FEED_FIXTURE`、`NASA_MOTION_FIXTURE` 和 `NASA_SCIENCE_FIXTURE`，分别指向含下述两篇文章的 RSS 快照、*Basic Object Motion* 网页和 *Geminid Meteors over MAGIC Telescopes* 网页。未提供样本时自动跳过这部分。

Java 客户端可用 JDK 17 独立复测。以下命令只运行离线测试，手动在第二条命令末尾追加 `--live` 才会向 NASA 发起三次请求。

```sh
javac -encoding UTF-8 -d build/client-test app/src/main/java/cn/jiandu/reader/NasaClient.java tests/NasaClientTest.java
java -cp build/client-test cn.jiandu.reader.NasaClientTest
```

## 内容与第三方许可

三篇内置文章及练习为原创练习材料。目录和下载内容来自 NASA，使用时请保留出处并遵循源站的使用条款。离线词库基于 ECDICT，经 npm 包 `ecdict` 0.0.4 取材并筛选。

| 组件 | 许可 | 源码中的许可文件 |
| --- | --- | --- |
| ECDICT 与 npm 数据包 | MIT | `web/lex/LICENSE-ECDICT.txt`、`web/lex/LICENSE-npm.txt` |
| fflate 0.8.2 | MIT | `web/vendor/LICENSE-fflate.txt` |
| PDF.js 4.10.38 | Apache 2.0 | `web/vendor/LICENSE-pdfjs-dist.txt` |
