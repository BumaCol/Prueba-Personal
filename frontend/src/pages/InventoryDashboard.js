import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell, LineChart, Line
} from 'recharts';
import { toast } from 'sonner';
import { 
  Package, AlertTriangle, TrendingUp, DollarSign, 
  ArrowUpCircle, ArrowDownCircle, History, BarChart3, FileText
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const CATEGORY_COLORS = {
  cleaning: '#4CAF50',
  equipment: '#2196F3',
  safety: '#FF9800',
  bags: '#9C27B0',
  tools: '#F44336',
  other: '#607D8B'
};

const CATEGORY_LABELS = {
  cleaning: 'Limpieza',
  equipment: 'Equipo',
  safety: 'Seguridad',
  bags: 'Bolsas',
  tools: 'Herramientas',
  other: 'Otros'
};

const InventoryDashboard = () => {
  const navigate = useNavigate();
  const [dashboardData, setDashboardData] = useState(null);
  const [valuationData, setValuationData] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [kardexData, setKardexData] = useState(null);
  const [isKardexOpen, setIsKardexOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [dashboardRes, valuationRes] = await Promise.all([
        fetch(`${API_URL}/api/inventory/dashboard`, { headers }),
        fetch(`${API_URL}/api/inventory/valuation`, { headers })
      ]);

      if (dashboardRes.ok) {
        setDashboardData(await dashboardRes.json());
      }
      if (valuationRes.ok) {
        setValuationData(await valuationRes.json());
      }
    } catch (error) {
      toast.error('Error al cargar datos del dashboard');
    } finally {
      setLoading(false);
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

  if (!dashboardData) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">No hay datos disponibles</div></div>;
  }

  // Prepare chart data
  const categoryChartData = Object.entries(dashboardData.by_category || {}).map(([key, value]) => ({
    name: CATEGORY_LABELS[key] || key,
    value: value.value,
    count: value.count,
    fill: CATEGORY_COLORS[key] || '#607D8B'
  }));

  const pieData = categoryChartData.filter(d => d.value > 0);

  return (
    <div className="p-8" data-testid="inventory-dashboard">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Dashboard de Inventario</h1>
          <p className="text-gray-600">Análisis y métricas del inventario</p>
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

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="border-l-4 border-l-[#1A4D2E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Ítems</CardTitle>
            <Package className="h-5 w-5 text-[#1A4D2E]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1A4D2E]">
              {dashboardData.summary.total_items}
            </div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#4CAF50]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Valor Total</CardTitle>
            <DollarSign className="h-5 w-5 text-[#4CAF50]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1F2937]">
              ${dashboardData.summary.total_value.toLocaleString('es-CO', { maximumFractionDigits: 0 })}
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
              {dashboardData.summary.low_stock_count}
            </div>
            <p className="text-xs text-gray-500 mt-1">Requieren atención</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#E53935]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Sin Stock</CardTitle>
            <AlertTriangle className="h-5 w-5 text-[#E53935]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E53935]">
              {dashboardData.summary.out_of_stock_count}
            </div>
            <p className="text-xs text-gray-500 mt-1">Agotados</p>
          </CardContent>
        </Card>
      </div>

      {/* Alerts Section */}
      {(dashboardData.alerts.low_stock.length > 0 || dashboardData.alerts.out_of_stock.length > 0) && (
        <Card className="mb-8 bg-red-50 border-red-200">
          <CardHeader>
            <CardTitle className="text-red-900 flex items-center gap-2">
              <AlertTriangle className="h-5 w-5" />
              Alertas de Stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {dashboardData.alerts.out_of_stock.length > 0 && (
                <div>
                  <h4 className="font-semibold text-red-800 mb-2">Sin Stock:</h4>
                  <div className="space-y-1">
                    {dashboardData.alerts.out_of_stock.map(item => (
                      <div key={item.id} className="text-sm text-red-700 flex items-center gap-2">
                        <span className="w-2 h-2 bg-red-600 rounded-full"></span>
                        {item.name} ({item.code})
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {dashboardData.alerts.low_stock.length > 0 && (
                <div>
                  <h4 className="font-semibold text-orange-800 mb-2">Stock Bajo:</h4>
                  <div className="space-y-1">
                    {dashboardData.alerts.low_stock.slice(0, 5).map(item => (
                      <div key={item.id} className="text-sm text-orange-700 flex items-center justify-between">
                        <span className="flex items-center gap-2">
                          <span className="w-2 h-2 bg-orange-600 rounded-full"></span>
                          {item.name}
                        </span>
                        <span className="font-medium">{item.current_stock}/{item.min_stock} {item.unit}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      <Tabs defaultValue="overview">
        <TabsList className="mb-6">
          <TabsTrigger value="overview" className="gap-2">
            <BarChart3 className="h-4 w-4" />
            Resumen
          </TabsTrigger>
          <TabsTrigger value="valuation" className="gap-2">
            <DollarSign className="h-4 w-4" />
            Valorización
          </TabsTrigger>
          <TabsTrigger value="activity" className="gap-2">
            <TrendingUp className="h-4 w-4" />
            Actividad
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Category Distribution Chart */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">Distribución por Categoría</CardTitle>
              </CardHeader>
              <CardContent>
                {pieData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                        outerRadius={80}
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => `$${value.toLocaleString()}`} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-[300px] flex items-center justify-center text-gray-500">
                    No hay datos
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Category Value Bar Chart */}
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

            {/* Top Moving Items */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">Ítems con Más Movimiento</CardTitle>
              </CardHeader>
              <CardContent>
                {dashboardData.top_moving_items.length > 0 ? (
                  <div className="space-y-3">
                    {dashboardData.top_moving_items.map((item, index) => (
                      <div 
                        key={item.id} 
                        className="flex items-center justify-between p-3 bg-gray-50 rounded-lg cursor-pointer hover:bg-gray-100"
                        onClick={() => fetchKardex(item.id)}
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-8 h-8 rounded-full bg-[#1A4D2E] text-white flex items-center justify-center text-sm font-bold">
                            {index + 1}
                          </span>
                          <span className="font-medium">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm text-gray-500">{item.movement_count} movimientos</span>
                          <History className="h-4 w-4 text-gray-400" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No hay movimientos registrados
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Recent Activity Summary */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">Actividad Reciente</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 gap-4 mb-4">
                  <div className="p-4 bg-green-50 rounded-lg text-center">
                    <ArrowUpCircle className="h-8 w-8 text-green-600 mx-auto mb-2" />
                    <div className="text-2xl font-bold text-green-700">{dashboardData.recent_activity.entries}</div>
                    <p className="text-sm text-green-600">Entradas</p>
                  </div>
                  <div className="p-4 bg-red-50 rounded-lg text-center">
                    <ArrowDownCircle className="h-8 w-8 text-red-600 mx-auto mb-2" />
                    <div className="text-2xl font-bold text-red-700">{dashboardData.recent_activity.exits}</div>
                    <p className="text-sm text-red-600">Salidas</p>
                  </div>
                </div>
                <div className="space-y-2">
                  {dashboardData.recent_activity.last_movements.slice(0, 5).map((movement) => (
                    <div key={movement.id} className="flex items-center justify-between text-sm border-b pb-2">
                      <span className="text-gray-600">{movement.reason}</span>
                      <span className={movement.movement_type === 'in' ? 'text-green-600' : 'text-red-600'}>
                        {movement.movement_type === 'in' ? '+' : '-'}{movement.quantity}
                      </span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="valuation">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Valorización del Inventario</CardTitle>
            </CardHeader>
            <CardContent>
              {valuationData && valuationData.items.length > 0 ? (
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
                          <td className="p-3 text-right">${item.unit_cost.toLocaleString()}</td>
                          <td className="p-3 text-right font-semibold">${item.total_value.toLocaleString()}</td>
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
                        <td className="p-3 text-right">${valuationData.total_value.toLocaleString()}</td>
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

        <TabsContent value="activity">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Historial de Movimientos</CardTitle>
            </CardHeader>
            <CardContent>
              {dashboardData.recent_activity.last_movements.length > 0 ? (
                <div className="space-y-3">
                  {dashboardData.recent_activity.last_movements.map((movement) => (
                    <div 
                      key={movement.id} 
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-4">
                        {movement.movement_type === 'in' ? (
                          <ArrowUpCircle className="h-6 w-6 text-green-600" />
                        ) : (
                          <ArrowDownCircle className="h-6 w-6 text-red-600" />
                        )}
                        <div>
                          <p className="font-medium">{movement.reason}</p>
                          <p className="text-sm text-gray-500">{movement.notes || 'Sin notas'}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className={`text-lg font-bold ${movement.movement_type === 'in' ? 'text-green-600' : 'text-red-600'}`}>
                          {movement.movement_type === 'in' ? '+' : '-'}{movement.quantity}
                        </p>
                        <p className="text-xs text-gray-500">
                          {movement.previous_stock} → {movement.new_stock}
                        </p>
                        <p className="text-xs text-gray-400">
                          {new Date(movement.created_at).toLocaleDateString('es-CO')}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No hay movimientos registrados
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
              {/* Item Info */}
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
                  <p className="font-semibold">${kardexData.totals.current_value.toLocaleString()}</p>
                </div>
              </div>

              {/* Kardex Table */}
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
                        <td className="p-2 text-right">${entry.total_value.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="bg-[#1A4D2E] text-white font-semibold">
                      <td colSpan={2} className="p-2">TOTALES</td>
                      <td className="p-2 text-right">+{kardexData.totals.total_entries}</td>
                      <td className="p-2 text-right">-{kardexData.totals.total_exits}</td>
                      <td className="p-2 text-right">{kardexData.totals.current_balance}</td>
                      <td className="p-2 text-right">${kardexData.totals.current_value.toLocaleString()}</td>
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
