import { centsToInputString } from './money';
import type { Category, Transaction } from '../types/ledger';

function formulaSafe(value: string): string { return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value; }
function escapeCell(value: string): string { return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value; }

export function exportTransactionsCsv(transactions: Transaction[], categories: Category[]): string {
  const names = new Map(categories.map(c => [c.id, c.name]));
  const rows = transactions.filter(t => !t.deletedAt).sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)).map(t => [
    t.date, t.type === 'expense' ? '支出' : '收入', formulaSafe(names.get(t.categoryId) ?? '未知分类'),
    centsToInputString(t.amountCents), formulaSafe(t.note), t.id,
  ].map(escapeCell).join(','));
  return `\uFEFF${['日期', '类型', '分类', '金额(元)', '备注', '记录ID'].join(',')}\r\n${rows.join('\r\n')}`;
}
