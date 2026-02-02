import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getEvents, createEvent, deleteEvent } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Calendar, MapPin, Users as UsersIcon, Trash2, Eye } from 'lucide-react';
import { toast } from 'sonner';

const Events = () => {
  const navigate = useNavigate();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    client: '',
    location: '',
    start_date: '',
    end_date: '',
    estimated_attendance: '',
    event_type: '',
    budget: '',
    responsible: '',
    status: 'planning',
  });

  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    try {
      const response = await getEvents();
      setEvents(response.data);
    } catch (error) {
      toast.error('Error al cargar eventos');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createEvent({
        ...formData,
        estimated_attendance: parseInt(formData.estimated_attendance),
        budget: parseFloat(formData.budget),
      });
      toast.success('Evento creado exitosamente');
      setIsDialogOpen(false);
      setFormData({
        name: '',
        client: '',
        location: '',
        start_date: '',
        end_date: '',
        estimated_attendance: '',
        event_type: '',
        budget: '',
        responsible: '',
        status: 'planning',
      });
      fetchEvents();
    } catch (error) {
      toast.error('Error al crear evento');
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('¿Estás seguro de eliminar este evento?')) {
      try {
        await deleteEvent(id);
        toast.success('Evento eliminado');
        fetchEvents();
      } catch (error) {
        toast.error('Error al eliminar evento');
      }
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'planning':
        return 'bg-blue-100 text-blue-800';
      case 'executing':
        return 'bg-green-100 text-green-800';
      case 'closed':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'planning':
        return 'Planeación';
      case 'executing':
        return 'En Ejecución';
      case 'closed':
        return 'Cerrado';
      default:
        return status;
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="events-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="events-title">Eventos</h1>
          <p className="text-gray-600">Gestión de eventos y operaciones</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white" data-testid="create-event-button">
              <Plus className="mr-2" size={18} />
              Crear Evento
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Nuevo Evento</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="event-form">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="name">Nombre del Evento</Label>
                  <Input
                    id="name"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    data-testid="input-event-name"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="client">Cliente</Label>
                  <Input
                    id="client"
                    value={formData.client}
                    onChange={(e) => setFormData({ ...formData, client: e.target.value })}
                    required
                    data-testid="input-client"
                    className="mt-1"
                  />
                </div>
              </div>

              <div>
                <Label htmlFor="location">Ubicación</Label>
                <Input
                  id="location"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  required
                  data-testid="input-location"
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="start_date">Fecha Inicio</Label>
                  <Input
                    id="start_date"
                    type="date"
                    value={formData.start_date}
                    onChange={(e) => setFormData({ ...formData, start_date: e.target.value })}
                    required
                    data-testid="input-start-date"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="end_date">Fecha Fin</Label>
                  <Input
                    id="end_date"
                    type="date"
                    value={formData.end_date}
                    onChange={(e) => setFormData({ ...formData, end_date: e.target.value })}
                    required
                    data-testid="input-end-date"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="attendance">Aforo Estimado</Label>
                  <Input
                    id="attendance"
                    type="number"
                    value={formData.estimated_attendance}
                    onChange={(e) => setFormData({ ...formData, estimated_attendance: e.target.value })}
                    required
                    data-testid="input-attendance"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="budget">Presupuesto</Label>
                  <Input
                    id="budget"
                    type="number"
                    step="0.01"
                    value={formData.budget}
                    onChange={(e) => setFormData({ ...formData, budget: e.target.value })}
                    required
                    data-testid="input-budget"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="event_type">Tipo de Evento</Label>
                  <Input
                    id="event_type"
                    value={formData.event_type}
                    onChange={(e) => setFormData({ ...formData, event_type: e.target.value })}
                    placeholder="Ej: Festival, Concierto, Conferencia"
                    required
                    data-testid="input-event-type"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="responsible">Responsable LUUP</Label>
                  <Input
                    id="responsible"
                    value={formData.responsible}
                    onChange={(e) => setFormData({ ...formData, responsible: e.target.value })}
                    required
                    data-testid="input-responsible"
                    className="mt-1"
                  />
                </div>
              </div>

              <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]" data-testid="submit-event-button">
                Crear Evento
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {events.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-gray-500">No hay eventos creados. Comienza creando tu primer evento.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {events.map((event) => (
            <Card key={event.id} className="hover:shadow-lg transition-shadow" data-testid={`event-card-${event.id}`}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <div className="flex-1">
                    <CardTitle className="text-xl font-bold text-[#1A4D2E] mb-2">{event.name}</CardTitle>
                    <span className={`status-badge ${getStatusColor(event.status)}`} data-testid={`event-status-${event.id}`}>
                      {getStatusLabel(event.status)}
                    </span>
                  </div>
                  <div className="flex gap-1">
                    <button
                      onClick={() => navigate(`/events/${event.id}`)}
                      className="text-[#1A4D2E] hover:text-[#143D24] p-2"
                      data-testid={`view-event-${event.id}`}
                    >
                      <Eye size={18} />
                    </button>
                    <button
                      onClick={() => handleDelete(event.id)}
                      className="text-red-500 hover:text-red-700 p-2"
                      data-testid={`delete-event-${event.id}`}
                    >
                      <Trash2 size={18} />
                    </button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center text-sm text-gray-600">
                  <MapPin size={16} className="mr-2 text-[#FF9F1C]" />
                  <span>{event.location}</span>
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <Calendar size={16} className="mr-2 text-[#FF9F1C]" />
                  <span>{event.start_date} - {event.end_date}</span>
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <UsersIcon size={16} className="mr-2 text-[#FF9F1C]" />
                  <span>{event.estimated_attendance?.toLocaleString()} personas</span>
                </div>
                <div className="pt-3 border-t border-gray-200">
                  <p className="text-xs text-gray-500">Cliente</p>
                  <p className="font-semibold text-gray-900">{event.client}</p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Presupuesto</p>
                  <p className="font-semibold text-gray-900">${event.budget?.toLocaleString()}</p>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Events;
