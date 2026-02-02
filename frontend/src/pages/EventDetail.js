import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getEvent, updateEvent, addChecklistItem, updateChecklistItem, deleteChecklistItem, downloadEventReport } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Checkbox } from '../components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Trash2, Calendar, MapPin, Users, DollarSign, FileText, CheckCircle, Clock, ClipboardList } from 'lucide-react';

const EventDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [newChecklistItem, setNewChecklistItem] = useState({ description: '', phase: 'pre_event' });
  const [isAddDialogOpen, setIsAddDialogOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');

  useEffect(() => {
    fetchEvent();
  }, [id]);

  const fetchEvent = async () => {
    try {
      const response = await getEvent(id);
      setEvent(response.data);
      setNewStatus(response.data.status);
    } catch (error) {
      toast.error('Error al cargar el evento');
      navigate('/events');
    } finally {
      setLoading(false);
    }
  };

  const handleAddChecklistItem = async () => {
    if (!newChecklistItem.description.trim()) {
      toast.error('La descripción es requerida');
      return;
    }
    try {
      await addChecklistItem(id, newChecklistItem);
      toast.success('Tarea agregada');
      setNewChecklistItem({ description: '', phase: 'pre_event' });
      setIsAddDialogOpen(false);
      fetchEvent();
    } catch (error) {
      toast.error('Error al agregar tarea');
    }
  };

  const handleToggleChecklistItem = async (itemId, currentStatus) => {
    try {
      await updateChecklistItem(id, itemId, { completed: !currentStatus });
      toast.success(currentStatus ? 'Tarea desmarcada' : 'Tarea completada');
      fetchEvent();
    } catch (error) {
      toast.error('Error al actualizar tarea');
    }
  };

  const handleDeleteChecklistItem = async (itemId) => {
    try {
      await deleteChecklistItem(id, itemId);
      toast.success('Tarea eliminada');
      fetchEvent();
    } catch (error) {
      toast.error('Error al eliminar tarea');
    }
  };

  const handleUpdateStatus = async () => {
    try {
      await updateEvent(id, { status: newStatus });
      toast.success('Estado actualizado');
      setStatusDialogOpen(false);
      fetchEvent();
    } catch (error) {
      toast.error('Error al actualizar estado');
    }
  };

  const handleDownloadReport = async () => {
    try {
      const response = await downloadEventReport(id);
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `reporte_${event.name.replace(/\s+/g, '_')}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Reporte descargado');
    } catch (error) {
      toast.error('Error al descargar reporte');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'planning': return 'bg-blue-100 text-blue-800';
      case 'executing': return 'bg-green-100 text-green-800';
      case 'closed': return 'bg-gray-100 text-gray-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status) => {
    switch (status) {
      case 'planning': return 'Planeación';
      case 'executing': return 'En Ejecución';
      case 'closed': return 'Cerrado';
      default: return status;
    }
  };

  const getPhaseLabel = (phase) => {
    switch (phase) {
      case 'pre_event': return 'Pre-Evento';
      case 'during_event': return 'Durante el Evento';
      case 'post_event': return 'Post-Evento';
      default: return phase;
    }
  };

  const getPhaseIcon = (phase) => {
    switch (phase) {
      case 'pre_event': return <Clock className="h-5 w-5" />;
      case 'during_event': return <CheckCircle className="h-5 w-5" />;
      case 'post_event': return <ClipboardList className="h-5 w-5" />;
      default: return null;
    }
  };

  const calculateProgress = (items) => {
    if (!items || items.length === 0) return 0;
    const completed = items.filter(item => item.completed).length;
    return Math.round((completed / items.length) * 100);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  if (!event) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Evento no encontrado</div></div>;
  }

  const checklists = event.checklists || { pre_event: [], during_event: [], post_event: [] };

  return (
    <div className="p-8" data-testid="event-detail-container">
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Button variant="ghost" onClick={() => navigate('/events')} className="p-2">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="flex-1">
          <h1 className="text-4xl font-bold text-[#1A4D2E]" data-testid="event-name">{event.name}</h1>
          <p className="text-gray-600">{event.client}</p>
        </div>
        <Dialog open={statusDialogOpen} onOpenChange={setStatusDialogOpen}>
          <DialogTrigger asChild>
            <span className={`px-4 py-2 rounded-full text-sm font-medium cursor-pointer ${getStatusColor(event.status)}`}>
              {getStatusLabel(event.status)}
            </span>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Cambiar Estado del Evento</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <Select value={newStatus} onValueChange={setNewStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="planning">Planeación</SelectItem>
                  <SelectItem value="executing">En Ejecución</SelectItem>
                  <SelectItem value="closed">Cerrado</SelectItem>
                </SelectContent>
              </Select>
              <Button onClick={handleUpdateStatus} className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                Actualizar Estado
              </Button>
            </div>
          </DialogContent>
        </Dialog>
        <Button onClick={handleDownloadReport} variant="outline" className="gap-2">
          <FileText className="h-4 w-4" />
          Descargar PDF
        </Button>
      </div>

      {/* Event Info Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <MapPin className="h-5 w-5 text-[#FF9F1C]" />
              <div>
                <p className="text-xs text-gray-500">Ubicación</p>
                <p className="font-medium">{event.location}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Calendar className="h-5 w-5 text-[#FF9F1C]" />
              <div>
                <p className="text-xs text-gray-500">Fechas</p>
                <p className="font-medium">{event.start_date} - {event.end_date}</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <Users className="h-5 w-5 text-[#FF9F1C]" />
              <div>
                <p className="text-xs text-gray-500">Aforo</p>
                <p className="font-medium">{event.estimated_attendance?.toLocaleString()} personas</p>
              </div>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-3">
              <DollarSign className="h-5 w-5 text-[#FF9F1C]" />
              <div>
                <p className="text-xs text-gray-500">Presupuesto</p>
                <p className="font-medium">${event.budget?.toLocaleString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Checklists */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="text-2xl text-[#1A4D2E]">Checklists del Evento</CardTitle>
          <Dialog open={isAddDialogOpen} onOpenChange={setIsAddDialogOpen}>
            <DialogTrigger asChild>
              <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white gap-2">
                <Plus className="h-4 w-4" />
                Agregar Tarea
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nueva Tarea</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Fase</Label>
                  <Select 
                    value={newChecklistItem.phase} 
                    onValueChange={(value) => setNewChecklistItem({...newChecklistItem, phase: value})}
                  >
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="pre_event">Pre-Evento</SelectItem>
                      <SelectItem value="during_event">Durante el Evento</SelectItem>
                      <SelectItem value="post_event">Post-Evento</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label>Descripción</Label>
                  <Input
                    value={newChecklistItem.description}
                    onChange={(e) => setNewChecklistItem({...newChecklistItem, description: e.target.value})}
                    placeholder="Describe la tarea..."
                    className="mt-1"
                  />
                </div>
                <Button onClick={handleAddChecklistItem} className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                  Agregar Tarea
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="pre_event">
            <TabsList className="mb-4">
              <TabsTrigger value="pre_event" className="gap-2">
                <Clock className="h-4 w-4" />
                Pre-Evento ({checklists.pre_event?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="during_event" className="gap-2">
                <CheckCircle className="h-4 w-4" />
                Durante ({checklists.during_event?.length || 0})
              </TabsTrigger>
              <TabsTrigger value="post_event" className="gap-2">
                <ClipboardList className="h-4 w-4" />
                Post-Evento ({checklists.post_event?.length || 0})
              </TabsTrigger>
            </TabsList>

            {['pre_event', 'during_event', 'post_event'].map((phase) => (
              <TabsContent key={phase} value={phase}>
                {/* Progress Bar */}
                <div className="mb-4">
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-gray-600">Progreso</span>
                    <span className="font-medium">{calculateProgress(checklists[phase])}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div 
                      className="bg-[#1A4D2E] h-2 rounded-full transition-all duration-300"
                      style={{ width: `${calculateProgress(checklists[phase])}%` }}
                    />
                  </div>
                </div>

                {/* Checklist Items */}
                {checklists[phase]?.length > 0 ? (
                  <div className="space-y-2">
                    {checklists[phase].map((item) => (
                      <div 
                        key={item.id} 
                        className={`flex items-center justify-between p-3 rounded-lg border ${
                          item.completed ? 'bg-green-50 border-green-200' : 'bg-white border-gray-200'
                        }`}
                        data-testid={`checklist-item-${item.id}`}
                      >
                        <div className="flex items-center gap-3">
                          <Checkbox
                            checked={item.completed}
                            onCheckedChange={() => handleToggleChecklistItem(item.id, item.completed)}
                            className="data-[state=checked]:bg-[#1A4D2E]"
                          />
                          <span className={item.completed ? 'line-through text-gray-500' : ''}>
                            {item.description}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {item.completed && item.completed_at && (
                            <span className="text-xs text-gray-500">
                              {new Date(item.completed_at).toLocaleDateString()}
                            </span>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteChecklistItem(item.id)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="text-center py-8 text-gray-500">
                    No hay tareas en esta fase. Agrega una nueva tarea.
                  </div>
                )}
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default EventDetail;
