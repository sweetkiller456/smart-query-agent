import { TrendingUp, ShoppingCart, Users, UserCheck, PackageCheck } from 'lucide-react';

interface KpiCardsProps {
  data: {
    totalOrders: number;
    totalRevenue: number;
    totalCustomers: number;
    totalEmployees: number;
    completedOrders: number;
  };
}

const cards = [
  { key: 'totalRevenue' as const, label: '总营收', icon: TrendingUp, format: (v: number) => `¥${(v / 10000).toFixed(1)}万`, color: '#3b82f6' },
  { key: 'totalOrders' as const, label: '总订单', icon: ShoppingCart, format: (v: number) => `${v} 笔`, color: '#10b981' },
  { key: 'totalCustomers' as const, label: '客户数', icon: Users, format: (v: number) => `${v} 家`, color: '#f59e0b' },
  { key: 'completedOrders' as const, label: '已完成', icon: PackageCheck, format: (v: number) => `${v} 笔`, color: '#8b5cf6' },
  { key: 'totalEmployees' as const, label: '在职员工', icon: UserCheck, format: (v: number) => `${v} 人`, color: '#ec4899' },
];

export function KpiCards({ data }: KpiCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map(card => (
        <div
          key={card.key}
          className="rounded-xl p-4 transition-all"
          style={{
            backgroundColor: 'var(--td-bg-color-container)',
            border: '1px solid var(--td-component-stroke)',
          }}
        >
          <div className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0"
              style={{ backgroundColor: `${card.color}15` }}
            >
              <card.icon size={20} style={{ color: card.color }} />
            </div>
            <div className="min-w-0">
              <div className="text-xs" style={{ color: 'var(--td-text-color-secondary)' }}>
                {card.label}
              </div>
              <div className="text-lg font-bold truncate" style={{ color: 'var(--td-text-color-primary)' }}>
                {card.format(data[card.key])}
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
