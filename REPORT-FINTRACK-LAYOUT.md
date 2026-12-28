# LinkBio FinTrack 布局优化报告

基线 origin/main 7f33a24，分支 task/fintrack-layout。协调员亲自实施（Codex 额度耗尽、Grok free 限额、cmd 额度耗尽、dl 登录验证失败）。

## 盘点
后台共享层：components/admin/app-shell.tsx（侧栏/页头/分区）、panel.tsx、app/globals.css 的 admin 段、app/admin/layout.tsx。前台主题组件（components/public、src/themes）不引用 admin 组件，本次零改动。

## 改动（只后台）
- 侧栏分组：内容（资料/链接/项目）、站点（主题/高级/数据），分组标题可折叠（chevron）、localStorage 记忆、含当前页的分组强制展开；子项缩进+左侧竖连线；链接/项目右侧真实计数徽章（layout 从 store 读 links/projects 长度，失败不显示）。
- 选中胶囊：侧栏行高 42px、圆角 999px、选中浅灰底；侧栏内边距 24/16。
- 面包屑：二级以上页面（/admin/links/new、/[id] 等）显示父级图标+灰父级+›+当前（新建/编辑），一级页不显示。
- 标题副标题沿用 AdminPageHeader；分区头支持图标+计数徽章（AdminSection icon/count）；概览 KPI 卡加语义图标（Eye/MousePointerClick/Clock）。
- 卡片层级：AdminPanel 去卡中卡（标题面板单层表面、内边距 24）；admin 圆角 12→16；主区边距 40/32（移动 24/16）；分区内边距 24、KPI/列表行内边距加大；无重阴影。
- i18n 新增 zh/en 成对：admin.nav.groupContent/groupSite/new/edit。lucide 类型声明补 ChevronRight/Eye/MousePointerClick/Clock（包内真实导出）。

## 未动证明
- 前台 10 主题文件 diff 为零（改动文件仅 app/admin/*、components/admin/*、app/globals.css admin 段、lib/i18n.ts、types/lucide-react.d.ts）。
- 分类未恢复：app/admin、components/admin、lib/i18n.ts grep categor 无结果。
- 高级模式/极简默认、单字段名称、zh/en、Workers AI 自动填充逻辑未动。

## 验证
- npm test：15 文件 76 测试全过。
- npm run typecheck：过。npm run lint：0 error，2 个既有 warning（theme/page.tsx store 未用、lib/env.ts e 未用，非本次引入）。
- npm run build:worker：OpenNext build complete。
- 坐标口径（CSS 断言）：侧栏行高 42px、分组间距 20px、主区边距桌面 40/32 移动 24/16、卡内 24、卡间距 16-20、圆角 16、发丝边框。
- 截图：本地无生产 KV/登录态，后台真实页截图未做；生产部署后以 oonn.me 前台渲染+后台登录页验证，登录后视觉待 Roye 刷新确认。

## 残留
表单 label 左/component 右为既有形态未重构；标签页组件后台无对应面，未新增。
