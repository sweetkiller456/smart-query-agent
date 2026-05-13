import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { BarChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useState } from 'react';

echarts.use([BarChart, LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

interface MonthlySalesChartProps {
  data: { month: string; revenue: number; orders: number }[];
}

export function MonthlySalesChart({ data }: MonthlySalesChartProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setIsDark(document.documentElement.classList.contains('dark'));
    return () => observer.disconnect();
  }, []);

  const textColor = isDark ? '#a3a3a3' : '#737373';
  const axisLineColor = isDark ? '#404040' : '#e5e5e5';

  const option = {
    tooltip: {
      trigger: 'axis' as const,
      axisPointer: { type: 'cross' },
      backgroundColor: isDark ? '#1c1c1c' : '#fff',
      borderColor: isDark ? '#404040' : '#e5e5e5',
      textStyle: { color: isDark ? '#fafafa' : '#171717', fontSize: 12 },
    },
    legend: {
      data: ['营收金额', '订单数量'],
      textStyle: { color: textColor, fontSize: 12 },
      top: 0,
      right: 0,
    },
    grid: { top: 40, right: 60, bottom: 30, left: 50 },
    xAxis: {
      type: 'category' as const,
      data: data.map(d => d.month),
      axisLine: { lineStyle: { color: axisLineColor } },
      axisLabel: { color: textColor, fontSize: 11 },
    },
    yAxis: [
      {
        type: 'value' as const,
        name: '营收(元)',
        nameTextStyle: { color: textColor, fontSize: 11 },
        axisLine: { show: false },
        axisLabel: {
          color: textColor,
          fontSize: 11,
          formatter: (v: number) => v >= 10000 ? `${(v / 10000).toFixed(0)}万` : `${v}`,
        },
        splitLine: { lineStyle: { color: axisLineColor, type: 'dashed' } },
      },
      {
        type: 'value' as const,
        name: '订单(笔)',
        nameTextStyle: { color: textColor, fontSize: 11 },
        axisLine: { show: false },
        axisLabel: { color: textColor, fontSize: 11 },
        splitLine: { show: false },
      },
    ],
    series: [
      {
        name: '营收金额',
        type: 'bar',
        yAxisIndex: 0,
        data: data.map(d => d.revenue),
        barWidth: '35%',
        itemStyle: {
          borderRadius: [6, 6, 0, 0],
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#60a5fa' },
            { offset: 1, color: '#3b82f680' },
          ]),
        },
      },
      {
        name: '订单数量',
        type: 'line',
        yAxisIndex: 1,
        data: data.map(d => d.orders),
        smooth: true,
        symbol: 'circle',
        symbolSize: 8,
        lineStyle: { width: 2, color: '#f59e0b' },
        itemStyle: { color: '#f59e0b', borderWidth: 2, borderColor: isDark ? '#1c1c1c' : '#fff' },
        areaStyle: {
          color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#f59e0b30' },
            { offset: 1, color: '#f59e0b05' },
          ]),
        },
      },
    ],
  };

  return (
    <div
      className="rounded-xl p-4"
      style={{
        backgroundColor: 'var(--td-bg-color-container)',
        border: '1px solid var(--td-component-stroke)',
      }}
    >
      <h3 className="text-sm font-semibold mb-3" style={{ color: 'var(--td-text-color-primary)' }}>
        月度销售趋势
      </h3>
      <ReactEChartsCore echarts={echarts} option={option} style={{ height: 280 }} />
    </div>
  );
}
