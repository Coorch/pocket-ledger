import { ChevronLeft, ChevronRight, Search, WalletCards } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CategoryIcon } from '../components/CategoryIcon';
import { formatGroupDate, shiftMonth } from '../domain/date';
import { formatCents } from '../domain/money';
import type { Category, Transaction, TransactionType } from '../types/ledger';
interface Props {
  transactions: Transaction[];
  categories: Category[];
  month: string;
  setMonth: (v: string) => void;
  onEdit: (t: Transaction) => void;
  onNew: () => void;
  onDemo: () => void;
}
function sumByType(rows: Transaction[], type: TransactionType) {
  return rows.reduce((sum, row) => row.type === type ? sum + row.amountCents : sum, 0);
}

export function LedgerPage({
  transactions,
  categories,
  month,
  setMonth,
  onEdit,
  onNew,
  onDemo
}: Props) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<'all' | TransactionType>('all');
  const [cat, setCat] = useState('all');
  const map = useMemo(() => new Map(categories.map(c => [c.id, c])), [categories]);
  const monthly = transactions.filter(t => !t.deletedAt && t.date.startsWith(month));
  const search = query.trim().toLowerCase();
  const filtered = monthly.filter(row => {
    if (type !== 'all' && row.type !== type) return false;
    if (cat !== 'all' && row.categoryId !== cat) return false;
    const category = map.get(row.categoryId);
    return `${row.note} ${category?.name ?? ''}`.toLowerCase().includes(search);
  }).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));
  const grouped = filtered.reduce<Record<string, Transaction[]>>((all, row) => {
    (all[row.date] ??= []).push(row);
    return all;
  }, {});
  const groups = Object.entries(grouped).sort(([a], [b]) => b.localeCompare(a));
  const expense = sumByType(monthly, 'expense');
  const income = sumByType(monthly, 'income');
  return <div className="mx-auto max-w-5xl space-y-5">
    <header className="flex items-end justify-between">
      <div>
        <p className="text-sm font-semibold text-teal-700">账单明细</p>
        <h1 className="mt-1 text-2xl font-bold">每一笔，都心中有数</h1>
      </div>
      <div className="flex items-center rounded-xl border border-slate-200 bg-white">
        <button className="p-2" onClick={() => setMonth(shiftMonth(month, -1))}>
          <ChevronLeft size={19} />
        </button>
        <input
          aria-label="月份"
          className="w-28 border-0 bg-transparent text-center font-semibold outline-none"
          type="month"
          value={month}
          onChange={e => setMonth(e.target.value)} />
        <button className="p-2" onClick={() => setMonth(shiftMonth(month, 1))}>
          <ChevronRight size={19} />
        </button>
      </div>
    </header>
    <section className="card grid grid-cols-3 divide-x divide-slate-100 p-4 text-center">
      <div>
        <p className="text-xs text-slate-400">支出</p>
        <p className="mt-1 font-bold text-rose-600 nums">
          {formatCents(expense)}
        </p>
      </div>
      <div>
        <p className="text-xs text-slate-400">收入</p>
        <p className="mt-1 font-bold text-emerald-600 nums">
          {formatCents(income)}
        </p>
      </div>
      <div>
        <p className="text-xs text-slate-400">结余</p>
        <p className="mt-1 font-bold nums">
          {formatCents(income - expense)}
        </p>
      </div>
    </section>
    <section className="flex flex-wrap gap-2">
      <label className="relative min-w-44 flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
        <input
          className="field pl-10"
          placeholder="搜索备注或分类"
          value={query}
          onChange={e => setQuery(e.target.value)} />
      </label>
      <select
        aria-label="收支类型"
        className="field w-auto"
        value={type}
        onChange={e => setType(e.target.value as typeof type)}>
        <option value="all">全部收支</option>
        <option value="expense">支出</option>
        <option value="income">收入</option>
      </select>
      <select
        aria-label="分类"
        className="field w-auto"
        value={cat}
        onChange={e => setCat(e.target.value)}>
        <option value="all">全部分类</option>
        {categories.filter(c => !c.deletedAt).map(c => <option key={c.id} value={c.id}>
          {c.name}
          （
          {c.type === 'expense' ? '支' : '收'}
          ）
        </option>)}
      </select>
    </section>
    {groups.length ? <div className="space-y-5">
      {groups.map(([date, rows]) => {
        return <section key={date}>
          <div className="mb-2 flex items-center justify-between px-1">
            <h2 className="text-sm font-bold">
              {formatGroupDate(date)}
            </h2>
            <span className="text-xs text-slate-400 nums">
              支 {formatCents(sumByType(rows, 'expense'))} · 收 {formatCents(sumByType(rows, 'income'))}
            </span>
          </div>
          <div className="card divide-y divide-slate-100">
            {rows.map(t => {
              const c = map.get(t.categoryId);
              return <button
                key={t.id}
                className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50"
                onClick={() => onEdit(t)}>
                <span
                  className="grid h-10 w-10 place-items-center rounded-xl"
                  style={{
                    background: `${c?.color ?? '#94a3b8'}15`,
                    color: c?.color
                  }}>
                  <CategoryIcon name={c?.icon ?? 'circle-help'} />
                </span>
                <span className="min-w-0 flex-1">
                  <b className="text-sm">
                    {c?.name ?? '未知分类'}
                  </b>
                  <span className="ml-2 truncate text-xs text-slate-400">
                    {t.note}
                  </span>
                </span>
                <strong
                  className={`nums ${t.type === 'expense' ? 'text-slate-800' : 'text-emerald-600'}`}>
                  {t.type === 'expense' ? '-' : '+'}
                  {formatCents(t.amountCents)}
                </strong>
              </button>;
            })}
          </div>
        </section>;
      })}
    </div> : <div className="card flex flex-col items-center py-16 text-center">
      <span className="grid h-16 w-16 place-items-center rounded-2xl bg-teal-50 text-teal-700">
        <WalletCards size={30} />
      </span>
      <h2 className="mt-4 font-bold">这个月还没有账单</h2>
      <p className="mt-1 text-sm text-slate-400">从第一笔开始，慢慢看见钱的去向</p>
      <div className="mt-5 flex gap-2">
        <button className="btn btn-primary" onClick={onNew}>记第一笔</button>
        <button className="btn btn-soft" onClick={onDemo}>加载演示数据</button>
      </div>
    </div>}
  </div>;
}
