# 笺读 0.1.0 · 考研英语精读

笺读是一款中文界面的 Android 手机和平板阅读器。书架内置 3 篇原创英文文章和 6 道带中文解析的阅读理解题。读文章、查词和复习都可以离线完成。

[下载 Android 试用版](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.1.0/JianDu-0.1.0-debug.apk) · [高清界面预览](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.1.0/JianDu-0.1.0-preview.png) · [v0.1.0 发布说明和源码](https://github.com/ONEmengred/JianDu-Android/releases/tag/v0.1.0)

## 安装试用版

**这是使用调试签名的预发布版，尚未在 Android 真机或模拟器上安装验证。** 需要 Android 8.0（API 26）或更高版本。建议将 Android 系统 WebView 更新至设备可用的最新版本。

1. 把 `JianDu-0.1.0-debug.apk` 传到设备。安装前可按下文的 SHA-256 核对文件。如摘要不一致，请停止安装并重新获取文件。
2. 用文件管理器打开 APK，按系统提示确认安装。如果系统要求允许该来源安装应用，仅在信任文件来源时临时允许，用完可关闭。若设备策略限制安装，请遵循设备规定。
3. 点「笺读」图标。首次可以断网试读内置文章，再导入一份小型 TXT。

**卸载或清除应用数据会丢失本机记录。** 请保留原始文档，重要笔记另行留存。遇到签名冲突时，请先确认已保留所需资料，避免直接卸载。

## 用一分钟试读第一段

1. 在书架找到 **A River Needs Room**，点「开始阅读」。
2. 在第一段找到 *Engineers straightened bends, lined banks with concrete…*，点虚线下的 **banks**。词卡显示原形 **bank**、词性「名词」和词典义「银行、堤、岸」。句中说工程师用混凝土砌护河道两侧，因此精选注释给出「河岸」。
3. 点「加入生词本」留待复习。用词卡下方的书签图标收藏原句，或点铅笔图标写笔记。关闭词卡就能回到原文。
4. 读完点右下角「练习」，选择答案后查看中文解析。下次从「接着读」或「历史」恢复进度。

「精选注释」针对文章中的具体用法预先编写。其他词根据本地搭配、词形和词性规则给出推测或常用词典义，可能误判。导入及联网文章没有逐词人工注释，也不会自动生成练习。内置词库有 58,226 个词头和 32,411 条词形映射，多义词、专名和专业术语可能释义不准或未收录，请结合上下文核对。

## 按自己的习惯读

| 想做什么 | 在哪里操作 |
| --- | --- |
| 翻页或滚动 | 阅读页右上角「Aa」→「翻页方式」→「左右翻页」。左右滑动或点底部箭头即可翻页。想连续阅读就选「上下滚动」。 |
| 放大文字、调整行距 | 在「Aa」里用 A− 和 A+ 调节字号，范围为 15 至 34。行距有紧凑、标准和宽松三档。 |
| 换背景 | 在「Aa」的「纸张」中选择暖白、羊皮纸或夜间。 |
| 记住阅读位置 | 阅读时自动记录进度。点顶部书签图标可另存位置，之后从「书签」回到原文。字号和屏幕宽度变化时，页数也会变化。 |
| 查找和复习 | 书架可搜索或按精选、导入、更新筛选。手机底部和平板宽屏左侧都有「历史」「书签」「生词本」。 |

## 导入自己的资料

点书架右上角「＋ 导入」→「从设备选择文件」，在 Android 系统文件选择器中选一份文档。成功后，可在文章库的「导入」分类中找到正文。

| 格式 | 适用内容与限制 |
| --- | --- |
| DOCX | 提取 Word 正文。旧版 DOC 请先另存为 DOCX。 |
| PPTX | 按幻灯片提取文字，最多 400 页。旧版 PPT 请先另存为 PPTX。 |
| PDF | 最多 400 页，适合能选中文字的文件。**纯扫描件或图片型 PDF 需先自行做 OCR 文字识别**，再导入可搜索的 PDF 或导出的 TXT。 |
| TXT | 推荐 UTF-8，也可读取常见 GBK 文本。出现乱码时，先转成 UTF-8 再导入。 |

每份文件不超过 **20 MB**，提取后的正文不超过 **65 万字符**。超限请分篇导入。应用按阅读字号重排文字，不保留图片、动画和原页面布局。多栏 PDF、复杂表格或特殊字体可能出现错行、缺字，可先转成纯文本。大文件的解析速度受设备内存影响。

## 更新文章和保留记录

在书架点「＋ 导入」左边的循环箭头，再点「获取最新文章」。应用从 [NASA 官方 RSS](https://www.nasa.gov/feed/) 获取英文内容，每次最多 8 篇，自动跳过重复项目。内容长度和更新频率取决于订阅源。已保存的内容可离线阅读，源站无法访问时可稍后再试。

应用声明 `INTERNET` 权限，通过系统选择器读取你选中的文档，在本机解析。更新时会向 NASA 发起网络请求，不上传导入的文档或学习笔记。正文和学习记录使用 IndexedDB 和 localStorage 保存在应用本地，没有云端同步或备份。

## 核验安装包

应用 ID 为 `cn.jiandu.reader`，版本为 `0.1.0`，版本号为 `1`，目标 API 为 `35`。交付 APK 大小为 2,800,329 字节，SHA-256 为

```text
8e524dc58dd3ae624c8b7db93217584721a574963f995be71e4bbce9ae586029
```

在 APK 所在目录用 Windows PowerShell 运行以下命令，核对摘要时忽略字母大小写。

```powershell
Get-FileHash -Algorithm SHA256 .\JianDu-0.1.0-debug.apk
```

## 从源码构建

克隆本仓库并切换到 `v0.1.0` 标签，或解压 [完整源码 ZIP](https://github.com/ONEmengred/JianDu-Android/releases/download/v0.1.0/JianDu-0.1.0-source.zip)。进入包含 `settings.gradle` 的项目根目录。源码包含 Android 工程、网页界面、词典分片、解析库、测试样本和第三方许可。构建 APK 所需的网页资源已打包，无需运行 Node.js 或重新生成词典。

1. 准备 JDK 17、Gradle 8.9、Android SDK Platform 35 和 Build Tools 35.0.0。项目使用 Android Gradle Plugin 8.7.2，未附 Gradle Wrapper。
2. 设置 `JAVA_HOME` 和 `ANDROID_HOME` 分别指向 JDK 和 Android SDK，将 Gradle 的 `bin` 目录加入 `PATH`。首次构建通常需要联网获取依赖，已有完整缓存时可加 `--offline`。
3. 在项目根目录运行构建命令。

```sh
gradle --no-daemon :app:assembleDebug
```

构建产物为 `app/build/outputs/apk/debug/app-debug.apk`。将 Android SDK 的 `build-tools/35.0.0` 加入 `PATH` 后，可运行签名检查。

```sh
apksigner verify --verbose app/build/outputs/apk/debug/app-debug.apk
```

压缩包不含签名密钥。其他机器会使用各自的调试密钥，生成的摘要可能与交付包不同，签名不同时也无法直接覆盖安装。

## 已做的验证与复测方法

| 范围 | 结果与边界 |
| --- | --- |
| Android 构建与静态检查 | 调试构建和 APK v2 签名验证通过。已检查包名、版本、权限、ZIP 完整性和 26 个词典分片，并逐一比对 44 个网页资源与源文件。 |
| 阅读交互 | Chrome 模拟了 390×844、844×390、320×640 和 1100×810 四种视口。点词、中文词性、字号、翻页、书签、重载续读、笔记、生词复习、答题和搜索测试通过。 |
| 文档与联网 | TXT、GBK、DOCX、PPTX、两页文字 PDF、扫描件提示、导入后重新加载及去重测试通过。用 NASA 订阅样本解析了 8 条内容，并测试了订阅响应回放与断网处理。 |
| 尚待实机确认 | 预览来自 Chrome 模拟视口。Android 系统文件选择器、不同版本 WebView、真机手势和设备上的实时网络访问仍需实测。 |

如需复测网页功能，另装 Node.js（验证环境为 24）、pnpm 和 Chrome。若 Chrome 未安装在 Windows 的默认位置，将环境变量 `CHROME` 设为浏览器可执行文件的完整路径。在解压后的项目根目录依次运行以下命令。

```sh
pnpm install --frozen-lockfile
node tests/imports.cjs
node tests/reader.cjs
```

第一个测试脚本会重新生成测试用 PDF。第二个脚本会把界面截图写入 `previews/`。没有外部 RSS 样本时，导入脚本跳过真实订阅样本检查，阅读脚本使用内置模拟响应。如需复测真实样本，可将 `FEED_FIXTURE` 指向本机保存的 NASA RSS XML 文件。

## 内容与第三方许可

三篇内置文章及练习为原创练习材料。更新内容来自 NASA，使用时请保留出处并遵循源站的使用条款。离线词库基于 ECDICT，经 npm 包 `ecdict` 0.0.4 取材并筛选。

| 组件 | 许可 | 源码中的许可文件 |
| --- | --- | --- |
| ECDICT 与 npm 数据包 | MIT | `web/lex/LICENSE-ECDICT.txt`、`web/lex/LICENSE-npm.txt` |
| fflate 0.8.2 | MIT | `web/vendor/LICENSE-fflate.txt` |
| PDF.js 4.10.38 | Apache 2.0 | `web/vendor/LICENSE-pdfjs-dist.txt` |
