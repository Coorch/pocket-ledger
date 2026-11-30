import { useEffect, useRef } from 'react';
import { init, use, type EChartsCoreOption } from 'echarts/core';
import { PieChart, BarChart, LineChart } from 'echarts/charts';
import { TooltipComponent, LegendComponent, GridComponent, GraphicComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
use([PieChart, BarChart, LineChart, TooltipComponent, LegendComponent, GridComponent, GraphicComponent, CanvasRenderer]);
interface Props {
  option: EChartsCoreOption;
  onClick?: (categoryId: string) => void;
  className?: string;
}
export function EChart({
  option,
  onClick,
  className = 'h-72'
}: Props) {
  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<ReturnType<typeof init> | null>(null);
  const click = useRef(onClick);
  useEffect(() => {
    click.current = onClick;
  }, [onClick]);
  useEffect(() => {
    if (!container.current) return;
    const chart = init(container.current);
    instance.current = chart;
    chart.on('click', ({
      data
    }) => {
      if (data && typeof data === 'object' && 'categoryId' in data && typeof data.categoryId === 'string') {
        click.current?.(data.categoryId);
      }
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(container.current);
    return () => {
      observer.disconnect();
      chart.dispose();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    instance.current?.setOption(option, true);
  }, [option]);
  return <div ref={container} className={className} />;
}
