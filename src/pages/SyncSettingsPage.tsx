import { generateId } from '../domain/id';
import { useRef, useState } from 'react';
import { Cloud, Download, FileJson, Laptop, Plus, RefreshCw, Server, Trash2, Upload } from 'lucide-react';
import { CategoryIcon } from '../components/CategoryIcon';
import { createDefaultCategories } from '../domain/defaultCategories';
import { exportTransactionsCsv } from '../domain/exportCsv';
import { mergeSyncPayloads, validateSyncPayload } from '../domain/syncMerge';
import { testGithubGistConnection, syncWithGithubGist } from '../sync/githubGist';
import { syncWithLan, testLanConnection } from '../sync/lanSync';
import { applyMergedPayload, clearAllData, createSyncPayload, putCategory, seedDemoData } from '../storage/db';
import { saveSyncSettings } from '../storage/settings';
import type { Category, MergeStats, SyncSettings, Transaction, TransactionType } from '../types/ledger';
const iconChoices = [...new Map(createDefaultCategories().map(c => [c.icon, c])).values()];
function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], {
    type
  }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
function summary(stats: MergeStats) {
  return `账单新增 ${stats.txAdded} 笔，更新 ${stats.txUpdated} 笔；分类新增 ${stats.catAdded} 个，更新 ${stats.catUpdated} 个`;
}

