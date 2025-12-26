import React, { useState, useEffect } from 'react';
import { apiRequest, formatDateTime } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { ClipboardList, Plus, Edit, Trash2, RefreshCw, DollarSign, Users } from 'lucide-react';

const actionIcons = {
  'إضافة سائق': Plus,
  'تعديل سائق': Edit,
  'حذف سائق': Trash2,
  'إضافة نقاط': Plus,
  'حذف نقاط': Trash2,
  'إضافة مكافأة': Plus,
  'إضافة خصم': Trash2,
  'تحديث حضور': RefreshCw,
  'إضافة مصروف': DollarSign,
  'جباية يومية': RefreshCw,
  default: ClipboardList
};

export default function AuditLogs() {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchLogs = async () => {
    try {
      const data = await apiRequest('/audit-logs');
      setLogs(data);
    } catch (error) {
      toast.error('فشل في تحميل سجل العمليات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, []);

  const getActionColor = (action) => {
    if (action.includes('إضافة') || action.includes('مكافأة')) return 'bg-emerald-100 text-emerald-700';
    if (action.includes('حذف') || action.includes('خصم')) return 'bg-rose-100 text-rose-700';
    if (action.includes('تعديل') || action.includes('تحديث')) return 'bg-amber-100 text-amber-700';
    return 'bg-stone-100 text-stone-700';
  };

  const getActionIcon = (action) => {
    for (const key in actionIcons) {
      if (action.includes(key)) return actionIcons[key];
    }
    return actionIcons.default;
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" data-testid="audit-logs-page">
      {/* Header */}
      <div>
        <h1 className="text-2xl md:text-3xl font-bold flex items-center gap-3">
          <ClipboardList className="w-8 h-8 text-primary" />
          سجل العمليات
        </h1>
        <p className="text-muted-foreground mt-1">
          تتبع جميع العمليات التي تمت في النظام
        </p>
      </div>

      {/* Logs Table */}
      <Card>
        <CardHeader>
          <CardTitle>العمليات الأخيرة</CardTitle>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد عمليات مسجلة بعد
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">العملية</TableHead>
                    <TableHead className="text-right">التفاصيل</TableHead>
                    <TableHead className="text-right">المستخدم</TableHead>
                    <TableHead className="text-right">التاريخ والوقت</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => {
                    const Icon = getActionIcon(log.action);
                    return (
                      <TableRow key={log.id}>
                        <TableCell>
                          <Badge className={`${getActionColor(log.action)} flex items-center gap-1 w-fit`}>
                            <Icon className="w-3 h-3" />
                            {log.action}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-md truncate">
                          {log.details || '-'}
                        </TableCell>
                        <TableCell className="font-medium">
                          {log.admin_name}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDateTime(log.timestamp)}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
