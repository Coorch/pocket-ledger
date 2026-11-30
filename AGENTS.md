# PocketLedger 项目约定

- `src/domain` 存放无副作用领域逻辑，`src/storage` 管理 IndexedDB，`src/sync` 管理远端适配器。
- `src/components` 放复用组件，`src/pages` 放主视图；`server` 仅使用 Node.js 内置模块。
- 金额始终以整数分存储，日期始终使用本地 `YYYY-MM-DD`，跨端删除使用墓碑记录。
- 新文件使用 camelCase，React 组件使用 PascalCase；生成目录 `dist` 与运行数据 `data` 不提交。
- 修改后按影响运行 `npx tsc --noEmit`、`npm run test` 和 `npm run build`。
