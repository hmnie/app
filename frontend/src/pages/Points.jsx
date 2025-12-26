import React, { useState, useEffect } from 'react';
import { apiRequest, formatNumber, formatCurrency, formatDateTime } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Plus, 
  TrendingUp, 
  Trash2,
  Calculator,
  Clock
} from 'lucide-react';

export default function Points() {
  const [drivers, setDrivers] = useState([]);
  const [points, setPoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedPoint, setSelectedPoint] = useState(null);
  const [formData, setFormData] = useState({
    driver_id: '',
    order_points: 1,
    daily_tax_points: 0,
    reason: ''
  });

  const fetchData = async () => {
    try {
      const [driversData, pointsData] = await Promise.all([
        apiRequest('/drivers'),
        apiRequest('/points')
      ]);
      setDrivers(driversData);
      setPoints(pointsData);
    } catch (error) {
      toast.error('فشل في تحميل البيانات');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.driver_id) {
      toast.error('الرجاء اختيار السائق');
      return;
    }
    if (formData.order_points < 0 || formData.daily_tax_points < 0) {
      toast.error('لا يمكن إدخال قيم سالبة');
      return;
    }

    try {
      await apiRequest('/points', {
        method: 'POST',
        body: JSON.stringify(formData)
      });
      toast.success('تمت إضافة النقاط بنجاح');
      fetchData();
      closeModal();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async () => {
    if (!selectedPoint) return;
    
    try {
      await apiRequest(`/points/${selectedPoint.id}`, { method: 'DELETE' });
      toast.success('تم حذف النقاط');
      fetchData();
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setFormData({ driver_id: '', order_points: 1, daily_tax_points: 0, reason: '' });
  };

  // Quick add points for specific driver
  const quickAddPoint = async (driverId) => {
    try {
      await apiRequest('/points', {
        method: 'POST',
        body: JSON.stringify({
          driver_id: driverId,
          order_points: 1,
          daily_tax_points: 0,
          reason: 'إضافة سريعة'
        })
      });
      toast.success('تمت إضافة نقطة');
      fetchData();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const totalTodayPoints = points
    .filter(p => p.date === new Date().toISOString().split('T')[0])
    .reduce((sum, p) => sum + p.total_points, 0);

  const totalTodayAmount = totalTodayPoints * 250;

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Skeleton className="h-32 rounded-xl" />
          <Skeleton className="h-32 rounded-xl" />
        </div>
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" data-testid="points-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">النقاط والحسابات</h1>
          <p className="text-muted-foreground mt-1">
            إدارة نقاط السائقين وحساباتهم
          </p>
        </div>
        <Button onClick={() => setShowAddModal(true)} data-testid="add-points-btn">
          <Plus className="w-4 h-4 ml-2" />
          إضافة نقاط
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="metric-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">نقاط اليوم</p>
                <p className="text-3xl font-bold mt-2 number-display">
                  {formatNumber(totalTodayPoints)}
                </p>
                <p className="text-sm text-muted-foreground mt-1">نقطة</p>
              </div>
              <div className="stat-icon bg-primary">
                <TrendingUp className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="metric-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">مبلغ اليوم</p>
                <p className="text-3xl font-bold mt-2 number-display text-primary">
                  {formatCurrency(totalTodayAmount)}
                </p>
                <p className="text-sm text-muted-foreground mt-1">250 دينار/نقطة</p>
              </div>
              <div className="stat-icon bg-emerald-500">
                <Calculator className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Quick Add Section */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            إضافة سريعة (نقطة واحدة)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {drivers.filter(d => d.status === 'active').map((driver) => (
              <Button
                key={driver.id}
                variant="outline"
                className="h-auto py-3 flex-col gap-1 hover:border-primary hover:bg-primary/5"
                onClick={() => quickAddPoint(driver.id)}
                data-testid={`quick-add-${driver.id}`}
              >
                <span className="font-medium">{driver.name}</span>
                <span className="text-xs text-muted-foreground number-display">
                  {formatNumber(driver.total_points)} نقطة
                </span>
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Points History */}
      <Card>
        <CardHeader>
          <CardTitle>سجل النقاط</CardTitle>
        </CardHeader>
        <CardContent>
          {points.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد نقاط مسجلة بعد
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">السائق</TableHead>
                    <TableHead className="text-right">نقاط الطلبات</TableHead>
                    <TableHead className="text-right">نقاط الجباية</TableHead>
                    <TableHead className="text-right">المجموع</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">السبب</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                    <TableHead className="text-right">بواسطة</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {points.slice(0, 50).map((point) => (
                    <TableRow key={point.id}>
                      <TableCell className="font-medium">{point.driver_name}</TableCell>
                      <TableCell className="number-display">{point.order_points}</TableCell>
                      <TableCell className="number-display">{point.daily_tax_points}</TableCell>
                      <TableCell className="font-bold number-display">{point.total_points}</TableCell>
                      <TableCell className="font-bold text-primary number-display">
                        {formatCurrency(point.amount)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {point.reason || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDateTime(point.timestamp)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {point.added_by}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setSelectedPoint(point);
                            setShowDeleteDialog(true);
                          }}
                          data-testid={`delete-point-${point.id}`}
                        >
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Modal */}
      <Dialog open={showAddModal} onOpenChange={closeModal}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>إضافة نقاط</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>السائق *</Label>
              <Select 
                value={formData.driver_id} 
                onValueChange={(val) => setFormData({ ...formData, driver_id: val })}
              >
                <SelectTrigger data-testid="select-driver">
                  <SelectValue placeholder="اختر السائق" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map((driver) => (
                    <SelectItem key={driver.id} value={driver.id}>
                      {driver.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>نقاط الطلبات</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.order_points}
                  onChange={(e) => setFormData({ ...formData, order_points: parseInt(e.target.value) || 0 })}
                  data-testid="order-points-input"
                />
              </div>
              <div className="space-y-2">
                <Label>نقاط الجباية</Label>
                <Input
                  type="number"
                  min="0"
                  value={formData.daily_tax_points}
                  onChange={(e) => setFormData({ ...formData, daily_tax_points: parseInt(e.target.value) || 0 })}
                  data-testid="tax-points-input"
                />
              </div>
            </div>
            <div className="p-3 bg-muted rounded-lg">
              <p className="text-sm text-muted-foreground">المجموع</p>
              <p className="text-xl font-bold number-display">
                {formData.order_points + formData.daily_tax_points} نقطة = {formatCurrency((formData.order_points + formData.daily_tax_points) * 250)}
              </p>
            </div>
            <div className="space-y-2">
              <Label>السبب (اختياري)</Label>
              <Input
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="سبب إضافة النقاط"
                data-testid="reason-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModal}>
                إلغاء
              </Button>
              <Button type="submit" data-testid="save-points-btn">
                إضافة النقاط
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف النقاط</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف {selectedPoint?.total_points} نقطة من {selectedPoint?.driver_name}؟
              سيتم خصم المبلغ من رصيد السائق.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-destructive hover:bg-destructive/90"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
