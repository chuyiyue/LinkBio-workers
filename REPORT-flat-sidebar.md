# 后台侧栏改回平铺

基线 `origin/main` `9a116dc`（Merge FinTrack admin layout）。分支 `task/flat-sidebar`。侧栏改动提交 `22c9f7c5a72e7acd821ba90c3b4bdfcea013baa5`。本报告是紧随其后的单独提交，不改侧栏代码。未合并 main，未部署。

## 改了哪些文件

- `components/admin/app-shell.tsx`：去掉分组、折叠 chevron、`linkbio-admin-nav-groups` 的 localStorage 读写，导航改为一层 `NAV` 列表。
- `app/globals.css`：去掉 `.admin-nav-group` / `.admin-nav-group-head` / `.admin-nav-group-items`（子项缩进和左侧竖连线）。桌面宽度下用无层叠规则隐藏抽屉关闭按钮，因为 `.admin-icon-btn` 会盖过 Tailwind 的 `md:hidden`。
- `app/admin/layout.tsx`：不再传入分组标题文案。
- `lib/i18n.ts`：删掉已无引用的 `admin.nav.groupContent` / `admin.nav.groupSite`（中英各一条）。面包屑的新建/编辑文案保留。

前台 `src/themes` 与 `components/public` 无 diff。未改 GitHub Actions、workflow、secrets、variables。未写生产 KV。

## 入口顺序

盘点后侧栏导航只有这 7 个，平铺后顺序与原先分组内先后一致：

1. 概览 `/admin`
2. 资料 `/admin/profile`
3. 链接 `/admin/links`
4. 项目 `/admin/projects`
5. 主题 `/admin/theme`
6. 高级 `/admin/advanced`
7. 数据 `/admin/data`

底部仍是三行，行高都是 42px：前台、外观（日间/夜间/自动）、退出。选中态仍是 `is-active` 胶囊。面包屑、卡片、微文案未回滚。

## 徽章

保留。平铺后行内不再缩进，链接徽章 `2`、项目徽章 `0`（本地空 KV 的默认链接和空项目）都没有把文字挤出（`scrollWidth` 未超过行宽）。计数仍来自 `layout.tsx` 里的 `getLinks` / `getProjects`，读失败时不显示。

## 测试

在最终代码上重跑，退出码均为 0：

- `npm run lint`：0 error。2 个既有 warning（`app/admin/theme/page.tsx` 的 `store` 未使用，`lib/env.ts` 的 `e` 未使用），不是这次引入的。
- `npm test`：15 个文件，76 个测试全过。
- `npm run typecheck`：通过（含 `pretypecheck` 的主题/图标构建，10 个主题）。
- `npm run build`：`next build` 成功。

## 截图

本地 `next dev`（`next.config.ts` 里 `remoteBindings: false`，`wrangler.toml` 仍是占位 KV id，`.dev.vars` 只用示例密码，未连生产 KV）。截图不在仓库里：

- 桌面：`/data/workspace/linkbio-flat-shots/desktop.png`
- 移动抽屉：`/data/workspace/linkbio-flat-shots/mobile-drawer.png`

## 分支和提交

- 分支：`task/flat-sidebar`
- 侧栏提交：`22c9f7c5a72e7acd821ba90c3b4bdfcea013baa5`
