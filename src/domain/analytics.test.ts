import { describe, expect, it } from 'vitest';
import { calculateAnalytics } from './analytics';
import { createDefaultCategories } from './defaultCategories';
import type { Transaction } from '../types/ledger';

const t = (id: string, type: 'expense'|'income', cents: number, date: string, categoryId: string, deletedAt: string|null = null): Transaction => ({ id, type, amountCents: cents, date, categoryId, note: '', createdAt: date, updatedAt: date, deletedAt, deviceId: 'd' });
describe('analytics', () => {
  const rows = [t('1','expense',1000,'2026-11-01','expense-food'), t('2','expense',2000,'2026-11-01','expense-food'), t('3','income',5000,'2026-11-02','income-salary'), t('4','expense',9999,'2026-11-03','expense-food','deleted')];
  it('月统计过滤墓碑并补齐每日趋势', () => {
    const value = calculateAnalytics(rows, createDefaultCategories(), 'month', '2026-11', 'expense', new Date(2026,10,30));
    expect(value).toMatchObject({ transactionCount: 3, focusedTransactionCount: 2 });
    expect(value.totalExpenseCents).toBe(3000); expect(value.totalIncomeCents).toBe(5000); expect(value.balanceCents).toBe(2000);
    expect(value.dailyTrend).toHaveLength(30); expect(value.dailyTrend[0].expenseCents).toBe(3000);
    expect(value.categoryStats[0]).toMatchObject({ amountCents: 3000, count: 2, percentage: 100 });
    expect(value.peakPeriod).toEqual({ label: '2026-11-01', amountCents: 3000 });
  });
  it('年统计补齐 12 月并计算月均', () => {
    const value = calculateAnalytics(rows, createDefaultCategories(), 'year', '2026', 'income');
    expect(value).toMatchObject({ transactionCount: 3, focusedTransactionCount: 1 });
    expect(value.monthlyTrend).toHaveLength(12); expect(value.monthlyTrend[10].incomeCents).toBe(5000); expect(value.averageCents).toBe(417);
  });
});