interface Props {
  transactions: Transaction[];
  categories: Category[];
  deviceId: string;
  settings: SyncSettings;
  setSettings: (s: SyncSettings) => void;
  reload: () => void;
}
export function SyncSettingsPage({
  transactions,
  categories,
  deviceId,
  settings,
  setSettings,
  reload
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<TransactionType>('expense');
  const [color, setColor] = useState('#f97316');
  const [icon, setIcon] = useState('ellipsis');
  const patch = (values: Partial<SyncSettings>) => {
    const next = {
      ...settings,
      ...values
    };
    setSettings(next);
    saveSyncSettings(next);
  };
  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key);
    setMessage(null);
    try {
      setMessage({
        kind: 'success',
        text: await fn()
      });
    } catch (e) {
      setMessage({
        kind: 'error',
        text: e instanceof Error ? e.message : '操作失败'
      });
    } finally {
      setBusy('');
    }
  };
  const exportJson = async () => download(`pocket-ledger-${new Date().toLocaleDateString('sv-SE')}.json`, JSON.stringify(await createSyncPayload(deviceId), null, 2), 'application/json');
  const importJson = async (file: File) => run('import', async () => {
    let raw: unknown;
    try {
      raw = JSON.parse(await file.text());
    } catch {
      throw new Error('文件不是有效 JSON');
    }
    const valid = validateSyncPayload(raw);
    if (!valid.ok) throw new Error(valid.error);
    const local = await createSyncPayload(deviceId);
    const merged = mergeSyncPayloads(local, valid.data);
    await applyMergedPayload(merged.payload);
    reload();
    return `导入完成：${summary(merged.stats)}`;
  });
  const gist = () => run('gist', async () => {
    const result = await syncWithGithubGist(settings.githubToken, settings.gistId, deviceId);
    const text = summary(result.stats);
    patch({
      mode: 'github-gist',
      gistId: result.gistId,
      lastSyncedAt: result.syncedAt,
      lastSyncSummary: text
    });
    reload();
    return `Gist 同步完成：${text}`;
  });
  const lan = () => run('lan', async () => {
    const result = await syncWithLan(settings.lanServerUrl, settings.lanSecret, deviceId);
    const text = '本地合并：' + summary(result.stats) + (result.remoteStats ? '；远端合并：' + summary(result.remoteStats) : '');
    patch({
      mode: 'lan-server',
      lastSyncedAt: result.syncedAt,
      lastSyncSummary: text
    });
    reload();
    return `局域网同步完成：${text}`;
  });
  const addCategory = () => run('category', async () => {
    const now = new Date().toISOString();
    await putCategory({
      id: generateId(),
      name: newName.trim(),
      type: newType,
      icon,
      color,
      isDefault: false,
      hidden: false,
      sortOrder: categories.length + 1,
      updatedAt: now,
      deletedAt: null
    });
    setNewName('');
    reload();
    return '分类已新增';
  });
  const toggle = (c: Category) => run('category', async () => {
    await putCategory({
      ...c,
      hidden: !c.hidden,
      updatedAt: new Date().toISOString()
    });
    reload();
    return c.hidden ? '分类已显示' : '分类已隐藏';
  });
  return <div className="mx-auto max-w-5xl space-y-5">
    <header>
      <p className="text-sm font-semibold text-teal-700">同步与设置</p>
      <h1 className="mt-1 text-2xl font-bold">数据由你掌控</h1>
    </header>
    <section className="card grid gap-4 p-5 sm:grid-cols-3">
      <div>
        <p className="text-xs text-slate-400">本地有效账单</p>
        <b className="mt-1 block text-xl nums">
          {transactions.filter(t => !t.deletedAt).length}
          笔
        </b>
      </div>
      <div>
        <p className="text-xs text-slate-400">设备 ID</p>
        <code className="mt-1 block truncate text-xs">
          {deviceId}
        </code>
      </div>
      <div>
        <p className="text-xs text-slate-400">上次同步</p>
        <b className="mt-1 block text-sm">
          {settings.lastSyncedAt ? new Date(settings.lastSyncedAt).toLocaleString() : '尚未同步'}
        </b>
        <small className="text-slate-400">
          {settings.lastSyncSummary}
        </small>
      </div>
    </section>
    {busy && <p role="status" className="text-sm text-teal-700">正在处理…</p>}
    {message && <div
      role={message.kind === 'error' ? 'alert' : 'status'}
      className={`rounded-xl border px-4 py-3 text-sm ${message.kind === 'error' ? 'border-rose-200 bg-rose-50 text-rose-800' : 'border-teal-200 bg-teal-50 text-teal-800'}`}>
      {message.text}
    </div>}
    <section className="grid gap-4 lg:grid-cols-3">
      <div className="card p-5">
        <FileJson className="text-teal-700" />
        <h2 className="mt-3 font-bold">文件同步</h2>
        <p className="mt-1 text-sm text-slate-400">离线导出同步包，导入时智能合并墓碑与更新。</p>
        <div className="mt-4 grid gap-2">
          <button className="btn btn-soft" onClick={exportJson}>
            <Download className="mr-2 inline" size={16} />
            导出 JSON
          </button>
          <button
            className="btn bg-slate-100"
            onClick={() => fileRef.current?.click()}
            disabled={!!busy}>
            <Upload className="mr-2 inline" size={16} />
            智能合并导入
          </button>
          <input
            ref={fileRef}
            hidden
            type="file"
            accept="application/json,.json"
            onChange={e => {
              const f = e.target.files?.[0];
              if (f) void importJson(f);
              e.target.value = '';
            }} />
          <button
            className="btn bg-slate-100"
            onClick={() => download('pocket-ledger.csv', exportTransactionsCsv(transactions, categories), 'text/csv;charset=utf-8')}>
            <Download className="mr-2 inline" size={16} />
            导出 CSV
          </button>
        </div>
      </div>
      <div className="card p-5">
        <Cloud className="text-teal-700" />
        <h2 className="mt-3 font-bold">GitHub 私有 Gist</h2>
        <p className="mt-1 text-sm text-slate-400">Token 仅保存在当前浏览器，不进入同步数据。</p>
        <input
          className="field mt-4"
          type="password"
          placeholder="GitHub Token（gist 权限）"
          disabled={!!busy}
          value={settings.githubToken}
          onChange={e => patch({
            githubToken: e.target.value
          })} />
        <input
          className="field mt-2"
          placeholder="Gist ID（可留空自动查找）"
          disabled={!!busy}
          value={settings.gistId}
          onChange={e => patch({
            gistId: e.target.value
          })} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            className="btn bg-slate-100"
            disabled={!!busy}
            onClick={() => run('gist-test', async () => {
              await testGithubGistConnection(settings.githubToken, settings.gistId);
              return 'GitHub Gist 连接成功';
            })}>测试连接</button>
          <button className="btn btn-primary" disabled={!!busy} onClick={gist}>
            <RefreshCw className="mr-2 inline" size={16} />
            双向同步
          </button>
        </div>
      </div>
      <div className="card p-5">
        <Server className="text-teal-700" />
        <h2 className="mt-3 font-bold">局域网 Sync Server</h2>
        <p className="mt-1 text-sm text-slate-400">
          电脑运行
          <code>npm run sync-server</code>
          ，手机填入局域网地址。
        </p>
        <input
          className="field mt-4"
          placeholder="http://192.168.1.2:8787"
          disabled={!!busy}
          value={settings.lanServerUrl}
          onChange={e => patch({
            lanServerUrl: e.target.value
          })} />
        <input
          className="field mt-2"
          type="password"
          placeholder="SYNC_SECRET（可选）"
          disabled={!!busy}
          value={settings.lanSecret}
          onChange={e => patch({
            lanSecret: e.target.value
          })} />
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            className="btn bg-slate-100"
            disabled={!!busy}
            onClick={() => run('test', async () => {
              const h = await testLanConnection(settings.lanServerUrl, settings.lanSecret);
              return `连接成功，服务端 ${h.transactionCount} 笔账单`;
            })}>测试连接</button>
          <button className="btn btn-primary" disabled={!!busy} onClick={lan}>双向同步</button>
        </div>
      </div>
    </section>
    <section className="card p-5">
      <h2 className="font-bold">分类管理</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <select
          className="field w-auto"
          value={newType}
          onChange={e => setNewType(e.target.value as TransactionType)}>
          <option value="expense">支出</option>
          <option value="income">收入</option>
        </select>
        <input
          className="field min-w-40 flex-1"
          placeholder="新分类名称"
          value={newName}
          maxLength={12}
          onChange={e => setNewName(e.target.value)} />
        <label className="flex items-center gap-2 text-sm">
          颜色
          <input type="color" value={color} onChange={e => setColor(e.target.value)} />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <span style={{
            color
          }}>
            <CategoryIcon name={icon} />
          </span>
          <select
            aria-label="分类图标"
            className="field w-auto"
            value={icon}
            onChange={e => setIcon(e.target.value)}>
            {iconChoices.map(c => <option key={c.icon} value={c.icon}>
              {c.name}
              图标
            </option>)}
          </select>
        </label>
        <button disabled={!!busy || !newName.trim()} className="btn btn-primary" onClick={addCategory}>
          <Plus className="mr-1 inline" size={16} />
          新增
        </button>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {categories.filter(c => !c.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder).map(c => <button
          key={c.id}
          className={`rounded-full border px-3 py-1.5 text-sm ${c.hidden ? 'border-slate-200 text-slate-400 line-through' : 'border-teal-200 bg-teal-50 text-teal-800'}`}
          disabled={!!busy}
          onClick={() => toggle(c)}>
          {c.name}
          ·
          {c.type === 'expense' ? '支' : '收'}
        </button>)}
      </div>
    </section>
    <section className="card p-5">
      <h2 className="font-bold">数据工具</h2>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          className="btn btn-soft"
          disabled={!!busy}
          onClick={() => run('demo', async () => {
            const n = await seedDemoData(deviceId);
            reload();
            return n ? `已加载 ${n} 笔演示数据` : '演示数据已存在';
          })}>
          <Laptop className="mr-2 inline" size={16} />
          加载 45 天演示数据
        </button>
        <button
          disabled={!!busy}
          className="btn bg-rose-50 text-rose-700"
          onClick={() => {
            if (confirm('确定清空全部本地账单和自定义分类吗？此操作无法撤销。')) void run('clear', async () => {
              await clearAllData();
              reload();
              return '本地数据已清空，默认分类已恢复';
            });
          }}>
          <Trash2 className="mr-2 inline" size={16} />
          清空本地数据
        </button>
      </div>
    </section>
  </div>;
}
