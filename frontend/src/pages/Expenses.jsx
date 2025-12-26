import React, { useState, useEffect } from 'react';
import { apiRequest, formatCurrency, formatDateTime, getCategoryText } from '../lib/utils';
import { useAuth } from '../context/AuthContext';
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
import { Plus, Trash2, FileText, Fuel, Wrench, Home, CreditCard, MoreHorizontal } from 'lucide-react';

const categoryIcons = {
  fuel: Fuel,
  maintenance: Wrench,
  rent: Home,
  credit: CreditCard,
  other: MoreHorizontal
};

export default function Expenses() {
  const { isAdmin } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);
  const [formData, setFormData] = useState({
    amount: '',
    description: '',
    category: 'other'
  });

  const fetchExpenses = async () => {
    try {
      const data = await apiRequest('/expenses');
      setExpenses(data);
    } catch (error) {
      toast.error('فشل في تحميل المصاريف');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchExpenses();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.amount || !formData.description) {
      toast.error('الرجاء تعبئة جميع الحقول');
      return;
    }

    try {
      await apiRequest('/expenses', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          amount: parseFloat(formData.amount)
        })
      });
      toast.success('تمت إضافة المصروف بنجاح');
      fetchExpenses();
      closeModal();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async () => {
    if (!selectedExpense) return;
    
    try {
      await apiRequest(`/expenses/${selectedExpense.id}`, { method: 'DELETE' });
      toast.success('تم حذف المصروف');
      fetchExpenses();
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const closeModal = () => {
    setShowAddModal(false);
    setFormData({ amount: '', description: '', category: 'other' });
  };

  const totalExpenses = expenses.reduce((sum, e) => sum + e.amount, 0);

  const expensesByCategory = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] || 0) + e.amount;
    return acc;
  }, {});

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
    <div className="space-y-6 animate-fade-in" data-testid="expenses-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">المصاريف</h1>
          <p className="text-muted-foreground mt-1">
            إدارة مصاريف المكتب والشركة
          </p>
        </div>
        {isAdmin() && (
          <Button onClick={() => setShowAddModal(true)} data-testid="add-expense-btn">
            <Plus className="w-4 h-4 ml-2" />
            إضافة مصروف
          </Button>
        )}
      </div>

      {/* Total & Categories */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="metric-card md:col-span-2 lg:col-span-1">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground">إجمالي المصاريف</p>
                <p className="text-3xl font-bold mt-2 number-display text-rose-600">
                  {formatCurrency(totalExpenses)}
                </p>
              </div>
              <div className="stat-icon bg-rose-500">
                <FileText className="w-6 h-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">المصاريف حسب الفئة</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {['fuel', 'maintenance', 'rent', 'credit', 'other'].map((cat) => {
                const Icon = categoryIcons[cat];
                return (
                  <div 
                    key={cat} 
                    className="p-3 rounded-lg bg-muted/50 text-center"
                  >
                    <Icon className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
                    <p className="text-xs text-muted-foreground">{getCategoryText(cat)}</p>
                    <p className="font-bold number-display text-sm mt-1">
                      {formatCurrency(expensesByCategory[cat] || 0)}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Expenses List */}
      <Card>
        <CardHeader>
          <CardTitle>سجل المصاريف</CardTitle>
        </CardHeader>
        <CardContent>
          {expenses.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              لا توجد مصاريف مسجلة بعد
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="text-right">الوصف</TableHead>
                    <TableHead className="text-right">الفئة</TableHead>
                    <TableHead className="text-right">المبلغ</TableHead>
                    <TableHead className="text-right">التاريخ</TableHead>
                    <TableHead className="text-right">بواسطة</TableHead>
                    {isAdmin() && <TableHead></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => {
                    const Icon = categoryIcons[expense.category];
                    return (
                      <TableRow key={expense.id}>
                        <TableCell className="font-medium">{expense.description}</TableCell>
                        <TableCell>
                          <Badge variant="outline" className="flex items-center gap-1 w-fit">
                            <Icon className="w-3 h-3" />
                            {getCategoryText(expense.category)}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-bold text-rose-600 number-display">
                          {formatCurrency(expense.amount)}
                        </TableCell>
                        <TableCell className="text-muted-foreground text-sm">
                          {formatDateTime(expense.timestamp)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {expense.added_by}
                        </TableCell>
                        {isAdmin() && (
                          <TableCell>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="text-destructive hover:text-destructive"
                              onClick={() => {
                                setSelectedExpense(expense);
                                setShowDeleteDialog(true);
                              }}
                              data-testid={`delete-expense-${expense.id}`}
                            >
                              <Trash2 className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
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
            <DialogTitle>إضافة مصروف جديد</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>الفئة</Label>
              <Select 
                value={formData.category} 
                onValueChange={(val) => setFormData({ ...formData, category: val })}
              >
                <SelectTrigger data-testid="select-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="fuel">وقود</SelectItem>
                  <SelectItem value="maintenance">صيانة</SelectItem>
                  <SelectItem value="rent">إيجار</SelectItem>
                  <SelectItem value="credit">رصيد</SelectItem>
                  <SelectItem value="other">أخرى</SelectItem>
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
                data-testid="expense-amount-input"
              />
            </div>
            <div className="space-y-2">
              <Label>الوصف *</Label>
              <Input
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="وصف المصروف"
                data-testid="expense-description-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModal}>
                إلغاء
              </Button>
              <Button type="submit" data-testid="save-expense-btn">
                إضافة المصروف
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف المصروف</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف هذا المصروف؟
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
