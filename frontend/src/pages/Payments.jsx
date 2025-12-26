import React, { useState, useEffect } from 'react';
import { apiRequest, formatCurrency, formatDateTime } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { Plus, CreditCard, AlertCircle, CheckCircle } from 'lucide-react';

export default function Payments() {
  const [drivers, setDrivers] = useState([]);
  const [payments, setPayments] = useState([]);
  const [debts, setDebts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [formData, setFormData] = useState({
    driver_id: '',
    amount: '',
    notes: ''
  });

  const fetchData = async () => {
    try {
      const [driversData, paymentsData, debtsData] = await Promise.all([
        apiRequest('/drivers'),
        apiRequest('/payments'),
        apiRequest('/dashboard/debts')
      ]);
      setDrivers(driversData);
      setPayments(paymentsData);
      setDebts(debtsData);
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
    if (!formData.driver_id || !formData.amount) {
      toast.error('الرجاء تعبئة السائق والمبلغ');
      return;
    }

    try {
      await apiRequest('/payments', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          amount: parseFloat(formData.amount)
        })
      });
      toast.success('تم تسجيل التسديد بنجاح');
      fetchData();
      closeModal();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setFormData({ driver_id: '', amount: '', notes: '' });
  };

  const totalDebt = debts.reduce((sum, d) => sum + d.balance, 0);

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-32 rounded-xl" />
        <Skeleton className="h-96 rounded-xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" data-testid="payments-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">المستحقات والتسديد</h1>
          <p className="text-muted-foreground mt-1">
            متابعة مستحقات السائقين وتسجيل التسديدات
          </p>
        </div>
        <Button onClick={() => setShowAddModal(true)} data-testid="add-payment-btn">
          <Plus className="w-4 h-4 ml-2" />
          تسجيل تسديد
        </Button>
      </div>

      {/* Total Debt */}
      <Card className="metric-card border-rose-200">
        <CardContent className="p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm text-muted-foreground">إجمالي المستحقات المعلقة</p>
              <p className="text-3xl font-bold mt-2 number-display text-rose-600">
                {formatCurrency(totalDebt)}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                {debts.length} سائق لديه مستحقات
              </p>
            </div>
            <div className="stat-icon bg-rose-500">
              <AlertCircle className="w-6 h-6 text-white" />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Drivers with Debt */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertCircle className="w-5 h-5 text-rose-500" />
            السائقون الذين لم يسددوا
          </CardTitle>
        </CardHeader>
        <CardContent>
          {debts.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="w-16 h-16 text-emerald-500 mx-auto mb-4" />
              <p className="text-lg font-medium text-emerald-600">لا توجد مستحقات معلقة</p>
              <p className="text-muted-foreground">جميع السائقين قاموا بالتسديد</p>
            </div>
          ) : (
            <div className="space-y-3">
              {debts.map((driver) => (
                <div
                  key={driver.id}
                  className="flex items-center justify-between p-4 rounded-xl bg-rose-50 border border-rose-100"
                  data-testid={`debt-${driver.id}`}
                >
                  <div>
                    <h3 className="font-bold text-lg">{driver.name}</h3>
                    <p className="text-sm text-muted-foreground">
                      {driver.total_points} نقطة إجمالي
                    </p>
                  </div>
                  <div className="text-left">
                    <p className="text-2xl font-bold text-rose-600 number-display">
                      {formatCurrency(driver.balance)}
                    </p>
                    <Button 
                      size="sm" 
                      variant="outline"
                      className="mt-2"
                      onClick={() => {
                        setFormData({ driver_id: driver.id, amount: driver.balance.toString(), notes: '' });
                        setShowAddModal(true);
                      }}
                    >
                      تسديد كامل
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Payment History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-primary" />
            سجل التسديدات
          </CardTitle>
        </CardHeader>
        <CardContent>
          {payments.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد تسديدات مسجلة بعد
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">السائق</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">ملاحظات</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                    <TableHead className="text-right">بواسطة</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {payments.map((payment) => (
                    <TableRow key={payment.id}>
                      <TableCell className="font-medium">{payment.driver_name}</TableCell>
                      <TableCell className="font-bold text-emerald-600 number-display">
                        {formatCurrency(payment.amount)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {payment.notes || '-'}
                      </TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDateTime(payment.timestamp)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {payment.added_by}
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
            <DialogTitle>تسجيل تسديد</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>السائق *</Label>
              <Select 
                value={formData.driver_id} 
                onValueChange={(val) => {
                  const driver = drivers.find(d => d.id === val);
                  setFormData({ 
                    ...formData, 
                    driver_id: val,
                    amount: driver?.balance > 0 ? driver.balance.toString() : ''
                  });
                }}
              >
                <SelectTrigger data-testid="select-driver-payment">
                  <SelectValue placeholder="اختر السائق" />
                </SelectTrigger>
                <SelectContent>
                  {drivers.map((driver) => (
                    <SelectItem key={driver.id} value={driver.id}>
                      {driver.name} - رصيد: {formatCurrency(driver.balance)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>المبلغ (دينار عراقي) *</Label>
              <Input
                type="number"
                min="0"
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                placeholder="0"
                data-testid="payment-amount-input"
              />
            </div>
            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <Input
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات إضافية..."
                data-testid="payment-notes-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModal}>
                إلغاء
              </Button>
              <Button type="submit" data-testid="save-payment-btn">
                تسجيل التسديد
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
