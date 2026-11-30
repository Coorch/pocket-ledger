import type { Category } from '../types/ledger';

const definitions = [
  ['expense-food', '餐饮', 'expense', 'utensils', '#f97316'],
  ['expense-transport', '交通', 'expense', 'bus', '#3b82f6'],
  ['expense-shopping', '购物', 'expense', 'shopping-bag', '#ec4899'],
  ['expense-daily', '日用', 'expense', 'package', '#8b5cf6'],
  ['expense-fun', '娱乐', 'expense', 'gamepad-2', '#a855f7'],
  ['expense-home', '住房', 'expense', 'house', '#64748b'],
  ['expense-medical', '医疗', 'expense', 'heart-pulse', '#ef4444'],
  ['expense-study', '学习', 'expense', 'book-open', '#0ea5e9'],
  ['expense-gift', '人情', 'expense', 'gift', '#f43f5e'],
  ['expense-other', '其他', 'expense', 'ellipsis', '#78716c'],
  ['income-salary', '工资', 'income', 'briefcase-business', '#059669'],
  ['income-bonus', '奖金', 'income', 'sparkles', '#10b981'],
  ['income-parttime', '兼职', 'income', 'clock-3', '#14b8a6'],
  ['income-invest', '理财', 'income', 'chart-no-axes-combined', '#22c55e'],
  ['income-reimburse', '报销', 'income', 'receipt-text', '#16a34a'],
  ['income-other', '其他', 'income', 'ellipsis', '#6b7280'],
] as const;

export function createDefaultCategories(now = new Date().toISOString()): Category[] {
  return definitions.map(([id, name, type, icon, color], sortOrder) => ({
    id, name, type, icon, color, isDefault: true, hidden: false, sortOrder,
    updatedAt: now, deletedAt: null,
  }));
}
