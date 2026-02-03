import React, { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Switch } from '../components/ui/switch';
import { toast } from 'sonner';
import { 
  Users, Shield, Plus, Edit, Trash2, Key, History, 
  CheckCircle, XCircle, UserCheck, Activity
} from 'lucide-react';

const API_URL = process.env.REACT_APP_BACKEND_URL;

const ROLE_LABELS = {
  super_admin: 'Super Admin',
  admin_ops: 'Admin Operaciones',
  coordinador: 'Coordinador',
  bodega: 'Bodega/Inventario',
  comercial: 'Comercial',
  contabilidad: 'Contabilidad',
  luuper: 'Personal Operativo (Luuper)'
};

const ROLE_COLORS = {
  super_admin: 'bg-purple-100 text-purple-800',
  admin_ops: 'bg-blue-100 text-blue-800',
  coordinador: 'bg-green-100 text-green-800',
  bodega: 'bg-yellow-100 text-yellow-800',
  comercial: 'bg-pink-100 text-pink-800',
  contabilidad: 'bg-indigo-100 text-indigo-800',
  luuper: 'bg-gray-100 text-gray-800'
};

const ACTION_LABELS = {
  CREATE: 'Creación',
  UPDATE: 'Actualización',
  DELETE: 'Eliminación',
  PASSWORD_RESET: 'Reset de Contraseña'
};

