import React, { useState, useEffect } from 'react';
import { Calendar, dateFnsLocalizer } from 'react-big-calendar';
import { format, parse, startOfWeek, getDay } from 'date-fns';
import { es } from 'date-fns/locale';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { getEvents, getShifts, createShift, getStaff, assignStaffToShift } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { toast } from 'sonner';
import { Plus, Users, Clock } from 'lucide-react';

const locales = {
  'es': es
};

const localizer = dateFnsLocalizer({
  format,
  parse,
  startOfWeek,
  getDay,
  locales,
});

const Shifts = () => {
  const [shifts, setShifts] = useState([]);
  const [events, setEvents] = useState([]);
  const [staff, setStaff] = useState([]);
  const [selectedEvent, setSelectedEvent] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedShift, setSelectedShift] = useState(null);
  const [formData, setFormData] = useState({
    event_id: '',
    name: '',
    start_time: '',
    end_time: '',
    zone: '',
    capacity: 10,
    date: ''
  });

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    if (selectedEvent) {
      fetchShifts(selectedEvent);
    }
  }, [selectedEvent]);

  const fetchData = async () => {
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
    }
  };

  const fetchShifts = async (eventId) => {
    try {
      const response = await getShifts(eventId);
      setShifts(response.data);
    } catch (error) {
      toast.error('Error al cargar turnos');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createShift({
        ...formData,
        capacity: parseInt(formData.capacity)
      });
      toast.success('Turno creado exitosamente');
      setIsDialogOpen(false);
      resetForm();
      fetchShifts(selectedEvent);
    } catch (error) {
      toast.error('Error al crear turno');
    }
  };

  const resetForm = () => {
    setFormData({
      event_id: selectedEvent,
      name: '',
      start_time: '',
      end_time: '',
      zone: '',
      capacity: 10,
      date: ''
    });
  };

  const handleAssignStaff = async (shiftId, staffId) => {
    try {
      await assignStaffToShift({ shift_id: shiftId, staff_id: staffId });
      toast.success('Personal asignado al turno');
      fetchShifts(selectedEvent);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Error al asignar');
    }
  };

  // Convert shifts to calendar events
  const calendarEvents = shifts.map(shift => {
    const [year, month, day] = shift.date.split('-');
    const [startHour, startMin] = shift.start_time.split(':');
    const [endHour, endMin] = shift.end_time.split(':');

    return {
      id: shift.id,
      title: `${shift.name} (${shift.assigned_staff.length}/${shift.capacity})`,
      start: new Date(year, month - 1, day, startHour, startMin),
      end: new Date(year, month - 1, day, endHour, endMin),
      resource: shift
    };
  });

  const handleSelectEvent = (event) => {
    setSelectedShift(event.resource);
  };

  return (
    <div className="p-8" data-testid="shifts-container">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Turnos</h1>
          <p className="text-gray-600">Calendario y gestión de turnos por evento</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white">
              <Plus className="mr-2" size={18} />
              Crear Turno
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Nuevo Turno</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="event_id">Evento *</Label>
                <Select
                  value={formData.event_id}
                  onValueChange={(value) => setFormData({ ...formData, event_id: value })}
                  required
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Selecciona evento" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map(event => (
                      <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nombre del Turno *</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="Ej: Turno Mañana"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="zone">Zona</Label>
                  <Input
                    id="zone"
                    value={formData.zone}
                    onChange={(e) => setFormData({ ...formData, zone: e.target.value })}
                    placeholder="Ej: Zona VIP"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="date">Fecha *</Label>
                <Input
                  id="date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="start_time">Hora Inicio *</Label>
                  <Input
                    id="start_time"
                    type="time"
                    value={formData.start_time}
                    onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="end_time">Hora Fin *</Label>
                  <Input
                    id="end_time"
                    type="time"
                    value={formData.end_time}
                    onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="capacity">Capacidad *</Label>
                <Input
                  id="capacity"
                  type="number"
                  min="1"
                  value={formData.capacity}
                  onChange={(e) => setFormData({ ...formData, capacity: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>

              <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                Crear Turno
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Event Selector */}
      <div className="mb-6">
        <Label>Filtrar por Evento</Label>
        <Select value={selectedEvent} onValueChange={setSelectedEvent}>
          <SelectTrigger className="w-64 mt-1">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {events.map(event => (
              <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Calendar */}
        <div className="lg:col-span-2">
          <Card>
            <CardContent className="pt-6">
              <div style={{ height: '600px' }}>
                <Calendar
                  localizer={localizer}
                  events={calendarEvents}
                  startAccessor="start"
                  endAccessor="end"
                  style={{ height: '100%' }}
                  onSelectEvent={handleSelectEvent}
                  views={['month', 'week', 'day']}
                  messages={{
                    next: "Siguiente",
                    previous: "Anterior",
                    today: "Hoy",
                    month: "Mes",
                    week: "Semana",
                    day: "Día"
                  }}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Shift Details */}
        <div>
          {selectedShift ? (
            <Card>
              <CardHeader>
                <CardTitle className="text-[#1A4D2E]">{selectedShift.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center gap-2 text-sm">
                  <Clock size={16} className="text-[#FF9F1C]" />
                  <span>{selectedShift.start_time} - {selectedShift.end_time}</span>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <Users size={16} className="text-[#FF9F1C]" />
                  <span>{selectedShift.assigned_staff.length} / {selectedShift.capacity} asignados</span>
                </div>
                {selectedShift.zone && (
                  <div className="text-sm">
                    <span className="font-semibold">Zona:</span> {selectedShift.zone}
                  </div>
                )}

                <div className="border-t pt-4">
                  <h3 className="font-semibold mb-2">Personal Asignado</h3>
                  {selectedShift.assigned_staff.length > 0 ? (
                    <div className="space-y-2">
                      {selectedShift.assigned_staff.map((assignment, idx) => (
                        <div key={idx} className="text-sm bg-gray-50 p-2 rounded">
                          {assignment.staff_name}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-500">Sin personal asignado</p>
                  )}
                </div>

                {selectedShift.assigned_staff.length < selectedShift.capacity && (
                  <div className="border-t pt-4">
                    <Label>Asignar Personal</Label>
                    <Select onValueChange={(value) => handleAssignStaff(selectedShift.id, value)}>
                      <SelectTrigger className="mt-1">
                        <SelectValue placeholder="Seleccionar..." />
                      </SelectTrigger>
                      <SelectContent>
                        {staff.map(person => (
                          <SelectItem key={person.id} value={person.id}>
                            {person.full_name} ({person.operative_role})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardContent className="pt-6 text-center text-gray-500">
                Selecciona un turno del calendario para ver detalles
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
};

export default Shifts;
