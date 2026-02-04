import React, { useEffect, useState, useRef } from 'react';
import { getItems, createItem, getLowStockItems, createMovement, getMovements } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, Package, AlertTriangle, TrendingUp, ArrowUpCircle, ArrowDownCircle, Download, Upload, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Inventory = () => {
  const [items, setItems] = useState([]);
  const [movements, setMovements] = useState([]);
  const [lowStockAlert, setLowStockAlert] = useState({ count: 0, items: [] });
  const [loading, setLoading] = useState(true);
  const [importing, setImporting] = useState(false);
  const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
  const [isMovementDialogOpen, setIsMovementDialogOpen] = useState(false);
  const fileInputRef = useRef(null);
  const [itemFormData, setItemFormData] = useState({
    code: '',
    name: '',
    description: '',
    category: 'other',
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
  }, []);

  const fetchData = async () => {
    try {
      const [itemsRes, movementsRes, lowStockRes] = await Promise.all([
        getItems(),
        getMovements({}),
        getLowStockItems(),
      ]);
      setItems(itemsRes.data);
      setMovements(movementsRes.data);
      setLowStockAlert(lowStockRes.data);
    } catch (error) {
      toast.error('Error al cargar inventario');
    } finally {
      setLoading(false);
    }
  };

  const handleItemSubmit = async (e) => {
    e.preventDefault();
    try {
      await createItem({
        ...itemFormData,
        unit_cost: parseFloat(itemFormData.unit_cost),
        current_stock: parseInt(itemFormData.current_stock),
        min_stock: parseInt(itemFormData.min_stock),
      });
      toast.success('Ítem creado exitosamente');
      setIsItemDialogOpen(false);
      setItemFormData({
        code: '',
        name: '',
        description: '',
        category: 'other',
        unit: 'unidad',
        unit_cost: '',
        current_stock: '0',
        min_stock: '10',
        location: 'Bodega Principal',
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
        quantity: parseInt(movementFormData.quantity),
      });
      toast.success('Movimiento registrado exitosamente');
      setIsMovementDialogOpen(false);
      setMovementFormData({
        item_id: '',
        movement_type: 'in',
        quantity: '',
        reason: '',
        notes: '',
      });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Error al registrar movimiento');
    }
  };

  const totalValue = items.reduce((sum, item) => sum + item.current_stock * item.unit_cost, 0);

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
      } else {
        toast.error('Error al descargar plantilla');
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
        a.download = `inventario_luup_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Inventario exportado');
      } else {
        toast.error('Error al exportar inventario');
      }
    } catch (error) {
      toast.error('Error al exportar inventario');
    }
  };

  // Import inventory
  const handleImportFile = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Solo se permiten archivos Excel (.xlsx, .xls)');
      return;
    }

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
        if (result.errors?.length > 0) {
          result.errors.forEach(err => toast.warning(err));
        }
        fetchData();
      } else {
        toast.error(result.detail || 'Error en importación');
      }
    } catch (error) {
      toast.error('Error al importar archivo');
    } finally {
      setImporting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="inventory-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="inventory-title">Inventario</h1>
          <p className="text-gray-600">Control de stock y movimientos</p>
        </div>
        <div className="flex gap-3 flex-wrap">
          {/* Import/Export buttons */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleImportFile}
            accept=".xlsx,.xls"
            className="hidden"
          />
          <Button 
            variant="outline" 
            onClick={handleDownloadTemplate}
            className="border-[#1A4D2E] text-[#1A4D2E]"
            data-testid="download-template-button"
          >
            <FileSpreadsheet className="mr-2" size={18} />
            Plantilla
          </Button>
          <Button 
            variant="outline"
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="border-[#1A4D2E] text-[#1A4D2E]"
            data-testid="import-button"
          >
            <Upload className="mr-2" size={18} />
            {importing ? 'Importando...' : 'Importar'}
          </Button>
          <Button 
            variant="outline"
            onClick={handleExportInventory}
            className="border-[#1A4D2E] text-[#1A4D2E]"
            data-testid="export-button"
          >
            <Download className="mr-2" size={18} />
            Exportar
          </Button>
          
          <Dialog open={isItemDialogOpen} onOpenChange={setIsItemDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#1A4D2E] hover:bg-[#143D24] text-white" data-testid="add-item-button">
                <Plus className="mr-2" size={18} />
                Nuevo Ítem
              </Button>
            </DialogTrigger>
            <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Nuevo Ítem</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleItemSubmit} className="space-y-4" data-testid="item-form">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="code">Código</Label>
                    <Input
                      id="code"
                      value={itemFormData.code}
                      onChange={(e) => setItemFormData({ ...itemFormData, code: e.target.value })}
                      required
                      data-testid="input-item-code"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="name">Nombre</Label>
                    <Input
                      id="name"
                      value={itemFormData.name}
                      onChange={(e) => setItemFormData({ ...itemFormData, name: e.target.value })}
                      required
                      data-testid="input-item-name"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="description">Descripción</Label>
                  <Input
                    id="description"
                    value={itemFormData.description}
                    onChange={(e) => setItemFormData({ ...itemFormData, description: e.target.value })}
                    data-testid="input-item-description"
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="category">Categoría</Label>
                    <Select
                      value={itemFormData.category}
                      onValueChange={(value) => setItemFormData({ ...itemFormData, category: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="input-category">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cleaning">Limpieza</SelectItem>
                        <SelectItem value="equipment">Equipo</SelectItem>
                        <SelectItem value="safety">Seguridad</SelectItem>
                        <SelectItem value="bags">Bolsas</SelectItem>
                        <SelectItem value="tools">Herramientas</SelectItem>
                        <SelectItem value="other">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="unit">Unidad</Label>
                    <Input
                      id="unit"
                      value={itemFormData.unit}
                      onChange={(e) => setItemFormData({ ...itemFormData, unit: e.target.value })}
                      required
                      data-testid="input-unit"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="unit_cost">Costo Unitario</Label>
                    <Input
                      id="unit_cost"
                      type="number"
                      step="0.01"
                      value={itemFormData.unit_cost}
                      onChange={(e) => setItemFormData({ ...itemFormData, unit_cost: e.target.value })}
                      required
                      data-testid="input-unit-cost"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="current_stock">Stock Inicial</Label>
                    <Input
                      id="current_stock"
                      type="number"
                      value={itemFormData.current_stock}
                      onChange={(e) => setItemFormData({ ...itemFormData, current_stock: e.target.value })}
                      required
                      data-testid="input-current-stock"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="min_stock">Stock Mínimo</Label>
                    <Input
                      id="min_stock"
                      type="number"
                      value={itemFormData.min_stock}
                      onChange={(e) => setItemFormData({ ...itemFormData, min_stock: e.target.value })}
                      required
                      data-testid="input-min-stock"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="location">Ubicación</Label>
                    <Input
                      id="location"
                      value={itemFormData.location}
                      onChange={(e) => setItemFormData({ ...itemFormData, location: e.target.value })}
                      required
                      data-testid="input-location"
                      className="mt-1"
                    />
                  </div>
                </div>

                <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]" data-testid="submit-item-button">
                  Crear Ítem
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={isMovementDialogOpen} onOpenChange={setIsMovementDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white" data-testid="register-movement-button">
                <TrendingUp className="mr-2" size={18} />
                Registrar Movimiento
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Registrar Movimiento</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleMovementSubmit} className="space-y-4" data-testid="movement-form">
                <div>
                  <Label htmlFor="item_id">Seleccionar Ítem</Label>
                  <Select
                    value={movementFormData.item_id}
                    onValueChange={(value) => setMovementFormData({ ...movementFormData, item_id: value })}
                    required
                  >
                    <SelectTrigger className="mt-1" data-testid="select-item">
                      <SelectValue placeholder="Selecciona un ítem" />
                    </SelectTrigger>
                    <SelectContent>
                      {items.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name} ({item.code}) - Stock: {item.current_stock}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="movement_type">Tipo</Label>
                    <Select
                      value={movementFormData.movement_type}
                      onValueChange={(value) => setMovementFormData({ ...movementFormData, movement_type: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-movement-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="in">Entrada</SelectItem>
                        <SelectItem value="out">Salida</SelectItem>
                        <SelectItem value="adjust">Ajuste</SelectItem>
                        <SelectItem value="transfer">Transferencia</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="quantity">Cantidad</Label>
                    <Input
                      id="quantity"
                      type="number"
                      value={movementFormData.quantity}
                      onChange={(e) => setMovementFormData({ ...movementFormData, quantity: e.target.value })}
                      required
                      data-testid="input-quantity"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="reason">Motivo</Label>
                  <Input
                    id="reason"
                    value={movementFormData.reason}
                    onChange={(e) => setMovementFormData({ ...movementFormData, reason: e.target.value })}
                    required
                    placeholder="Ej: Compra, Evento, Ajuste de inventario"
                    data-testid="input-reason"
                    className="mt-1"
                  />
                </div>

                <div>
                  <Label htmlFor="notes">Notas (opcional)</Label>
                  <Input
                    id="notes"
                    value={movementFormData.notes}
                    onChange={(e) => setMovementFormData({ ...movementFormData, notes: e.target.value })}
                    data-testid="input-notes"
                    className="mt-1"
                  />
                </div>

                <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]" data-testid="submit-movement-button">
                  Registrar Movimiento
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>
      </div>

      {lowStockAlert.count > 0 && (
        <Card className="mb-6 bg-red-50 border-red-200" data-testid="low-stock-alert">
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <AlertTriangle className="text-red-600" size={24} />
              <div>
                <p className="font-semibold text-red-900">
                  {lowStockAlert.count} ítem(s) con stock bajo
                </p>
                <p className="text-sm text-red-700">Revisa el inventario para evitar faltantes</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
        <Card className="border-l-4 border-l-[#1A4D2E]" data-testid="total-items-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Ítems</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1A4D2E]">{items.length}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#4CAF50]" data-testid="total-value-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Valor Total</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1F2937]">${totalValue.toLocaleString('es-CO', { maximumFractionDigits: 0 })}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#E53935]" data-testid="low-stock-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Stock Bajo</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E53935]">{lowStockAlert.count}</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="items" className="w-full">
        <TabsList className="mb-6">
          <TabsTrigger value="items" data-testid="tab-items">
            <Package className="mr-2" size={16} />
            Catálogo
          </TabsTrigger>
          <TabsTrigger value="movements" data-testid="tab-movements">
            <TrendingUp className="mr-2" size={16} />
            Movimientos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="items" data-testid="items-tab-content">
          {items.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-gray-500">No hay ítems en el inventario. Comienza agregando tu primer ítem.</p>
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {items.map((item) => (
                <Card key={item.id} className={`hover:shadow-lg transition-shadow ${
                  item.current_stock <= item.min_stock ? 'border-l-4 border-l-red-500' : ''
                }`} data-testid={`item-card-${item.id}`}>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="text-lg font-bold text-[#1A4D2E]">{item.name}</CardTitle>
                        <p className="text-sm text-gray-500 mt-1">{item.code}</p>
                      </div>
                      {item.current_stock <= item.min_stock && (
                        <AlertTriangle className="text-red-600" size={20} />
                      )}
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-sm text-gray-600">{item.description || 'Sin descripción'}</p>
                    <div className="grid grid-cols-2 gap-2 pt-3 border-t border-gray-200">
                      <div>
                        <p className="text-xs text-gray-500">Stock Actual</p>
                        <p className={`font-bold text-lg ${
                          item.current_stock <= item.min_stock ? 'text-red-600' : 'text-[#1A4D2E]'
                        }`}>{item.current_stock} {item.unit}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Stock Mínimo</p>
                        <p className="font-semibold text-gray-900">{item.min_stock} {item.unit}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <p className="text-xs text-gray-500">Costo Unit.</p>
                        <p className="font-semibold text-gray-900">${item.unit_cost}</p>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500">Valor Total</p>
                        <p className="font-semibold text-gray-900">${(item.current_stock * item.unit_cost).toLocaleString()}</p>
                      </div>
                    </div>
                    <div className="pt-2">
                      <p className="text-xs text-gray-500">Ubicación</p>
                      <p className="text-sm font-medium text-gray-900">{item.location}</p>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="movements" data-testid="movements-tab-content">
          {movements.length === 0 ? (
            <Card className="p-12 text-center">
              <p className="text-gray-500">No hay movimientos registrados.</p>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6">
                <div className="space-y-4">
                  {movements.map((movement) => {
                    const item = items.find(i => i.id === movement.item_id);
                    const isIncoming = movement.movement_type === 'in';
                    return (
                      <div key={movement.id} className="flex items-center justify-between border-b border-gray-100 pb-4" data-testid={`movement-${movement.id}`}>
                        <div className="flex items-center gap-4">
                          {isIncoming ? (
                            <ArrowUpCircle className="text-green-600" size={24} />
                          ) : (
                            <ArrowDownCircle className="text-red-600" size={24} />
                          )}
                          <div>
                            <p className="font-semibold text-gray-900">{item?.name || 'Desconocido'}</p>
                            <p className="text-sm text-gray-500">{movement.reason}</p>
                            {movement.notes && <p className="text-xs text-gray-400 mt-1">{movement.notes}</p>}
                          </div>
                        </div>
                        <div className="text-right">
                          <p className={`font-bold text-lg ${
                            isIncoming ? 'text-green-600' : 'text-red-600'
                          }`}>{isIncoming ? '+' : '-'}{movement.quantity}</p>
                          <p className="text-xs text-gray-500">
                            {new Date(movement.created_at).toLocaleDateString('es-CO')}
                          </p>
                          <p className="text-xs text-gray-400">
                            {movement.previous_stock} → {movement.new_stock}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default Inventory;
