# 期刊 EPUB 拆分为单篇 EPUB

`tools/split_ebook.py` 只使用 Python 标准库，读取 `hehonghui/awesome-english-ebooks` 下载的整期 EPUB，为每篇文章生成一个可独立打开、可离线阅读的 EPUB 3 文件。原 EPUB 只读，不会被修改或删除。

## 触发方式与时间条件

- **手动触发（默认，未创建计划任务）**：在整期 EPUB 下载完成后运行脚本。没有付费、登录、API 或定时依赖。
- 若希望自动运行，可用系统计划任务自行调用，例如 Windows 任务计划程序每天检查下载目录并运行 `--dir <下载目录> --out-root <输出目录>`；脚本本身不做轮询、不联网。

## 运行命令

```bash
# 拆分单个文件
python tools/split_ebook.py "D:\path\to\TheEconomist.2026.12.19.epub" --out-root "D:\path\to\split_out"

# 拆分一个目录里的所有整期 EPUB（非递归）
python tools/split_ebook.py --dir "D:\path\to\downloads" --out-root "D:\path\to\split_out"

# 输出目录已存在内容需覆盖时追加 --force
python tools/split_ebook.py --dir "D:\path\to\downloads" --out-root "D:\path\to\split_out" --force
```

输出目录示例（`D:\waikan\.dsh\ebook-split\out\wired_2026.12.02_split\`）：

```
01_2026-12-02_Goodbye, World The End of Programmers.epub
02_2026-12-02_Rogue Agents Hacked His Company. Why Is Clément Delangue So Optimistic About AI.epub
...
_meta\manifest.tsv      # 逐篇清单：序号、日期、标题、栏目、来源 href、输出名、字数、图片数、资源数、大小、sha256
_meta\manifest.json
_meta\report.txt
```

命名规则：`NN_YYYY-MM-DD_<清理后的文章标题>.epub`，同名自动追加 `_2` 等后缀；期号/日期从文件名或书名推断，标题取 NCX/文章标题。

## 手机端使用与传输

- 建议手机上建立专门目录，例如内部存储的 `Documents/Ebooks/MagazineArticles/`（或阅读器自己的导入目录）。
- 传输方式任选：USB 数据线复制、微信/QQ「文件传输助手」发送后在手机端另存、局域网共享/SMB、或 Syncthing 等同步工具。单篇文件一般几十 KB 到数 MB，无网络也可阅读。
- 阅读器建议用支持 EPUB 3 的本地阅读器（如静读天下 Moon+ Reader、掌阅 iReader、KOReader、Apple Books），导入后按文件名排序即可按原刊顺序阅读；文章内嵌图片与样式，外部链接仍可点击但离线时不会打开。

## 校验方式与结果

脚本对每篇输出做逐篇正文一致性与资源引用校验（`verification: PASS`）：正文文本与源文章清理导航后逐字一致，所有本地图片/CSS/字体均已打包且引用可解析。另用 EPUBCheck 5.4.0 对四期样刊全部 174 个输出做了结构校验，结果为 **174/174 全部 0 fatals / 0 errors / 0 warnings**；另独立抽查 12 个单篇的 ZIP 完整性、mimetype、标题与本地资源引用，全部通过。

为通过 EPUB 3 规范与离线阅读，生成时会：修复抓取 HTML 中不合法的标签嵌套（含内联元素包块元素、SVG 内标签闭合）并在 OPF 中为内嵌 SVG 声明 `properties="svg"`；移除原页面中的 calibre 上下篇导航条、指向本期其它页面的本地链接（及因此失去 `href` 的 `<a>` 标签）、`li` 的 `value` 属性、以及 `srcset`/`data-src` 和仅含远程变体的 `<source>` 标签（文章正文、标题、本地内嵌图片与远程超链接均保留）。

## 已验证样刊（2026-12-23）

| 样刊 | 单篇数 | 跳过非文章页 | 正文/资源校验 |
| --- | ---: | ---: | --- |
| TheEconomist.2026.12.19.epub | 82 | 22 | PASS |
| new_yorker.2026.12.21.epub | 21 | 13 | PASS |
| Atlantic_2026.09.02.epub | 15 | 7 | PASS |
| wired_2026.12.02.epub | 56 | 5 | PASS |

注意：不同刊物的 HTML 结构差异较大，遇到新刊物先用上述校验确认 `verification: PASS`；若某个新结构未能识别文章，需要针对该刊调整 `classify()` 规则。

## 与应用内「单篇阅读」的关系

本脚本只是本地预处理参考工具，不随 APK 运行，输出独立的单篇 EPUB 文件。应用内的「拆分为单篇阅读」（`web/splitter.js`）是另一套本机实现：对已保存的合订本重新联网下载 EPUB 后在浏览器中按书脊顺序拆分，把正文、样式与被引用图片存入本机 IndexedDB，不生成单独文件；同样清理脚本、事件属性、表单与远程资源，保留安全白名单内的链接与篇内锚点，图片仅以 `blob:` 载入。应用内拆分的体积上限为整本解压 64 MB、条目 800、CSS 2 MB，超限会给出中文提示；正文与图片会额外占用本机存储，移除合订本时一并清除，重新拆分以一次事务替换旧结果。桌面端需要独立文件或 EPUBCheck 校验时使用本脚本；手机上直接阅读已收录合订本时使用应用内功能即可。
