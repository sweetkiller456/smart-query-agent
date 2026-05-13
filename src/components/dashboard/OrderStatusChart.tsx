import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { PieChart } from 'echarts/charts';
import { TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useState } from 'react';

echarts.use([PieChart, TooltipComponent, LegendComponent, CanvasRenderer]);

const STATUS_COLORS: Record<string, string> = {
  '已完成': '#10b981',
  '待发货': '#3b82f6',
  '处理中': '#f59e0b',
  '已取消': '#ef4444',
  '待处理': '#8b5cf6',
};

interface OrderStatusChartProps {
  data: { status: string; count: number }[];
}

export function OrderStatusChart({ data }: OrderStatusChartProps) {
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

  const option = {
    tooltip: {
      trigger: 'item' as const,
      formatter: '{b}: {c} 笔 ({d}%)',
      backgroundColor: isDark ? '#1c1c1c' : '#fff',
      borderColor: isDark ? '#404040' : '#e5e5e5',
      textStyle: { color: isDark ? '#fafafa' : '#171717', fontSize: 12 },
    },
    legend: {
      orient: 'vertical' as const,
      right: 10,
      top: 'center',
      textStyle: { color: textColor, fontSize: 11 },
      itemWidth: 10,
      itemHeight: 10,
    },
    series: [
      {
        type: 'pie',
        radius: ['40%', '65%'],
        center: ['35%', '50%'],
        avoidLabelOverlap: false,
        label: { show: false },
        emphasis: {
          label: { show: true, fontSize: 13, fontWeight: 'bold' },
        },
        labelLine: { show: false },
        data: data.map(item => ({
          name: item.status,
          value: item.count,
          itemStyle: { color: STATUS_COLORS[item.status] || '#6b7280' },
        })),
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
        订单状态分布
      </h3>
      <ReactEChartsCore echarts={echarts} option={option} style={{ height: 240 }} />
    </div>
  );
}
