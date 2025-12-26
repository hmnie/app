import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest, formatNumber, formatCurrency } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import {
  Users,
  TrendingUp,
  Wallet,
  AlertCircle,
  Plus,
  RefreshCw,
  Trophy,
  Calendar,
  ArrowUpLeft,
  ArrowDownRight,
  Clock
} from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const COLORS = ['#0D9488', '#F97316', '#EAB308', '#EF4444'];

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState(null);
  const [ranking, setRanking] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = async () => {
    try {
      const [statsData, rankingData] = await Promise.all([
        apiRequest('/dashboard/stats'),
        apiRequest('/dashboard/ranking')
      ]);
      setStats(statsData);
      setRanking(rankingData.slice(0, 5));
    } catch (error) {
      toast.error('فشل في تحميل البيانات');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    fetchData();
  };

  const handleDailyTax = async () => {
    try {
      await apiRequest('/cron/daily-tax', { method: 'POST' });
      toast.success('تمت إضافة الجباية اليومية بنجاح');
      fetchData();
    } catch (error) {
      toast.error(error.message);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="flex justify-between items-center">
          <Skeleton className="h-10 w-48" />
          <Skeleton className="h-10 w-32" />
        </div>
        <div className="dashboard-grid">
          {[1, 2, 3, 4].map(i => (
            <Skeleton key={i} className="h-32 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: 'إجمالي السائقين',
      value: formatNumber(stats?.total_drivers || 0),
      subtitle: `${stats?.active_drivers || 0} مداوم`,
      icon: Users,
      color: 'bg-primary',
      trend: null
    },
    {
      title: 'نقاط اليوم',
      value: formatNumber(stats?.today_points || 0),
      subtitle: formatCurrency(stats?.today_amount || 0),
      icon: TrendingUp,
      color: 'bg-emerald-500',
      trend: 'up'
    },
    {
      title: 'صافي الربح',
      value: formatCurrency(stats?.net_profit || 0),
      subtitle: `من ${formatCurrency(stats?.total_company_earnings || 0)}`,
      icon: Wallet,
      color: 'bg-amber-500',
      trend: stats?.net_profit > 0 ? 'up' : 'down',
      adminOnly: true
    },
    {
      title: 'المستحقات المعلقة',
      value: formatCurrency(stats?.total_debt || 0),
      subtitle: `${stats?.drivers_with_debt || 0} سائق`,
      icon: AlertCircle,
      color: 'bg-rose-500',
      trend: null
    }
  ];

  const pieData = [
    { name: 'مداوم', value: stats?.active_drivers || 0 },
    { name: 'غير مداوم', value: (stats?.total_drivers || 0) - (stats?.active_drivers || 0) }
  ];

  return (
    <div className="space-y-6 animate-fade-in" data-testid="dashboard">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-foreground">لوحة التحكم</h1>
          <p className="text-muted-foreground mt-1">نظرة عامة على أداء الشركة</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleRefresh}
            disabled={refreshing}
            data-testid="refresh-btn"
          >
            <RefreshCw className={`w-4 h-4 ml-2 ${refreshing ? 'animate-spin' : ''}`} />
            تحديث
          </Button>
          {isAdmin() && (
            <Button
              size="sm"
              onClick={handleDailyTax}
              className="bg-primary hover:bg-primary/90"
              data-testid="daily-tax-btn"
            >
              <Clock className="w-4 h-4 ml-2" />
              إضافة جباية يومية
            </Button>
          )}
        </div>
      </div>

      {/* Stat Cards */}
      <div className="dashboard-grid">
        {statCards.filter(s => !s.adminOnly || isAdmin()).map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="metric-card card-hover" data-testid={`stat-card-${index}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-muted-foreground">{stat.title}</p>
                    <p className="text-2xl md:text-3xl font-bold mt-2 number-display">
                      {stat.value}
                    </p>
                    <p className="text-sm text-muted-foreground mt-1 flex items-center gap-1">
                      {stat.trend === 'up' && <ArrowUpLeft className="w-4 h-4 text-emerald-500" />}
                      {stat.trend === 'down' && <ArrowDownRight className="w-4 h-4 text-rose-500" />}
                      {stat.subtitle}
                    </p>
                  </div>
                  <div className={`stat-icon ${stat.color}`}>
                    <Icon className="w-6 h-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Charts & Ranking */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Top Drivers */}
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-amber-500" />
              أفضل السائقين
            </CardTitle>
            <Link to="/ranking">
              <Button variant="ghost" size="sm">
                عرض الكل
              </Button>
            </Link>
          </CardHeader>
          <CardContent>
            {ranking.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                لا يوجد سائقين بعد
              </div>
            ) : (
              <div className="space-y-3">
                {ranking.map((driver, index) => (
                  <div
                    key={driver.id}
                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                  >
                    <div className={`
                      w-10 h-10 rounded-full flex items-center justify-center font-bold text-white
                      ${index === 0 ? 'bg-amber-500' : index === 1 ? 'bg-stone-400' : index === 2 ? 'bg-amber-700' : 'bg-primary'}
                    `}>
                      {index + 1}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium">{driver.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {formatNumber(driver.total_points)} نقطة
                      </p>
                    </div>
                    <div className="text-left">
                      <p className="font-bold text-primary number-display">
                        {formatCurrency(driver.total_earnings)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Driver Status Pie */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users className="w-5 h-5 text-primary" />
              حالة السائقين
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-48">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex justify-center gap-6 mt-4">
              {pieData.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-2">
                  <div 
                    className="w-3 h-3 rounded-full" 
                    style={{ backgroundColor: COLORS[index] }}
                  />
                  <span className="text-sm text-muted-foreground">
                    {entry.name}: {entry.value}
                  </span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Actions */}
      <Card>
        <CardHeader>
          <CardTitle>إجراءات سريعة</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Link to="/drivers" className="quick-action-btn" data-testid="quick-add-driver">
              <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                <Plus className="w-6 h-6 text-primary" />
              </div>
              <span className="font-medium">إضافة سائق</span>
            </Link>
            <Link to="/points" className="quick-action-btn" data-testid="quick-add-points">
              <div className="w-12 h-12 rounded-full bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp className="w-6 h-6 text-emerald-500" />
              </div>
              <span className="font-medium">إضافة نقاط</span>
            </Link>
            <Link to="/finance" className="quick-action-btn" data-testid="quick-finance">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 flex items-center justify-center">
                <Wallet className="w-6 h-6 text-amber-500" />
              </div>
              <span className="font-medium">مكافأة/خصم</span>
            </Link>
            <Link to="/ranking" className="quick-action-btn" data-testid="quick-ranking">
              <div className="w-12 h-12 rounded-full bg-rose-500/10 flex items-center justify-center">
                <Trophy className="w-6 h-6 text-rose-500" />
              </div>
              <span className="font-medium">ترتيب السائقين</span>
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
