import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import { toast } from 'sonner';
import { 
  Package, AlertTriangle, TrendingUp, DollarSign, 
  ArrowUpCircle, ArrowDownCircle, History, BarChart3, Search,
  Download, CheckCircle, XCircle, AlertOctagon, Trash2, RefreshCw
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CATEGORY_COLORS = {
  insumos: '#4CAF50',
  equipos: '#2196F3',
  uniformes: '#FF9800',
  herramientas: '#9C27B0',
  otros: '#607D8B'
};

const CATEGORY_LABELS = {
  insumos: 'Insumos',
  equipos: 'Equipos',
  uniformes: 'Uniformes',
  herramientas: 'Herramientas',
  otros: 'Otros'
};

const STATUS_COLORS = {
  returned: '#4CAF50',
  used: '#2196F3',
  damaged: '#FF9800',
  lost: '#E53935',
  in_use: '#9C27B0'
};

const STATUS_LABELS = {
  returned: 'Devuelto',
  used: 'Gastado',
  damaged: 'Dañado',
  lost: 'Perdido',
  in_use: 'En Uso'
};

const InventoryDashboard = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [valuationData, setValuationData] = useState(null);
  const [assignmentsSummary, setAssignmentsSummary] = useState(null);
  const [assignmentsHistory, setAssignmentsHistory] = useState([]);
  const [events, setEvents] = useState([]);
  const [items, setItems] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [kardexData, setKardexData] = useState(null);
  const [isKardexOpen, setIsKardexOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  
  // Filters
  const [filters, setFilters] = useState({
    event_id: '',
    staff_name: '',
    staff_document: '',
    item_id: '',
    item_name: '',
    status: '',
    date_from: '',
    date_to: ''
  });

  useEffect(() => {
    fetchData();
    fetchEvents();
    fetchItems();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [dashboardRes, valuationRes, summaryRes] = await Promise.all([
        fetch(`${API_URL}/api/inventory/dashboard`, { headers }),
        fetch(`${API_URL}/api/inventory/valuation`, { headers }),
        fetch(`${API_URL}/api/inventory/assignments/summary`, { headers })
      ]);

      if (dashboardRes.ok) setDashboardData(await dashboardRes.json());
      if (valuationRes.ok) setValuationData(await valuationRes.json());
      if (summaryRes.ok) setAssignmentsSummary(await summaryRes.json());
    } catch (error) {
      toast.error('Error al cargar datos del dashboard');
    } finally {
      setLoading(false);
    }
  };

  const fetchEvents = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/events`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setEvents(await response.json());
      }
    } catch (error) {
      console.error('Error fetching events');
    }
  };

  const fetchItems = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/inventory/items`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        setItems(await response.json());
      }
    } catch (error) {
      console.error('Error fetching items');
    }
  };

  const fetchAssignmentsHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      
      if (filters.event_id) params.append('event_id', filters.event_id);
      if (filters.staff_name) params.append('staff_name', filters.staff_name);
      if (filters.staff_document) params.append('staff_document', filters.staff_document);
      if (filters.item_id) params.append('item_id', filters.item_id);
      if (filters.item_name) params.append('item_name', filters.item_name);
      if (filters.status) params.append('status', filters.status);
      if (filters.date_from) params.append('date_from', filters.date_from);
      if (filters.date_to) params.append('date_to', filters.date_to);
      
      const response = await fetch(`${API_URL}/api/inventory/assignments/history?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        setAssignmentsHistory(await response.json());
      }
    } catch (error) {
      toast.error('Error al cargar historial');
    }
  };

  const handleExportHistory = async () => {
    try {
      const token = localStorage.getItem('token');
      const params = new URLSearchParams();
      
      if (filters.event_id) params.append('event_id', filters.event_id);
      if (filters.staff_name) params.append('staff_name', filters.staff_name);
      if (filters.staff_document) params.append('staff_document', filters.staff_document);
      if (filters.item_id) params.append('item_id', filters.item_id);
      if (filters.item_name) params.append('item_name', filters.item_name);
      if (filters.status) params.append('status', filters.status);
      if (filters.date_from) params.append('date_from', filters.date_from);
      if (filters.date_to) params.append('date_to', filters.date_to);
      
      const response = await fetch(`${API_URL}/api/inventory/assignments/export?${params}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `historial_asignaciones_${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Historial exportado');
      }
    } catch (error) {
      toast.error('Error al exportar');
    }
  };

  const fetchKardex = async (itemId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/inventory/kardex/${itemId}`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const data = await response.json();
        setKardexData(data);
        setIsKardexOpen(true);
      }
    } catch (error) {
      toast.error('Error al cargar Kardex');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  // Prepare chart data for status distribution
  const statusChartData = assignmentsSummary ? [
    { name: 'Devuelto', value: assignmentsSummary.summary.returned.quantity, fill: STATUS_COLORS.returned },
    { name: 'Gastado', value: assignmentsSummary.summary.used.quantity, fill: STATUS_COLORS.used },
    { name: 'Dañado', value: assignmentsSummary.summary.damaged.quantity, fill: STATUS_COLORS.damaged },
    { name: 'Perdido', value: assignmentsSummary.summary.lost.quantity, fill: STATUS_COLORS.lost },
    { name: 'En Uso', value: assignmentsSummary.summary.in_use.quantity, fill: STATUS_COLORS.in_use }
  ].filter(d => d.value > 0) : [];

  const categoryChartData = dashboardData ? Object.entries(dashboardData.by_category || {}).map(([key, value]) => ({
    name: CATEGORY_LABELS[key] || key,
    value: value.value,
    count: value.count,
    fill: CATEGORY_COLORS[key] || '#607D8B'
  })) : [];

  return (
    <div className="p-8" data-testid="inventory-dashboard">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Dashboard de Inventario</h1>
          <p className="text-gray-600">Análisis, métricas y seguimiento de asignaciones</p>
        </div>
        <Button 
          onClick={() => navigate('/inventory')}
          variant="outline"
          className="gap-2"
        >
          <Package className="h-4 w-4" />
          Ver Catálogo
        </Button>
      </div>

      {/* Summary Cards - Stock Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card className="border-l-4 border-l-[#1A4D2E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Ítems</CardTitle>
            <Package className="h-5 w-5 text-[#1A4D2E]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1A4D2E]">
              {dashboardData?.summary?.total_items || 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#4CAF50]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Valor Total Stock</CardTitle>
            <DollarSign className="h-5 w-5 text-[#4CAF50]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1F2937]">
              ${(dashboardData?.summary?.total_value || 0).toLocaleString('es-CO', { maximumFractionDigits: 0 })}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#FF9F1C]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Stock Bajo</CardTitle>
            <AlertTriangle className="h-5 w-5 text-[#FF9F1C]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#FF9F1C]">
              {dashboardData?.summary?.low_stock_count || 0}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#E53935]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Sin Stock</CardTitle>
            <AlertTriangle className="h-5 w-5 text-[#E53935]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E53935]">
              {dashboardData?.summary?.out_of_stock_count || 0}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Assignment Status Cards */}
      {assignmentsSummary && (
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
          <Card className="bg-green-50 border-green-200">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                <span className="text-sm font-medium text-green-800">Devueltos</span>
              </div>
              <div className="text-2xl font-bold text-green-700">
                {assignmentsSummary.summary.returned.quantity}
              </div>
              <div className="text-xs text-green-600">
                ${assignmentsSummary.summary.returned.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-blue-50 border-blue-200">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <Package className="h-5 w-5 text-blue-600" />
                <span className="text-sm font-medium text-blue-800">Gastados</span>
              </div>
              <div className="text-2xl font-bold text-blue-700">
                {assignmentsSummary.summary.used.quantity}
              </div>
              <div className="text-xs text-blue-600">
                ${assignmentsSummary.summary.used.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-yellow-50 border-yellow-200">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <AlertOctagon className="h-5 w-5 text-yellow-600" />
                <span className="text-sm font-medium text-yellow-800">Dañados</span>
              </div>
              <div className="text-2xl font-bold text-yellow-700">
                {assignmentsSummary.summary.damaged.quantity}
              </div>
              <div className="text-xs text-yellow-600">
                ${assignmentsSummary.summary.damaged.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-red-50 border-red-200">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <XCircle className="h-5 w-5 text-red-600" />
                <span className="text-sm font-medium text-red-800">Perdidos</span>
              </div>
              <div className="text-2xl font-bold text-red-700">
                {assignmentsSummary.summary.lost.quantity}
              </div>
              <div className="text-xs text-red-600">
                ${assignmentsSummary.summary.lost.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-purple-50 border-purple-200">
            <CardContent className="pt-4">
              <div className="flex items-center gap-2 mb-2">
                <RefreshCw className="h-5 w-5 text-purple-600" />
                <span className="text-sm font-medium text-purple-800">En Uso</span>
              </div>
              <div className="text-2xl font-bold text-purple-700">
                {assignmentsSummary.summary.in_use.quantity}
              </div>
              <div className="text-xs text-purple-600">
                ${assignmentsSummary.summary.in_use.value.toLocaleString()}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Resumen
          </TabsTrigger>
          <TabsTrigger value="by-item" className="gap-2">
            <Package className="h-4 w-4" />
            Por Ítem
          </TabsTrigger>
          <TabsTrigger value="history" className="gap-2" onClick={fetchAssignmentsHistory}>
            <History className="h-4 w-4" />
            Historial
          </TabsTrigger>
          <TabsTrigger value="valuation" className="gap-2">
            <DollarSign className="h-4 w-4" />
            Valorización
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status Distribution Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">Distribución por Estado</CardTitle>
              </CardHeader>
              <CardContent>
                {statusChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={statusChartData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, value }) => `${name}: ${value}`}
                        outerRadius={80}
                        dataKey="value"
                      >
                        {statusChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-500">
                    No hay asignaciones registradas
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Category Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">Valor por Categoría</CardTitle>
              </CardHeader>
              <CardContent>
                {categoryChartData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={categoryChartData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" />
                      <YAxis />
                      <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                      <Bar dataKey="value" name="Valor ($)">
                        {categoryChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-500">
                    No hay datos
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="by-item">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Resumen por Ítem</CardTitle>
            </CardHeader>
            <CardContent>
              {assignmentsSummary?.by_item?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left p-3">Ítem</th>
                        <th className="text-right p-3">Total Asignado</th>
                        <th className="text-right p-3 text-green-700">Devueltos</th>
                        <th className="text-right p-3 text-blue-700">Gastados</th>
                        <th className="text-right p-3 text-yellow-700">Dañados</th>
                        <th className="text-right p-3 text-red-700">Perdidos</th>
                        <th className="text-right p-3 text-purple-700">En Uso</th>
                        <th className="text-right p-3">Valor Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignmentsSummary.by_item.map((item) => (
                        <tr key={item.item_id} className="border-b hover:bg-gray-50">
                          <td className="p-3 font-medium">{item.item_name}</td>
                          <td className="p-3 text-right font-semibold">{item.total_assigned}</td>
                          <td className="p-3 text-right text-green-700">{item.returned}</td>
                          <td className="p-3 text-right text-blue-700">{item.used}</td>
                          <td className="p-3 text-right text-yellow-700">{item.damaged}</td>
                          <td className="p-3 text-right text-red-700">{item.lost}</td>
                          <td className="p-3 text-right text-purple-700">{item.in_use}</td>
                          <td className="p-3 text-right font-semibold">${item.total_value.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No hay asignaciones registradas
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history">
          <Card>
            <CardHeader>
              <div className="flex flex-col md:flex-row justify-between gap-4">
                <CardTitle className="text-[#1A4D2E]">Historial de Asignaciones</CardTitle>
                <Button onClick={handleExportHistory} variant="outline" className="gap-2">
                  <Download className="h-4 w-4" />
                  Exportar Excel
                </Button>
              </div>
            </CardHeader>
            <CardContent>
              {/* Filters */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6 p-4 bg-gray-50 rounded-lg">
                <div>
                  <Label className="text-xs">Evento</Label>
                  <Select 
                    value={filters.event_id || "all"} 
                    onValueChange={(v) => setFilters({...filters, event_id: v === "all" ? "" : v})}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      {events.map(e => (
                        <SelectItem key={e.id} value={e.id}>{e.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label className="text-xs">Ítem</Label>
                  <Select 
                    value={filters.item_id || "all"} 
                    onValueChange={(v) => setFilters({...filters, item_id: v === "all" ? "" : v})}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos los ítems</SelectItem>
                      {items.map(item => (
                        <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label className="text-xs">Nombre Empleado</Label>
                  <Input 
                    placeholder="Buscar..."
                    value={filters.staff_name}
                    onChange={(e) => setFilters({...filters, staff_name: e.target.value})}
                    className="h-9"
                  />
                </div>
                
                <div>
                  <Label className="text-xs">Documento</Label>
                  <Input 
                    placeholder="Buscar..."
                    value={filters.staff_document}
                    onChange={(e) => setFilters({...filters, staff_document: e.target.value})}
                    className="h-9"
                  />
                </div>
                
                <div>
                  <Label className="text-xs">Estado</Label>
                  <Select 
                    value={filters.status || "all"} 
                    onValueChange={(v) => setFilters({...filters, status: v === "all" ? "" : v})}
                  >
                    <SelectTrigger className="h-9">
                      <SelectValue placeholder="Todos" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">Todos</SelectItem>
                      <SelectItem value="returned">Devuelto</SelectItem>
                      <SelectItem value="used">Gastado</SelectItem>
                      <SelectItem value="damaged">Dañado</SelectItem>
                      <SelectItem value="lost">Perdido</SelectItem>
                      <SelectItem value="in_use">En Uso</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <Label className="text-xs">Desde</Label>
                  <Input 
                    type="date"
                    value={filters.date_from}
                    onChange={(e) => setFilters({...filters, date_from: e.target.value})}
                    className="h-9"
                  />
                </div>
                
                <div>
                  <Label className="text-xs">Hasta</Label>
                  <Input 
                    type="date"
                    value={filters.date_to}
                    onChange={(e) => setFilters({...filters, date_to: e.target.value})}
                    className="h-9"
                  />
                </div>
                
                <div className="flex items-end gap-2">
                  <Button onClick={fetchAssignmentsHistory} className="bg-[#1A4D2E] hover:bg-[#143D24] h-9">
                    <Search className="h-4 w-4 mr-1" />
                    Buscar
                  </Button>
                  <Button 
                    variant="outline" 
                    className="h-9"
                    onClick={() => setFilters({event_id: '', staff_name: '', staff_document: '', item_id: '', item_name: '', status: '', date_from: '', date_to: ''})}
                  >
                    Limpiar
                  </Button>
                </div>
              </div>

              {/* Results Table */}
              {assignmentsHistory.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left p-3">Fecha</th>
                        <th className="text-left p-3">Evento</th>
                        <th className="text-left p-3">Empleado</th>
                        <th className="text-left p-3">Documento</th>
                        <th className="text-left p-3">Ítem</th>
                        <th className="text-right p-3">Cantidad</th>
                        <th className="text-right p-3">Valor</th>
                        <th className="text-center p-3">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignmentsHistory.map((a) => (
                        <tr key={a.id} className="border-b hover:bg-gray-50">
                          <td className="p-3">{a.date}</td>
                          <td className="p-3">{a.event_name}</td>
                          <td className="p-3 font-medium">{a.staff_name}</td>
                          <td className="p-3">{a.staff_document}</td>
                          <td className="p-3">{a.item_name}</td>
                          <td className="p-3 text-right">{a.quantity}</td>
                          <td className="p-3 text-right">${(a.total_value || 0).toLocaleString()}</td>
                          <td className="p-3 text-center">
                            <span 
                              className="px-2 py-1 rounded-full text-xs text-white"
                              style={{ backgroundColor: STATUS_COLORS[a.status] || '#607D8B' }}
                            >
                              {STATUS_LABELS[a.status] || a.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <div className="mt-4 text-sm text-gray-500">
                    Total: {assignmentsHistory.length} registros
                  </div>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  {assignmentsHistory.length === 0 ? 'Haz clic en "Buscar" para cargar el historial' : 'No se encontraron registros'}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="valuation">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Valorización del Inventario</CardTitle>
            </CardHeader>
            <CardContent>
              {valuationData?.items?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left p-3">Código</th>
                        <th className="text-left p-3">Nombre</th>
                        <th className="text-left p-3">Categoría</th>
                        <th className="text-right p-3">Stock</th>
                        <th className="text-right p-3">Costo Unit.</th>
                        <th className="text-right p-3">Valor Total</th>
                        <th className="text-center p-3">Kardex</th>
                      </tr>
                    </thead>
                    <tbody>
                      {valuationData.items.map((item) => (
                        <tr key={item.id} className="border-b hover:bg-gray-50">
                          <td className="p-3 font-mono text-xs">{item.code}</td>
                          <td className="p-3 font-medium">{item.name}</td>
                          <td className="p-3">
                            <span 
                              className="px-2 py-1 rounded-full text-xs text-white"
                              style={{ backgroundColor: CATEGORY_COLORS[item.category] || '#607D8B' }}
                            >
                              {CATEGORY_LABELS[item.category] || item.category}
                            </span>
                          </td>
                          <td className="p-3 text-right">{item.current_stock} {item.unit}</td>
                          <td className="p-3 text-right">${item.unit_cost?.toLocaleString()}</td>
                          <td className="p-3 text-right font-semibold">${item.total_value?.toLocaleString()}</td>
                          <td className="p-3 text-center">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => fetchKardex(item.id)}
                              className="text-[#1A4D2E]"
                            >
                              <History className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="bg-[#1A4D2E] text-white font-semibold">
                        <td colSpan={5} className="p-3">TOTAL</td>
                        <td className="p-3 text-right">${valuationData.total_value?.toLocaleString()}</td>
                        <td></td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No hay ítems en el inventario
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Kardex Dialog */}
      <Dialog open={isKardexOpen} onOpenChange={setIsKardexOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
              Kardex - {kardexData?.item?.name}
            </DialogTitle>
          </DialogHeader>
          
          {kardexData && (
            <div>
              <div className="grid grid-cols-4 gap-4 mb-6 p-4 bg-gray-50 rounded-lg">
                <div>
                  <p className="text-xs text-gray-500">Código</p>
                  <p className="font-semibold">{kardexData.item.code}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Categoría</p>
                  <p className="font-semibold">{CATEGORY_LABELS[kardexData.item.category]}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Stock Actual</p>
                  <p className="font-semibold">{kardexData.item.current_stock} {kardexData.item.unit}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Valor Actual</p>
                  <p className="font-semibold">${kardexData.totals.current_value?.toLocaleString()}</p>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-2">Fecha</th>
                      <th className="text-left p-2">Motivo</th>
                      <th className="text-right p-2">Entrada</th>
                      <th className="text-right p-2">Salida</th>
                      <th className="text-right p-2">Saldo</th>
                      <th className="text-right p-2">Valor</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kardexData.kardex.map((entry) => (
                      <tr key={entry.id} className="border-b">
                        <td className="p-2 text-xs">{new Date(entry.date).toLocaleDateString('es-CO')}</td>
                        <td className="p-2">{entry.reason}</td>
                        <td className="p-2 text-right text-green-600">
                          {entry.quantity_in > 0 ? `+${entry.quantity_in}` : ''}
                        </td>
                        <td className="p-2 text-right text-red-600">
                          {entry.quantity_out > 0 ? `-${entry.quantity_out}` : ''}
                        </td>
                        <td className="p-2 text-right font-medium">{entry.new_balance}</td>
                        <td className="p-2 text-right">${entry.total_value?.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#1A4D2E] text-white font-semibold">
                      <td colSpan={2} className="p-2">TOTALES</td>
                      <td className="p-2 text-right">+{kardexData.totals.total_entries}</td>
                      <td className="p-2 text-right">-{kardexData.totals.total_exits}</td>
                      <td className="p-2 text-right">{kardexData.totals.current_balance}</td>
                      <td className="p-2 text-right">${kardexData.totals.current_value?.toLocaleString()}</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default InventoryDashboard;
