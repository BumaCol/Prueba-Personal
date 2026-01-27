import React, { useEffect, useState } from 'react';
import { getStaff, createStaff } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Plus, Mail, Phone, MapPin } from 'lucide-react';
import { toast } from 'sonner';

const Staff = () => {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    city: '',
    experience_years: '',
    uniform_size: 'M',
    status: 'active',
  });

  useEffect(() => {
    fetchStaff();
  }, []);

  const fetchStaff = async () => {
    try {
      const response = await getStaff();
      setStaff(response.data);
    } catch (error) {
      toast.error('Error al cargar personal');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await createStaff({
        ...formData,
        experience_years: parseInt(formData.experience_years) || 0,
      });
      toast.success('Personal agregado exitosamente');
      setIsDialogOpen(false);
      setFormData({
        full_name: '',
        email: '',
        phone: '',
        city: '',
        experience_years: '',
        uniform_size: 'M',
        status: 'active',
      });
      fetchStaff();
    } catch (error) {
      toast.error('Error al agregar personal');
    }
  };

  const getStatusColor = (status) => {
    return status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800';
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="staff-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="staff-title">Personal</h1>
          <p className="text-gray-600">Gestión de Luupers y equipo operativo</p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white" data-testid="add-staff-button">
              <Plus className="mr-2" size={18} />
              Agregar Personal
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Nuevo Personal</DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4" data-testid="staff-form">
              <div>
                <Label htmlFor="full_name">Nombre Completo</Label>
                <Input
                  id="full_name"
                  value={formData.full_name}
                  onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                  required
                  data-testid="input-staff-name"
                  className="mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    required
                    data-testid="input-staff-email"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Teléfono</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    required
                    data-testid="input-staff-phone"
                    className="mt-1"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <Label htmlFor="city">Ciudad</Label>
                  <Input
                    id="city"
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    required
                    data-testid="input-staff-city"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="experience">Años Experiencia</Label>
                  <Input
                    id="experience"
                    type="number"
                    value={formData.experience_years}
                    onChange={(e) => setFormData({ ...formData, experience_years: e.target.value })}
                    data-testid="input-staff-experience"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="uniform_size">Talla Uniforme</Label>
                  <Select
                    value={formData.uniform_size}
                    onValueChange={(value) => setFormData({ ...formData, uniform_size: value })}
                  >
                    <SelectTrigger className="mt-1" data-testid="input-uniform-size">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="XS">XS</SelectItem>
                      <SelectItem value="S">S</SelectItem>
                      <SelectItem value="M">M</SelectItem>
                      <SelectItem value="L">L</SelectItem>
                      <SelectItem value="XL">XL</SelectItem>
                      <SelectItem value="XXL">XXL</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <Button type="submit" className="w-full bg-[#1A4D2E] hover:bg-[#143D24]" data-testid="submit-staff-button">
                Agregar Personal
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {staff.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-gray-500">No hay personal registrado. Comienza agregando tu primer Luuper.</p>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {staff.map((person) => (
            <Card key={person.id} className="hover:shadow-lg transition-shadow" data-testid={`staff-card-${person.id}`}>
              <CardHeader>
                <div className="flex justify-between items-start">
                  <CardTitle className="text-xl font-bold text-[#1A4D2E]">{person.full_name}</CardTitle>
                  <span className={`status-badge ${getStatusColor(person.status)}`} data-testid={`staff-status-${person.id}`}>
                    {person.status === 'active' ? 'Activo' : 'Inactivo'}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center text-sm text-gray-600">
                  <Mail size={16} className="mr-2 text-[#FF9F1C]" />
                  <span className="truncate">{person.email}</span>
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <Phone size={16} className="mr-2 text-[#FF9F1C]" />
                  <span>{person.phone}</span>
                </div>
                <div className="flex items-center text-sm text-gray-600">
                  <MapPin size={16} className="mr-2 text-[#FF9F1C]" />
                  <span>{person.city}</span>
                </div>
                <div className="pt-3 border-t border-gray-200 grid grid-cols-2 gap-2">
                  <div>
                    <p className="text-xs text-gray-500">Experiencia</p>
                    <p className="font-semibold text-gray-900">{person.experience_years} años</p>
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">Talla</p>
                    <p className="font-semibold text-gray-900">{person.uniform_size}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default Staff;
