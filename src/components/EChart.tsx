import { useEffect, useRef } from 'react';
import { init, use } from 'echarts/core';
import { PieChart, BarChart, LineChart } from 'echarts/charts';
import { TooltipComponent, LegendComponent, GridComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

use([PieChart, BarChart, LineChart, TooltipComponent, LegendComponent, GridComponent, CanvasRenderer]);
export function EChart({ option, onClick, className = 'h-72' }: { option: EChartsCoreOption; onClick?: (name: string) => void; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!ref.current) return; const chart = init(ref.current); chart.setOption(option); if (onClick) chart.on('click', p => onClick(String(p.name))); const observer = new ResizeObserver(() => chart.resize()); observer.observe(ref.current); return () => { observer.disconnect(); chart.dispose(); }; }, [option, onClick]);
  return <div ref={ref} className={className}/>;
}
