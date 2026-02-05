import React, { useEffect, useState, useMemo } from 'react';
import { Calendar, momentLocalizer } from 'react-big-calendar';
import moment from 'moment';
import 'moment/locale/es';
import { getEvents, getStaff } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Checkbox } from '../components/ui/checkbox';
import { 
  Calendar as CalendarIcon, Users, Plus, Trash2, Search, 
  Clock, MapPin, CheckCircle
} from 'lucide-react';
import { toast } from 'sonner';
import 'react-big-calendar/lib/css/react-big-calendar.css';

moment.locale('es');
const localizer = momentLocalizer(moment);

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ShiftsV2 = () => {
  const [events, setEvents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [staffForDate, setStaffForDate] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  
  // Dialog states
  const [isAssignDialogOpen, setIsAssignDialogOpen] = useState(false);
  const [selectedStaffIds, setSelectedStaffIds] = useState([]);
  
  // Form state
  const [formData, setFormData] = useState({
    start_date: '',
    end_date: '',
    start_time: '07:00',
    end_time: '19:00',
    zone: ''
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      fetchAssignments();
    }
  }, [selectedEvent]);

  const fetchInitialData = async () => {
    try {
      const [eventsRes, staffRes] = await Promise.all([
        getEvents(),
        getStaff()
      ]);
      setEvents(eventsRes.data);
      // Filter only active staff for assignment
      const activeStaff = staffRes.data.filter(s => s.status === 'active');
      setStaff(activeStaff);
      if (eventsRes.data.length > 0) {
        setSelectedEvent(eventsRes.data[0].id);
      }
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const fetchAssignments = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/attendance/assignments?event_id=${selectedEvent}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        setAssignments(await response.json());
      }
    } catch (error) {
      toast.error('Error al cargar asignaciones');
    }
  };

  const fetchStaffForDate = async (date) => {
    try {
      const token = localStorage.getItem('token');
      const dateStr = moment(date).format('YYYY-MM-DD');
      const response = await fetch(
        `${API_URL}/api/attendance/assignments/by-date/${dateStr}?event_id=${selectedEvent}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        const data = await response.json();
        setStaffForDate(data.staff || []);
        setSelectedDate(date);
      }
    } catch (error) {
      toast.error('Error al cargar personal');
    }
  };

  // Filter staff by search
  const filteredStaff = useMemo(() => {
    if (!searchTerm) return staff;
    const term = searchTerm.toLowerCase();
    return staff.filter(s => 
      s.full_name.toLowerCase().includes(term) ||
      (s.document_number && s.document_number.includes(term))
    );
  }, [staff, searchTerm]);

  // Convert assignments to calendar events
  const calendarEvents = useMemo(() => {
    const eventsList = [];
    
    assignments.forEach(assignment => {
      const start = moment(assignment.start_date);
      const end = moment(assignment.end_date);
      
      // Create event for each day in the range
      for (let day = start.clone(); day.isSameOrBefore(end); day.add(1, 'day')) {
        eventsList.push({
          id: `${assignment.id}-${day.format('YYYY-MM-DD')}`,
          title: assignment.staff_name,
          start: day.toDate(),
          end: day.toDate(),
          allDay: true,
          resource: assignment
        });
      }
    });
    
    return eventsList;
  }, [assignments]);

  // Toggle staff selection
  const toggleStaffSelection = (staffId) => {
    setSelectedStaffIds(prev => 
      prev.includes(staffId) 
        ? prev.filter(id => id !== staffId)
        : [...prev, staffId]
    );
  };

  const selectAllStaff = () => {
    setSelectedStaffIds(filteredStaff.map(s => s.id));
  };

  const clearSelection = () => {
    setSelectedStaffIds([]);
  };

  // Create assignments
  const handleCreateAssignments = async () => {
    if (selectedStaffIds.length === 0) {
      toast.error('Selecciona al menos un empleado');
      return;
    }
    if (!formData.start_date || !formData.end_date) {
      toast.error('Selecciona las fechas del turno');
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/attendance/assignments`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          event_id: selectedEvent,
          staff_ids: selectedStaffIds,
          start_date: formData.start_date,
          end_date: formData.end_date,
          start_time: formData.start_time,
          end_time: formData.end_time,
          zone: formData.zone
        })
      });

      const result = await response.json();
      if (response.ok) {
        toast.success(`${result.assignments.length} turnos asignados`);
        setIsAssignDialogOpen(false);
        setSelectedStaffIds([]);
        setFormData({
          start_date: '',
          end_date: '',
          start_time: '07:00',
          end_time: '19:00',
          zone: ''
        });
        fetchAssignments();
      } else {
        toast.error(result.detail || 'Error al asignar turnos');
      }
    } catch (error) {
      toast.error('Error al asignar turnos');
    }
  };

  // Cancel assignment
  const handleCancelAssignment = async (assignmentId) => {
    if (!window.confirm('¿Cancelar esta asignación de turno?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/attendance/assignments/${assignmentId}`,
        { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } }
      );

      if (response.ok) {
        toast.success('Asignación cancelada');
        fetchAssignments();
        if (selectedDate) fetchStaffForDate(selectedDate);
      }
    } catch (error) {
      toast.error('Error al cancelar');
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="shifts-v2">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Gestión de Turnos</h1>
          <p className="text-gray-600">Asignación masiva de turnos por rango de fechas</p>
        </div>
        <Button 
          className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white gap-2"
          onClick={() => setIsAssignDialogOpen(true)}
        >
          <Plus className="h-4 w-4" />
          Asignar Turnos
        </Button>
      </div>

      {/* Event Filter */}
      <div className="mb-6">
        <Label className="mb-2 block">Evento</Label>
        <Select value={selectedEvent} onValueChange={setSelectedEvent}>
          <SelectTrigger className="w-[300px]">
            <SelectValue placeholder="Selecciona un evento" />
          </SelectTrigger>
          <SelectContent>
            {events.map(event => (
              <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <Tabs defaultValue="list">
        <TabsList className="mb-4">
          <TabsTrigger value="list" className="gap-2">
            <Users className="h-4 w-4" />
            Asignaciones
          </TabsTrigger>
          <TabsTrigger value="calendar" className="gap-2">
            <CalendarIcon className="h-4 w-4" />
            Calendario
          </TabsTrigger>
        </TabsList>

        {/* List View */}
        <TabsContent value="list">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">
                Turnos Asignados ({assignments.length})
              </CardTitle>
            </CardHeader>
            <CardContent>
              {assignments.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b bg-gray-50">
                        <th className="text-left p-3">Empleado</th>
                        <th className="text-left p-3">Documento</th>
                        <th className="text-left p-3">Fechas</th>
                        <th className="text-left p-3">Horario</th>
                        <th className="text-left p-3">Zona</th>
                        <th className="text-center p-3">Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {assignments.map((assignment) => (
                        <tr key={assignment.id} className="border-b hover:bg-gray-50">
                          <td className="p-3 font-medium">{assignment.staff_name}</td>
                          <td className="p-3 font-mono text-sm">{assignment.staff_document}</td>
                          <td className="p-3 text-sm">
                            {moment(assignment.start_date).format('DD/MM/YYYY')} - {moment(assignment.end_date).format('DD/MM/YYYY')}
                          </td>
                          <td className="p-3 text-sm">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {assignment.start_time} - {assignment.end_time}
                            </span>
                          </td>
                          <td className="p-3 text-sm">
                            {assignment.zone && (
                              <span className="flex items-center gap-1">
                                <MapPin className="h-3 w-3" />
                                {assignment.zone}
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="text-red-500 hover:text-red-700"
                              onClick={() => handleCancelAssignment(assignment.id)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="py-12 text-center text-gray-500">
                  No hay turnos asignados para este evento
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Calendar View */}
        <TabsContent value="calendar">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2">
              <Card>
                <CardContent className="p-4">
                  <div style={{ height: 500 }}>
                    <Calendar
                      localizer={localizer}
                      events={calendarEvents}
                      startAccessor="start"
                      endAccessor="end"
                      views={['month', 'week']}
                      defaultView="month"
                      onSelectSlot={(slotInfo) => fetchStaffForDate(slotInfo.start)}
                      onSelectEvent={(event) => fetchStaffForDate(event.start)}
                      selectable
                      messages={{
                        today: 'Hoy',
                        previous: 'Anterior',
                        next: 'Siguiente',
                        month: 'Mes',
                        week: 'Semana',
                        day: 'Día'
                      }}
                      eventPropGetter={() => ({
                        style: {
                          backgroundColor: '#1A4D2E',
                          borderRadius: '4px',
                          fontSize: '11px'
                        }
                      })}
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Staff for Selected Date */}
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E] text-lg">
                  {selectedDate 
                    ? `Personal: ${moment(selectedDate).format('DD/MM/YYYY')}`
                    : 'Selecciona una fecha'
                  }
                </CardTitle>
              </CardHeader>
              <CardContent>
                {selectedDate ? (
                  staffForDate.length > 0 ? (
                    <div className="space-y-2 max-h-96 overflow-y-auto">
                      {staffForDate.map(s => (
                        <div key={s.id} className="p-3 bg-gray-50 rounded-lg">
                          <p className="font-medium">{s.staff_name}</p>
                          <p className="text-xs text-gray-500">Doc: {s.staff_document}</p>
                          <p className="text-xs text-gray-500">{s.start_time} - {s.end_time}</p>
                          {s.zone && <p className="text-xs text-gray-500">Zona: {s.zone}</p>}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-sm">No hay personal asignado</p>
                  )
                ) : (
                  <p className="text-gray-500 text-sm">
                    Haz clic en una fecha del calendario para ver el personal asignado
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>

      {/* Assign Dialog */}
      <Dialog open={isAssignDialogOpen} onOpenChange={setIsAssignDialogOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
              Asignar Turnos Masivamente
            </DialogTitle>
          </DialogHeader>
          
          <div className="grid grid-cols-2 gap-6">
            {/* Left: Shift Details */}
            <div className="space-y-4">
              <h3 className="font-semibold text-lg">Detalles del Turno</h3>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Fecha Inicio *</Label>
                  <Input
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({...formData, start_date: e.target.value})}
                  />
                </div>
                <div>
                  <Label>Fecha Fin *</Label>
                  <Input
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({...formData, end_date: e.target.value})}
                  />
                </div>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Hora Entrada *</Label>
                  <Input
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({...formData, start_time: e.target.value})}
                  />
                </div>
                <div>
                  <Label>Hora Salida *</Label>
                  <Input
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({...formData, end_time: e.target.value})}
                  />
                </div>
              </div>
              
              <div>
                <Label>Zona (opcional)</Label>
                <Input
                  value={formData.zone}
                  onChange={(e) => setFormData({...formData, zone: e.target.value})}
                  placeholder="Ej: Zona VIP, Entrada Principal..."
                />
              </div>

              <div className="p-4 bg-green-50 rounded-lg">
                <p className="font-medium text-green-800">
                  Empleados seleccionados: {selectedStaffIds.length}
                </p>
              </div>

              <Button 
                onClick={handleCreateAssignments}
                className="w-full bg-[#1A4D2E] hover:bg-[#143D24]"
                disabled={selectedStaffIds.length === 0}
              >
                <CheckCircle className="h-4 w-4 mr-2" />
                Asignar Turnos a {selectedStaffIds.length} Empleados
              </Button>
            </div>

            {/* Right: Staff Selection */}
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-lg">Seleccionar Empleados</h3>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={selectAllStaff}>
                    Todos
                  </Button>
                  <Button variant="outline" size="sm" onClick={clearSelection}>
                    Ninguno
                  </Button>
                </div>
              </div>

              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                <Input
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nombre o documento..."
                  className="pl-10"
                />
              </div>

              <div className="border rounded-lg max-h-96 overflow-y-auto">
                {filteredStaff.map(s => (
                  <div
                    key={s.id}
                    className={`flex items-center gap-3 p-3 border-b hover:bg-gray-50 cursor-pointer ${
                      selectedStaffIds.includes(s.id) ? 'bg-green-50' : ''
                    }`}
                    onClick={() => toggleStaffSelection(s.id)}
                  >
                    <Checkbox
                      checked={selectedStaffIds.includes(s.id)}
                      onCheckedChange={() => toggleStaffSelection(s.id)}
                    />
                    <div className="flex-1">
                      <p className="font-medium">{s.full_name}</p>
                      <p className="text-xs text-gray-500">
                        Doc: {s.document_number || 'N/A'} | {s.operative_role?.replace('_', ' ') || 'Sin rol'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ShiftsV2;
