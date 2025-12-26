import React, { useState, useEffect } from 'react';
import { apiRequest, formatNumber, formatCurrency } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { Trophy, Medal, TrendingUp, Calendar } from 'lucide-react';

export default function Ranking() {
  const [drivers, setDrivers] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const data = await apiRequest('/dashboard/ranking');
      setDrivers(data);
    } catch (error) {
      toast.error('فشل في تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map(i => (
            <Skeleton key={i} className="h-24 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  const getRankStyle = (index) => {
    if (index === 0) return 'from-amber-400 to-amber-600 text-white shadow-amber-200';
    if (index === 1) return 'from-stone-300 to-stone-500 text-white shadow-stone-200';
    if (index === 2) return 'from-amber-600 to-amber-800 text-white shadow-amber-200';
    return 'from-primary to-primary/80 text-white';
  };

  const getRankIcon = (index) => {
    if (index === 0) return '🥇';
    if (index === 1) return '🥈';
    if (index === 2) return '🥉';
    return `#${index + 1}`;
  };

  return (
    <div className="space-y-6 animate-fade-in" data-testid="ranking-page">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-3">
          <Trophy className="w-8 h-8 text-amber-500" />
          ترتيب السائقين
        </h1>
        <p className="text-muted-foreground mt-1">
          مرتبين حسب إجمالي النقاط
        </p>
      </div>

      {/* Top 3 */}
      {drivers.length >= 3 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {/* Second Place */}
          <Card className="md:order-1 md:mt-8">
            <CardContent className="p-6 text-center">
              <div className="text-4xl mb-2">🥈</div>
              <h3 className="text-xl font-bold">{drivers[1]?.name}</h3>
              <p className="text-2xl font-bold text-primary mt-2 number-display">
                {formatNumber(drivers[1]?.total_points)} نقطة
              </p>
              <p className="text-muted-foreground mt-1">
                {formatCurrency(drivers[1]?.total_earnings)}
              </p>
            </CardContent>
          </Card>

          {/* First Place */}
          <Card className="md:order-2 border-2 border-amber-400 shadow-lg">
            <CardContent className="p-6 text-center">
              <div className="text-5xl mb-2">🥇</div>
              <h3 className="text-2xl font-bold">{drivers[0]?.name}</h3>
              <p className="text-3xl font-bold text-amber-500 mt-2 number-display">
                {formatNumber(drivers[0]?.total_points)} نقطة
              </p>
              <p className="text-muted-foreground mt-1">
                {formatCurrency(drivers[0]?.total_earnings)}
              </p>
              <Badge className="mt-3 bg-amber-100 text-amber-700">الأول</Badge>
            </CardContent>
          </Card>

          {/* Third Place */}
          <Card className="md:order-3 md:mt-8">
            <CardContent className="p-6 text-center">
              <div className="text-4xl mb-2">🥉</div>
              <h3 className="text-xl font-bold">{drivers[2]?.name}</h3>
              <p className="text-2xl font-bold text-primary mt-2 number-display">
                {formatNumber(drivers[2]?.total_points)} نقطة
              </p>
              <p className="text-muted-foreground mt-1">
                {formatCurrency(drivers[2]?.total_earnings)}
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Full List */}
      <Card>
        <CardHeader>
          <CardTitle>القائمة الكاملة</CardTitle>
        </CardHeader>
        <CardContent>
          {drivers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا يوجد سائقين بعد
            </div>
          ) : (
            <div className="space-y-3">
              {drivers.map((driver, index) => (
                <div
                  key={driver.id}
                  className={`
                    flex items-center gap-4 p-4 rounded-xl transition-all
                    ${index < 3 ? 'bg-muted/50' : 'hover:bg-muted/30'}
                  `}
                  data-testid={`rank-${index + 1}`}
                >
                  {/* Rank */}
                  <div className={`
                    w-12 h-12 rounded-full flex items-center justify-center font-bold text-lg
                    bg-gradient-to-br ${getRankStyle(index)} shadow-lg
                  `}>
                    {index < 3 ? getRankIcon(index) : index + 1}
                  </div>

                  {/* Driver Info */}
                  <div className="flex-1">
                    <h3 className="font-bold text-lg">{driver.name}</h3>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground mt-1">
                      <span className="flex items-center gap-1">
                        <TrendingUp className="w-4 h-4" />
                        {formatNumber(driver.total_points)} نقطة
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar className="w-4 h-4" />
                        {driver.vacations_used} إجازة
                      </span>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="text-left">
                    <p className="font-bold text-xl text-primary number-display">
                      {formatCurrency(driver.total_earnings)}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      رصيد: {formatCurrency(driver.balance)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
