import React, { useEffect, useState, useRef, useMemo } from 'react';
import { getItems, createItem, getLowStockItems, createMovement, getMovements, getEvents } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { 
  Plus, Package, AlertTriangle, TrendingUp, ArrowUpCircle, ArrowDownCircle, 
  Download, Upload, FileSpreadsheet, Search, List, Grid, Trash2, Edit, Eye,
  DollarSign, Box
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CATEGORY_LABELS = {
  insumos: 'Insumos',
  equipos: 'Equipos',
  uniformes: 'Uniformes',
  herramientas: 'Herramientas',
  otros: 'Otros',
  bags: 'Bolsas'
};

const CATEGORY_COLORS = {
  insumos: 'bg-green-100 text-green-800',
  equipos: 'bg-blue-100 text-blue-800',
  uniformes: 'bg-purple-100 text-purple-800',
  herramientas: 'bg-orange-100 text-orange-800',
  otros: 'bg-gray-100 text-gray-800',
  bags: 'bg-teal-100 text-teal-800'
};

const Inventory = () => {
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [events, setEvents] = useState([]);
  const [lowStockAlert, setLowStockAlert] = useState({ count: 0, items: [] });
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const fileInputRef = useRef(null);
  
  // View and filter states
  const [viewMode, setViewMode] = useState('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [userRole, setUserRole] = useState(null);
  
  // Movement filters
  const [movementFilters, setMovementFilters] = useState({
    item_id: 'all',
    event_id: 'all',
    search: ''
  });

  const [itemFormData, setItemFormData] = useState({
    code: '',
    name: '',
    description: '',
    category: 'otros',
    unit: 'unidad',
    unit_cost: '',
    current_stock: '0',
    min_stock: '10',
    location: 'Bodega Principal',
  });
  
  const [movementFormData, setMovementFormData] = useState({
    item_id: '',
    movement_type: 'in',
    quantity: '',
    reason: '',
    notes: '',
  });

  useEffect(() => {
    fetchData();
    // Get user role from token
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserRole(payload.role);
      } catch (e) {
        console.error('Error parsing token');
      }
    }
  }, []);

  const fetchData = async () => {
    try {
      const [itemsRes, movementsRes, lowStockRes, eventsRes] = await Promise.all([
        getItems(),
        getMovements(),
        getLowStockItems(),
        getEvents()
      ]);
      setItems(itemsRes.data);
      setMovements(movementsRes.data);
      setLowStockAlert(lowStockRes.data);
      setEvents(eventsRes.data || []);
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  // Filtered items
  const filteredItems = useMemo(() => {
    return items.filter(item => {
      const matchesSearch = searchTerm === '' ||
        item.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.code?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = categoryFilter === 'all' || item.category === categoryFilter;
      return matchesSearch && matchesCategory;
    });
  }, [items, searchTerm, categoryFilter]);

  // Filtered movements
  const filteredMovements = useMemo(() => {
    return movements.filter(mov => {
      const matchesItem = movementFilters.item_id === 'all' || mov.item_id === movementFilters.item_id;
      const matchesEvent = movementFilters.event_id === 'all' || mov.event_id === movementFilters.event_id;
      const matchesSearch = movementFilters.search === '' ||
        mov.item_name?.toLowerCase().includes(movementFilters.search.toLowerCase()) ||
        mov.reason?.toLowerCase().includes(movementFilters.search.toLowerCase());
      return matchesItem && matchesEvent && matchesSearch;
    });
  }, [movements, movementFilters]);

  // Stats
  const stats = useMemo(() => {
    const totalItems = items.length;
    const totalValue = items.reduce((sum, item) => sum + (item.current_stock * (item.unit_cost || item.cost_per_unit || 0)), 0);
    const lowStock = items.filter(i => i.current_stock <= (i.min_stock || 10)).length;
    const outOfStock = items.filter(i => i.current_stock === 0).length;
    return { totalItems, totalValue, lowStock, outOfStock };
  }, [items]);

  const isSuperAdmin = userRole === 'super_admin';

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    try {
      await createItem({
        ...itemFormData,
        unit_cost: parseFloat(itemFormData.unit_cost) || 0,
        current_stock: parseInt(itemFormData.current_stock) || 0,
        min_stock: parseInt(itemFormData.min_stock) || 10,
      });
      toast.success('Ítem creado exitosamente');
      setIsItemDialogOpen(false);
      setItemFormData({
        code: '', name: '', description: '', category: 'otros',
        unit: 'unidad', unit_cost: '', current_stock: '0', min_stock: '10', location: 'Bodega Principal'
      });
      fetchData();
    } catch (error) {
      toast.error('Error al crear ítem');
    }
  };

  const handleMovementSubmit = async (e) => {
    e.preventDefault();
    try {
      await createMovement({
        ...movementFormData,
        quantity: parseInt(movementFormData.quantity) || 0,
      });
      toast.success('Movimiento registrado');
      setIsMovementDialogOpen(false);
      setMovementFormData({ item_id: '', movement_type: 'in', quantity: '', reason: '', notes: '' });
      fetchData();
    } catch (error) {
      toast.error('Error al registrar movimiento');
    }
  };

  const handleDeleteClick = (item) => {
    setItemToDelete(item);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!itemToDelete) return;
    
    setIsDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/inventory/items/${itemToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const result = await response.json();
      
      if (response.ok) {
        toast.success(`${itemToDelete.name} eliminado exitosamente`);
        fetchData();
        setIsDeleteDialogOpen(false);
        setItemToDelete(null);
      } else {
        toast.error(result.detail || 'Error al eliminar');
      }
    } catch (error) {
      toast.error('Error de conexión');
    } finally {
      setIsDeleting(false);
    }
  };

  // Download template
  const handleDownloadTemplate = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/inventory/template/download`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plantilla_inventario_luup.xlsx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Plantilla descargada');
      }
    } catch (error) {
      toast.error('Error al descargar plantilla');
    }
  };

  // Export inventory
  const handleExportInventory = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/inventory/export`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `inventario_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Inventario exportado');
      }
    } catch (error) {
      toast.error('Error al exportar');
    }
  };

  // Import inventory
  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    setImporting(true);
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/inventory/import`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      const result = await response.json();
      
      if (response.ok) {
        toast.success(`Importación completada: ${result.imported} nuevos, ${result.updated} actualizados`);
        fetchData();
      } else {
        toast.error(result.detail || 'Error en importación');
      }
    } catch (error) {
      toast.error('Error al importar');
    } finally {
      setImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Export movements to Excel
  const handleExportMovements = async () => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      if (movementFilters.item_id !== 'all') params.append('item_id', movementFilters.item_id);
      if (movementFilters.event_id !== 'all') params.append('event_id', movementFilters.event_id);
      
      const response = await fetch(`${API_URL}/api/inventory/movements/export?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `movimientos_inventario_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Movimientos exportados');
      }
    } catch (error) {
      toast.error('Error al exportar movimientos');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="inventory-container">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Inventario</h1>
          <p className="text-gray-600">Control de stock y movimientos</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <input type="file" ref={fileInputRef} onChange={handleImportFile} accept=".xlsx,.xls" className="hidden" />
          <Button onClick={handleDownloadTemplate} variant="outline" size="sm" className="border-[#1A4D2E] text-[#1A4D2E]">
            <FileSpreadsheet className="mr-1" size={16} /> Plantilla
          </Button>
          <Button onClick={() => fileInputRef.current?.click()} variant="outline" size="sm" disabled={importing} className="border-[#FF9F1C] text-[#FF9F1C]">
            <Upload className="mr-1" size={16} /> {importing ? 'Importando...' : 'Importar'}
          </Button>
          <Button onClick={handleExportInventory} variant="outline" size="sm" className="border-[#1A4D2E] text-[#1A4D2E]">
            <Download className="mr-1" size={16} /> Exportar
          </Button>
          <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white">
                <Plus className="mr-1" size={16} /> Nuevo Ítem
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Nuevo Ítem</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleItemSubmit} className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Código</Label>
                    <Input value={itemFormData.code} onChange={(e) => setItemFormData({...itemFormData, code: e.target.value})} required />
                  </div>
                  <div>
                    <Label>Nombre</Label>
                    <Input value={itemFormData.name} onChange={(e) => setItemFormData({...itemFormData, name: e.target.value})} required />
                  </div>
                </div>
                <div>
                  <Label>Descripción</Label>
                  <Input value={itemFormData.description} onChange={(e) => setItemFormData({...itemFormData, description: e.target.value})} />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Categoría</Label>
                    <Select value={itemFormData.category} onValueChange={(v) => setItemFormData({...itemFormData, category: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="insumos">Insumos</SelectItem>
                        <SelectItem value="equipos">Equipos</SelectItem>
                        <SelectItem value="uniformes">Uniformes</SelectItem>
                        <SelectItem value="herramientas">Herramientas</SelectItem>
                        <SelectItem value="otros">Otros</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Unidad</Label>
                    <Select value={itemFormData.unit} onValueChange={(v) => setItemFormData({...itemFormData, unit: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="unidad">Unidad</SelectItem>
                        <SelectItem value="kg">Kilogramo</SelectItem>
                        <SelectItem value="litro">Litro</SelectItem>
                        <SelectItem value="metro">Metro</SelectItem>
                        <SelectItem value="caja">Caja</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label>Costo Unitario</Label>
                    <Input type="number" step="0.01" value={itemFormData.unit_cost} onChange={(e) => setItemFormData({...itemFormData, unit_cost: e.target.value})} />
                  </div>
                  <div>
                    <Label>Stock Inicial</Label>
                    <Input type="number" value={itemFormData.current_stock} onChange={(e) => setItemFormData({...itemFormData, current_stock: e.target.value})} />
                  </div>
                  <div>
                    <Label>Stock Mínimo</Label>
                    <Input type="number" value={itemFormData.min_stock} onChange={(e) => setItemFormData({...itemFormData, min_stock: e.target.value})} />
                  </div>
                </div>
                <div>
                  <Label>Ubicación</Label>
                  <Input value={itemFormData.location} onChange={(e) => setItemFormData({...itemFormData, location: e.target.value})} />
                </div>
                <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">Crear Ítem</Button>
              </form>
            </DialogContent>
          </Dialog>
          <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white">
                <TrendingUp className="mr-1" size={16} /> Movimiento
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Registrar Movimiento</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleMovementSubmit} className="space-y-4">
                <div>
                  <Label>Ítem</Label>
                  <Select value={movementFormData.item_id} onValueChange={(v) => setMovementFormData({...movementFormData, item_id: v})}>
                    <SelectTrigger><SelectValue placeholder="Seleccionar ítem" /></SelectTrigger>
                    <SelectContent>
                      {items.map(item => (
                        <SelectItem key={item.id} value={item.id}>{item.name} ({item.code})</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label>Tipo</Label>
                    <Select value={movementFormData.movement_type} onValueChange={(v) => setMovementFormData({...movementFormData, movement_type: v})}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="in">Entrada</SelectItem>
                        <SelectItem value="out">Salida</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label>Cantidad</Label>
                    <Input type="number" value={movementFormData.quantity} onChange={(e) => setMovementFormData({...movementFormData, quantity: e.target.value})} required />
                  </div>
                </div>
                <div>
                  <Label>Motivo</Label>
                  <Input value={movementFormData.reason} onChange={(e) => setMovementFormData({...movementFormData, reason: e.target.value})} placeholder="Ej: Compra, Uso en evento, etc." />
                </div>
                <div>
                  <Label>Notas</Label>
                  <Input value={movementFormData.notes} onChange={(e) => setMovementFormData({...movementFormData, notes: e.target.value})} />
                </div>
                <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">Registrar</Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-4 gap-4 mb-6">
        <Card className="border-l-4 border-l-[#1A4D2E]">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-[#1A4D2E]/10">
              <Box className="h-5 w-5 text-[#1A4D2E]" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.totalItems}</p>
              <p className="text-xs text-gray-500">Total Ítems</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-[#4CAF50]">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-green-100">
              <DollarSign className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">${stats.totalValue.toLocaleString()}</p>
              <p className="text-xs text-gray-500">Valor Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-[#FF9F1C]">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-yellow-100">
              <AlertTriangle className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-yellow-600">{stats.lowStock}</p>
              <p className="text-xs text-gray-500">Stock Bajo</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-[#E53935]">
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-100">
              <Package className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{stats.outOfStock}</p>
              <p className="text-xs text-gray-500">Sin Stock</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="catalog">
        <TabsList className="mb-4">
          <TabsTrigger value="catalog" className="gap-2">
            <Package className="h-4 w-4" /> Catálogo
          </TabsTrigger>
          <TabsTrigger value="movements" className="gap-2">
            <TrendingUp className="h-4 w-4" /> Movimientos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="catalog">
          {/* Search and Filters */}
          <Card className="mb-4">
            <CardContent className="p-4">
              <div className="flex gap-4 items-center">
                <div className="flex-1 relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Buscar por nombre o código..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger className="w-[180px]">
                    <SelectValue placeholder="Categoría" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todas las categorías</SelectItem>
                    <SelectItem value="insumos">Insumos</SelectItem>
                    <SelectItem value="equipos">Equipos</SelectItem>
                    <SelectItem value="uniformes">Uniformes</SelectItem>
                    <SelectItem value="herramientas">Herramientas</SelectItem>
                    <SelectItem value="otros">Otros</SelectItem>
                  </SelectContent>
                </Select>
                <div className="flex border rounded-md">
                  <Button
                    variant={viewMode === 'list' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('list')}
                    className={viewMode === 'list' ? 'bg-[#1A4D2E]' : ''}
                  >
                    <List className="h-4 w-4" />
                  </Button>
                  <Button
                    variant={viewMode === 'grid' ? 'default' : 'ghost'}
                    size="sm"
                    onClick={() => setViewMode('grid')}
                    className={viewMode === 'grid' ? 'bg-[#1A4D2E]' : ''}
                  >
                    <Grid className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Items List/Grid */}
          {filteredItems.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-gray-500">No se encontraron ítems con los filtros aplicados.</p>
            </Card>
          ) : viewMode === 'list' ? (
            <Card>
              <CardContent className="p-0">
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-4 font-medium text-gray-600">Código</th>
                      <th className="text-left p-4 font-medium text-gray-600">Nombre</th>
                      <th className="text-left p-4 font-medium text-gray-600">Categoría</th>
                      <th className="text-right p-4 font-medium text-gray-600">Stock</th>
                      <th className="text-right p-4 font-medium text-gray-600">Costo Unit.</th>
                      <th className="text-right p-4 font-medium text-gray-600">Valor Total</th>
                      <th className="text-left p-4 font-medium text-gray-600">Ubicación</th>
                      <th className="text-center p-4 font-medium text-gray-600">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => {
                      const unitCost = item.unit_cost || item.cost_per_unit || 0;
                      const isLowStock = item.current_stock <= (item.min_stock || 10);
                      return (
                        <tr key={item.id} className={`border-b hover:bg-gray-50 ${isLowStock ? 'bg-yellow-50' : ''}`}>
                          <td className="p-4 font-mono text-sm">{item.code}</td>
                          <td className="p-4">
                            <div className="font-semibold text-[#1A4D2E]">{item.name}</div>
                            {item.description && <div className="text-xs text-gray-500 truncate max-w-[200px]">{item.description}</div>}
                          </td>
                          <td className="p-4">
                            <span className={`px-2 py-1 rounded-full text-xs font-medium ${CATEGORY_COLORS[item.category] || 'bg-gray-100'}`}>
                              {CATEGORY_LABELS[item.category] || item.category}
                            </span>
                          </td>
                          <td className="p-4 text-right">
                            <span className={isLowStock ? 'text-yellow-600 font-semibold' : ''}>
                              {item.current_stock} {item.unit}
                            </span>
                            {isLowStock && <AlertTriangle className="inline ml-1 h-4 w-4 text-yellow-500" />}
                          </td>
                          <td className="p-4 text-right">${unitCost.toLocaleString()}</td>
                          <td className="p-4 text-right font-semibold">${(item.current_stock * unitCost).toLocaleString()}</td>
                          <td className="p-4 text-sm text-gray-600">{item.location}</td>
                          <td className="p-4 text-center">
                            <div className="flex justify-center gap-1">
                              <Button variant="ghost" size="sm" className="text-gray-600 hover:text-[#1A4D2E]" title="Ver detalles">
                                <Eye className="h-4 w-4" />
                              </Button>
                              {isSuperAdmin && (
                                <Button
                                  variant="ghost"
                                  size="sm"
                                  onClick={() => handleDeleteClick(item)}
                                  className="text-gray-600 hover:text-red-600"
                                  title="Eliminar"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <div className="p-4 text-sm text-gray-500 border-t">
                  Mostrando {filteredItems.length} de {items.length} ítems
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredItems.map((item) => {
                const unitCost = item.unit_cost || item.cost_per_unit || 0;
                const isLowStock = item.current_stock <= (item.min_stock || 10);
                return (
                  <Card key={item.id} className={`hover:shadow-lg transition-shadow ${isLowStock ? 'border-yellow-400' : ''}`}>
                    <CardContent className="p-4">
                      <div className="flex justify-between items-start mb-2">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${CATEGORY_COLORS[item.category] || 'bg-gray-100'}`}>
                          {CATEGORY_LABELS[item.category] || item.category}
                        </span>
                        <span className="text-xs font-mono text-gray-500">{item.code}</span>
                      </div>
                      <h3 className="font-bold text-[#1A4D2E] mb-1">{item.name}</h3>
                      {item.description && <p className="text-xs text-gray-500 mb-3 truncate">{item.description}</p>}
                      <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                        <div>
                          <p className="text-xs text-gray-500">Stock</p>
                          <p className={`font-semibold ${isLowStock ? 'text-yellow-600' : ''}`}>
                            {item.current_stock} {item.unit}
                            {isLowStock && <AlertTriangle className="inline ml-1 h-3 w-3 text-yellow-500" />}
                          </p>
                        </div>
                        <div>
                          <p className="text-xs text-gray-500">Costo Unit.</p>
                          <p className="font-semibold">${unitCost.toLocaleString()}</p>
                        </div>
                      </div>
                      <div className="flex justify-between items-center pt-2 border-t">
                        <span className="text-sm font-semibold text-[#1A4D2E]">
                          ${(item.current_stock * unitCost).toLocaleString()}
                        </span>
                        <div className="flex gap-1">
                          <Button variant="ghost" size="sm" title="Ver">
                            <Eye className="h-4 w-4" />
                          </Button>
                          {isSuperAdmin && (
                            <Button variant="ghost" size="sm" onClick={() => handleDeleteClick(item)} className="hover:text-red-600" title="Eliminar">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="movements">
          <Card className="mb-4">
            <CardContent className="p-4">
              <div className="flex gap-4 items-center flex-wrap">
                <div className="flex-1 min-w-[200px] relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                  <Input
                    placeholder="Buscar por nombre o motivo..."
                    value={movementFilters.search}
                    onChange={(e) => setMovementFilters({...movementFilters, search: e.target.value})}
                    className="pl-10"
                  />
                </div>
                <Select value={movementFilters.item_id} onValueChange={(v) => setMovementFilters({...movementFilters, item_id: v})}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Filtrar por ítem" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los ítems</SelectItem>
                    {items.map(item => (
                      <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={movementFilters.event_id} onValueChange={(v) => setMovementFilters({...movementFilters, event_id: v})}>
                  <SelectTrigger className="w-[200px]">
                    <SelectValue placeholder="Filtrar por evento" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos los eventos</SelectItem>
                    {events.map(event => (
                      <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button onClick={handleExportMovements} variant="outline" className="gap-2">
                  <Download className="h-4 w-4" /> Exportar Excel
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <table className="w-full">
                <thead>
                  <tr className="border-b bg-gray-50">
                    <th className="text-left p-4 font-medium text-gray-600">Fecha</th>
                    <th className="text-left p-4 font-medium text-gray-600">Ítem</th>
                    <th className="text-center p-4 font-medium text-gray-600">Tipo</th>
                    <th className="text-right p-4 font-medium text-gray-600">Cantidad</th>
                    <th className="text-left p-4 font-medium text-gray-600">Motivo</th>
                    <th className="text-left p-4 font-medium text-gray-600">Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMovements.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-gray-500">
                        No hay movimientos registrados
                      </td>
                    </tr>
                  ) : (
                    filteredMovements.map((mov) => (
                      <tr key={mov.id} className="border-b hover:bg-gray-50">
                        <td className="p-4 text-sm">{new Date(mov.created_at).toLocaleDateString('es-CO')}</td>
                        <td className="p-4">
                          <div className="font-medium">{mov.item_name}</div>
                          <div className="text-xs text-gray-500">{mov.item_code}</div>
                        </td>
                        <td className="p-4 text-center">
                          <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium ${
                            mov.movement_type === 'in' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                          }`}>
                            {mov.movement_type === 'in' ? (
                              <><ArrowUpCircle className="h-3 w-3" /> Entrada</>
                            ) : (
                              <><ArrowDownCircle className="h-3 w-3" /> Salida</>
                            )}
                          </span>
                        </td>
                        <td className="p-4 text-right font-semibold">
                          <span className={mov.movement_type === 'in' ? 'text-green-600' : 'text-red-600'}>
                            {mov.movement_type === 'in' ? '+' : '-'}{mov.quantity}
                          </span>
                        </td>
                        <td className="p-4 text-sm">{mov.reason}</td>
                        <td className="p-4 text-sm text-gray-500">{mov.notes}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
              <div className="p-4 text-sm text-gray-500 border-t">
                Mostrando {filteredMovements.length} movimientos
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Confirmar Eliminación
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-gray-700 mb-4">
              ¿Estás seguro de que deseas eliminar <strong>{itemToDelete?.name}</strong>?
            </p>
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">
                <strong>Advertencia:</strong> Esta acción no se puede deshacer. 
                Se eliminarán todos los movimientos y datos asociados a este ítem.
              </p>
            </div>
          </div>
          
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setItemToDelete(null);
              }}
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isDeleting ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Inventory;
