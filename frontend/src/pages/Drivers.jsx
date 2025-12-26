import React, { useState, useEffect } from 'react';
import { apiRequest, formatNumber, formatCurrency, getStatusClass, getStatusText, getInitials } from '../lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Badge } from '../components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '../components/ui/alert-dialog';
import { Skeleton } from '../components/ui/skeleton';
import { toast } from 'sonner';
import { 
  Plus, 
  Search, 
  Edit, 
  Trash2, 
  Phone, 
  MapPin, 
  Bike,
  FileText,
  Download,
  Users,
  Filter
} from 'lucide-react';
import jsPDF from 'jspdf';
import 'jspdf-autotable';

export default function Drivers() {
  const [drivers, setDrivers] = useState([]);
  const [filteredDrivers, setFilteredDrivers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [selectedDriver, setSelectedDriver] = useState(null);
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    address: '',
    bike_details: '',
    notes: ''
  });

  const fetchDrivers = async () => {
    try {
      const data = await apiRequest('/drivers');
      setDrivers(data);
      setFilteredDrivers(data);
    } catch (error) {
      toast.error('فشل في تحميل السائقين');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDrivers();
  }, []);

  useEffect(() => {
    let filtered = drivers;
    
    if (search) {
      filtered = filtered.filter(d => 
        d.name.toLowerCase().includes(search.toLowerCase()) ||
        d.phone.includes(search)
      );
    }
    
    if (statusFilter !== 'all') {
      filtered = filtered.filter(d => d.status === statusFilter);
    }
    
    setFilteredDrivers(filtered);
  }, [search, statusFilter, drivers]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.phone) {
      toast.error('الرجاء إدخال الاسم ورقم الهاتف');
      return;
    }

    try {
      if (showEditModal && selectedDriver) {
        await apiRequest(`/drivers/${selectedDriver.id}`, {
          method: 'PUT',
          body: JSON.stringify(formData)
        });
        toast.success('تم تحديث بيانات السائق');
      } else {
        await apiRequest('/drivers', {
          method: 'POST',
          body: JSON.stringify(formData)
        });
        toast.success('تمت إضافة السائق بنجاح');
      }
      fetchDrivers();
      closeModals();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleDelete = async () => {
    if (!selectedDriver) return;
    
    try {
      await apiRequest(`/drivers/${selectedDriver.id}`, { method: 'DELETE' });
      toast.success('تم حذف السائق');
      fetchDrivers();
      setShowDeleteDialog(false);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const handleStatusChange = async (driverId, newStatus) => {
    try {
      await apiRequest(`/drivers/${driverId}/attendance`, {
        method: 'PUT',
        body: JSON.stringify({ driver_id: driverId, status: newStatus })
      });
      toast.success('تم تحديث الحالة');
      fetchDrivers();
    } catch (error) {
      toast.error(error.message);
    }
  };

  const openEditModal = (driver) => {
    setSelectedDriver(driver);
    setFormData({
      name: driver.name,
      phone: driver.phone,
      address: driver.address || '',
      bike_details: driver.bike_details || '',
      notes: driver.notes || ''
    });
    setShowEditModal(true);
  };

  const openDeleteDialog = (driver) => {
    setSelectedDriver(driver);
    setShowDeleteDialog(true);
  };

  const closeModals = () => {
    setShowAddModal(false);
    setShowEditModal(false);
    setSelectedDriver(null);
    setFormData({ name: '', phone: '', address: '', bike_details: '', notes: '' });
  };

  const exportDriverPDF = (driver) => {
    const doc = new jsPDF();
    
    // Add Arabic font support (basic)
    doc.setFont('helvetica');
    
    // Title
    doc.setFontSize(20);
    doc.text('Driver Profile - ' + driver.name, 105, 20, { align: 'center' });
    
    // Driver Info
    doc.setFontSize(12);
    const info = [
      ['Name', driver.name],
      ['Phone', driver.phone],
      ['Address', driver.address || 'N/A'],
      ['Bike Details', driver.bike_details || 'N/A'],
      ['Status', getStatusText(driver.status)],
      ['Total Points', formatNumber(driver.total_points)],
      ['Total Earnings', formatCurrency(driver.total_earnings)],
      ['Current Balance', formatCurrency(driver.balance)],
      ['Vacations Used', driver.vacations_used.toString()],
      ['Notes', driver.notes || 'N/A']
    ];

    doc.autoTable({
      startY: 40,
      head: [['Field', 'Value']],
      body: info,
      theme: 'striped',
      headStyles: { fillColor: [13, 148, 136] }
    });

    doc.save(`driver_${driver.name.replace(/\s+/g, '_')}.pdf`);
    toast.success('تم تصدير ملف السائق');
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => (
            <Skeleton key={i} className="h-48 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in" data-testid="drivers-page">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold">إدارة السائقين</h1>
          <p className="text-muted-foreground mt-1">
            إجمالي: {drivers.length} سائق
          </p>
        </div>
        <Button onClick={() => setShowAddModal(true)} data-testid="add-driver-btn">
          <Plus className="w-4 h-4 ml-2" />
          إضافة سائق
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute right-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-muted-foreground" />
              <Input
                placeholder="بحث بالاسم أو الهاتف..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pr-10"
                data-testid="search-input"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-full sm:w-40" data-testid="status-filter">
                <Filter className="w-4 h-4 ml-2" />
                <SelectValue placeholder="الحالة" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">الكل</SelectItem>
                <SelectItem value="active">مداوم</SelectItem>
                <SelectItem value="vacation">إجازة</SelectItem>
                <SelectItem value="absent">غائب</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Drivers Grid */}
      {filteredDrivers.length === 0 ? (
        <Card>
          <CardContent className="empty-state">
            <div className="empty-state-icon">
              <Users className="w-10 h-10" />
            </div>
            <h3 className="text-lg font-medium">لا يوجد سائقين</h3>
            <p className="text-muted-foreground mt-1">
              {search || statusFilter !== 'all' 
                ? 'لا توجد نتائج مطابقة للبحث' 
                : 'قم بإضافة سائق جديد للبدء'}
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDrivers.map((driver) => (
            <Card key={driver.id} className="card-hover" data-testid={`driver-card-${driver.id}`}>
              <CardContent className="p-5">
                {/* Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="driver-avatar">
                      {getInitials(driver.name)}
                    </div>
                    <div>
                      <h3 className="font-bold text-lg">{driver.name}</h3>
                      <Badge className={`${getStatusClass(driver.status)} mt-1`}>
                        {getStatusText(driver.status)}
                      </Badge>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => exportDriverPDF(driver)}
                      data-testid={`export-pdf-${driver.id}`}
                    >
                      <Download className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      onClick={() => openEditModal(driver)}
                      data-testid={`edit-driver-${driver.id}`}
                    >
                      <Edit className="w-4 h-4" />
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => openDeleteDialog(driver)}
                      data-testid={`delete-driver-${driver.id}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Info */}
                <div className="space-y-2 text-sm mb-4">
                  <div className="flex items-center gap-2 text-muted-foreground">
                    <Phone className="w-4 h-4" />
                    <span dir="ltr">{driver.phone}</span>
                  </div>
                  {driver.address && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <MapPin className="w-4 h-4" />
                      <span>{driver.address}</span>
                    </div>
                  )}
                  {driver.bike_details && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <Bike className="w-4 h-4" />
                      <span>{driver.bike_details}</span>
                    </div>
                  )}
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-2 p-3 bg-muted/50 rounded-lg mb-4">
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">النقاط</p>
                    <p className="font-bold number-display">{formatNumber(driver.total_points)}</p>
                  </div>
                  <div className="text-center border-x border-border">
                    <p className="text-xs text-muted-foreground">الرصيد</p>
                    <p className="font-bold number-display text-primary">
                      {formatNumber(driver.balance)}
                    </p>
                  </div>
                  <div className="text-center">
                    <p className="text-xs text-muted-foreground">الإجازات</p>
                    <p className="font-bold number-display">{driver.vacations_used}</p>
                  </div>
                </div>

                {/* Status Change */}
                <Select 
                  value={driver.status} 
                  onValueChange={(val) => handleStatusChange(driver.id, val)}
                >
                  <SelectTrigger className="w-full" data-testid={`status-select-${driver.id}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">مداوم</SelectItem>
                    <SelectItem value="vacation">إجازة</SelectItem>
                    <SelectItem value="absent">غائب</SelectItem>
                  </SelectContent>
                </Select>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add/Edit Modal */}
      <Dialog open={showAddModal || showEditModal} onOpenChange={closeModals}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>
              {showEditModal ? 'تعديل بيانات السائق' : 'إضافة سائق جديد'}
            </DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label>الاسم الكامل *</Label>
              <Input
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="أدخل اسم السائق"
                data-testid="driver-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label>رقم الهاتف *</Label>
              <Input
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="07XX XXX XXXX"
                dir="ltr"
                data-testid="driver-phone-input"
              />
            </div>
            <div className="space-y-2">
              <Label>العنوان</Label>
              <Input
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                placeholder="منطقة السكن"
                data-testid="driver-address-input"
              />
            </div>
            <div className="space-y-2">
              <Label>معلومات الدراجة</Label>
              <Input
                value={formData.bike_details}
                onChange={(e) => setFormData({ ...formData, bike_details: e.target.value })}
                placeholder="نوع ورقم الدراجة"
                data-testid="driver-bike-input"
              />
            </div>
            <div className="space-y-2">
              <Label>ملاحظات</Label>
              <Textarea
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="ملاحظات إضافية..."
                rows={3}
                data-testid="driver-notes-input"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={closeModals}>
                إلغاء
              </Button>
              <Button type="submit" data-testid="save-driver-btn">
                {showEditModal ? 'حفظ التغييرات' : 'إضافة السائق'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={showDeleteDialog} onOpenChange={setShowDeleteDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>حذف السائق</AlertDialogTitle>
            <AlertDialogDescription>
              هل أنت متأكد من حذف السائق "{selectedDriver?.name}"؟
              سيتم حذف جميع بياناته ونقاطه. هذا الإجراء لا يمكن التراجع عنه.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>إلغاء</AlertDialogCancel>
            <AlertDialogAction 
              onClick={handleDelete}
              className="bg-destructive hover:bg-destructive/90"
              data-testid="confirm-delete-btn"
            >
              حذف
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
