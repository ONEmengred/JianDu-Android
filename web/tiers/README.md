# 分级词表数据（web/tiers/）

本目录是 `web/difficulty.js` 使用的四级词汇分片与学术词标记，由 `tools/build_tiers.py` 生成。

## 文件与格式

- `a.js` … `z.js`：按词条首字母拆分的 26 个分片，每个文件形如
  `(window.TIERS=window.TIERS||{}).a={"words":{...},"forms":{...}};`
  - `words`：词条（lemma）→ `[tier, rank, academic]`
    - `tier`：1 = 中考/高考/四级（`zk`/`gk`/`cet4`），2 = 六级（`cet6`），3 = 考研（`ky`），4 = 纲外
    - `rank`：ECDICT 词频排名（`frq`/`bnc` 中取可用值），未知为 `0`
    - `academic`：是否属于 NAWL 学术词（`1`/`0`）
  - `forms`：屈折/派生词形 → 词条（来自 ECDICT 的 `exchange` 列）
- `info.js`：`meta` 元信息，当前为
  `headwords: 17436`、`forms: 20674`、`tiers: {1: 5354, 2: 1755, 3: 306, 4: 10021}`、
  `academicHeadwords: 1058`、`maxFrequencyRank: 15000`。

## 数据来源与许可

### ECDICT

- 项目：ECDICT（开源英汉词典数据库），<https://github.com/skywind3000/ECDICT>
- 许可：MIT License，Copyright (c) 2025 Linwei（许可全文见 `web/lex/LICENSE-ECDICT.txt`，本目录数据沿用该许可）。
- 使用字段：`tag`（`zk`/`gk`/`cet4`/`cet6`/`ky` 映射为 1–3 级，其余为 4 级纲外）、`frq`/`bnc`（词频排名）、`exchange`（词形变化）。
- 只提取考试标签、词频排名、词形映射等事实性数据，不包含释义文本。

### NAWL（New Academic Word List）

- 词表：NAWL 1.20（Browne, Culligan, & Phillips, 2013），<https://www.newgeneralservicelist.com/new-academic-word-list>
- 许可：Creative Commons Attribution-ShareAlike 4.0 International（CC BY-SA 4.0），
  <https://creativecommons.org/licenses/by-sa/4.0/>
- 使用字段：学术词头及其屈折词形（`NAWL_12_lemmatized_for_research.csv`）。
- 本目录中由 NAWL 派生的学术词标记（`academic` 字段）属于演绎作品，按 CC BY-SA 4.0 相同方式共享；再分发时请保留本署名与许可链接。

## 生成方式

两个上游源文件放在本地（`.dsh/` 已被 `.gitignore` 忽略，不随仓库提交）：

- `.dsh/ecdict.tgz`：ECDICT 发行包（内含 `package/assets/ecdict.csv`）
- `.dsh/nawl/NAWL_12_lemmatized_for_research.csv`：NAWL 屈折词形表

然后运行：

```sh
python tools/build_tiers.py [path/to/ecdict.tgz] [path/to/nawl-dir]
```

脚本会重新生成 `web/tiers/a.js` … `z.js` 与 `info.js`。提交仓库时只提交生成后的分片，不提交上游原始文件。
