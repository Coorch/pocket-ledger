import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it, vi } from 'vitest';
import { EChart } from '../components/EChart';
import { StatsPage } from './StatsPage';
import { createDefaultCategories } from '../domain/defaultCategories';
import type { Transaction } from '../types/ledger';

vi.mock('../components/EChart', () => ({ EChart: vi.fn(() => null) }));

it('同名分类扇区保留独立 ID，趋势提示与坐标轴展示元', () => {
  const [food, transport] = createDefaultCategories();
  const categories = [food, { ...transport, name: food.name }];
  const transactions: Transaction[] = categories.map((category, i) => ({
    id: String(i), categoryId: category.id, type: 'expense', amountCents: 1850000,
    date: '2026-11-01', createdAt: '', updatedAt: '', deviceId: 'd', deletedAt: null, note: '',
  }));
  renderToStaticMarkup(<StatsPage categories={categories} transactions={transactions} initialMonth="2026-11" onEdit={() => {}}/>);
  const [pieCall, trendCall] = vi.mocked(EChart).mock.calls;
  const pie = pieCall[0].option as { series: { data: { categoryId: string }[] }[] };
  const trend = trendCall[0].option as {
    tooltip: { valueFormatter: (value: number) => string };
    yAxis: {
      axisPointer: { label: { formatter: (params: { value: number }) => string } };
      axisLabel: { formatter: (value: number) => string };
    };
  };
  expect(pie.series[0].data.map((item: { categoryId: string }) => item.categoryId)).toEqual(categories.map(c => c.id));
  expect(trend.tooltip.valueFormatter(1850000)).toBe('¥18,500.00');
  expect(trend.yAxis.axisPointer.label.formatter({ value: 50 })).toBe('¥0.50');
  expect([50, 5000, 150000].map(trend.yAxis.axisLabel.formatter)).toEqual(['0.5', '50', '1.5k']);
});
