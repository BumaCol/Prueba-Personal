import React, { useEffect, useState, useMemo } from 'react';
import { getEvents, getItems } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Search, Users, Clock, CheckCircle, XCircle, UserCheck, 
  LogIn, LogOut, Package, AlertTriangle, Plus, Minus
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const AttendanceV2 = () => {
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [dashboardData, setDashboardData] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [kits, setKits] = useState([]);
  
  // Dialog states
  const [isCheckInOpen, setIsCheckInOpen] = useState(false);
  const [isCheckOutOpen, setIsCheckOutOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState(null);
  const [itemsToDeliver, setItemsToDeliver] = useState([]);
  const [itemsToReturn, setItemsToReturn] = useState([]);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedEvent && selectedDate) {
      fetchDashboard();
    }
  }, [selectedEvent, selectedDate]);

  const fetchInitialData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [eventsRes, itemsRes, kitsRes] = await Promise.all([
        getEvents(),
        getItems(),
        fetch(`${API_URL}/api/attendance/kits`, { headers })
      ]);

      setEvents(eventsRes.data);
      setInventoryItems(itemsRes.data);
      if (kitsRes.ok) setKits(await kitsRes.json());
      
      if (eventsRes.data.length > 0) {
        setSelectedEvent(eventsRes.data[0].id);
      }
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboard = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/attendance/dashboard/${selectedEvent}/${selectedDate}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        setDashboardData(await response.json());
      }
    } catch (error) {
      toast.error('Error al cargar dashboard');
    }
  };

  // Filter staff by search term
  const filteredStaff = useMemo(() => {
    if (!dashboardData?.staff) return [];
    if (!searchTerm) return dashboardData.staff;
    
    const term = searchTerm.toLowerCase();
    return dashboardData.staff.filter(s => 
      s.staff_name.toLowerCase().includes(term) ||
      s.staff_document.includes(term)
    );
  }, [dashboardData?.staff, searchTerm]);

  // Check-in handler
  const openCheckInDialog = (staff) => {
    setSelectedStaff(staff);
    setItemsToDeliver([]);
    setIsCheckInOpen(true);
  };

  const addItemToDeliver = (itemId) => {
    const item = inventoryItems.find(i => i.id === itemId);
    if (!item) return;
    
    const existing = itemsToDeliver.find(i => i.item_id === itemId);
    if (existing) {
      setItemsToDeliver(itemsToDeliver.map(i => 
        i.item_id === itemId ? {...i, quantity: i.quantity + 1} : i
      ));
    } else {
      setItemsToDeliver([...itemsToDeliver, {
        item_id: itemId,
        item_name: item.name,
        quantity: 1,
        max_stock: item.current_stock
      }]);
    }
  };

  const updateItemQuantity = (itemId, delta) => {
    setItemsToDeliver(itemsToDeliver.map(i => {
      if (i.item_id === itemId) {
        const newQty = Math.max(0, Math.min(i.max_stock, i.quantity + delta));
        return {...i, quantity: newQty};
      }
      return i;
    }).filter(i => i.quantity > 0));
  };

  const applyKit = (kitId) => {
    const kit = kits.find(k => k.id === kitId);
    if (!kit) return;
    
    kit.items.forEach(kitItem => {
      const item = inventoryItems.find(i => i.id === kitItem.item_id);
      if (item) {
        const existing = itemsToDeliver.find(i => i.item_id === kitItem.item_id);
        if (existing) {
          setItemsToDeliver(prev => prev.map(i => 
            i.item_id === kitItem.item_id 
              ? {...i, quantity: Math.min(i.max_stock, kitItem.quantity)}
              : i
          ));
        } else {
          setItemsToDeliver(prev => [...prev, {
            item_id: kitItem.item_id,
            item_name: kitItem.item_name,
            quantity: Math.min(item.current_stock, kitItem.quantity),
            max_stock: item.current_stock
          }]);
        }
      }
    });
    toast.success(`Kit "${kit.name}" aplicado`);
  };

  const handleCheckIn = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/attendance/check-in`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          event_id: selectedEvent,
          staff_id: selectedStaff.staff_id,
          date: selectedDate,
          items_delivered: itemsToDeliver.map(i => ({
            item_id: i.item_id,
            quantity: i.quantity
          }))
        })
      });

      const result = await response.json();
      if (response.ok) {
        toast.success(`Check-in exitoso${result.is_late ? ` (${result.late_minutes} min tarde)` : ''}`);
        setIsCheckInOpen(false);
        fetchDashboard();
        fetchInitialData(); // Refresh inventory
      } else {
        toast.error(result.detail || 'Error en check-in');
      }
    } catch (error) {
      toast.error('Error en check-in');
    }
  };

  // Check-out handler
  const openCheckOutDialog = (staff) => {
    setSelectedStaff(staff);
    // Initialize items to return based on items_delivered
    if (staff.attendance_id) {
      fetchAttendanceDetails(staff.attendance_id);
    }
    setIsCheckOutOpen(true);
  };

  const fetchAttendanceDetails = async (attendanceId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/attendance/records/${attendanceId}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        // Initialize with breakdown by status
        setItemsToReturn(data.items_delivered.map(item => ({
          ...item,
          returned: item.quantity, // Default all to returned
          used: 0,
          damaged: 0,
          lost: 0
        })));
      }
    } catch (error) {
      toast.error('Error al cargar detalles');
    }
  };

  const updateItemReturnQuantity = (itemId, field, value) => {
    setItemsToReturn(itemsToReturn.map(item => {
      if (item.item_id !== itemId) return item;
      
      const newValue = Math.max(0, parseInt(value) || 0);
      const updatedItem = { ...item, [field]: newValue };
      
      // Calculate total assigned
      const totalAssigned = updatedItem.returned + updatedItem.used + updatedItem.damaged + updatedItem.lost;
      
      // If total exceeds original quantity, adjust
      if (totalAssigned > item.quantity) {
        const excess = totalAssigned - item.quantity;
        updatedItem[field] = Math.max(0, newValue - excess);
      }
      
      return updatedItem;
    }));
  };

  const autoDistributeRemaining = (itemId, targetField) => {
    setItemsToReturn(itemsToReturn.map(item => {
      if (item.item_id !== itemId) return item;
      
      const currentTotal = item.returned + item.used + item.damaged + item.lost;
      const remaining = item.quantity - currentTotal;
      
      if (remaining > 0) {
        return { ...item, [targetField]: item[targetField] + remaining };
      }
      return item;
    }));
  };

  const handleCheckOut = async () => {
    // Validate all items have quantities assigned
    const invalidItems = itemsToReturn.filter(item => {
      const total = item.returned + item.used + item.damaged + item.lost;
      return total !== item.quantity;
    });
    
    if (invalidItems.length > 0) {
      toast.error('Debes asignar estado a todos los items entregados');
      return;
    }
    
    try {
      const token = localStorage.getItem('token');
      
      // Build items_returned array with individual entries for each status
      const itemsReturned = [];
      itemsToReturn.forEach(item => {
        if (item.returned > 0) {
          itemsReturned.push({ item_id: item.item_id, quantity: item.returned, status: 'returned' });
        }
        if (item.used > 0) {
          itemsReturned.push({ item_id: item.item_id, quantity: item.used, status: 'used' });
        }
        if (item.damaged > 0) {
          itemsReturned.push({ item_id: item.item_id, quantity: item.damaged, status: 'damaged' });
        }
        if (item.lost > 0) {
          itemsReturned.push({ item_id: item.item_id, quantity: item.lost, status: 'lost' });
        }
      });
      
      const response = await fetch(
        `${API_URL}/api/attendance/check-out/${selectedStaff.attendance_id}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            items_returned: itemsReturned,
            notes: ''
          })
        }
      );

      if (response.ok) {
        toast.success('Check-out exitoso');
        setIsCheckOutOpen(false);
        fetchDashboard();
        fetchInitialData();
      } else {
        const result = await response.json();
        toast.error(result.detail || 'Error en check-out');
      }
    } catch (error) {
      toast.error('Error en check-out');
    }
  };

  // Mark absent handler
  const handleMarkAbsent = async (staff) => {
    if (!window.confirm(`¿Marcar a ${staff.staff_name} como ausente?`)) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/attendance/mark-absent?event_id=${selectedEvent}&staff_id=${staff.staff_id}&date=${selectedDate}`,
        {
          method: 'POST',
          headers: { 'Authorization': `Bearer ${token}` }
        }
      );

      if (response.ok) {
        toast.success('Marcado como ausente');
        fetchDashboard();
      }
    } catch (error) {
      toast.error('Error al marcar ausente');
    }
  };

  const getStatusBadge = (status, isLate, lateMinutes) => {
    if (status === 'present') {
      return (
        <div className="flex items-center gap-1">
          <span className="px-2 py-1 bg-green-100 text-green-800 rounded-full text-xs font-medium">
            Presente
          </span>
          {isLate && (
            <span className="px-2 py-1 bg-yellow-100 text-yellow-800 rounded-full text-xs">
              {lateMinutes} min tarde
            </span>
          )}
        </div>
      );
    }
    if (status === 'absent') {
      return (
        <span className="px-2 py-1 bg-red-100 text-red-800 rounded-full text-xs font-medium">
          Ausente
        </span>
      );
    }
    return (
      <span className="px-2 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
        Pendiente
      </span>
    );
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="attendance-v2">
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Control de Asistencia</h1>
        <p className="text-gray-600">Check-in/Check-out con control de insumos</p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <div>
          <Label className="mb-2 block">Evento</Label>
          <Select value={selectedEvent} onValueChange={setSelectedEvent}>
            <SelectTrigger>
              <SelectValue placeholder="Selecciona un evento" />
            </SelectTrigger>
            <SelectContent>
              {events.map(event => (
                <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="mb-2 block">Fecha</Label>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
        </div>
        <div>
          <Label className="mb-2 block">Buscar (Nombre o Documento)</Label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar empleado..."
              className="pl-10"
            />
          </div>
        </div>
      </div>

      {/* Stats Cards */}
      {dashboardData && (
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4 mb-6">
          <Card className="border-l-4 border-l-[#1A4D2E]">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Esperados</p>
                  <p className="text-2xl font-bold">{dashboardData.summary.expected}</p>
                </div>
                <Users className="h-6 w-6 text-[#1A4D2E]" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-[#4CAF50]">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Presentes</p>
                  <p className="text-2xl font-bold text-green-600">{dashboardData.summary.present}</p>
                </div>
                <CheckCircle className="h-6 w-6 text-green-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-[#E53935]">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Ausentes</p>
                  <p className="text-2xl font-bold text-red-600">{dashboardData.summary.absent}</p>
                </div>
                <XCircle className="h-6 w-6 text-red-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-[#FF9F1C]">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Pendientes</p>
                  <p className="text-2xl font-bold text-orange-600">{dashboardData.summary.pending}</p>
                </div>
                <Clock className="h-6 w-6 text-orange-600" />
              </div>
            </CardContent>
          </Card>
          
          <Card className="border-l-4 border-l-purple-500">
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs text-gray-500">Items en Uso</p>
                  <p className="text-2xl font-bold text-purple-600">{dashboardData.inventory.items_in_use}</p>
                  <p className="text-xs text-gray-400">${dashboardData.inventory.value_in_use.toLocaleString()}</p>
                </div>
                <Package className="h-6 w-6 text-purple-600" />
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Staff List */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[#1A4D2E] flex items-center gap-2">
            <UserCheck className="h-5 w-5" />
            Personal del Día ({filteredStaff.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {filteredStaff.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left p-3">Empleado</th>
                    <th className="text-left p-3">Documento</th>
                    <th className="text-left p-3">Turno</th>
                    <th className="text-left p-3">Zona</th>
                    <th className="text-center p-3">Estado</th>
                    <th className="text-center p-3">Check-in</th>
                    <th className="text-center p-3">Check-out</th>
                    <th className="text-center p-3">Items</th>
                    <th className="text-center p-3">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredStaff.map((staff) => (
                    <tr key={staff.staff_id} className="border-b hover:bg-gray-50" data-testid={`staff-row-${staff.staff_id}`}>
                      <td className="p-3 font-medium">{staff.staff_name}</td>
                      <td className="p-3 font-mono text-sm">{staff.staff_document}</td>
                      <td className="p-3 text-sm">{staff.shift_start} - {staff.shift_end}</td>
                      <td className="p-3 text-sm">{staff.zone || '-'}</td>
                      <td className="p-3 text-center">
                        {getStatusBadge(staff.status, staff.is_late, staff.late_minutes)}
                      </td>
                      <td className="p-3 text-center text-sm">
                        {staff.check_in_time || '-'}
                      </td>
                      <td className="p-3 text-center text-sm">
                        {staff.check_out_time || '-'}
                      </td>
                      <td className="p-3 text-center">
                        {staff.items_count > 0 && (
                          <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">
                            {staff.items_count} items
                          </span>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="flex justify-center gap-1">
                          {staff.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                className="bg-green-600 hover:bg-green-700 text-white gap-1"
                                onClick={() => openCheckInDialog(staff)}
                              >
                                <LogIn className="h-3 w-3" />
                                Entrada
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="text-red-600 border-red-600 gap-1"
                                onClick={() => handleMarkAbsent(staff)}
                              >
                                <XCircle className="h-3 w-3" />
                                Ausente
                              </Button>
                            </>
                          )}
                          {staff.status === 'present' && !staff.check_out_time && (
                            <Button
                              size="sm"
                              className="bg-orange-600 hover:bg-orange-700 text-white gap-1"
                              onClick={() => openCheckOutDialog(staff)}
                            >
                              <LogOut className="h-3 w-3" />
                              Salida
                            </Button>
                          )}
                          {staff.status === 'present' && staff.check_out_time && (
                            <span className="text-green-600 text-sm">✓ Completado</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center">
              {searchTerm ? (
                <p className="text-gray-500">No se encontraron empleados con ese criterio de búsqueda</p>
              ) : (
                <div className="space-y-3">
                  <p className="text-gray-500 font-medium">No hay personal asignado para esta fecha</p>
                  <p className="text-sm text-gray-400">
                    Ve a <span className="font-medium text-[#1A4D2E]">Turnos</span> para crear asignaciones de turno que incluyan esta fecha
                  </p>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Check-in Dialog */}
      <Dialog open={isCheckInOpen} onOpenChange={setIsCheckInOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
              Check-in: {selectedStaff?.staff_name}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm"><strong>Documento:</strong> {selectedStaff?.staff_document}</p>
              <p className="text-sm"><strong>Turno:</strong> {selectedStaff?.shift_start} - {selectedStaff?.shift_end}</p>
            </div>

            {/* Kit Selection */}
            {kits.length > 0 && (
              <div>
                <Label className="mb-2 block">Aplicar Kit Predefinido</Label>
                <div className="flex flex-wrap gap-2">
                  {kits.map(kit => (
                    <Button
                      key={kit.id}
                      variant="outline"
                      size="sm"
                      onClick={() => applyKit(kit.id)}
                    >
                      {kit.name}
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* Item Selection */}
            <div>
              <Label className="mb-2 block">Entregar Insumos del Inventario</Label>
              <Select onValueChange={addItemToDeliver}>
                <SelectTrigger>
                  <SelectValue placeholder="Seleccionar item..." />
                </SelectTrigger>
                <SelectContent>
                  {inventoryItems.filter(i => i.current_stock > 0).map(item => (
                    <SelectItem key={item.id} value={item.id}>
                      {item.name} (Stock: {item.current_stock} {item.unit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Items to Deliver */}
            {itemsToDeliver.length > 0 && (
              <div className="border rounded-lg p-3">
                <Label className="mb-2 block">Items a Entregar</Label>
                <div className="space-y-2">
                  {itemsToDeliver.map(item => (
                    <div key={item.item_id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <span className="font-medium">{item.item_name}</span>
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 w-7 p-0"
                          onClick={() => updateItemQuantity(item.item_id, -1)}
                        >
                          <Minus className="h-3 w-3" />
                        </Button>
                        <span className="w-8 text-center font-bold">{item.quantity}</span>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-7 w-7 p-0"
                          onClick={() => updateItemQuantity(item.item_id, 1)}
                          disabled={item.quantity >= item.max_stock}
                        >
                          <Plus className="h-3 w-3" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setIsCheckInOpen(false)}>
                Cancelar
              </Button>
              <Button 
                className="bg-green-600 hover:bg-green-700 text-white"
                onClick={handleCheckIn}
              >
                <LogIn className="h-4 w-4 mr-2" />
                Confirmar Entrada
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Check-out Dialog */}
      <Dialog open={isCheckOutOpen} onOpenChange={setIsCheckOutOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
              Check-out: {selectedStaff?.staff_name}
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            <div className="p-3 bg-gray-50 rounded-lg">
              <p className="text-sm"><strong>Documento:</strong> {selectedStaff?.staff_document}</p>
              <p className="text-sm"><strong>Entrada:</strong> {selectedStaff?.check_in_time}</p>
            </div>

            {/* Items to Return */}
            {itemsToReturn.length > 0 ? (
              <div className="border rounded-lg p-3">
                <Label className="mb-2 block flex items-center gap-2">
                  <Package className="h-4 w-4" />
                  Items Entregados - Especificar Cantidades por Estado
                </Label>
                <div className="space-y-4">
                  {itemsToReturn.map(item => {
                    const totalAssigned = item.returned + item.used + item.damaged + item.lost;
                    const remaining = item.quantity - totalAssigned;
                    
                    return (
                      <div key={item.item_id} className="p-4 bg-gray-50 rounded-lg">
                        <div className="flex items-center justify-between mb-3">
                          <span className="font-semibold text-lg">{item.item_name}</span>
                          <div className="text-right">
                            <span className="text-sm font-medium">Total entregado: {item.quantity}</span>
                            {remaining > 0 && (
                              <p className="text-xs text-orange-600">Faltan asignar: {remaining}</p>
                            )}
                            {remaining === 0 && (
                              <p className="text-xs text-green-600">✓ Completo</p>
                            )}
                          </div>
                        </div>
                        
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                          {/* Devuelto */}
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-green-700 flex items-center gap-1">
                              <CheckCircle className="h-3 w-3" /> Devuelto
                            </label>
                            <div className="flex items-center gap-1">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'returned', item.returned - 1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                type="number"
                                min="0"
                                max={item.quantity}
                                value={item.returned}
                                onChange={(e) => updateItemReturnQuantity(item.item_id, 'returned', e.target.value)}
                                className="h-8 w-14 text-center text-sm"
                              />
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'returned', item.returned + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          
                          {/* Gastado */}
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-blue-700 flex items-center gap-1">
                              <Package className="h-3 w-3" /> Gastado
                            </label>
                            <div className="flex items-center gap-1">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'used', item.used - 1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                type="number"
                                min="0"
                                max={item.quantity}
                                value={item.used}
                                onChange={(e) => updateItemReturnQuantity(item.item_id, 'used', e.target.value)}
                                className="h-8 w-14 text-center text-sm"
                              />
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'used', item.used + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          
                          {/* Dañado */}
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-yellow-700 flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Dañado
                            </label>
                            <div className="flex items-center gap-1">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'damaged', item.damaged - 1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                type="number"
                                min="0"
                                max={item.quantity}
                                value={item.damaged}
                                onChange={(e) => updateItemReturnQuantity(item.item_id, 'damaged', e.target.value)}
                                className="h-8 w-14 text-center text-sm"
                              />
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'damaged', item.damaged + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                          
                          {/* Perdido */}
                          <div className="space-y-1">
                            <label className="text-xs font-medium text-red-700 flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> Perdido
                            </label>
                            <div className="flex items-center gap-1">
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'lost', item.lost - 1)}
                              >
                                <Minus className="h-3 w-3" />
                              </Button>
                              <Input
                                type="number"
                                min="0"
                                max={item.quantity}
                                value={item.lost}
                                onChange={(e) => updateItemReturnQuantity(item.item_id, 'lost', e.target.value)}
                                className="h-8 w-14 text-center text-sm"
                              />
                              <Button 
                                size="sm" 
                                variant="outline" 
                                className="h-8 w-8 p-0"
                                onClick={() => updateItemReturnQuantity(item.item_id, 'lost', item.lost + 1)}
                              >
                                <Plus className="h-3 w-3" />
                              </Button>
                            </div>
                          </div>
                        </div>
                        
                        {/* Quick actions */}
                        {remaining > 0 && (
                          <div className="mt-3 flex gap-2 flex-wrap">
                            <span className="text-xs text-gray-500">Asignar {remaining} restante(s) a:</span>
                            <Button size="sm" variant="outline" className="h-6 text-xs text-green-700" onClick={() => autoDistributeRemaining(item.item_id, 'returned')}>
                              Devuelto
                            </Button>
                            <Button size="sm" variant="outline" className="h-6 text-xs text-blue-700" onClick={() => autoDistributeRemaining(item.item_id, 'used')}>
                              Gastado
                            </Button>
                            <Button size="sm" variant="outline" className="h-6 text-xs text-yellow-700" onClick={() => autoDistributeRemaining(item.item_id, 'damaged')}>
                              Dañado
                            </Button>
                            <Button size="sm" variant="outline" className="h-6 text-xs text-red-700" onClick={() => autoDistributeRemaining(item.item_id, 'lost')}>
                              Perdido
                            </Button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="text-center py-4 text-gray-500">
                No se entregaron items a este empleado
              </div>
            )}

            <div className="flex justify-end gap-3 pt-4">
              <Button variant="outline" onClick={() => setIsCheckOutOpen(false)}>
                Cancelar
              </Button>
              <Button 
                className="bg-orange-600 hover:bg-orange-700 text-white"
                onClick={handleCheckOut}
              >
                <LogOut className="h-4 w-4 mr-2" />
                Confirmar Salida
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AttendanceV2;
