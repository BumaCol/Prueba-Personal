import React, { useEffect, useState, useRef } from 'react';
import { getIncidents, createIncident, updateIncident, getEvents } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Plus, MapPin, AlertTriangle, AlertCircle, CheckCircle, Camera, Image, Trash2, Eye, X } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Incidents = () => {
  const [incidents, setIncidents] = useState([]);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  const [isPhotoDialogOpen, setIsPhotoDialogOpen] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState(null);
  const [incidentPhotos, setIncidentPhotos] = useState([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const photoInputRef = useRef(null);
  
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

  // Photo handling
  const openPhotoDialog = async (incident) => {
    setSelectedIncident(incident);
    setIsPhotoDialogOpen(true);
    await fetchIncidentPhotos(incident.id);
  };

  const fetchIncidentPhotos = async (incidentId) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/incidents/${incidentId}/photos`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (response.ok) {
        const photos = await response.json();
        setIncidentPhotos(photos);
      }
    } catch (error) {
      toast.error('Error al cargar fotos');
    }
  };

  const handlePhotoUpload = async (event) => {
    const file = event.target.files[0];
    if (!file || !selectedIncident) return;

    if (!file.type.startsWith('image/')) {
      toast.error('Solo se permiten imágenes');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast.error('La imagen no puede exceder 5MB');
      return;
    }

    setUploadingPhoto(true);
    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/incidents/${selectedIncident.id}/photos`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      if (response.ok) {
        toast.success('Foto subida exitosamente');
        await fetchIncidentPhotos(selectedIncident.id);
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al subir foto');
      }
    } catch (error) {
      toast.error('Error al subir foto');
    } finally {
      setUploadingPhoto(false);
      if (photoInputRef.current) {
        photoInputRef.current.value = '';
      }
    }
  };

  const viewPhoto = async (photo) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/incidents/${selectedIncident.id}/photos/${photo.id}`,
        { headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        const photoData = await response.json();
        setSelectedPhoto(photoData);
      }
    } catch (error) {
      toast.error('Error al cargar foto');
    }
  };

  const deletePhoto = async (photoId) => {
    if (!window.confirm('¿Eliminar esta foto?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(
        `${API_URL}/api/incidents/${selectedIncident.id}/photos/${photoId}`,
        { method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` } }
      );
      if (response.ok) {
        toast.success('Foto eliminada');
        await fetchIncidentPhotos(selectedIncident.id);
      }
    } catch (error) {
      toast.error('Error al eliminar foto');
    }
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

  const getStatusBadge = (status) => {
    const styles = {
      open: 'bg-red-100 text-red-800',
      in_progress: 'bg-yellow-100 text-yellow-800',
      resolved: 'bg-green-100 text-green-800',
      closed: 'bg-gray-100 text-gray-800'
    };
    const labels = {
      open: 'Abierto',
      in_progress: 'En Progreso',
      resolved: 'Resuelto',
      closed: 'Cerrado'
    };
    return (
      <span className={`px-2 py-1 rounded-full text-xs font-medium ${styles[status]}`}>
        {labels[status]}
      </span>
    );
  };

  const getCategoryLabel = (category) => {
    const labels = {
      safety: 'Seguridad',
      equipment: 'Equipamiento',
      waste: 'Residuos',
      staff: 'Personal',
      attendee: 'Asistente',
      infrastructure: 'Infraestructura',
      other: 'Otro'
    };
    return labels[category] || category;
  };

  const getEventName = (eventId) => {
    const event = events.find(e => e.id === eventId);
    return event ? event.name : 'Sin evento';
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="incidents-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Incidentes</h1>
          <p className="text-gray-600">Registro y seguimiento de incidentes en eventos</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => { setIsDialogOpen(open); if (!open) { setSelectedIncident(null); resetForm(); } }}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white" data-testid="report-incident-button">
              <Plus className="mr-2" size={18} />
              Reportar Incidente
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">
                {selectedIncident ? 'Editar Incidente' : 'Nuevo Incidente'}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label>Evento *</Label>
                  <Select value={formData.event_id} onValueChange={(value) => setFormData({...formData, event_id: value})}>
                    <SelectTrigger><SelectValue placeholder="Seleccionar evento" /></SelectTrigger>
                    <SelectContent>
                      {events.map(event => (
                        <SelectItem key={event.id} value={event.id}>{event.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Categoría *</Label>
                  <Select value={formData.category} onValueChange={(value) => setFormData({...formData, category: value})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="safety">Seguridad</SelectItem>
                      <SelectItem value="equipment">Equipamiento</SelectItem>
                      <SelectItem value="waste">Residuos</SelectItem>
                      <SelectItem value="staff">Personal</SelectItem>
                      <SelectItem value="attendee">Asistente</SelectItem>
                      <SelectItem value="infrastructure">Infraestructura</SelectItem>
                      <SelectItem value="other">Otro</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              <div>
                <Label>Título *</Label>
                <Input
                  value={formData.title}
                  onChange={(e) => setFormData({...formData, title: e.target.value})}
                  placeholder="Describe brevemente el incidente"
                  required
                />
              </div>
              
              <div>
                <Label>Descripción *</Label>
                <Textarea
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  placeholder="Describe el incidente en detalle..."
                  rows={3}
                  required
                />
              </div>
              
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label>Severidad</Label>
                  <Select value={formData.severity} onValueChange={(value) => setFormData({...formData, severity: value})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="low">Baja</SelectItem>
                      <SelectItem value="medium">Media</SelectItem>
                      <SelectItem value="high">Alta</SelectItem>
                      <SelectItem value="critical">Crítica</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Estado</Label>
                  <Select value={formData.status} onValueChange={(value) => setFormData({...formData, status: value})}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">Abierto</SelectItem>
                      <SelectItem value="in_progress">En Progreso</SelectItem>
                      <SelectItem value="resolved">Resuelto</SelectItem>
                      <SelectItem value="closed">Cerrado</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Zona</Label>
                  <Input
                    value={formData.zone}
                    onChange={(e) => setFormData({...formData, zone: e.target.value})}
                    placeholder="Ej: Zona A, Entrada"
                  />
                </div>
              </div>
              
              <div className="flex items-center gap-4">
                <Button type="button" variant="outline" onClick={getLocation} className="gap-2">
                  <MapPin size={18} />
                  Capturar Ubicación
                </Button>
                {formData.latitude && (
                  <span className="text-sm text-green-600">
                    ✓ Ubicación: {formData.latitude.toFixed(4)}, {formData.longitude.toFixed(4)}
                  </span>
                )}
              </div>
              
              {selectedIncident && (
                <div>
                  <Label>Notas de Resolución</Label>
                  <Textarea
                    value={formData.resolution_notes}
                    onChange={(e) => setFormData({...formData, resolution_notes: e.target.value})}
                    placeholder="Describe cómo se resolvió el incidente..."
                    rows={2}
                  />
                </div>
              )}
              
              <div className="flex justify-end gap-3 pt-4">
                <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                  Cancelar
                </Button>
                <Button type="submit" className="bg-[#1A4D2E] hover:bg-[#143D24]">
                  {selectedIncident ? 'Actualizar' : 'Reportar'} Incidente
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <div className="mb-6">
        <Tabs value={filterStatus} onValueChange={setFilterStatus}>
          <TabsList>
            <TabsTrigger value="all">Todos</TabsTrigger>
            <TabsTrigger value="open">Abiertos</TabsTrigger>
            <TabsTrigger value="in_progress">En Progreso</TabsTrigger>
            <TabsTrigger value="resolved">Resueltos</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {/* Incidents List */}
      {incidents.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-gray-500">
            No hay incidentes registrados. Reporta uno nuevo para comenzar.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {incidents.map((incident) => (
            <Card key={incident.id} className={`hover:shadow-lg transition-shadow ${getSeverityColor(incident.severity)}`} data-testid={`incident-${incident.id}`}>
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-4">
                    {getSeverityIcon(incident.severity)}
                    <div>
                      <h3 className="font-bold text-lg text-gray-900">{incident.title}</h3>
                      <p className="text-sm text-gray-600 mt-1">{incident.description}</p>
                      <div className="flex flex-wrap gap-2 mt-3">
                        {getStatusBadge(incident.status)}
                        <span className="px-2 py-1 bg-gray-100 text-gray-700 rounded-full text-xs">
                          {getCategoryLabel(incident.category)}
                        </span>
                        <span className="px-2 py-1 bg-[#F5F5F0] text-[#1A4D2E] rounded-full text-xs">
                          {getEventName(incident.event_id)}
                        </span>
                        {incident.zone && (
                          <span className="px-2 py-1 bg-blue-50 text-blue-700 rounded-full text-xs flex items-center gap-1">
                            <MapPin size={12} /> {incident.zone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openPhotoDialog(incident)} title="Ver/Agregar Fotos">
                      <Camera size={18} />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => handleEdit(incident)} title="Editar">
                      Editar
                    </Button>
                  </div>
                </div>
                <div className="mt-4 text-xs text-gray-500">
                  Reportado: {new Date(incident.created_at).toLocaleString('es-CO')}
                  {incident.resolved_at && (
                    <span className="ml-4">
                      Resuelto: {new Date(incident.resolved_at).toLocaleString('es-CO')}
                    </span>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Photo Dialog */}
      <Dialog open={isPhotoDialogOpen} onOpenChange={setIsPhotoDialogOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-[#1A4D2E]">
              Fotos del Incidente
            </DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {/* Upload Button */}
            <div className="flex items-center gap-4">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                id="photo-upload"
              />
              <Button
                onClick={() => photoInputRef.current?.click()}
                disabled={uploadingPhoto}
                className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white"
              >
                {uploadingPhoto ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Subiendo...
                  </>
                ) : (
                  <>
                    <Camera className="mr-2" size={18} />
                    Agregar Foto
                  </>
                )}
              </Button>
              <span className="text-sm text-gray-500">Máximo 5MB por imagen</span>
            </div>

            {/* Photo Grid */}
            {incidentPhotos.length > 0 ? (
              <div className="grid grid-cols-3 gap-4">
                {incidentPhotos.map((photo) => (
                  <div key={photo.id} className="relative group">
                    <div 
                      className="aspect-square bg-gray-100 rounded-lg flex items-center justify-center cursor-pointer hover:bg-gray-200"
                      onClick={() => viewPhoto(photo)}
                    >
                      <Image className="h-8 w-8 text-gray-400" />
                    </div>
                    <div className="absolute bottom-0 left-0 right-0 p-2 bg-black bg-opacity-50 rounded-b-lg">
                      <p className="text-white text-xs truncate">{photo.filename}</p>
                    </div>
                    <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                      <Button size="sm" variant="secondary" className="h-7 w-7 p-0" onClick={() => viewPhoto(photo)}>
                        <Eye size={14} />
                      </Button>
                      <Button size="sm" variant="destructive" className="h-7 w-7 p-0" onClick={() => deletePhoto(photo.id)}>
                        <Trash2 size={14} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="py-8 text-center text-gray-500">
                <Image className="h-12 w-12 mx-auto mb-2 opacity-50" />
                <p>No hay fotos para este incidente</p>
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Photo Viewer Dialog */}
      {selectedPhoto && (
        <Dialog open={!!selectedPhoto} onOpenChange={() => setSelectedPhoto(null)}>
          <DialogContent className="max-w-4xl p-0">
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                className="absolute top-2 right-2 z-10 bg-black bg-opacity-50 text-white hover:bg-black hover:bg-opacity-70"
                onClick={() => setSelectedPhoto(null)}
              >
                <X size={20} />
              </Button>
              <img
                src={`data:${selectedPhoto.content_type};base64,${selectedPhoto.data}`}
                alt={selectedPhoto.filename}
                className="w-full h-auto rounded-lg"
              />
              <div className="p-4 bg-gray-50">
                <p className="font-medium">{selectedPhoto.filename}</p>
                <p className="text-sm text-gray-500">
                  Subida: {new Date(selectedPhoto.uploaded_at).toLocaleString('es-CO')}
                </p>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
};

export default Incidents;
