import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { PieChart } from 'echarts/charts';
import { TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useState } from 'react';

echarts.use([PieChart, TooltipComponent, LegendComponent, CanvasRenderer]);

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

interface CategoryPieChartProps {
  data: { category: string; revenue: number }[];
}

export function CategoryPieChart({ data }: CategoryPieChartProps) {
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
      formatter: '{b}: ¥{c} ({d}%)',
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
        data: data.map((item, index) => ({
          name: item.category,
          value: item.revenue,
          itemStyle: { color: COLORS[index % COLORS.length] },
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
        产品品类销售占比
      </h3>
      <ReactEChartsCore echarts={echarts} option={option} style={{ height: 240 }} />
    </div>
  );
}
