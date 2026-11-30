# PocketLedger（轻记）开发规格说明（SPEC.md）

## 1. 项目目标
构建一款移动端优先的响应式 PWA 个人记账应用 **「轻记 PocketLedger」**，核心特性：
1. **随时极速记账**（支出/收入、计算器加减键盘、预设与自定义分类、快捷日期、备注）。
2. **账单明细管理**（按月汇总、按日分组、搜索筛选、编辑、软删除）。
3. **分类统计与趋势图表**（月/年维度、ECharts 环形占比图、日/月趋势柱状/折线图、分类排行与点击下钻明细）。
4. **Local-First 本地优先 + 三层多端同步**：
   - 本地 IndexedDB 持久化，离线完整可用；
   - 方式 A：JSON 同步包导出 / 智能合并导入 + CSV 对账表导出；
   - 方式 B：GitHub 私有 Gist 跨网一键双向同步；
   - 方式 C：项目内置零依赖 Node.js 局域网同步服务（`server/sync-server.mjs`）一键双向同步。

## 2. 技术栈约束
项目已预装好以下依赖，请基于已有 `package.json` 开发，无需额外联网安装依赖：
- React 19 + TypeScript + Vite + Tailwind CSS v4 (`@tailwindcss/vite`)
- `echarts`（按需引入核心与 pie/bar/line/tooltip/legend/grid 组件，控制包体）
- `lucide-react`（图标）
- `vitest` + `fake-indexeddb`（单元测试）
- 局域网同步服务端 `server/sync-server.mjs`：仅使用 Node 内置模块（`node:http`, `node:fs`, `node:path`, `node:os`）。

## 3. 领域模型与严格不变量

### 3.1 数据结构（`src/types/ledger.ts`）
```ts
export type TransactionType = 'expense' | 'income';

export interface Transaction {
  id: string;                 // UUID
  type: TransactionType;
  amountCents: number;        // 正整数（单位：分），严禁浮点数存储金额
  categoryId: string;
  date: string;               // YYYY-MM-DD（必须是本地日期，禁止用 UTC toISOString 截取导致跨日偏移）
  note: string;
  createdAt: string;          // ISO-8601 UTC 时间戳
  updatedAt: string;          // ISO-8601 UTC 时间戳
  deletedAt: string | null;   // 软删除墓碑时间戳，未删除为 null
  deviceId: string;
}

export interface Category {
  id: string;
  name: string;
  type: TransactionType;
  icon: string;               // 映射到 Lucide 图标的稳定 key
  color: string;              // Hex 颜色，如 #f97316
  isDefault: boolean;
  hidden: boolean;
  sortOrder: number;
  updatedAt: string;
  deletedAt: string | null;
}

export interface SyncPayload {
  schemaVersion: 1;
  exportedAt: string;
  deviceId: string;
  transactions: Transaction[]; // 必须包含 deletedAt != null 的墓碑记录以支持跨端删除同步
  categories: Category[];
}

export interface SyncSettings {
  mode: 'none' | 'github-gist' | 'lan-server';
  githubToken: string;
  gistId: string;
  lanServerUrl: string;
  lanSecret: string;
  lastSyncedAt: string | null;
  lastSyncSummary: string | null;
}
```
- **安全要求**：`SyncSettings`（含 `githubToken` / `lanSecret`）仅保存在本机 `localStorage`，**严禁**写入 `SyncPayload`、导出文件或服务端存储。

### 3.2 金额计算与格式化（`src/domain/money.ts`）
- `parseAmountToCents(input: string): number | null`
  - 支持单数值与简单加减表达式（例如 `"25.5+12"`, `"100-18.5+6"`, `" 38 "`）。
  - 严格限制单操作数最多两位小数，禁止 `eval` / `Function`。
  - 结果必须为正整数（`> 0` 且 `<= 99_999_999_99` 分），非法输入返回 `null`。
- `formatCents(cents: number, opts?: { currency?: boolean; showSign?: boolean }): string`
  - 正确处理 `0`、正数与负数（例如 `-1234` -> `-¥12.34`）。

### 3.3 本地日期工具（`src/domain/date.ts`）
- `getTodayDateString()` / `getYesterdayDateString()` / `formatLocalDate(d: Date)`：必须基于本地 `getFullYear/getMonth/getDate`，禁止使用 `toISOString().slice(0, 10)`。
- 提供按月/年切换、计算当月天数、日期分组标题格式化（如 `11月30日 · 周一`）的工具函数。

