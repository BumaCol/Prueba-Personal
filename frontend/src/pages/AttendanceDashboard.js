import React, { useEffect, useState } from 'react';
import { getEvents, getStaff, getShifts, markAttendance, getAttendance } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { toast } from 'sonner';
import { Users, CheckCircle, XCircle, Clock, UserCheck } from 'lucide-react';

const COLORS = ['#4CAF50', '#E53935', '#FF9F1C'];

const AttendanceDashboard = () => {
  const [events, setEvents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [attendanceByStaff, setAttendanceByStaff] = useState({});
  const [stats, setStats] = useState({
    present: 0,
    absent: 0,
    late: 0,
    total: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      fetchEventData(selectedEvent);
    }
  }, [selectedEvent, selectedDate]);

  const fetchInitialData = async () => {
    try {
      const [eventsRes, staffRes] = await Promise.all([
        getEvents(),
        getStaff()
      ]);
      setEvents(eventsRes.data);
      setStaff(staffRes.data);
      if (eventsRes.data.length > 0) {
        setSelectedEvent(eventsRes.data[0].id);
      }
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const fetchEventData = async (eventId) => {
    try {
      const [shiftsRes, attendanceRes] = await Promise.all([
        getShifts(eventId),
        getAttendance(eventId)
      ]);
      setShifts(shiftsRes.data);
      processAttendanceData(attendanceRes.data);
    } catch (error) {
      toast.error('Error al cargar datos del evento');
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

    // Map by staff for quick lookup
    const byStaff = {};
    data.forEach(att => {
      const key = `${att.staff_id}_${att.date}`;
      byStaff[key] = att.status;
    });
    setAttendanceByStaff(byStaff);
  };

  const handleMarkAttendance = async (staffId, status) => {
    try {
      const staffMember = staff.find(s => s.id === staffId);
      await markAttendance({
        event_id: selectedEvent,
        staff_id: staffId,
        date: selectedDate,
        status: status,
        notes: `Marcado como ${status === 'present' ? 'presente' : status === 'absent' ? 'ausente' : 'tarde'}`
      });
      toast.success(`Asistencia registrada para ${staffMember?.full_name}`);
      fetchEventData(selectedEvent);
    } catch (error) {
      toast.error('Error al registrar asistencia');
    }
  };

  const getStaffAttendanceStatus = (staffId) => {
    const key = `${staffId}_${selectedDate}`;
    return attendanceByStaff[key] || null;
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
    <div className="p-8" data-testid="attendance-dashboard">
      <div className="mb-6">
        <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Dashboard de Asistencia</h1>
        <p className="text-gray-600">Registro y análisis de asistencia del personal</p>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <Label className="mb-2 block">Seleccionar Evento</Label>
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

      <Tabs defaultValue="register">
        <TabsList className="mb-4">
          <TabsTrigger value="register" className="gap-2">
            <UserCheck className="h-4 w-4" />
            Registrar Asistencia
          </TabsTrigger>
          <TabsTrigger value="charts" className="gap-2">
            <Users className="h-4 w-4" />
            Estadísticas
          </TabsTrigger>
        </TabsList>

        <TabsContent value="register">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Registro de Asistencia - {selectedDate}</CardTitle>
            </CardHeader>
            <CardContent>
              {staff.length > 0 ? (
                <div className="space-y-2">
                  {staff.map((person) => {
                    const status = getStaffAttendanceStatus(person.id);
                    return (
                      <div 
                        key={person.id} 
                        className={`flex items-center justify-between p-3 rounded-lg border ${
                          status === 'present' ? 'bg-green-50 border-green-200' :
                          status === 'absent' ? 'bg-red-50 border-red-200' :
                          status === 'late' ? 'bg-yellow-50 border-yellow-200' :
                          'bg-white border-gray-200'
                        }`}
                        data-testid={`attendance-row-${person.id}`}
                      >
                        <div>
                          <p className="font-medium">{person.full_name}</p>
                          <p className="text-sm text-gray-500">{person.operative_role?.replace('_', ' ')}</p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant={status === 'present' ? 'default' : 'outline'}
                            className={status === 'present' ? 'bg-green-600 hover:bg-green-700' : ''}
                            onClick={() => handleMarkAttendance(person.id, 'present')}
                          >
                            <CheckCircle className="h-4 w-4 mr-1" />
                            Presente
                          </Button>
                          <Button
                            size="sm"
                            variant={status === 'late' ? 'default' : 'outline'}
                            className={status === 'late' ? 'bg-yellow-600 hover:bg-yellow-700' : ''}
                            onClick={() => handleMarkAttendance(person.id, 'late')}
                          >
                            <Clock className="h-4 w-4 mr-1" />
                            Tarde
                          </Button>
                          <Button
                            size="sm"
                            variant={status === 'absent' ? 'default' : 'outline'}
                            className={status === 'absent' ? 'bg-red-600 hover:bg-red-700' : ''}
                            onClick={() => handleMarkAttendance(person.id, 'absent')}
                          >
                            <XCircle className="h-4 w-4 mr-1" />
                            Ausente
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No hay personal registrado
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="charts">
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
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AttendanceDashboard;
