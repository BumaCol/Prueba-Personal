import React from 'react';
import { NavLink } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Users, Package, AlertTriangle, Clock, BarChart3, LogOut, PieChart, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

const Sidebar = () => {
  const { logout, user } = useAuth();

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/events', icon: CalendarDays, label: 'Eventos' },
    { to: '/staff', icon: Users, label: 'Personal' },
    { to: '/shifts', icon: Clock, label: 'Turnos' },
    { to: '/attendance', icon: BarChart3, label: 'Asistencia' },
    { to: '/inventory', icon: Package, label: 'Inventario' },
    { to: '/inventory/dashboard', icon: PieChart, label: 'Dash. Inventario' },
    { to: '/incidents', icon: AlertTriangle, label: 'Incidentes' },
    { to: '/admin', icon: Settings, label: 'Administración' },
  ];

  return (
    <div className="h-screen w-64 bg-white border-r border-gray-200 flex flex-col">
      <div className="p-6 border-b border-gray-200 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[#1A4D2E]" data-testid="logo">LUUP</h1>
          <p className="text-sm text-gray-600 mt-1">Operaciones Sostenibles</p>
        </div>
        <NotificationBell />
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            data-testid={`nav-${item.label.toLowerCase()}`}
            className={({ isActive }) =>
              `flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                isActive
                  ? 'bg-[#1A4D2E] text-white'
                  : 'text-gray-700 hover:bg-gray-100'
              }`
            }
          >
            <item.icon size={20} />
            <span className="font-medium">{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-gray-200">
        <div className="mb-3 px-2">
          <p className="text-sm font-semibold text-gray-900" data-testid="user-name">{user?.full_name}</p>
          <p className="text-xs text-gray-500">{user?.role?.replace('_', ' ')}</p>
        </div>
        <button
          onClick={logout}
          data-testid="logout-button"
          className="flex items-center gap-2 w-full px-4 py-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
        >
          <LogOut size={18} />
          <span className="font-medium">Cerrar Sesión</span>
        </button>
      </div>
    </div>
  );
};

export default Sidebar;
