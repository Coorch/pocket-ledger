import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { BarChart3, Cloud, Landmark, List, Plus, RefreshCw } from 'lucide-react';
import { QuickEntryModal } from './components/QuickEntryModal';
import { getTodayDateString } from './domain/date';
import { LedgerPage } from './pages/LedgerPage';
import { SyncSettingsPage } from './pages/SyncSettingsPage';
import { getAllCategories, getAllTransactions, seedDemoData } from './storage/db';
import { getDeviceId, getSyncSettings } from './storage/settings';
import type { Category, SyncSettings, Transaction } from './types/ledger';
const StatsPage = lazy(() => import('./pages/StatsPage').then(module => ({
  default: module.StatsPage
})));
type Page = 'ledger' | 'stats' | 'sync';
const nav = [{
  id: 'ledger',
  label: '明细',
  Icon: List
}, {
  id: 'stats',
  label: '统计',
  Icon: BarChart3
}, {
  id: 'sync',
  label: '同步',
  Icon: Cloud
}] as const;
export default function App() {
  const [page, setPage] = useState<Page>('ledger');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Transaction | null | undefined>(undefined);
  const [month, setMonth] = useState(getTodayDateString().slice(0, 7));
  const [settings, setSettings] = useState<SyncSettings>(getSyncSettings);
  const [deviceId] = useState(getDeviceId);
  const reload = useCallback(async () => {
    const [tx, cats] = await Promise.all([getAllTransactions(), getAllCategories()]);
    setTransactions(tx);
    setCategories(cats);
    setLoading(false);
  }, []);
  useEffect(() => {
    void reload();
  }, [reload]);
  const close = () => setEditing(undefined);
  const saved = () => {
    close();
    void reload();
  };
  if (loading) return <div className="grid min-h-screen place-items-center text-teal-700">
    <RefreshCw className="animate-spin" />
  </div>;
  return <div className="min-h-screen bg-[#F7F8FA] md:flex">
    <aside
      className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-slate-200 bg-white p-5 md:flex">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-teal-700 text-white">
          <Landmark size={21} />
        </span>
        <div>
          <b className="block">轻记</b>
          <small className="text-slate-400">PocketLedger</small>
        </div>
      </div>
      <button className="btn btn-primary mt-7 py-3" onClick={() => setEditing(null)}>
        <Plus className="mr-2 inline" size={19} />
        记一笔
      </button>
      <nav className="mt-7 space-y-1">
        {nav.map(({
          id,
          label,
          Icon
        }) => <button
          key={id}
          onClick={() => setPage(id)}
          className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left font-semibold ${page === id ? 'bg-teal-50 text-teal-800' : 'text-slate-500 hover:bg-slate-50'}`}>
            <Icon size={19} />
            {label}
          </button>)}
      </nav>
      <div className="mt-auto rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
        <span
          className={`mr-2 inline-block h-2 w-2 rounded-full ${settings.lastSyncedAt ? 'bg-emerald-500' : 'bg-slate-300'}`} />
        {settings.lastSyncedAt ? '已建立同步记录' : '仅保存在本机'}
      </div>
    </aside>
    <main className="mobile-safe min-w-0 flex-1 px-4 pt-6 md:ml-60 md:p-8">
      {page === 'ledger' && <LedgerPage
        transactions={transactions}
        categories={categories}
        month={month}
        setMonth={setMonth}
        onEdit={setEditing}
        onNew={() => setEditing(null)}
        onDemo={async () => {
          await seedDemoData(deviceId);
          await reload();
        }} />}
      {page === 'stats' && <Suspense fallback={<p role="status">正在加载统计图表…</p>}>
        <StatsPage
          transactions={transactions}
          categories={categories}
          initialMonth={month}
          onEdit={setEditing} />
      </Suspense>}
      {page === 'sync' && <SyncSettingsPage
        transactions={transactions}
        categories={categories}
        deviceId={deviceId}
        settings={settings}
        setSettings={setSettings}
        reload={() => void reload()} />}
    </main>
    <nav
      className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-3 border-t border-slate-200 bg-white/95 px-3 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      {nav.map(({
        id,
        label,
        Icon
      }) => <button
        key={id}
        onClick={() => setPage(id)}
        className={`flex flex-col items-center gap-1 py-3 text-xs ${page === id ? 'text-teal-700' : 'text-slate-400'}`}>
          <Icon size={20} />
          {label}
        </button>)}
    </nav>
    <button
      aria-label="记一笔"
      className="fixed right-5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 flex h-12 items-center gap-1.5 rounded-full bg-teal-700 px-5 text-white shadow-lg shadow-teal-900/25 transition active:scale-95 md:hidden"
      onClick={() => setEditing(null)}>
      <Plus size={20} aria-hidden="true" />
      记一笔
    </button>
    {editing !== undefined && <QuickEntryModal
      categories={categories}
      deviceId={deviceId}
      editing={editing}
      onClose={close}
      onSaved={saved} />}
  </div>;
}
