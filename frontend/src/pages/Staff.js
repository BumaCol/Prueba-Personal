import React, { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStaff } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../components/ui/dialog';
import { Plus, Mail, Phone, MapPin, Edit, Download, Upload, FileSpreadsheet, CheckCircle, AlertCircle } from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Staff = () => {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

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

  const handleDownloadTemplate = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/template/download`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'plantilla_personal_luup.xlsx';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Plantilla descargada exitosamente');
      } else {
        toast.error('Error al descargar plantilla');
      }
    } catch (error) {
      toast.error('Error al descargar plantilla');
    }
  };

  const handleImportExcel = async (event) => {
    const file = event.target.files[0];
    if (!file) return;

    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      toast.error('Por favor selecciona un archivo Excel (.xlsx o .xls)');
      return;
    }

    setIsUploading(true);
    setImportResult(null);

    try {
      const token = localStorage.getItem('token');
      const formData = new FormData();
      formData.append('file', file);

      const response = await fetch(`${API_URL}/api/staff/import/excel`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const result = await response.json();

      if (response.ok) {
        setImportResult(result);
        if (result.imported > 0) {
          toast.success(`${result.imported} registros importados exitosamente`);
          fetchStaff(); // Refresh the list
        }
      } else {
        toast.error(result.detail || 'Error al importar archivo');
        setImportResult({ error: result.detail });
      }
    } catch (error) {
      toast.error('Error al importar archivo');
      setImportResult({ error: 'Error de conexión' });
    } finally {
      setIsUploading(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleExportExcel = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/export/excel`, {
        headers: {
          'Authorization': `Bearer ${token}`
        }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'personal_luup.csv';
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
        toast.success('Excel descargado exitosamente');
      } else {
        toast.error('Error al descargar Excel');
      }
    } catch (error) {
      toast.error('Error al exportar');
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800';
      case 'on_leave':
        return 'bg-yellow-100 text-yellow-800';
      case 'absent':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status) => {
    const labels = {
      active: 'Activo',
      inactive: 'Inactivo',
      on_leave: 'En Licencia',
      absent: 'Ausente'
    };
    return labels[status] || status;
  };

  const getRoleLabel = (role) => {
    const labels = {
      operario_lider: 'Operario Líder',
      supervisor: 'Supervisor',
      coordinador: 'Coordinador',
      personal_aseo: 'Personal de Aseo',
      acomodador: 'Acomodador'
    };
    return labels[role] || role;
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  };

  return (
    <div className="p-8" data-testid="staff-container">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="staff-title">Personal</h1>
          <p className="text-gray-600">Gestión de Luupers y equipo operativo</p>
        </div>
        <div className="flex gap-3">
          <Button
            onClick={handleDownloadTemplate}
            variant="outline"
            className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#F5F5F0]"
            data-testid="download-template-button"
          >
            <FileSpreadsheet className="mr-2" size={18} />
            Plantilla
          </Button>
          <Button
            onClick={() => setIsImportDialogOpen(true)}
            variant="outline"
            className="border-[#FF9F1C] text-[#FF9F1C] hover:bg-[#FFF5E6]"
            data-testid="import-excel-button"
          >
            <Upload className="mr-2" size={18} />
            Importar
          </Button>
          <Button
            onClick={handleExportExcel}
            variant="outline"
            className="border-[#1A4D2E] text-[#1A4D2E] hover:bg-[#F5F5F0]"
            data-testid="export-excel-button"
          >
            <Download className="mr-2" size={18} />
            Exportar
          </Button>
          <Button
            onClick={() => navigate('/staff/new')}
            className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white"
            data-testid="add-staff-button"
          >
            <Plus className="mr-2" size={18} />
            Agregar Personal
          </Button>
        </div>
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
                  <div className="flex-1">
                    <CardTitle className="text-xl font-bold text-[#1A4D2E] mb-2">{person.full_name}</CardTitle>
                    <span className={`status-badge ${getStatusColor(person.status)}`} data-testid={`staff-status-${person.id}`}>
                      {getStatusLabel(person.status)}
                    </span>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => navigate(`/staff/edit/${person.id}`)}
                    className="text-[#1A4D2E] hover:bg-[#F5F5F0]"
                    data-testid={`edit-staff-${person.id}`}
                  >
                    <Edit size={18} />
                  </Button>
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
                  <span>{person.address}</span>
                </div>
                <div className="pt-3 border-t border-gray-200 space-y-2">
                  <div>
                    <p className="text-xs text-gray-500">Rol Operativo</p>
                    <p className="font-semibold text-gray-900">{getRoleLabel(person.operative_role)}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-xs text-gray-500">Documento</p>
                      <p className="font-medium text-gray-900 text-sm">{person.document_type.toUpperCase()} {person.document_number}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Talla</p>
                      <p className="font-medium text-gray-900 text-sm">{person.uniform_size}</p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Import Dialog */}
      <Dialog open={isImportDialogOpen} onOpenChange={setIsImportDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="text-2xl font-bold text-[#1A4D2E]">Importar Personal desde Excel</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-6">
            {/* Step 1: Download template */}
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm">1</span>
                Descarga la plantilla
              </h3>
              <p className="text-sm text-blue-700 mb-3">
                Descarga la plantilla Excel con todos los campos necesarios y las instrucciones de llenado.
              </p>
              <Button
                onClick={handleDownloadTemplate}
                variant="outline"
                className="border-blue-600 text-blue-600 hover:bg-blue-100"
              >
                <FileSpreadsheet className="mr-2" size={18} />
                Descargar Plantilla
              </Button>
            </div>

            {/* Step 2: Fill and upload */}
            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h3 className="font-semibold text-green-800 mb-2 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center text-sm">2</span>
                Sube el archivo completado
              </h3>
              <p className="text-sm text-green-700 mb-3">
                Llena la plantilla con los datos del personal y súbela aquí.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.xls"
                onChange={handleImportExcel}
                className="hidden"
                id="excel-upload"
              />
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                {isUploading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                    Procesando...
                  </>
                ) : (
                  <>
                    <Upload className="mr-2" size={18} />
                    Seleccionar Archivo Excel
                  </>
                )}
              </Button>
            </div>

            {/* Import Result */}
            {importResult && !importResult.error && (
              <div className="p-4 bg-gray-50 border border-gray-200 rounded-lg">
                <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2">
                  <CheckCircle className="text-green-600" size={20} />
                  Resultado de Importación
                </h3>
                <div className="grid grid-cols-3 gap-4 text-center">
                  <div className="p-2 bg-green-100 rounded">
                    <p className="text-2xl font-bold text-green-700">{importResult.imported}</p>
                    <p className="text-xs text-green-600">Importados</p>
                  </div>
                  <div className="p-2 bg-yellow-100 rounded">
                    <p className="text-2xl font-bold text-yellow-700">{importResult.duplicates}</p>
                    <p className="text-xs text-yellow-600">Duplicados</p>
                  </div>
                  <div className="p-2 bg-red-100 rounded">
                    <p className="text-2xl font-bold text-red-700">{importResult.total_errors}</p>
                    <p className="text-xs text-red-600">Errores</p>
                  </div>
                </div>
                {importResult.errors && importResult.errors.length > 0 && (
                  <div className="mt-3 p-2 bg-red-50 rounded text-sm">
                    <p className="font-medium text-red-700 mb-1">Errores encontrados:</p>
                    {importResult.errors.slice(0, 5).map((error, idx) => (
                      <p key={idx} className="text-red-600 text-xs">{error}</p>
                    ))}
                    {importResult.errors.length > 5 && (
                      <p className="text-red-500 text-xs mt-1">... y {importResult.errors.length - 5} más</p>
                    )}
                  </div>
                )}
              </div>
            )}

            {importResult?.error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded-lg flex items-center gap-3">
                <AlertCircle className="text-red-600" size={24} />
                <div>
                  <p className="font-medium text-red-800">Error en la importación</p>
                  <p className="text-sm text-red-600">{importResult.error}</p>
                </div>
              </div>
            )}

            {/* Tips */}
            <div className="text-xs text-gray-500 space-y-1">
              <p>• Los campos marcados con * son obligatorios</p>
              <p>• Se omitirán registros con email o documento duplicado</p>
              <p>• Revisa las instrucciones en la hoja 2 de la plantilla</p>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Staff;
