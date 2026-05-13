import ReactEChartsCore from 'echarts-for-react/lib/core';
import * as echarts from 'echarts/core';
import { RadarChart } from 'echarts/charts';
import { RadarComponent, TooltipComponent, LegendComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useState } from 'react';

echarts.use([RadarChart, RadarComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

const INDICATOR = [
  { name: '订单金额', max: 100 },
  { name: '订单数量', max: 100 },
  { name: '平均客单', max: 100 },
  { name: '品类宽度', max: 100 },
  { name: '活跃度', max: 100 },
];

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];

interface CustomerRadarChartProps {
  data: { name: string; value: number[] }[];
}

export function CustomerRadarChart({ data }: CustomerRadarChartProps) {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains('dark'));
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    setIsDark(document.documentElement.classList.contains('dark'));
    return () => observer.disconnect();
  }, []);

  const splitLineColor = isDark ? '#404040' : '#e5e5e5';
  const nameColor = isDark ? '#a3a3a3' : '#737373';

  const option = {
    tooltip: {
      backgroundColor: isDark ? '#1c1c1c' : '#fff',
      borderColor: isDark ? '#404040' : '#e5e5e5',
      textStyle: { color: isDark ? '#fafafa' : '#171717', fontSize: 12 },
    },
    legend: {
      data: data.map(d => d.name),
      bottom: 0,
      textStyle: { color: nameColor, fontSize: 11 },
      itemWidth: 12,
      itemHeight: 8,
    },
    radar: {
      indicator: INDICATOR,
      shape: 'polygon' as const,
      radius: '60%',
      splitNumber: 4,
      axisName: { color: nameColor, fontSize: 11 },
      splitLine: { lineStyle: { color: splitLineColor } },
      splitArea: { show: false },
      axisLine: { lineStyle: { color: splitLineColor } },
    },
    series: [
      {
        type: 'radar',
        data: data.map((item, index) => ({
          name: item.name,
          value: item.value,
          symbol: 'circle',
          symbolSize: 4,
          lineStyle: { width: 2, color: COLORS[index % COLORS.length] },
          itemStyle: { color: COLORS[index % COLORS.length] },
          areaStyle: { color: `${COLORS[index % COLORS.length]}15` },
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
        TOP5 客户画像雷达图
      </h3>
      <ReactEChartsCore echarts={echarts} option={option} style={{ height: 320 }} />
    </div>
  );
}
