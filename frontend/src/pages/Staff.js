import React, { useEffect, useState, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { getStaff } from '../services/api';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { 
  Plus, Mail, Phone, Edit, Download, Upload, FileSpreadsheet, 
  CheckCircle, AlertCircle, Search, Users, UserCheck, UserX, 
  List, Grid, Eye, Trash2
} from 'lucide-react';
import { toast } from 'sonner';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const Staff = () => {
  const [staff, setStaff] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);
  const [staffToDelete, setStaffToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'grid'
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [userRole, setUserRole] = useState(null);
  const fileInputRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchStaff();
    // Get user role from token
    const token = localStorage.getItem('token');
    if (token) {
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        setUserRole(payload.role);
      } catch (e) {
        console.error('Error parsing token');
      }
    }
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

  // Filter staff based on search and status
  const filteredStaff = useMemo(() => {
    return staff.filter(person => {
      // Search filter
      const matchesSearch = searchTerm === '' || 
        person.full_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        person.document_number?.includes(searchTerm);
      
      // Status filter
      const matchesStatus = statusFilter === 'all' || person.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [staff, searchTerm, statusFilter]);

  // Stats
  const stats = useMemo(() => {
    const total = staff.length;
    const active = staff.filter(s => s.status === 'active').length;
    const inactive = staff.filter(s => s.status === 'inactive').length;
    const onLeave = staff.filter(s => s.status === 'on_leave').length;
    const absent = staff.filter(s => s.status === 'absent').length;
    return { total, active, inactive, onLeave, absent };
  }, [staff]);

  const handleDownloadTemplate = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/template/download`, {
        headers: { 'Authorization': `Bearer ${token}` }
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
        headers: { 'Authorization': `Bearer ${token}` },
        body: formData
      });

      const result = await response.json();
      
      if (response.ok) {
        setImportResult({
          success: true,
          imported: result.imported || 0,
          duplicates: result.duplicates || [],
          errors: result.errors || []
        });
        toast.success(`Importación completada: ${result.imported} registros importados`);
        fetchStaff();
      } else {
        setImportResult({
          success: false,
          message: result.detail || 'Error en la importación'
        });
        toast.error(result.detail || 'Error en la importación');
      }
    } catch (error) {
      setImportResult({
        success: false,
        message: 'Error de conexión'
      });
      toast.error('Error al importar archivo');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleExportExcel = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/export`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `personal_luup_${new Date().toISOString().split('T')[0]}.csv`;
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
      case 'active': return 'bg-green-100 text-green-800 border-green-200';
      case 'on_leave': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'absent': return 'bg-red-100 text-red-800 border-red-200';
      case 'inactive': return 'bg-gray-100 text-gray-800 border-gray-200';
      default: return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusLabel = (status) => {
    const labels = {
      active: 'Activo',
      inactive: 'Inactivo',
      on_leave: 'Licencia',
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

  const handleDeleteClick = (person) => {
    setStaffToDelete(person);
    setIsDeleteDialogOpen(true);
  };

  const handleDeleteConfirm = async () => {
    if (!staffToDelete) return;
    
    setIsDeleting(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/staff/${staffToDelete.id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      
      const result = await response.json();
      
      if (response.ok) {
        toast.success(`${staffToDelete.full_name} eliminado exitosamente`);
        fetchStaff();
        setIsDeleteDialogOpen(false);
        setStaffToDelete(null);
      } else {
        toast.error(result.detail || 'Error al eliminar');
      }
    } catch (error) {
      toast.error('Error de conexión');
    } finally {
      setIsDeleting(false);
    }
  };

  const isSuperAdmin = userRole === 'super_admin';

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="staff-container">
      {/* Header */}
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2" data-testid="staff-title">Personal</h1>
          <p className="text-gray-600">Gestión de Luupers y equipo operativo</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={handleDownloadTemplate}
            variant="outline"
            size="sm"
            className="border-[#1A4D2E] text-[#1A4D2E]"
          >
            <FileSpreadsheet className="mr-1" size={16} />
            Plantilla
          </Button>
          <Button
            onClick={() => setIsImportDialogOpen(true)}
            variant="outline"
            size="sm"
            className="border-[#FF9F1C] text-[#FF9F1C]"
          >
            <Upload className="mr-1" size={16} />
            Importar
          </Button>
          <Button
            onClick={handleExportExcel}
            variant="outline"
            size="sm"
            className="border-[#1A4D2E] text-[#1A4D2E]"
          >
            <Download className="mr-1" size={16} />
            Exportar
          </Button>
          <Button
            onClick={() => navigate('/staff/new')}
            className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white"
          >
            <Plus className="mr-1" size={16} />
            Agregar
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-5 gap-4 mb-6">
        <Card className="cursor-pointer hover:shadow-md transition-shadow" onClick={() => setStatusFilter('all')}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-blue-100">
              <Users className="h-5 w-5 text-blue-600" />
            </div>
            <div>
              <p className="text-2xl font-bold">{stats.total}</p>
              <p className="text-xs text-gray-500">Total</p>
            </div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer hover:shadow-md transition-shadow ${statusFilter === 'active' ? 'ring-2 ring-green-500' : ''}`} onClick={() => setStatusFilter('active')}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-green-100">
              <UserCheck className="h-5 w-5 text-green-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-green-600">{stats.active}</p>
              <p className="text-xs text-gray-500">Activos</p>
            </div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer hover:shadow-md transition-shadow ${statusFilter === 'inactive' ? 'ring-2 ring-gray-500' : ''}`} onClick={() => setStatusFilter('inactive')}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-gray-100">
              <UserX className="h-5 w-5 text-gray-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-gray-600">{stats.inactive}</p>
              <p className="text-xs text-gray-500">Inactivos</p>
            </div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer hover:shadow-md transition-shadow ${statusFilter === 'on_leave' ? 'ring-2 ring-yellow-500' : ''}`} onClick={() => setStatusFilter('on_leave')}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-yellow-100">
              <AlertCircle className="h-5 w-5 text-yellow-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-yellow-600">{stats.onLeave}</p>
              <p className="text-xs text-gray-500">Licencia</p>
            </div>
          </CardContent>
        </Card>
        <Card className={`cursor-pointer hover:shadow-md transition-shadow ${statusFilter === 'absent' ? 'ring-2 ring-red-500' : ''}`} onClick={() => setStatusFilter('absent')}>
          <CardContent className="p-4 flex items-center gap-3">
            <div className="p-2 rounded-full bg-red-100">
              <UserX className="h-5 w-5 text-red-600" />
            </div>
            <div>
              <p className="text-2xl font-bold text-red-600">{stats.absent}</p>
              <p className="text-xs text-gray-500">Ausentes</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Search and Filters */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="flex gap-4 items-center">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input
                placeholder="Buscar por nombre o número de documento..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
                data-testid="staff-search"
              />
            </div>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Estado" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los estados</SelectItem>
                <SelectItem value="active">Activos</SelectItem>
                <SelectItem value="inactive">Inactivos</SelectItem>
                <SelectItem value="on_leave">En Licencia</SelectItem>
                <SelectItem value="absent">Ausentes</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex border rounded-md">
              <Button
                variant={viewMode === 'list' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('list')}
                className={viewMode === 'list' ? 'bg-[#1A4D2E]' : ''}
              >
                <List className="h-4 w-4" />
              </Button>
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setViewMode('grid')}
                className={viewMode === 'grid' ? 'bg-[#1A4D2E]' : ''}
              >
                <Grid className="h-4 w-4" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Staff List/Grid */}
      {filteredStaff.length === 0 ? (
        <Card className="p-12 text-center">
          <p className="text-gray-500">
            {searchTerm || statusFilter !== 'all' 
              ? 'No se encontraron resultados con los filtros aplicados.' 
              : 'No hay personal registrado. Comienza agregando tu primer Luuper.'}
          </p>
        </Card>
      ) : viewMode === 'list' ? (
        /* List View */
        <Card>
          <CardContent className="p-0">
            <table className="w-full">
              <thead>
                <tr className="border-b bg-gray-50">
                  <th className="text-left p-4 font-medium text-gray-600">Nombre</th>
                  <th className="text-left p-4 font-medium text-gray-600">Documento</th>
                  <th className="text-left p-4 font-medium text-gray-600">Contacto</th>
                  <th className="text-left p-4 font-medium text-gray-600">Rol</th>
                  <th className="text-center p-4 font-medium text-gray-600">Estado</th>
                  <th className="text-center p-4 font-medium text-gray-600">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {filteredStaff.map((person) => (
                  <tr key={person.id} className="border-b hover:bg-gray-50 transition-colors" data-testid={`staff-row-${person.id}`}>
                    <td className="p-4">
                      <div className="font-semibold text-[#1A4D2E]">{person.full_name}</div>
                      <div className="text-xs text-gray-500">Talla: {person.uniform_size || 'N/A'}</div>
                    </td>
                    <td className="p-4">
                      <div className="font-mono text-sm">{person.document_type?.toUpperCase()} {person.document_number}</div>
                    </td>
                    <td className="p-4">
                      <div className="flex flex-col gap-1">
                        <div className="flex items-center text-sm text-gray-600">
                          <Phone className="h-3 w-3 mr-1 text-[#FF9F1C]" />
                          {person.phone}
                        </div>
                        <div className="flex items-center text-sm text-gray-600 truncate max-w-[200px]">
                          <Mail className="h-3 w-3 mr-1 text-[#FF9F1C]" />
                          {person.email}
                        </div>
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-sm">{getRoleLabel(person.operative_role)}</div>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(person.status)}`}>
                        {getStatusLabel(person.status)}
                      </span>
                    </td>
                    <td className="p-4 text-center">
                      <div className="flex justify-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/staff/${person.id}`)}
                          className="text-gray-600 hover:text-[#1A4D2E]"
                          title="Ver detalles"
                        >
                          <Eye className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => navigate(`/staff/edit/${person.id}`)}
                          className="text-gray-600 hover:text-[#1A4D2E]"
                          title="Editar"
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {isSuperAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteClick(person)}
                            className="text-gray-600 hover:text-red-600"
                            title="Eliminar"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="p-4 text-sm text-gray-500 border-t">
              Mostrando {filteredStaff.length} de {staff.length} registros
            </div>
          </CardContent>
        </Card>
      ) : (
        /* Grid View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredStaff.map((person) => (
            <Card key={person.id} className="hover:shadow-lg transition-shadow" data-testid={`staff-card-${person.id}`}>
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-3">
                  <div className="flex-1">
                    <h3 className="font-bold text-[#1A4D2E] truncate">{person.full_name}</h3>
                    <p className="text-xs text-gray-500 font-mono">{person.document_type?.toUpperCase()} {person.document_number}</p>
                  </div>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium border ${getStatusColor(person.status)}`}>
                    {getStatusLabel(person.status)}
                  </span>
                </div>
                <div className="space-y-2 text-sm">
                  <div className="flex items-center text-gray-600">
                    <Phone className="h-3 w-3 mr-2 text-[#FF9F1C]" />
                    {person.phone}
                  </div>
                  <div className="flex items-center text-gray-600 truncate">
                    <Mail className="h-3 w-3 mr-2 text-[#FF9F1C]" />
                    {person.email}
                  </div>
                </div>
                <div className="mt-3 pt-3 border-t flex justify-between items-center">
                  <span className="text-xs text-gray-500">{getRoleLabel(person.operative_role)}</span>
                  <div className="flex gap-1">
                    <Button variant="ghost" size="sm" onClick={() => navigate(`/staff/${person.id}`)} title="Ver">
                      <Eye className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => navigate(`/staff/edit/${person.id}`)} title="Editar">
                      <Edit className="h-4 w-4" />
                    </Button>
                    {isSuperAdmin && (
                      <Button 
                        variant="ghost" 
                        size="sm" 
                        onClick={() => handleDeleteClick(person)}
                        className="hover:text-red-600"
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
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
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="font-semibold text-blue-800 mb-2 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-blue-600 text-white flex items-center justify-center text-sm">1</span>
                Descarga la plantilla
              </h3>
              <p className="text-sm text-blue-700 mb-3">
                Descarga la plantilla Excel con todos los campos necesarios.
              </p>
              <Button
                onClick={handleDownloadTemplate}
                variant="outline"
                className="border-blue-600 text-blue-600"
              >
                <FileSpreadsheet className="mr-2" size={18} />
                Descargar Plantilla
              </Button>
            </div>

            <div className="p-4 bg-green-50 border border-green-200 rounded-lg">
              <h3 className="font-semibold text-green-800 mb-2 flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-green-600 text-white flex items-center justify-center text-sm">2</span>
                Sube el archivo completado
              </h3>
              <p className="text-sm text-green-700 mb-3">
                Selecciona el archivo Excel con los datos del personal.
              </p>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleImportExcel}
                accept=".xlsx,.xls"
                className="hidden"
              />
              <Button
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="bg-green-600 hover:bg-green-700 text-white"
              >
                <Upload className="mr-2" size={18} />
                {isUploading ? 'Importando...' : 'Seleccionar Archivo'}
              </Button>
            </div>

            {importResult && (
              <div className={`p-4 rounded-lg ${importResult.success ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'}`}>
                {importResult.success ? (
                  <div>
                    <div className="flex items-center gap-2 text-green-800 font-semibold mb-2">
                      <CheckCircle size={20} />
                      Importación completada
                    </div>
                    <p className="text-sm text-green-700">
                      {importResult.imported} registros importados correctamente
                    </p>
                    {importResult.duplicates?.length > 0 && (
                      <p className="text-sm text-yellow-700 mt-1">
                        {importResult.duplicates.length} duplicados omitidos
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-center gap-2 text-red-800">
                    <AlertCircle size={20} />
                    {importResult.message}
                  </div>
                )}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-xl font-bold text-red-600 flex items-center gap-2">
              <Trash2 className="h-5 w-5" />
              Confirmar Eliminación
            </DialogTitle>
          </DialogHeader>
          
          <div className="py-4">
            <p className="text-gray-700 mb-4">
              ¿Estás seguro de que deseas eliminar a <strong>{staffToDelete?.full_name}</strong>?
            </p>
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">
                <strong>Advertencia:</strong> Esta acción no se puede deshacer. 
                Se eliminarán todos los datos y documentos asociados a este empleado.
              </p>
            </div>
          </div>
          
          <DialogFooter className="gap-2">
            <Button
              variant="outline"
              onClick={() => {
                setIsDeleteDialogOpen(false);
                setStaffToDelete(null);
              }}
              disabled={isDeleting}
            >
              Cancelar
            </Button>
            <Button
              onClick={handleDeleteConfirm}
              disabled={isDeleting}
              className="bg-red-600 hover:bg-red-700 text-white"
            >
              {isDeleting ? 'Eliminando...' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default Staff;
