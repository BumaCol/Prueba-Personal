import React, { useEffect, useState } from 'react';
import { getIncidents, createIncident, updateIncident, getEvents } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, MapPin, AlertTriangle, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

const Incidents = () => {
  const [incidents, setIncidents] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [formData, setFormData] = useState({
    event_id: '',
    title: '',
    description: '',
    category: 'other',
    severity: 'medium',
    status: 'open',
    zone: '',
    latitude: null,
    longitude: null,
    assigned_to: '',
    resolution_notes: ''
  });

  useEffect(() => {
    fetchData();
  }, [filterStatus]);

  const fetchData = async () => {
    try {
      const [incidentsRes, eventsRes] = await Promise.all([
        getIncidents(filterStatus !== 'all' ? { status: filterStatus } : {}),
        getEvents()
      ]);
      setIncidents(incidentsRes.data);
      setEvents(eventsRes.data);
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const getLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData({
            ...formData,
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          });
          toast.success('Ubicación capturada');
        },
        (error) => {
          toast.error('No se pudo obtener la ubicación');
        }
      );
    } else {
      toast.error('Geolocalización no soportada');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      if (selectedIncident) {
        await updateIncident(selectedIncident.id, formData);
        toast.success('Incidente actualizado');
      } else {
        await createIncident(formData);
        toast.success('Incidente reportado exitosamente');
      }
      setIsDialogOpen(false);
      setSelectedIncident(null);
      resetForm();
      fetchData();
    } catch (error) {
      toast.error('Error al guardar incidente');
    }
  };

  const resetForm = () => {
    setFormData({
      event_id: '',
      title: '',
      description: '',
      category: 'other',
      severity: 'medium',
      status: 'open',
      zone: '',
      latitude: null,
      longitude: null,
      assigned_to: '',
      resolution_notes: ''
    });
  };

  const handleEdit = (incident) => {
    setSelectedIncident(incident);
    setFormData({
      event_id: incident.event_id,
      title: incident.title,
      description: incident.description,
      category: incident.category,
      severity: incident.severity,
      status: incident.status,
      zone: incident.zone || '',
      latitude: incident.latitude,
      longitude: incident.longitude,
      assigned_to: incident.assigned_to || '',
      resolution_notes: incident.resolution_notes || ''
    });
    setIsDialogOpen(true);
  };

  const getSeverityColor = (severity) => {
    switch (severity) {
      case 'critical':
        return 'bg-red-100 text-red-800 border-l-4 border-l-red-600';
      case 'high':
        return 'bg-orange-100 text-orange-800 border-l-4 border-l-orange-600';
      case 'medium':
        return 'bg-yellow-100 text-yellow-800 border-l-4 border-l-yellow-600';
      case 'low':
        return 'bg-blue-100 text-blue-800 border-l-4 border-l-blue-600';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getSeverityIcon = (severity) => {
    switch (severity) {
      case 'critical':
      case 'high':
        return <AlertTriangle className="text-red-600" size={20} />;
      case 'medium':
        return <AlertCircle className="text-yellow-600" size={20} />;
      default:
        return <AlertCircle className="text-blue-600" size={20} />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'resolved':
      case 'closed':
        return 'bg-green-100 text-green-800';
      case 'in_progress':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status) => {
    const labels = {
      open: 'Abierto',
      in_progress: 'En Progreso',
      resolved: 'Resuelto',
      closed: 'Cerrado'
    };
    return labels[status] || status;
  };

  const getCategoryLabel = (category) => {
    const labels = {
      safety: 'Seguridad',
      equipment: 'Equipamiento',
      waste: 'Residuos',
      staff: 'Personal',
      attendee: 'Asistentes',
      infrastructure: 'Infraestructura',
      other: 'Otro'
    };
    return labels[category] || category;
  };

  const getSeverityLabel = (severity) => {
    const labels = {
      low: 'Baja',
      medium: 'Media',
      high: 'Alta',
      critical: 'Crítica'
    };
    return labels[severity] || severity;
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  const filteredIncidents = filterStatus === 'all' 
    ? incidents 
    : incidents.filter(i => i.status === filterStatus);

  return (
    <div className="p-8" data-testid="incidents-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="incidents-title">Incidentes</h1>
          <p className="text-gray-600">Gestión de reportes e incidentes en campo</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open);
          if (!open) {
            setSelectedIncident(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white" data-testid="create-incident-button">
              <Plus className="mr-2" size={18} />
              Reportar Incidente
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
                {selectedIncident ? 'Actualizar Incidente' : 'Nuevo Incidente'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="incident-form">
              <div>
                <Label htmlFor="event_id">Evento *</Label>
                <Select
                  value={formData.event_id}
                  onValueChange={(value) => setFormData({ ...formData, event_id: value })}
                  required
                >
                  <SelectTrigger className="mt-1" data-testid="select-event">
                    <SelectValue placeholder="Selecciona un evento" />
                  </SelectTrigger>
                  <SelectContent>
                    {events.map((event) => (
                      <SelectItem key={event.id} value={event.id}>
                        {event.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Categoría *</Label>
                  <Select
                    value={formData.category}
                    onValueChange={(value) => setFormData({ ...formData, category: value })}
                  >
                    <SelectTrigger className="mt-1" data-testid="select-category">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="safety">Seguridad</SelectItem>
                      <SelectItem value="equipment">Equipamiento</SelectItem>
                      <SelectItem value="waste">Residuos</SelectItem>
                      <SelectItem value="staff">Personal</SelectItem>
                      <SelectItem value="attendee">Asistentes</SelectItem>
                      <SelectItem value="infrastructure">Infraestructura</SelectItem>
                      <SelectItem value="other">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="severity">Severidad *</Label>
                  <Select
                    value={formData.severity}
                    onValueChange={(value) => setFormData({ ...formData, severity: value })}
                  >
                    <SelectTrigger className="mt-1" data-testid="select-severity">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Baja</SelectItem>
                      <SelectItem value="medium">Media</SelectItem>
                      <SelectItem value="high">Alta</SelectItem>
                      <SelectItem value="critical">Crítica</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div>
                <Label htmlFor="title">Título *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  required
                  data-testid="input-title"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="description">Descripción *</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  required
                  rows={4}
                  data-testid="textarea-description"
                  className="mt-1"
                />
              </div>

              <div>
                <Label htmlFor="zone">Zona</Label>
                <Input
                  id="zone"
                  value={formData.zone}
                  onChange={(e) => setFormData({ ...formData, zone: e.target.value })}
                  placeholder="Ej: Zona VIP, Entrada Principal"
                  data-testid="input-zone"
                  className="mt-1"
                />
              </div>

              <div className="border rounded-lg p-4 bg-[#F5F5F0]">
                <div className="flex justify-between items-center mb-2">
                  <Label>Ubicación GPS</Label>
                  <Button type="button" onClick={getLocation} size="sm" data-testid="get-location-button">
                    <MapPin className="mr-2" size={16} />
                    Obtener Ubicación
                  </Button>
                </div>
                {formData.latitude && formData.longitude && (
                  <p className="text-sm text-gray-600">
                    📍 Lat: {formData.latitude.toFixed(6)}, Long: {formData.longitude.toFixed(6)}
                  </p>
                )}
              </div>

              {selectedIncident && (
                <>
                  <div>
                    <Label htmlFor="status">Estado</Label>
                    <Select
                      value={formData.status}
                      onValueChange={(value) => setFormData({ ...formData, status: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-status">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="open">Abierto</SelectItem>
                        <SelectItem value="in_progress">En Progreso</SelectItem>
                        <SelectItem value="resolved">Resuelto</SelectItem>
                        <SelectItem value="closed">Cerrado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div>
                    <Label htmlFor="resolution_notes">Notas de Resolución</Label>
                    <Textarea
                      id="resolution_notes"
                      value={formData.resolution_notes}
                      onChange={(e) => setFormData({ ...formData, resolution_notes: e.target.value })}
                      rows={3}
                      data-testid="textarea-resolution"
                      className="mt-1"
                    />
                  </div>
                </>
              )}

              <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]" data-testid="submit-incident-button">
                {selectedIncident ? 'Actualizar Incidente' : 'Reportar Incidente'}
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Tabs value={filterStatus} onValueChange={setFilterStatus} className="mb-6">
        <TabsList>
          <TabsTrigger value="all">Todos ({incidents.length})</TabsTrigger>
          <TabsTrigger value="open">Abiertos ({incidents.filter(i => i.status === 'open').length})</TabsTrigger>
          <TabsTrigger value="in_progress">En Progreso ({incidents.filter(i => i.status === 'in_progress').length})</TabsTrigger>
          <TabsTrigger value="resolved">Resueltos ({incidents.filter(i => i.status === 'resolved').length})</TabsTrigger>
        </TabsList>
      </Tabs>

      {filteredIncidents.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-gray-500">No hay incidentes reportados.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4">
          {filteredIncidents.map((incident) => {
            const event = events.find(e => e.id === incident.event_id);
            return (
              <Card 
                key={incident.id} 
                className={`hover:shadow-lg transition-shadow cursor-pointer ${getSeverityColor(incident.severity)}`}
                onClick={() => handleEdit(incident)}
                data-testid={`incident-card-${incident.id}`}
              >
                <CardHeader>
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3 flex-1">
                      {getSeverityIcon(incident.severity)}
                      <div className="flex-1">
                        <CardTitle className="text-xl font-bold text-gray-900">{incident.title}</CardTitle>
                        <p className="text-sm text-gray-600 mt-1">{event?.name || 'Evento desconocido'}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <span className={`status-badge ${getStatusColor(incident.status)}`}>
                        {getStatusLabel(incident.status)}
                      </span>
                      <span className="text-xs text-gray-500">
                        {new Date(incident.created_at).toLocaleString('es-CO')}
                      </span>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <p className="text-gray-700 mb-3">{incident.description}</p>
                  <div className="flex flex-wrap gap-4 text-sm">
                    <div>
                      <span className="text-gray-500">Categoría:</span>
                      <span className="ml-2 font-semibold">{getCategoryLabel(incident.category)}</span>
                    </div>
                    <div>
                      <span className="text-gray-500">Severidad:</span>
                      <span className="ml-2 font-semibold">{getSeverityLabel(incident.severity)}</span>
                    </div>
                    {incident.zone && (
                      <div>
                        <span className="text-gray-500">Zona:</span>
                        <span className="ml-2 font-semibold">{incident.zone}</span>
                      </div>
                    )}
                    {incident.latitude && incident.longitude && (
                      <div className="flex items-center gap-1">
                        <MapPin size={14} className="text-[#FF9F1C]" />
                        <span className="text-xs text-gray-600">
                          {incident.latitude.toFixed(4)}, {incident.longitude.toFixed(4)}
                        </span>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default Incidents;