### 3.4 多端无损合并引擎（`src/domain/syncMerge.ts`）
- 纯函数 `mergeSyncPayloads(local: SyncPayload, remote: SyncPayload)`：
  - 对 `transactions` 与 `categories` 分别按 `id` 做确定性 Last-Write-Wins（LWW）合并：
    - 仅本地存在：保留本地。
    - 仅远端存在：采纳远端，`added + 1`。
    - 两端均存在：比较 `Date.parse(updatedAt)`（非法值回退字符串比较）：
      - 远端更新：采纳远端，`updated + 1`。
      - 本地更新：保留本地，`skipped + 1`。
      - 时间戳相同：若仅一方有 `deletedAt !== null`，采纳已删除的一方（墓碑优先）；否则保留本地，`skipped + 1`。
  - 返回合并后的完整 `SyncPayload` 与统计 `{ txAdded, txUpdated, txSkipped, catAdded, catUpdated, catSkipped }`。
- 提供严格的 `validateSyncPayload(raw: unknown): { ok: true; data: SyncPayload } | { ok: false; error: string }`，对非法 JSON 返回清晰的中文错误提示。

### 3.5 统计聚合（`src/domain/analytics.ts`）
- 所有统计严格过滤 `deletedAt !== null` 的已删除记录。
- 按月/按年计算：
  - `totalExpenseCents`、`totalIncomeCents`、`balanceCents`、`transactionCount`
  - `averageCents`（月视图按该月已过天数或总天数，年视图按月均，清晰标注口径）
  - `peakPeriod`（最高单日/最高单月及金额）
  - `categoryStats`（按金额降序：分类信息、金额、占比 0~100、笔数）
  - `dailyTrend`（月视图完整 1..N 天数组，无消费日为 0）
  - `monthlyTrend`（年视图完整 1..12 月数组，含支出与收入双序列）

### 3.6 CSV 导出（`src/domain/exportCsv.ts`）
- 仅导出未删除账单（按日期倒序）。
- 输出带 UTF-8 BOM（`\uFEFF`）的 CSV，列含：日期、类型、分类、金额(元)、备注、记录ID。
- 严格遵循 RFC-4180 转义，且对以 `=`, `+`, `-`, `@`, `\t`, `\r` 开头的备注做公式注入防护（前置单引号）。

## 4. 本地存储与同步适配器

### 4.1 IndexedDB 封装（`src/storage/db.ts`）
- DB 名称：`pocket-ledger-db`，版本 1，stores：`transactions`（keyPath `id`）、`categories`（keyPath `id`）。
- 首次初始化自动写入默认中文分类：
  - 支出（10 项）：餐饮、交通、购物、日用、娱乐、住房、医疗、学习、人情、其他
  - 收入（6 项）：工资、奖金、兼职、理财、报销、其他
- 提供完整 CRUD、批量 `applyMergedPayload`、加载 45 天丰富演示数据 `seedDemoData`、清空全部数据 `clearAllData`。

### 4.2 GitHub 私有 Gist 同步（`src/sync/githubGist.ts`）
- 文件名固定 `pocket-ledger-sync.json`，创建时强制 `public: false`。
- 若未填 `gistId`，先列出用户 Gist 查找已有 `pocket-ledger-sync.json`；未找到则自动创建并回填 `gistId`。
- 双向同步流程：拉取远端 -> 校验并调用 `mergeSyncPayloads` -> 写入本地 IndexedDB -> PATCH 合并结果回远端 -> 返回合并摘要与最新时间戳。
- 清晰处理 401/403/404/网络错误并给出中文提示。

### 4.3 内置局域网 Sync Server（`server/sync-server.mjs` + `src/sync/lanSync.ts`）
- 监听 `0.0.0.0:${PORT || 8787}`，启动时打印本机所有局域网 IPv4 地址（如 `http://192.168.x.x:8787`）。
- 完整支持 CORS 与 `OPTIONS` 预检请求；如设置了环境变量 `SYNC_SECRET`，则校验 `Authorization: Bearer <secret>`。
- 接口：
  - `GET /health` -> `{ ok: true, updatedAt, transactionCount }`
  - `GET /api/sync` -> 返回当前 `SyncPayload`
  - `POST /api/sync` -> 校验客户端 `SyncPayload`（限制请求体 <= 10MB），在服务端执行同样的 LWW 合并逻辑，通过临时文件 + `rename` 原子写入 `DATA_FILE`（默认 `data/ledger-sync.json`），返回 `{ payload: merged, stats }`。
