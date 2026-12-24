# 自托管字体

这些文件是预先生成的。`npm run build`、`npm run build:worker` 和 CI 都不会重新生成字体。

生成命令（需要 `fonttools` 和 `brotli`，源字体 zip 不进仓库）：

```bash
python3 -m venv .venv-fonts
.venv-fonts/bin/pip install fonttools brotli
.venv-fonts/bin/python scripts/build-fonts.py --src /path/to/zips
```

`--src` 目录里放下面三个官方压缩包：

| 文件 | 来源 | 许可证 |
| --- | --- | --- |
| `MapleMono-TTF.zip`（v7.9） | https://github.com/subframe7536/maple-font/releases/download/v7.9/MapleMono-TTF.zip | SIL OFL 1.1，见 `OFL-MapleMono.txt` |
| `18_NotoSansSC.zip`（Sans 2.004） | https://github.com/notofonts/noto-cjk/releases/download/Sans2.004/18_NotoSansSC.zip | SIL OFL 1.1，见 `OFL-NotoSansSC.txt` |
| `14_NotoSerifSC.zip`（Serif 2.003） | https://github.com/notofonts/noto-cjk/releases/download/Serif2.003/14_NotoSerifSC.zip | SIL OFL 1.1，见 `OFL-NotoSerifSC.txt` |

字表 `scripts/font-data/common-han.txt` 是维基百科语料字频的前 3500 个汉字（来源仓库 `techkang/chinese_character_frequence`）。脚本按每 100 字切成 `unicode-range` 的 woff2。浏览器只下载页面里实际出现的切片。不在切片里的字回退到系统字体。

Maple Mono 只保留拉丁字母、数字和常用符号，不含汉字。Noto 的 CSS 家族名是 `LB Sans` 和 `LB Serif`，避免把子集当成完整的 Noto 字体。后台显示的名称仍是 Maple Mono、Noto Sans、Noto Serif。Noto 是 Google 的商标。

只在高级模式、字体开关打开、并且没有选「系统默认」时，前台才会引用对应的 CSS。系统默认不加载任何字体文件。

体积以 `manifest.json` 为准。当前一次生成的结果：152 个 woff2，合计约 4.30 MB；三个 CSS 合计约 145 KB。一次只加载当前家族的 CSS（Maple 约 5 KB，Noto Sans 或 Noto Serif 约 70 KB）。
