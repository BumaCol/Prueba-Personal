import React, { useEffect, useState } from 'react';
import { getEvents } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { toast } from 'sonner';
import { Users, CheckCircle, XCircle, Clock } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const COLORS = ['#4CAF50', '#E53935', '#FF9F1C'];

const AttendanceDashboard = () => {
  const [events, setEvents] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [attendanceData, setAttendanceData] = useState([]);
  const [stats, setStats] = useState({
    present: 0,
    absent: 0,
    late: 0,
    total: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchEvents();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      fetchAttendance(selectedEvent);
    }
  }, [selectedEvent]);

  const fetchEvents = async () => {
    try {
      const response = await getEvents();
      setEvents(response.data);
      if (response.data.length > 0) {
        setSelectedEvent(response.data[0].id);
      }
    } catch (error) {
      toast.error('Error al cargar eventos');
    } finally {
      setLoading(false);
    }
  };

  const fetchAttendance = async (eventId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/attendance/${eventId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        processAttendanceData(data);
      }
    } catch (error) {
      toast.error('Error al cargar asistencia');
    }
  };

  const processAttendanceData = (data) => {
    // Count by status
    const present = data.filter(a => a.status === 'present').length;
    const absent = data.filter(a => a.status === 'absent').length;
    const late = data.filter(a => a.status === 'late').length;

    setStats({
      present,
      absent,
      late,
      total: data.length
    });

    // Group by date for chart
    const byDate = {};
    data.forEach(attendance => {
      const date = attendance.date;
      if (!byDate[date]) {
        byDate[date] = { date, present: 0, absent: 0, late: 0 };
      }
      byDate[date][attendance.status]++;
    });

    setAttendanceData(Object.values(byDate).sort((a, b) => new Date(a.date) - new Date(b.date)));
  };

  const pieData = [
    { name: 'Presente', value: stats.present },
    { name: 'Ausente', value: stats.absent },
    { name: 'Tarde', value: stats.late }
  ];

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8">
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Dashboard de Asistencia</h1>
        <p className="text-gray-600">Análisis y métricas de asistencia del personal</p>
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium mb-2">Seleccionar Evento</label>
        <Select value={selectedEvent} onValueChange={setSelectedEvent}>
          <SelectTrigger className="w-64">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {events.map(event => (
              <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <Card className="border-l-4 border-l-[#1A4D2E]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Total Registros</CardTitle>
            <Users className="h-5 w-5 text-[#1A4D2E]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#1A4D2E]">{stats.total}</div>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#4CAF50]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Presentes</CardTitle>
            <CheckCircle className="h-5 w-5 text-[#4CAF50]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#4CAF50]">{stats.present}</div>
            <p className="text-xs text-gray-500 mt-1">
              {stats.total > 0 ? ((stats.present / stats.total) * 100).toFixed(1) : 0}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#E53935]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Ausentes</CardTitle>
            <XCircle className="h-5 w-5 text-[#E53935]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#E53935]">{stats.absent}</div>
            <p className="text-xs text-gray-500 mt-1">
              {stats.total > 0 ? ((stats.absent / stats.total) * 100).toFixed(1) : 0}%
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-[#FF9F1C]">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-gray-600">Tardanzas</CardTitle>
            <Clock className="h-5 w-5 text-[#FF9F1C]" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-[#FF9F1C]">{stats.late}</div>
            <p className="text-xs text-gray-500 mt-1">
              {stats.total > 0 ? ((stats.late / stats.total) * 100).toFixed(1) : 0}%
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Bar Chart - Timeline */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A4D2E]">Asistencia por Fecha</CardTitle>
          </CardHeader>
          <CardContent>
            {attendanceData.length > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={attendanceData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="date" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="present" fill="#4CAF50" name="Presente" />
                  <Bar dataKey="absent" fill="#E53935" name="Ausente" />
                  <Bar dataKey="late" fill="#FF9F1C" name="Tarde" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                No hay datos de asistencia
              </div>
            )}
          </CardContent>
        </Card>

        {/* Pie Chart - Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="text-[#1A4D2E]">Distribución de Asistencia</CardTitle>
          </CardHeader>
          <CardContent>
            {stats.total > 0 ? (
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie
                    data={pieData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(0)}%`}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[300px] flex items-center justify-center text-gray-500">
                No hay datos de asistencia
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default AttendanceDashboard;
