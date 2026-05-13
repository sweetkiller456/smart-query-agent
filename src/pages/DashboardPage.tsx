import { Loading } from 'tdesign-react';
import { useDashboard } from '../hooks/useDashboard';
import { KpiCards } from '../components/dashboard/KpiCards';
import { MonthlySalesChart } from '../components/dashboard/MonthlySalesChart';
import { CustomerRadarChart } from '../components/dashboard/CustomerRadarChart';
import { CategoryPieChart } from '../components/dashboard/CategoryPieChart';
import { OrderStatusChart } from '../components/dashboard/OrderStatusChart';
import { CustomerBarChart } from '../components/dashboard/CustomerBarChart';

export function DashboardPage() {
  const { data, loading, error } = useDashboard();

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <Loading size="large" />
          <span className="text-sm" style={{ color: 'var(--td-text-color-secondary)' }}>
            加载看板数据...
          </span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <div className="text-center">
          <p className="text-sm" style={{ color: 'var(--td-error-color)' }}>
            加载失败: {error || '未知错误'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* 标题 */}
        <div>
          <h2 className="text-xl font-bold" style={{ color: 'var(--td-text-color-primary)' }}>
            数据看板
          </h2>
          <p className="text-sm mt-1" style={{ color: 'var(--td-text-color-secondary)' }}>
            业务数据实时概览
          </p>
        </div>

        {/* KPI 卡片 */}
        <KpiCards data={data.kpi} />

        {/* 月度趋势（复杂图1：双轴复合图） */}
        <MonthlySalesChart data={data.monthlySales} />

        {/* 客户雷达图（复杂图2） + 客户贡献柱状图 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CustomerRadarChart data={data.radarData} />
          <CustomerBarChart data={data.customerContribution} />
        </div>

        {/* 品类饼图 + 订单状态 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <CategoryPieChart data={data.categoryRevenue} />
          <OrderStatusChart data={data.orderStatus} />
        </div>
      </div>
    </div>
  );
}
