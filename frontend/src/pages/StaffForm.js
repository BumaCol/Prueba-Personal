import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { getStaffById, createStaff, updateStaff } from '../services/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Textarea } from '../components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { toast } from 'sonner';
import { ArrowLeft, Upload, FileText, X } from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const StaffForm = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [formData, setFormData] = useState({
    full_name: '',
    document_type: 'cc',
    document_number: '',
    gender: 'male',
    birth_date: '',
    phone: '',
    email: '',
    bank_name: '',
    account_number: '',
    emergency_contact_name: '',
    emergency_contact_phone: '',
    blood_type: '',
    has_illness: false,
    illness_description: '',
    takes_medication: false,
    medication_description: '',
    address: '',
    has_experience: false,
    experience_description: '',
    current_occupation: '',
    uniform_size: 'M',
    operative_role: 'personal_aseo',
    status: 'active',
    notes: '',
    documents: []
  });

  const [loading, setLoading] = useState(false);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  useEffect(() => {
    if (isEdit) {
      fetchStaff();
    }
  }, [id]);

  const fetchStaff = async () => {
    try {
      const response = await getStaffById(id);
      setFormData(response.data);
    } catch (error) {
      toast.error('Error al cargar datos del personal');
    }
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size (5MB)
    if (file.size > 5 * 1024 * 1024) {
      toast.error('El archivo no debe superar 5MB');
      return;
    }

    setUploadingDoc(true);
    try {
      const token = localStorage.getItem('token');
      const formDataUpload = new FormData();
      formDataUpload.append('file', file);
      formDataUpload.append('document_type', 'other');

      const response = await fetch(`${API_URL}/api/staff/${id}/documents`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formDataUpload
      });

      if (response.ok) {
        toast.success('Documento cargado exitosamente');
        fetchStaff(); // Refresh to show new document
      } else {
        toast.error('Error al cargar documento');
      }
    } catch (error) {
      toast.error('Error al cargar documento');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteDocument = async (docId) => {
    if (!window.confirm('¿Eliminar este documento?')) return;

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/${id}/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        toast.success('Documento eliminado');
        fetchStaff();
      } else {
        toast.error('Error al eliminar');
      }
    } catch (error) {
      toast.error('Error al eliminar documento');
    }
  };

  const handleDownloadDocument = async (docId, filename) => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/${id}/documents/${docId}`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      toast.error('Error al descargar');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (isEdit) {
        await updateStaff(id, formData);
        toast.success('Personal actualizado exitosamente');
      } else {
        await createStaff(formData);
        toast.success('Personal creado exitosamente');
      }
      navigate('/staff');
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Error al guardar');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-8" data-testid="staff-form-container">
      <div className="mb-6">
        <Button
          variant="ghost"
          onClick={() => navigate('/staff')}
          className="mb-4"
          data-testid="back-button"
        >
          <ArrowLeft className="mr-2" size={18} />
          Volver
        </Button>
        <h1 className="text-4xl font-bold text-[#1A4D2E]">
          {isEdit ? 'Editar Personal' : 'Nuevo Personal'}
        </h1>
      </div>

      <form onSubmit={handleSubmit}>
        <Tabs defaultValue="personal" className="w-full">
          <TabsList className="grid w-full grid-cols-5 mb-6">
            <TabsTrigger value="personal">Datos Personales</TabsTrigger>
            <TabsTrigger value="contact">Contacto</TabsTrigger>
            <TabsTrigger value="medical">Información Médica</TabsTrigger>
            <TabsTrigger value="work">Información Laboral</TabsTrigger>
            {isEdit && <TabsTrigger value="documents">Documentos</TabsTrigger>}
          </TabsList>

          {/* Personal Data */}
          <TabsContent value="personal">
            <Card>
              <CardHeader>
                <CardTitle>Datos Personales</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="full_name">Nombre Completo *</Label>
                    <Input
                      id="full_name"
                      value={formData.full_name}
                      onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
                      required
                      data-testid="input-full-name"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="document_type">Tipo de Documento *</Label>
                    <Select
                      value={formData.document_type}
                      onValueChange={(value) => setFormData({ ...formData, document_type: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-document-type">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="cc">Cédula de Ciudadanía</SelectItem>
                        <SelectItem value="ce">Cédula de Extranjería</SelectItem>
                        <SelectItem value="ti">Tarjeta de Identidad</SelectItem>
                        <SelectItem value="passport">Pasaporte</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <Label htmlFor="document_number">Número de Documento *</Label>
                    <Input
                      id="document_number"
                      value={formData.document_number}
                      onChange={(e) => setFormData({ ...formData, document_number: e.target.value })}
                      required
                      data-testid="input-document-number"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="gender">Género *</Label>
                    <Select
                      value={formData.gender}
                      onValueChange={(value) => setFormData({ ...formData, gender: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-gender">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="male">Masculino</SelectItem>
                        <SelectItem value="female">Femenino</SelectItem>
                        <SelectItem value="other">Otro</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="birth_date">Fecha de Nacimiento *</Label>
                    <Input
                      id="birth_date"
                      type="date"
                      value={formData.birth_date}
                      onChange={(e) => setFormData({ ...formData, birth_date: e.target.value })}
                      required
                      data-testid="input-birth-date"
                      className="mt-1"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Contact Info */}
          <TabsContent value="contact">
            <Card>
              <CardHeader>
                <CardTitle>Información de Contacto</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="phone">Teléfono *</Label>
                    <Input
                      id="phone"
                      value={formData.phone}
                      onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                      required
                      data-testid="input-phone"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="email">Correo Electrónico *</Label>
                    <Input
                      id="email"
                      type="email"
                      value={formData.email}
                      onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                      required
                      data-testid="input-email"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="address">Dirección *</Label>
                  <Input
                    id="address"
                    value={formData.address}
                    onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                    required
                    data-testid="input-address"
                    className="mt-1"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="bank_name">Banco</Label>
                    <Input
                      id="bank_name"
                      value={formData.bank_name}
                      onChange={(e) => setFormData({ ...formData, bank_name: e.target.value })}
                      data-testid="input-bank-name"
                      className="mt-1"
                    />
                  </div>
                  <div>
                    <Label htmlFor="account_number">Número de Cuenta</Label>
                    <Input
                      id="account_number"
                      value={formData.account_number}
                      onChange={(e) => setFormData({ ...formData, account_number: e.target.value })}
                      data-testid="input-account-number"
                      className="mt-1"
                    />
                  </div>
                </div>

                <div className="border-t pt-4 mt-4">
                  <h3 className="font-semibold mb-3 text-[#1A4D2E]">Contacto de Emergencia</h3>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <Label htmlFor="emergency_contact_name">Nombre *</Label>
                      <Input
                        id="emergency_contact_name"
                        value={formData.emergency_contact_name}
                        onChange={(e) => setFormData({ ...formData, emergency_contact_name: e.target.value })}
                        required
                        data-testid="input-emergency-name"
                        className="mt-1"
                      />
                    </div>
                    <div>
                      <Label htmlFor="emergency_contact_phone">Teléfono *</Label>
                      <Input
                        id="emergency_contact_phone"
                        value={formData.emergency_contact_phone}
                        onChange={(e) => setFormData({ ...formData, emergency_contact_phone: e.target.value })}
                        required
                        data-testid="input-emergency-phone"
                        className="mt-1"
                      />
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Medical Info */}
          <TabsContent value="medical">
            <Card>
              <CardHeader>
                <CardTitle>Información Médica</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <Label htmlFor="blood_type">Tipo de Sangre</Label>
                  <Input
                    id="blood_type"
                    value={formData.blood_type}
                    onChange={(e) => setFormData({ ...formData, blood_type: e.target.value })}
                    placeholder="Ej: O+, A-, etc."
                    data-testid="input-blood-type"
                    className="mt-1"
                  />
                </div>

                <div>
                  <div className="flex items-center space-x-2 mb-2">
                    <input
                      type="checkbox"
                      id="has_illness"
                      checked={formData.has_illness}
                      onChange={(e) => setFormData({ ...formData, has_illness: e.target.checked })}
                      data-testid="checkbox-has-illness"
                      className="w-4 h-4"
                    />
                    <Label htmlFor="has_illness">¿Sufre de alguna enfermedad?</Label>
                  </div>
                  {formData.has_illness && (
                    <Textarea
                      placeholder="Describa la enfermedad..."
                      value={formData.illness_description}
                      onChange={(e) => setFormData({ ...formData, illness_description: e.target.value })}
                      data-testid="textarea-illness"
                      className="mt-2"
                    />
                  )}
                </div>

                <div>
                  <div className="flex items-center space-x-2 mb-2">
                    <input
                      type="checkbox"
                      id="takes_medication"
                      checked={formData.takes_medication}
                      onChange={(e) => setFormData({ ...formData, takes_medication: e.target.checked })}
                      data-testid="checkbox-takes-medication"
                      className="w-4 h-4"
                    />
                    <Label htmlFor="takes_medication">¿Toma algún medicamento?</Label>
                  </div>
                  {formData.takes_medication && (
                    <Textarea
                      placeholder="Describa los medicamentos..."
                      value={formData.medication_description}
                      onChange={(e) => setFormData({ ...formData, medication_description: e.target.value })}
                      data-testid="textarea-medication"
                      className="mt-2"
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Work Info */}
          <TabsContent value="work">
            <Card>
              <CardHeader>
                <CardTitle>Información Laboral</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="operative_role">Rol Operativo *</Label>
                    <Select
                      value={formData.operative_role}
                      onValueChange={(value) => setFormData({ ...formData, operative_role: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-operative-role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="operario_lider">Operario Líder</SelectItem>
                        <SelectItem value="supervisor">Supervisor</SelectItem>
                        <SelectItem value="coordinador">Coordinador</SelectItem>
                        <SelectItem value="personal_aseo">Personal General de Aseo</SelectItem>
                        <SelectItem value="acomodador">Acomodador</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="uniform_size">Talla de Uniforme *</Label>
                    <Select
                      value={formData.uniform_size}
                      onValueChange={(value) => setFormData({ ...formData, uniform_size: value })}
                    >
                      <SelectTrigger className="mt-1" data-testid="select-uniform-size">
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

                <div>
                  <Label htmlFor="current_occupation">Ocupación Actual</Label>
                  <Input
                    id="current_occupation"
                    value={formData.current_occupation}
                    onChange={(e) => setFormData({ ...formData, current_occupation: e.target.value })}
                    data-testid="input-occupation"
                    className="mt-1"
                  />
                </div>

                <div>
                  <div className="flex items-center space-x-2 mb-2">
                    <input
                      type="checkbox"
                      id="has_experience"
                      checked={formData.has_experience}
                      onChange={(e) => setFormData({ ...formData, has_experience: e.target.checked })}
                      data-testid="checkbox-has-experience"
                      className="w-4 h-4"
                    />
                    <Label htmlFor="has_experience">¿Cuenta con experiencia previa?</Label>
                  </div>
                  {formData.has_experience && (
                    <Textarea
                      placeholder="Describa su experiencia y empresas donde ha trabajado..."
                      value={formData.experience_description}
                      onChange={(e) => setFormData({ ...formData, experience_description: e.target.value })}
                      data-testid="textarea-experience"
                      className="mt-2"
                      rows={4}
                    />
                  )}
                </div>

                <div>
                  <Label htmlFor="notes">Notas u Observaciones</Label>
                  <Textarea
                    id="notes"
                    placeholder="Información adicional relevante..."
                    value={formData.notes}
                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                    data-testid="textarea-notes"
                    className="mt-1"
                    rows={4}
                  />
                </div>

                <div>
                  <Label htmlFor="status">Estado *</Label>
                  <Select
                    value={formData.status}
                    onValueChange={(value) => setFormData({ ...formData, status: value })}
                  >
                    <SelectTrigger className="mt-1" data-testid="select-status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="active">Activo</SelectItem>
                      <SelectItem value="inactive">Inactivo</SelectItem>
                      <SelectItem value="on_leave">En Licencia</SelectItem>
                      <SelectItem value="absent">Ausente</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Documents Tab */}
          {isEdit && (
            <TabsContent value="documents">
              <Card>
                <CardHeader>
                  <CardTitle>Documentos Adjuntos</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                    <Upload className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                    <Label htmlFor="file-upload" className="cursor-pointer">
                      <span className="text-[#1A4D2E] hover:text-[#143D24] font-semibold">
                        {uploadingDoc ? 'Subiendo...' : 'Cargar documento'}
                      </span>
                      <Input
                        id="file-upload"
                        type="file"
                        className="hidden"
                        onChange={handleFileUpload}
                        accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                        disabled={uploadingDoc}
                      />
                    </Label>
                    <p className="text-xs text-gray-500 mt-2">
                      PDF, JPG, PNG, DOC (máx. 5MB)
                    </p>
                  </div>

                  {formData.documents && formData.documents.length > 0 ? (
                    <div className="space-y-2">
                      <h3 className="font-semibold text-sm text-gray-700">
                        Documentos guardados ({formData.documents.length})
                      </h3>
                      {formData.documents.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between p-3 border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                          <div className="flex items-center gap-3">
                            <FileText className="text-[#FF9F1C]" size={20} />
                            <div>
                              <p className="font-medium text-sm">{doc.filename}</p>
                              <p className="text-xs text-gray-500">
                                {new Date(doc.uploaded_at).toLocaleDateString('es-CO')}
                              </p>
                            </div>
                          </div>
                          <div className="flex gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              onClick={() => handleDownloadDocument(doc.id, doc.filename)}
                            >
                              Descargar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => handleDeleteDocument(doc.id)}
                              className="text-red-600 hover:text-red-700 hover:bg-red-50"
                            >
                              <X size={16} />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-center text-gray-500 text-sm">
                      No hay documentos adjuntos
                    </p>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}
        </Tabs>

        <div className="mt-6 flex justify-end gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => navigate('/staff')}
            data-testid="cancel-button"
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            disabled={loading}
            className="bg-[#1A4D2E] hover:bg-[#143D24]"
            data-testid="submit-button"
          >
            {loading ? 'Guardando...' : isEdit ? 'Actualizar' : 'Crear Personal'}
          </Button>
        </div>
      </form>
    </div>
  );
};

export default StaffForm;
