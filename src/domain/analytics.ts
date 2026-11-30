import { daysInMonth } from './date';
import type { Category, Transaction, TransactionType } from '../types/ledger';

export interface CategoryStat { category: Category; amountCents: number; percentage: number; count: number }
export interface TrendPoint { label: string; expenseCents: number; incomeCents: number }
export interface AnalyticsResult {
  totalExpenseCents: number; totalIncomeCents: number; balanceCents: number; transactionCount: number; focusedTransactionCount: number;
  averageCents: number; averageLabel: '日均' | '月均'; peakPeriod: { label: string; amountCents: number } | null;
  categoryStats: CategoryStat[]; dailyTrend: TrendPoint[]; monthlyTrend: TrendPoint[]; filteredTransactions: Transaction[];
}

export function calculateAnalytics(
  transactions: Transaction[], categories: Category[], dimension: 'month' | 'year', period: string, focus: TransactionType = 'expense', now = new Date(),
): AnalyticsResult {
  const active = transactions.filter(t => !t.deletedAt && (dimension === 'month' ? t.date.startsWith(period) : t.date.startsWith(period.slice(0, 4))));
  const totalExpenseCents = active.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountCents, 0);
  const totalIncomeCents = active.filter(t => t.type === 'income').reduce((s, t) => s + t.amountCents, 0);
  const focused = active.filter(t => t.type === focus);
  const [year, month] = period.split('-').map(Number);
  const denominator = dimension === 'year' ? 12 : (year === now.getFullYear() && month === now.getMonth() + 1 ? now.getDate() : daysInMonth(year, month));
  const focusedTotal = focus === 'expense' ? totalExpenseCents : totalIncomeCents;
  const categoryMap = new Map(categories.map(c => [c.id, c]));
  const categoryAmounts = new Map<string, { amount: number; count: number }>();
  focused.forEach(t => { const v = categoryAmounts.get(t.categoryId) ?? { amount: 0, count: 0 }; v.amount += t.amountCents; v.count++; categoryAmounts.set(t.categoryId, v); });
  const categoryStats = [...categoryAmounts].map(([id, value]) => ({
    category: categoryMap.get(id) ?? { id, name: '未知分类', type: focus, icon: 'circle-help', color: '#94a3b8', isDefault: false, hidden: false, sortOrder: 999, updatedAt: '', deletedAt: null },
    amountCents: value.amount, count: value.count, percentage: focusedTotal ? value.amount / focusedTotal * 100 : 0,
  })).sort((a, b) => b.amountCents - a.amountCents);
  const dayCount = dimension === 'month' ? daysInMonth(year, month) : 31;
  const dailyTrend = dimension === 'month' ? Array.from({ length: dayCount }, (_, i) => {
    const date = `${period}-${String(i + 1).padStart(2, '0')}`;
    const rows = active.filter(t => t.date === date);
    return { label: String(i + 1), expenseCents: rows.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountCents, 0), incomeCents: rows.filter(t => t.type === 'income').reduce((s, t) => s + t.amountCents, 0) };
  }) : [];
  const monthlyTrend = dimension === 'year' ? Array.from({ length: 12 }, (_, i) => {
    const key = `${period.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`;
    const rows = active.filter(t => t.date.startsWith(key));
    return { label: `${i + 1}月`, expenseCents: rows.filter(t => t.type === 'expense').reduce((s, t) => s + t.amountCents, 0), incomeCents: rows.filter(t => t.type === 'income').reduce((s, t) => s + t.amountCents, 0) };
  }) : [];
  const periodTotals = new Map<string, number>();
  focused.forEach(t => { const key = dimension === 'month' ? t.date : t.date.slice(0, 7); periodTotals.set(key, (periodTotals.get(key) ?? 0) + t.amountCents); });
  const peak = [...periodTotals].sort((a, b) => b[1] - a[1])[0];
  return {
    totalExpenseCents, totalIncomeCents, balanceCents: totalIncomeCents - totalExpenseCents, transactionCount: active.length, focusedTransactionCount: focused.length,
    averageCents: Math.round(focusedTotal / denominator), averageLabel: dimension === 'month' ? '日均' : '月均',
    peakPeriod: peak ? { label: peak[0], amountCents: peak[1] } : null, categoryStats, dailyTrend, monthlyTrend, filteredTransactions: active,
  };
}
