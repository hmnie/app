import React, { useState, useEffect } from 'react';
import { apiRequest, formatCurrency, formatDateTime, getFinanceTypeText, getFinanceTypeClass } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../components/ui/table';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { Plus, Trash2, Gift, AlertTriangle, Wallet } from 'lucide-react';

export default function Finance() {
  const [drivers, setDrivers] = useState([]);
  const [finance, setFinance] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState(null);
  const [formData, setFormData] = useState({
    driver_id: '',
    amount: '',
    type: 'bonus',
    reason: ''
  });

  const fetchData = async () => {
    try {
      const [driversData, financeData] = await Promise.all([
        apiRequest('/drivers'),
        apiRequest('/finance')
      ]);
      setDrivers(driversData);
      setFinance(financeData);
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
    if (!formData.driver_id || !formData.amount || !formData.reason) {
      toast.error('الرجاء تعبئة جميع الحقول');
      return;
    }

    try {
      await apiRequest('/finance', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          amount: parseFloat(formData.amount)
        })
      });
      toast.success(`تمت إضافة ${formData.type === 'bonus' ? 'المكافأة' : 'الخصم'} بنجاح`);
      fetchData();
      closeModal();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async () => {
    if (!selectedRecord) return;
    
    try {
      await apiRequest(`/finance/${selectedRecord.id}`, { method: 'DELETE' });
      toast.success('تم حذف السجل');
      fetchData();
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setFormData({ driver_id: '', amount: '', type: 'bonus', reason: '' });
  };

  const totalBonuses = finance
    .filter(f => f.type === 'bonus')
    .reduce((sum, f) => sum + f.amount, 0);

  const totalFines = finance
    .filter(f => f.type === 'fine')
    .reduce((sum, f) => sum + f.amount, 0);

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
    <div className="space-y-6 animate-fade-in" data-testid="finance-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">المكافآت والخصومات</h1>
          <p className="text-muted-foreground mt-1">
            إدارة المكافآت والغرامات للسائقين
          </p>
        </div>
        <Button onClick={() => setShowAddModal(true)} data-testid="add-finance-btn">
          <Plus className="w-4 h-4 ml-2" />
          إضافة مكافأة/خصم
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card className="metric-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">إجمالي المكافآت</p>
                <p className="text-3xl font-bold mt-2 number-display text-emerald-600">
                  {formatCurrency(totalBonuses)}
                </p>
              </div>
              <div className="stat-icon bg-emerald-500">
                <Gift className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="metric-card">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">إجمالي الخصومات</p>
                <p className="text-3xl font-bold mt-2 number-display text-rose-600">
                  {formatCurrency(totalFines)}
                </p>
              </div>
              <div className="stat-icon bg-rose-500">
                <AlertTriangle className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Finance History */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Wallet className="w-5 h-5 text-primary" />
            سجل المكافآت والخصومات
          </CardTitle>
        </CardHeader>
        <CardContent>
          {finance.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد سجلات بعد
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">السائق</TableHead>
                    <TableHead className="text-right">النوع</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">السبب</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                    <TableHead className="text-right">بواسطة</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {finance.map((record) => (
                    <TableRow key={record.id}>
                      <TableCell className="font-medium">{record.driver_name}</TableCell>
                      <TableCell>
                        <Badge className={getFinanceTypeClass(record.type)}>
                          {getFinanceTypeText(record.type)}
                        </Badge>
                      </TableCell>
                      <TableCell className={`font-bold number-display ${record.type === 'bonus' ? 'text-emerald-600' : 'text-rose-600'}`}>
                        {record.type === 'bonus' ? '+' : '-'}{formatCurrency(record.amount)}
                      </TableCell>
                      <TableCell>{record.reason}</TableCell>
                      <TableCell className="text-muted-foreground text-sm">
                        {formatDateTime(record.timestamp)}
                      </TableCell>
                      <TableCell className="text-muted-foreground">
                        {record.added_by}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive hover:text-destructive"
                          onClick={() => {
                            setSelectedRecord(record);
                            setShowDeleteDialog(true);
                          }}
                          data-testid={`delete-finance-${record.id}`}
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
            <DialogTitle>إضافة مكافأة/خصم</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>السائق *</Label>
              <Select 
                value={formData.driver_id} 
                onValueChange={(val) => setFormData({ ...formData, driver_id: val })}
              >
                <SelectTrigger data-testid="select-driver-finance">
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
            <div className="space-y-2">
              <Label>النوع</Label>
              <Select 
                value={formData.type} 
                onValueChange={(val) => setFormData({ ...formData, type: val })}
              >
                <SelectTrigger data-testid="select-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bonus">مكافأة</SelectItem>
                  <SelectItem value="fine">خصم/غرامة</SelectItem>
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
                data-testid="amount-input"
              />
            </div>
            <div className="space-y-2">
              <Label>السبب *</Label>
              <Input
                value={formData.reason}
                onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                placeholder="سبب المكافأة أو الخصم"
                data-testid="reason-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModal}>
                إلغاء
              </Button>
              <Button type="submit" data-testid="save-finance-btn">
                إضافة
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف السجل</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا السجل؟ سيتم تعديل رصيد السائق.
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