- 前端 `src/sync/lanSync.ts` 调用 `/health` 测试连接，调用 `POST /api/sync` 完成一次往返双向合并并更新本地 IndexedDB。

## 5. 页面与交互设计

### 5.1 响应式布局与视觉风格
- 清爽现代的个人记账界面：柔和浅灰底 `#F7F8FA`、纯净白卡片、微妙边框、高对比度等宽数字（`tabular-nums`）、清晰语义色（支出玫瑰红 `#E11D48`、收入翡翠绿 `#059669`、主强调青黛色 `#0F766E`）。
- 移动端（`< 768px`）：底部固定导航（明细 / 统计 / 同步）+ 居中突出「+ 记一笔」按钮，内容区留足安全底部内边距。
- 桌面端（`>= 768px`）：左侧简洁侧边栏（品牌名、记一笔主按钮、导航项、同步状态指示）+ 右侧宽屏主视图。

### 5.2 三大主视图 + 极速记账弹窗
1. **极速记账 / 编辑弹窗（`QuickEntryModal`）**：
   - 支出/收入切换、大号金额表达式显示、自定义触控计算器键盘（0-9、`.`、`+`、`-`、退格、清空、`=`/保存）并完整支持物理键盘输入与回车提交。
   - 分类宫格（图标 + 名称，选中高亮）、快捷日期（今天/昨天/日期选择器）、备注输入框。
   - 编辑模式支持修改后保存或删除（带确认提示，执行软删除）。
2. **账单明细页（`LedgerPage`）**：
   - 月份切换 + 当月支出/收入/结余概览卡片。
   - 搜索框 + 类型筛选（全部/支出/收入）+ 分类筛选。
   - 按天分组时间轴，展示当日收支小计及每笔详情；点击可编辑/删除。
   - 空状态提供「记第一笔」与「加载演示数据」快捷入口。
3. **分类统计页（`StatsPage`）**：
   - 维度切换（按月 / 按年）、时间切换器、收支切换（支出 / 收入）。
   - 4 个核心指标卡（总额、笔数、日均/月均、最高单日/单月）。
   - ECharts 环形占比图（悬停提示 + 点击扇区筛选下钻）+ ECharts 趋势图（月视图按日柱状/折线，年视图按月收支对比），使用 `ResizeObserver` 自适应屏幕尺寸。
   - 分类排行榜（进度条、金额、占比、笔数，点击可展开/筛选该分类账单明细）。
4. **多端同步与设置页（`SyncSettingsPage`）**：
   - 本地数据与同步状态总览（账单数、设备 ID、上次同步时间与结果）。
   - 三种同步卡片：文件导入导出（JSON 同步包导出、JSON 智能合并导入、CSV 导出）、GitHub 私有 Gist 同步、局域网 Sync Server 同步（含启动说明 `npm run sync-server`）。
   - 分类管理区（新增自定义分类、隐藏/显示分类）。
   - 数据工具区（加载演示数据、清空本地数据二次确认）。

## 6. PWA 与开发配置
- `index.html`：设置中文标题「轻记 · 个人记账」、viewport、`theme-color`、`apple-mobile-web-app-capable`、manifest 与 icon 链接。
- `public/manifest.webmanifest`、`public/icon.svg`、`public/sw.js`（缓存静态资源，跳过 `/api/` 与 `api.github.com` 请求）。
- `vite.config.ts`：配置 Tailwind v4 插件、React 插件，并设置 `server: { host: true, port: 5173 }` 方便手机同局域网直接预览。
- `package.json` scripts：`dev`、`build`、`preview`、`test`、`sync-server`。

## 7. 验收标准（全部必须通过）
1. `npx tsc --noEmit` 零报错。
2. `npm run test` 全部单元测试通过（必须包含 `money`、`syncMerge`、`analytics`、`exportCsv`、`db` 以及 sync-server 合并逻辑测试）。
3. `npm run build` 构建成功无错误。
4. `node server/sync-server.mjs` 可正常启动并响应 `/health` 与 `/api/sync`。
5. 代码结构清晰、组件职责单一、无 `any` 滥用、无硬编码密钥。
