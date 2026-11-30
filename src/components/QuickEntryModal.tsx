import { handleEntryKey } from './entryKeyboard';
import { generateId } from '../domain/id';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Delete, Trash2, X } from 'lucide-react';
import { CategoryIcon } from './CategoryIcon';
import { getTodayDateString, getYesterdayDateString } from '../domain/date';
import { centsToInputString, updateExpression, formatCents, parseAmountToCents } from '../domain/money';
import { putTransaction, softDeleteTransaction } from '../storage/db';
import type { Category, Transaction, TransactionType } from '../types/ledger';
interface Props {
  categories: Category[];
  deviceId: string;
  editing: Transaction | null;
  onClose: () => void;
  onSaved: () => void;
}
export function QuickEntryModal({
  categories,
  deviceId,
  editing,
  onClose,
  onSaved
}: Props) {
  const [type, setType] = useState<TransactionType>(editing?.type ?? 'expense');
  const [expression, setExpression] = useState(editing ? centsToInputString(editing.amountCents) : '');
  const [categoryId, setCategoryId] = useState(editing?.categoryId ?? '');
  const [date, setDate] = useState(editing?.date ?? getTodayDateString());
  const [note, setNote] = useState(editing?.note ?? '');
  const [error, setError] = useState('');
  const amount = parseAmountToCents(expression);
  const visible = useMemo(() => categories.filter(c => c.type === type && !c.hidden && !c.deletedAt).sort((a, b) => a.sortOrder - b.sortOrder), [categories, type]);
  useEffect(() => {
    if (!visible.some(c => c.id === categoryId)) setCategoryId(visible[0]?.id ?? '');
  }, [visible, categoryId]);
  const pending = useRef(false);
  const [saving, setSaving] = useState(false);
  const close = () => {
    if (!pending.current) onClose();
  };
  const append = (key: string) => {
    if (pending.current) return;
    setError('');
    setExpression(value => updateExpression(value, key));
  };
  const persist = async (write: () => Promise<unknown>) => {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    try {
      await write();
      onSaved();
    } catch {
      setError('写入失败，请重试');
    } finally {
      pending.current = false;
      setSaving(false);
    }
  };
  const save = async () => {
    if (!amount) {
      setError('请输入有效的正数金额（最多两位小数）');
      return;
    }
    if (!categoryId) {
      setError('请选择分类');
      return;
    }
    const now = new Date().toISOString();
    if (!date) {
      setError('请选择日期');
      return;
    }
    await persist(() => putTransaction({
      id: editing?.id ?? generateId(),
      type,
      amountCents: amount,
      categoryId,
      date,
      note: note.trim(),
      createdAt: editing?.createdAt ?? now,
      updatedAt: now,
      deletedAt: null,
      deviceId: editing?.deviceId ?? deviceId
    }));
  };
  useEffect(() => {
    const handler = (event: KeyboardEvent) => handleEntryKey(event, { append, save, close });
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  });
  const remove = async () => {
    if (editing && confirm('确定删除这笔账单吗？删除记录会参与多端同步。')) {
      await persist(() => softDeleteTransaction(editing.id));
    }
  };
  return <div
    className="fixed inset-0 z-50 bg-slate-950/40 backdrop-blur-sm md:flex md:items-center md:justify-center"
    onMouseDown={e => e.target === e.currentTarget && close()}>
    <section
      className="absolute inset-x-0 bottom-0 max-h-[96vh] overflow-y-auto rounded-t-[28px] bg-white p-5 shadow-2xl md:static md:w-[620px] md:rounded-[24px] md:p-7">
      <fieldset disabled={saving} className="min-w-0">
        <header className="flex items-center justify-between">
          <button aria-label="关闭" className="rounded-full p-2 hover:bg-slate-100" onClick={close}>
            <X />
          </button>
          <h2 className="font-bold">
            {editing ? '编辑账单' : '记一笔'}
          </h2>
          {editing ? <button
            aria-label="删除"
            className="rounded-full p-2 text-rose-600 hover:bg-rose-50"
            onClick={remove}>
            <Trash2 size={20} />
          </button> : <span className="w-10" />}
        </header>
        <div className="mt-4 flex justify-center">
          <div className="segmented">
            <button className={type === 'expense' ? 'active' : ''} onClick={() => setType('expense')}>支出</button>
            <button className={type === 'income' ? 'active' : ''} onClick={() => setType('income')}>收入</button>
          </div>
        </div>
        <div className="my-5 min-h-16 text-right">
          <div className="truncate text-4xl font-bold nums">
            <span className="mr-1 text-xl text-slate-400">¥</span>
            {expression || '0'}
          </div>
          {expression && amount && <div className="mt-1 text-sm text-slate-400">
            =
            {formatCents(amount)}
          </div>}
        </div>
        <div className="grid grid-cols-5 gap-2">
          {visible.map(c => <button
            key={c.id}
            className={`flex min-w-0 flex-col items-center gap-1 rounded-xl px-1 py-2 text-xs ${c.id === categoryId ? 'bg-teal-50 font-bold text-teal-700 ring-2 ring-teal-600' : 'bg-slate-50 text-slate-600'}`}
            onClick={() => setCategoryId(c.id)}>
            <span style={{
              color: c.color
            }}>
              <CategoryIcon name={c.icon} />
            </span>
            <span className="truncate w-full">
              {c.name}
            </span>
          </button>)}
        </div>
        <div className="mt-4 grid grid-cols-[1fr_1.5fr] gap-3">
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <button
                className={`btn text-sm ${date === getTodayDateString() ? 'btn-soft' : 'bg-slate-100'}`}
                onClick={() => setDate(getTodayDateString())}>今天</button>
              <button
                className={`btn text-sm ${date === getYesterdayDateString() ? 'btn-soft' : 'bg-slate-100'}`}
                onClick={() => setDate(getYesterdayDateString())}>昨天</button>
            </div>
            <input
              aria-label="日期"
              className="field"
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)} />
            <textarea
              aria-label="备注"
              className="field min-h-20 resize-none"
              placeholder="写点备注（可选）"
              value={note}
              maxLength={100}
              onChange={e => setNote(e.target.value)} />
          </div>
          <div className="grid grid-cols-4 gap-2">
            {['7', '8', '9', '⌫', '4', '5', '6', '+', '1', '2', '3', '-', 'C', '0', '.', '='].map(k => <button
              key={k}
              className={`rounded-xl py-3 text-lg font-semibold ${['+', '-', '='].includes(k) ? 'bg-teal-50 text-teal-700' : k === 'C' ? 'bg-rose-50 text-rose-600' : 'bg-slate-100'}`}
              onClick={() => append(k)}>
              {k === '⌫' ? <Delete className="mx-auto" size={20} /> : k}
            </button>)}
          </div>
        </div>
        {error && <p className="mt-3 text-sm text-rose-600">
          {error}
        </p>}
        <button className="btn btn-primary mt-4 w-full py-3.5" onClick={save}>
          {saving ? '保存中…' : editing ? '保存修改' : '保存账单'}

          {amount ? `· ${formatCents(amount)}` : ''}
        </button>
      </fieldset>
    </section>
  </div>;
}
