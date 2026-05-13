import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { BarChart } from 'echarts/charts';
import { GridComponent, TooltipComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useState } from 'react';

echarts.use([BarChart, GridComponent, TooltipComponent, CanvasRenderer]);

interface CustomerBarChartProps {
  data: { name: string; revenue: number; orderCount: number }[];
}

export function CustomerBarChart({ data }: CustomerBarChartProps) {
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

  // 截取客户名
  const names = data.map(d => d.name.length > 8 ? d.name.slice(0, 8) + '...' : d.name);
  const values = data.map(d => d.revenue);

  const option = {
    tooltip: {
      trigger: 'axis' as const,
      backgroundColor: isDark ? '#1c1c1c' : '#fff',
      borderColor: isDark ? '#404040' : '#e5e5e5',
      textStyle: { color: isDark ? '#fafafa' : '#171717', fontSize: 12 },
      formatter: (params: any) => {
        const p = params[0];
        const item = data[p.dataIndex];
        return `${item.name}<br/>营收: ¥${item.revenue.toLocaleString()}<br/>订单: ${item.orderCount} 笔`;
      },
    },
    grid: { top: 10, right: 20, bottom: 30, left: 10, containLabel: true },
    xAxis: {
      type: 'value' as const,
      axisLine: { show: false },
      axisLabel: {
        color: textColor,
        fontSize: 11,
        formatter: (v: number) => v >= 10000 ? `${(v / 10000).toFixed(0)}万` : `${v}`,
      },
      splitLine: { lineStyle: { color: axisLineColor, type: 'dashed' } },
    },
    yAxis: {
      type: 'category' as const,
      data: names.reverse(),
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: textColor, fontSize: 11 },
    },
    series: [
      {
        type: 'bar',
        data: values.reverse(),
        barWidth: 18,
        itemStyle: {
          borderRadius: [0, 6, 6, 0],
          color: (params: any) => {
            const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#6366f1', '#84cc16', '#f43f5e'];
            return colors[params.dataIndex % colors.length];
          },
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
        客户贡献排名
      </h3>
      <ReactEChartsCore echarts={echarts} option={option} style={{ height: 240 }} />
    </div>
  );
}
