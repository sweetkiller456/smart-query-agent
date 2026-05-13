import { useState, useEffect } from 'react';

export interface DashboardData {
  kpi: {
    totalOrders: number;
    totalRevenue: number;
    totalCustomers: number;
    totalEmployees: number;
    completedOrders: number;
  };
  monthlySales: { month: string; revenue: number; orders: number }[];
  customerContribution: { name: string; revenue: number; orderCount: number }[];
  categoryRevenue: { category: string; revenue: number }[];
  orderStatus: { status: string; count: number }[];
  radarData: { name: string; value: number[] }[];
}

export function useDashboard() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const res = await fetch('/api/dashboard');
        if (!res.ok) throw new Error('获取数据失败');
        const json = await res.json();
        setData(json);
      } catch (err: any) {
        setError(err.message || '未知错误');
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return { data, loading, error };
}
