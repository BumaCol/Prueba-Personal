import React, { useEffect, useState } from 'react';
import { getDashboardStats } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { CalendarDays, Users, Package, TrendingUp, AlertTriangle } from 'lucide-react';
import { toast } from 'sonner';

const Dashboard = () => {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await getDashboardStats();
      setStats(response.data);
    } catch (error) {
      toast.error('Error al cargar estadísticas');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="text-gray-500">Cargando...</div>
      </div>
    );
  }

  return (
    <div className="p-8" data-testid="dashboard-container">
      <div className="mb-8">
        <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="dashboard-title">Dashboard</h1>
        <p className="text-gray-600">Resumen general de operaciones LUUP</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <Card className="border-l-4 border-l-[#1A4D2E]" data-testid="card-events">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Eventos Totales</CardTitle>
            <CalendarDays className="h-5 w-5 text-[#1A4D2E]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1A4D2E]">{stats?.events?.total || 0}</div>
            <p className="text-xs text-gray-500 mt-2">
              {stats?.events?.executing || 0} en ejecución
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#FF9F1C]" data-testid="card-staff">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Personal Activo</CardTitle>
            <Users className="h-5 w-5 text-[#FF9F1C]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1F2937]">{stats?.staff?.active || 0}</div>
            <p className="text-xs text-gray-500 mt-2">
              de {stats?.staff?.total || 0} total
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#4CAF50]" data-testid="card-inventory">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Valor Inventario</CardTitle>
            <TrendingUp className="h-5 w-5 text-[#4CAF50]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1F2937]">
              ${stats?.inventory?.total_value?.toLocaleString() || 0}
            </div>
            <p className="text-xs text-gray-500 mt-2">
              {stats?.inventory?.total_items || 0} ítems
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#E53935]" data-testid="card-alerts">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Stock Bajo</CardTitle>
            <AlertTriangle className="h-5 w-5 text-[#E53935]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E53935]">
              {stats?.inventory?.low_stock_count || 0}
            </div>
            <p className="text-xs text-gray-500 mt-2">ítems requieren atención</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-testid="card-event-status">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-[#1A4D2E]">Estado de Eventos</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Planeación</span>
                <span className="px-3 py-1 bg-blue-100 text-blue-800 rounded-full text-sm font-semibold">
                  {stats?.events?.planning || 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">En Ejecución</span>
                <span className="px-3 py-1 bg-green-100 text-green-800 rounded-full text-sm font-semibold">
                  {stats?.events?.executing || 0}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-600">Cerrados</span>
                <span className="px-3 py-1 bg-gray-100 text-gray-800 rounded-full text-sm font-semibold">
                  {stats?.events?.closed || 0}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card data-testid="card-recent-movements">
          <CardHeader>
            <CardTitle className="text-lg font-bold text-[#1A4D2E]">Movimientos Recientes</CardTitle>
          </CardHeader>
          <CardContent>
            {stats?.recent_movements?.length > 0 ? (
              <div className="space-y-3">
                {stats.recent_movements.slice(0, 5).map((movement, index) => (
                  <div key={index} className="flex justify-between items-center text-sm border-b border-gray-100 pb-2">
                    <div>
                      <span className="font-medium">{movement.movement_type.toUpperCase()}</span>
                      <span className="text-gray-500 ml-2">x{movement.quantity}</span>
                    </div>
                    <span className="text-xs text-gray-400">
                      {new Date(movement.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">No hay movimientos recientes</p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default Dashboard;
