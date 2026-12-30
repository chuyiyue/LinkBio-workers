# Themes — 可扩展视觉包

> **主题 = 仓库内标准目录 + 构建期打进 registry/CSS；默认主题由 `DEFAULT_THEME` 变量决定；运行时用 KV `settings.theme` 切换 `data-theme-id`；深浅色仍由 `data-theme` 正交控制。**

Workers **没有**可读仓库文件系统。所有主题必须在 **build 时** 打进 bundle（`npm run build:themes`）。

---

## 主题差异矩阵（一主题一灵魂）

维护时对照此表：新增主题必须填补空白，禁止与现有行在「颜色 × 表面 × 链接形态」上撞车。

| id | 灵魂 | 主色 | 圆角语言 | 阴影 / 边框 | 表面处理 | 字体 | 链接形态 |
|----|------|------|----------|-------------|----------|------|----------|
| **aurora** | 北方夜空 / 极光 | 冷青–靛紫 | 中等 0.9–1rem | 梦幻软阴影 | **径向极光渐变** | Inter | 中等圆角实色按钮 |
| **minimal** | 几乎没设计 | 单色深灰 | **近直角** 4–6px | **无阴影、无边框** | 纯平 | 系统轻字重 | 极薄下划线感 / 极淡底 |
| **md3** | Material 3 | 紫 seed #6750A4 | 12 / 16 / 24 | MD Level 1–2 | Tonal 表面 | **Roboto** | Filled/tonal 圆角按钮 |
| **nodeseek** | 技术论坛 | 青绿 #0B6E99 | 12px | 1px 细边 + 轻 elev | **网格底 + 实心卡** | 中文系统栈 | **帖子行** + 左侧 accent bar |
| **qtcool** | Neo-brutal | #007AFF + 黄橙 | 圆润 1.15–1.5rem | **硬偏移 5–8px 无模糊** | 奶油网格 + 色块 | 圆体 | 厚描边贴纸按钮 |
| **xandroid** | X Android 时间线 | **#1D9BF0 仅强调** | 卡 **~14px** / 链 **0** | **无阴影** | 纯白/纯黑 | Chirp | 时间线 hairline 列表行 |
| **tiktok** | TikTok 主页 | 青 #25F4EE / 红 #FE2C55 | 胶囊 9999px | 无阴影，青红错位 | 黑底（日间浅底可读） | 系统无衬线 | 黑胶囊链接 |

### 重叠组拆分约定

| 易混组 | 如何拉开 |
|--------|----------|
| nodeseek ↔ xandroid | nodeseek = 网格 + 卡片行 + 左侧色条；xandroid = 无网格 + 0 圆角时间线 |

### 新增主题原则

1. 只强化 **1–2 个** 最强特征，其余做减法  
2. 填补矩阵空白（如赛博、终端、真正动态色等）  
3. 只改 `theme.json` + `tokens.css`，组件级可覆盖 `.theme-*`，**禁止**改 `_default.css` 布局结构  
4. **勿覆盖** `--space-toolbar-clear` 等安全间距  

---

## 目录约定

```text
src/themes/
  _types.ts           # ThemeManifest schema（唯一标准）
  _registry.ts        # 构建生成 — 勿手改
  _bundle.css         # 构建生成 — 勿手改
  _default.css        # 布局/组件结构（与皮肤无关）
  aurora/             # 内置兜底（极光），必须存在
  minimal/ md3/ nodeseek/
  qtcool/ xandroid/ tiktok/
```

**一个主题 = 一个目录 = `theme.json` + `tokens.css`。**  
禁止：主题目录里写业务逻辑 / 路由；禁止 JSON 里塞大段 CSS；禁止运行时远程拉主题。

---

## 新增主题（4 步）

1. **复制** 相近主题目录 → `my-theme/`（文件夹名 = kebab-case id）  
2. **改** `theme.json`：`id`（必须等于文件夹名）、`name`、`nameZh`、`description`  
3. **改** `tokens.css`：token + 必要的 `.theme-*` 覆盖  
4. **构建**：`npm run build:themes`（`dev` / `build` / `typecheck` 会自动跑）  

无需改 `app/page.tsx`、路由或核心业务。后台下拉会自动出现新主题。

---

## `theme.json` 字段

| 字段 | 要求 |
|------|------|
| `id` | 与文件夹名一致，kebab-case |
| `name` / `nameZh` | 后台展示（要有辨识度） |
| `description` | 英文短描述（一句话 DNA） |
| `version` | schema 版本，从 `1` 起 |
| `tokensFile` | 默认 `"tokens.css"` |
| `features` | 可选：`blur`、`gradientBg`、`customFonts` 等 |

类型定义见 `_types.ts` 的 `ThemeManifest`。

---

## `tokens.css` 约定

与 **深浅色正交**：

| HTML 属性 | 含义 |
|-----------|------|
| `data-theme` | `system` \| `light` \| `dark`（亮度） |
| `data-theme-id` | 皮肤 id（圆角、品牌色、质感） |

颜色 token 使用 **HSL 通道**（无 `hsl()` 包裹）。  
结构 class：`.theme-page`、`.theme-link`、`.theme-avatar`、`.theme-card`、`.theme-footer`、`.theme-toolbar`。

### 响应式边距（勿覆盖顶栏避让）

| 变量 | 用途 |
|------|------|
| `--space-page-x` / `--space-page-x-end` | 左右页边距 |
| `--space-toolbar-clear` | **顶栏避让区** |
| `--space-stack` / `--space-links` | 区块 / 链接间距 |
| `--space-touch-min` | 可点元素最小高度（≈44px） |

主题若覆盖 `.theme-page` 的 padding，**请保留 `padding-top: var(--space-toolbar-clear)`**。

用户后台 **accentColor** 可运行时覆盖 `--primary`；主题只提供默认品牌色。

---

## 默认主题与解析顺序

| 变量 | 类型 | 含义 |
|------|------|------|
| `DEFAULT_THEME` | Workers **Vars** | 无有效 KV 主题时的默认 id（现常为 `minimal`） |

解析：

1. 已下线的主题 id，以及旧别名 `ios27` → `minimal`（不改写仍在架的 id）  
2. KV `settings.theme` 若为已注册 id → 用它  
3. 否则 `env.DEFAULT_THEME` 若为已下线 id → `minimal`；若合法 → 用它  
4. 否则兜底 **`aurora`**（`FALLBACK_THEME_ID`）  

非法 id **永不白屏**。Legacy 别名：`base`/`default` → `aurora`。已下线 id 在读取和导入时写成 `minimal`，新导出只带仍在架的主题。

---

## 构建

```bash
npm run build:themes
# 扫描 src/themes/*/theme.json → _registry.ts + _bundle.css
```

**构建 = 打包全部主题 tokens**；`DEFAULT_THEME` 只影响默认选中。

---

## AI / 人 checklist

- [ ] 目录名 kebab-case，与 `theme.json` → `id` 一致  
- [ ] 有 `name`、`nameZh`、`version`、`tokensFile`；description 写出 DNA  
- [ ] 对照差异矩阵，不与现有主题撞车  
- [ ] 只有 `theme.json` + `tokens.css`（无业务 TS）  
- [ ] light / dark / system 映射完整  
- [ ] 未覆盖 `--space-toolbar-clear`  
- [ ] `npm run build:themes` 成功  
- [ ] 后台可见并保存；前台 `data-theme-id` × 深浅色正常  
