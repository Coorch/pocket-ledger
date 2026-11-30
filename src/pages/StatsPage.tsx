import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Receipt, TrendingUp, Wallet, Zap } from 'lucide-react';
import { calculateAnalytics } from '../domain/analytics';
import { shiftMonth, shiftYear } from '../domain/date';
import { formatCents } from '../domain/money';
import type { Category, Transaction, TransactionType } from '../types/ledger';
import { EChart } from '../components/EChart';
export function StatsPage({
  transactions,
  categories,
  initialMonth,
  onEdit
}: {
  transactions: Transaction[];
  categories: Category[];
  initialMonth: string;
  onEdit: (row: Transaction) => void;
}) {
  const [dimension, setDimension] = useState<'month' | 'year'>('month');
  const [period, setPeriod] = useState(initialMonth);
  const [focus, setFocus] = useState<TransactionType>('expense');
  const [selected, setSelected] = useState<string | null>(null);
  const displayPeriod = dimension === 'month' ? period : period.slice(0, 4);
  const stats = useMemo(() => calculateAnalytics(transactions, categories, dimension, displayPeriod, focus), [transactions, categories, dimension, displayPeriod, focus]);
  const total = focus === 'expense' ? stats.totalExpenseCents : stats.totalIncomeCents;
  const pie = useMemo(() => ({
    tooltip: {
      trigger: 'item',
      valueFormatter: (v: unknown) => formatCents(Number(v))
    },
    series: [{
      type: 'pie',
      radius: ['52%', '76%'],
      center: ['50%', '48%'],
      padAngle: 2,
      itemStyle: {
        borderRadius: 6
      },
      label: {
        show: false
      },
      data: stats.categoryStats.map(x => ({
        categoryId: x.category.id,
        name: x.category.name,
        value: x.amountCents,
        itemStyle: {
          color: x.category.color
        }
      }))
    }],
    graphic: [{
      type: 'text',
      left: 'center',
      top: '42%',
      style: {
        text: focus === 'expense' ? '总支出' : '总收入',
        fill: '#94a3b8',
        fontSize: 12
      }
    }, {
      type: 'text',
      left: 'center',
      top: '50%',
      style: {
        text: formatCents(total),
        fill: '#17202a',
        fontSize: 18,
        fontWeight: 700,
        textAlign: 'center'
      }
    }]
  }), [stats.categoryStats, total, focus]);
  const trend = dimension === 'month' ? stats.dailyTrend : stats.monthlyTrend;
  const trendOption = useMemo(() => ({
    tooltip: {
      trigger: 'axis',
      valueFormatter: (v: unknown) => formatCents(Number(v))
    },
    legend: {
      data: dimension === 'year' ? ['支出', '收入'] : []
    },
    grid: {
      left: 20,
      right: 14,
      bottom: 25,
      top: dimension === 'year' ? 35 : 15,
      containLabel: true
    },
    xAxis: {
      type: 'category',
      data: trend.map(x => x.label),
      axisTick: {
        show: false
      },
      axisLine: {
        lineStyle: {
          color: '#e2e8f0'
        }
      }
    },
    yAxis: {
      type: 'value',
      minInterval: 1,
      axisPointer: {
        label: {
          formatter: ({ value }: { value: number }) => formatCents(value)
        }
      },
      axisLabel: {
        formatter: (v: number) => v >= 100000 ? `${v / 100000}k` : String(v / 100)
      },
      splitLine: {
        lineStyle: {
          color: '#f1f5f9'
        }
      }
    },
    series: dimension === 'month' ? [{
      type: 'bar',
      name: focus === 'expense' ? '支出' : '收入',
      data: trend.map(x => focus === 'expense' ? x.expenseCents : x.incomeCents),
      itemStyle: {
        color: focus === 'expense' ? '#e11d48' : '#059669',
        borderRadius: [4, 4, 0, 0]
      },
      barMaxWidth: 16
    }] : [{
      type: 'line',
      name: '支出',
      data: trend.map(x => x.expenseCents),
      smooth: true,
      itemStyle: {
        color: '#e11d48'
      }
    }, {
      type: 'line',
      name: '收入',
      data: trend.map(x => x.incomeCents),
      smooth: true,
      itemStyle: {
        color: '#059669'
      }
    }]
  }), [trend, dimension, focus]);
  const step = (delta: number) => setPeriod(dimension === 'month' ? shiftMonth(period, delta) : `${shiftYear(period.slice(0, 4), delta)}-${period.slice(5)}`);
  const selectedStat = stats.categoryStats.find(s => s.category.id === selected);
  const details = selectedStat ? stats.filteredTransactions.filter(t => t.categoryId === selectedStat.category.id && t.type === focus) : [];
  const cards = [
    ['总额', formatCents(total), Wallet],
    ['笔数', `${stats.focusedTransactionCount} 笔`, Receipt],
    [stats.averageLabel, formatCents(stats.averageCents), TrendingUp],
    [dimension === 'month' ? '最高单日' : '最高单月', stats.peakPeriod ? formatCents(stats.peakPeriod.amountCents) : '—', Zap],
  ] as const;
  return <div className="mx-auto max-w-6xl space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm font-semibold text-teal-700">分类统计</p>
        <h1 className="mt-1 text-2xl font-bold">从数字里看见习惯</h1>
      </div>
      <div className="flex items-center gap-2">
        <div className="segmented">
          <button
            className={dimension === 'month' ? 'active' : ''}
            onClick={() => setDimension('month')}>按月</button>
          <button
            className={dimension === 'year' ? 'active' : ''}
            onClick={() => setDimension('year')}>按年</button>
        </div>
        <div className="flex items-center rounded-xl border border-slate-200 bg-white">
          <button className="p-2" onClick={() => step(-1)}>
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-20 text-center font-semibold">
            {dimension === 'month' ? displayPeriod : displayPeriod + ' 年'}
          </span>
          <button className="p-2" onClick={() => step(1)}>
            <ChevronRight size={18} />
          </button>
        </div>
      </div>
    </header>
    <div className="segmented">
      <button
        className={focus === 'expense' ? 'active' : ''}
        onClick={() => {
          setFocus('expense');
          setSelected(null);
        }}>支出</button>
      <button
        className={focus === 'income' ? 'active' : ''}
        onClick={() => {
          setFocus('income');
          setSelected(null);
        }}>收入</button>
    </div>
    <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {cards.map(([label, value, Icon]) => <div className="card p-4" key={label}>
        <div className="flex items-center gap-2 text-xs text-slate-400">
          <Icon size={15} />
          {label}
        </div>
        <p className="mt-2 text-xl font-bold nums">
          {value}
        </p>
      </div>)}
    </section>
    <section className="grid gap-4 lg:grid-cols-2">
      <div className="card p-4">
        <h2 className="font-bold">分类占比</h2>
        {stats.categoryStats.length ? <EChart option={pie} onClick={setSelected} /> : <div className="grid h-72 place-items-center text-slate-400">暂无数据</div>}
      </div>
      <div className="card p-4">
        <h2 className="font-bold">
          {dimension === 'month' ? '每日趋势' : '月度收支趋势'}
        </h2>
        <EChart option={trendOption} />
      </div>
    </section>
    <section className="card p-4">
      <h2 className="mb-3 font-bold">分类排行</h2>
      <div className="space-y-4">
        {stats.categoryStats.map((s, i) => <button
          key={s.category.id}
          className="block w-full text-left"
          onClick={() => setSelected(selected === s.category.id ? null : s.category.id)}>
          <div className="mb-1 flex items-center text-sm">
            <span className="mr-2 text-slate-400">
              {i + 1}
            </span>
            <b>
              {s.category.name}
            </b>
            <span className="ml-auto nums">
              {formatCents(s.amountCents)}

              <small className="ml-2 text-slate-400">
                {s.percentage.toFixed(1)}% · {s.count} 笔
              </small>
            </span>
          </div>
          <div className="h-2 rounded-full bg-slate-100">
            <div
              className="h-full rounded-full"
              style={{
                width: `${s.percentage}%`,
                background: s.category.color
              }} />
          </div>
        </button>)}
        {!stats.categoryStats.length && <p className="py-10 text-center text-slate-400">
          当前时段暂无
          {focus === 'expense' ? '支出' : '收入'}
        </p>}
      </div>
    </section>
    {selectedStat && <section className="card p-4">
      <div className="flex justify-between">
        <h2 className="font-bold">
          {selectedStat.category.name}
          明细
        </h2>
        <button className="text-sm text-teal-700" onClick={() => setSelected(null)}>收起</button>
      </div>
      <div className="mt-2 divide-y">
        {details.map(t => <button
          key={t.id}
          onClick={() => onEdit(t)}
          className="flex w-full justify-between rounded-lg px-2 py-3 text-left text-sm transition-colors hover:bg-teal-50">
          <span>
            {t.date} <span className="text-slate-400">
              {t.note}
            </span>
          </span>
          <b>
            {formatCents(t.amountCents)}
          </b>
        </button>)}
      </div>
    </section>}
  </div>;
}