const AdminUsers = () => {
  const [users, setUsers] = useState([]);
  const [roles, setRoles] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [auditStats, setAuditStats] = useState(null);
  const [loading, setLoading] = useState(true);
  
  // Dialogs state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isPasswordOpen, setIsPasswordOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  
  // Form state
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    full_name: '',
    role: 'luuper'
  });
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const token = localStorage.getItem('token');
      const headers = { 'Authorization': `Bearer ${token}` };

      const [usersRes, rolesRes, logsRes, statsRes] = await Promise.all([
        fetch(`${API_URL}/api/admin/users`, { headers }),
        fetch(`${API_URL}/api/admin/roles`, { headers }),
        fetch(`${API_URL}/api/admin/audit-logs?limit=50`, { headers }),
        fetch(`${API_URL}/api/admin/audit-logs/stats`, { headers })
      ]);

      if (usersRes.ok) setUsers(await usersRes.json());
      if (rolesRes.ok) setRoles(await rolesRes.json());
      if (logsRes.ok) setAuditLogs(await logsRes.json());
      if (statsRes.ok) setAuditStats(await statsRes.json());
    } catch (error) {
      toast.error('Error al cargar datos');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/admin/users`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        toast.success('Usuario creado exitosamente');
        setIsCreateOpen(false);
        setFormData({ email: '', password: '', full_name: '', role: 'luuper' });
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al crear usuario');
      }
    } catch (error) {
      toast.error('Error al crear usuario');
    }
  };

  const handleUpdateUser = async () => {
    if (!selectedUser) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/admin/users/${selectedUser.id}`, {
        method: 'PUT',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          full_name: formData.full_name,
          role: formData.role,
          active: formData.active
        })
      });

      if (response.ok) {
        toast.success('Usuario actualizado exitosamente');
        setIsEditOpen(false);
        setSelectedUser(null);
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al actualizar usuario');
      }
    } catch (error) {
      toast.error('Error al actualizar usuario');
    }
  };

  const handleResetPassword = async () => {
    if (!selectedUser || !newPassword) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/admin/users/${selectedUser.id}/reset-password`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ new_password: newPassword })
      });

      if (response.ok) {
        toast.success('Contraseña restablecida exitosamente');
        setIsPasswordOpen(false);
        setSelectedUser(null);
        setNewPassword('');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al restablecer contraseña');
      }
    } catch (error) {
      toast.error('Error al restablecer contraseña');
    }
  };

  const handleDeleteUser = async (userId) => {
    if (!window.confirm('¿Estás seguro de eliminar este usuario?')) return;
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`${API_URL}/api/admin/users/${userId}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });

      if (response.ok) {
        toast.success('Usuario eliminado');
        fetchData();
      } else {
        const error = await response.json();
        toast.error(error.detail || 'Error al eliminar usuario');
      }
    } catch (error) {
      toast.error('Error al eliminar usuario');
    }
  };

  const openEditDialog = (user) => {
    setSelectedUser(user);
    setFormData({
      full_name: user.full_name,
      role: user.role,
      active: user.active
    });
    setIsEditOpen(true);
  };

  const openPasswordDialog = (user) => {
    setSelectedUser(user);
    setNewPassword('');
    setIsPasswordOpen(true);
  };

  if (loading) {
    return <div className="flex items-center justify-center h-full"><div className="text-gray-500">Cargando...</div></div>;
  }

  return (
    <div className="p-8" data-testid="admin-users-page">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-4xl font-bold text-[#1A4D2E] mb-2">Administración</h1>
          <p className="text-gray-600">Gestión de usuarios, roles y auditoría</p>
        </div>
      </div>

      <Tabs defaultValue="users">
        <TabsList className="mb-6">
          <TabsTrigger value="users" className="gap-2">
            <Users className="h-4 w-4" />
            Usuarios
          </TabsTrigger>
          <TabsTrigger value="roles" className="gap-2">
            <Shield className="h-4 w-4" />
            Roles y Permisos
          </TabsTrigger>
          <TabsTrigger value="audit" className="gap-2">
            <History className="h-4 w-4" />
            Logs de Auditoría
          </TabsTrigger>
        </TabsList>

        {/* Users Tab */}
        <TabsContent value="users">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-[#1A4D2E]">Usuarios del Sistema</CardTitle>
              <Dialog open={isCreateOpen} onOpenChange={setIsCreateOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-[#FF9F1C] hover:bg-[#E68A0A] text-white gap-2">
                    <Plus className="h-4 w-4" />
                    Nuevo Usuario
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Crear Nuevo Usuario</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <div>
                      <Label>Email</Label>
                      <Input
                        type="email"
                        value={formData.email}
                        onChange={(e) => setFormData({...formData, email: e.target.value})}
                        placeholder="correo@ejemplo.com"
                      />
                    </div>
                    <div>
                      <Label>Nombre Completo</Label>
                      <Input
                        value={formData.full_name}
                        onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                        placeholder="Nombre del usuario"
                      />
                    </div>
                    <div>
                      <Label>Contraseña</Label>
                      <Input
                        type="password"
                        value={formData.password}
                        onChange={(e) => setFormData({...formData, password: e.target.value})}
                        placeholder="Contraseña segura"
                      />
                    </div>
                    <div>
                      <Label>Rol</Label>
                      <Select 
                        value={formData.role} 
                        onValueChange={(value) => setFormData({...formData, role: value})}
                      >
                        <SelectTrigger>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {Object.entries(ROLE_LABELS).map(([key, label]) => (
                            <SelectItem key={key} value={key}>{label}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <Button onClick={handleCreateUser} className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                      Crear Usuario
                    </Button>
                  </div>
                </DialogContent>
              </Dialog>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b bg-gray-50">
                      <th className="text-left p-3">Usuario</th>
                      <th className="text-left p-3">Email</th>
                      <th className="text-left p-3">Rol</th>
                      <th className="text-center p-3">Estado</th>
                      <th className="text-center p-3">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map((user) => (
                      <tr key={user.id} className="border-b hover:bg-gray-50" data-testid={`user-row-${user.id}`}>
                        <td className="p-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-[#1A4D2E] text-white flex items-center justify-center text-sm">
                              {user.full_name.charAt(0).toUpperCase()}
                            </div>
                            <span className="font-medium">{user.full_name}</span>
                          </div>
                        </td>
                        <td className="p-3 text-gray-600">{user.email}</td>
                        <td className="p-3">
                          <span className={`px-2 py-1 rounded-full text-xs font-medium ${ROLE_COLORS[user.role] || 'bg-gray-100'}`}>
                            {ROLE_LABELS[user.role] || user.role}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          {user.active ? (
                            <span className="text-green-600 flex items-center justify-center gap-1">
                              <CheckCircle className="h-4 w-4" /> Activo
                            </span>
                          ) : (
                            <span className="text-red-600 flex items-center justify-center gap-1">
                              <XCircle className="h-4 w-4" /> Inactivo
                            </span>
                          )}
                        </td>
                        <td className="p-3">
                          <div className="flex justify-center gap-1">
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => openEditDialog(user)}
                              title="Editar"
                            >
                              <Edit className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => openPasswordDialog(user)}
                              title="Cambiar contraseña"
                            >
                              <Key className="h-4 w-4" />
                            </Button>
                            <Button 
                              variant="ghost" 
                              size="sm"
                              onClick={() => handleDeleteUser(user.id)}
                              className="text-red-500 hover:text-red-700"
                              title="Eliminar"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          {/* Edit Dialog */}
          <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Editar Usuario</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <div>
                  <Label>Nombre Completo</Label>
                  <Input
                    value={formData.full_name || ''}
                    onChange={(e) => setFormData({...formData, full_name: e.target.value})}
                  />
                </div>
                <div>
                  <Label>Rol</Label>
                  <Select 
                    value={formData.role || ''} 
                    onValueChange={(value) => setFormData({...formData, role: value})}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Object.entries(ROLE_LABELS).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex items-center justify-between">
                  <Label>Usuario Activo</Label>
                  <Switch
                    checked={formData.active}
                    onCheckedChange={(checked) => setFormData({...formData, active: checked})}
                  />
                </div>
                <Button onClick={handleUpdateUser} className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                  Guardar Cambios
                </Button>
              </div>
            </DialogContent>
          </Dialog>

          {/* Password Reset Dialog */}
          <Dialog open={isPasswordOpen} onOpenChange={setIsPasswordOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Restablecer Contraseña</DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <p className="text-sm text-gray-600">
                  Usuario: <strong>{selectedUser?.email}</strong>
                </p>
                <div>
                  <Label>Nueva Contraseña</Label>
                  <Input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Nueva contraseña"
                  />
                </div>
                <Button onClick={handleResetPassword} className="w-full bg-[#1A4D2E] hover:bg-[#143D24]">
                  Restablecer Contraseña
                </Button>
              </div>
            </DialogContent>
          </Dialog>
        </TabsContent>

        {/* Roles Tab */}
        <TabsContent value="roles">
          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Roles y Permisos</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {roles.map((role) => (
                  <Card key={role.role} className="border">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <UserCheck className="h-5 w-5 text-[#1A4D2E]" />
                        {role.label}
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex flex-wrap gap-1">
                        {role.permissions.map((perm, idx) => (
                          <span 
                            key={idx}
                            className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded"
                          >
                            {perm}
                          </span>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Tab */}
        <TabsContent value="audit">
          {/* Stats Cards */}
          {auditStats && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
              <Card className="border-l-4 border-l-[#1A4D2E]">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <History className="h-5 w-5 text-[#1A4D2E]" />
                    <div>
                      <p className="text-xs text-gray-500">Total Registros</p>
                      <p className="text-2xl font-bold">{auditStats.total_logs}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-[#FF9F1C]">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <Activity className="h-5 w-5 text-[#FF9F1C]" />
                    <div>
                      <p className="text-xs text-gray-500">Últimas 24h</p>
                      <p className="text-2xl font-bold">{auditStats.recent_activity_24h}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-[#4CAF50]">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <Plus className="h-5 w-5 text-[#4CAF50]" />
                    <div>
                      <p className="text-xs text-gray-500">Creaciones</p>
                      <p className="text-2xl font-bold">{auditStats.by_action?.CREATE || 0}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
              <Card className="border-l-4 border-l-[#E53935]">
                <CardContent className="pt-6">
                  <div className="flex items-center gap-3">
                    <Trash2 className="h-5 w-5 text-[#E53935]" />
                    <div>
                      <p className="text-xs text-gray-500">Eliminaciones</p>
                      <p className="text-2xl font-bold">{auditStats.by_action?.DELETE || 0}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="text-[#1A4D2E]">Historial de Actividad</CardTitle>
            </CardHeader>
            <CardContent>
              {auditLogs.length > 0 ? (
                <div className="space-y-3">
                  {auditLogs.map((log) => (
                    <div 
                      key={log.id} 
                      className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-3">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                          log.action === 'CREATE' ? 'bg-green-100 text-green-600' :
                          log.action === 'UPDATE' ? 'bg-blue-100 text-blue-600' :
                          log.action === 'DELETE' ? 'bg-red-100 text-red-600' :
                          'bg-yellow-100 text-yellow-600'
                        }`}>
                          {log.action === 'CREATE' && <Plus className="h-5 w-5" />}
                          {log.action === 'UPDATE' && <Edit className="h-5 w-5" />}
                          {log.action === 'DELETE' && <Trash2 className="h-5 w-5" />}
                          {log.action === 'PASSWORD_RESET' && <Key className="h-5 w-5" />}
                        </div>
                        <div>
                          <p className="font-medium">
                            {ACTION_LABELS[log.action] || log.action} - {log.resource}
                          </p>
                          <p className="text-sm text-gray-500">
                            Por: {log.user_name || log.user_email || 'Sistema'}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-500">
                          {new Date(log.timestamp).toLocaleString('es-CO')}
                        </p>
                        {log.details && Object.keys(log.details).length > 0 && (
                          <p className="text-xs text-gray-400">
                            {JSON.stringify(log.details).substring(0, 50)}...
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8 text-gray-500">
                  No hay registros de auditoría
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default AdminUsers;
