# LUUP Operations Hub - PRD

## Descripción del Proyecto
Aplicación web para LUUP (RECI SAS) enfocada en la operación de eventos, inventario, personal y reportes.

## Stack Tecnológico
- **Backend:** FastAPI + MongoDB (motor async driver)
- **Frontend:** React + Tailwind CSS + Shadcn/UI
- **Autenticación:** JWT personalizado (email/contraseña)

## Usuarios y Roles (RBAC)
- Super Admin
- Admin Operaciones
- Coordinador
- Bodega/Inventario
- Comercial
- Contabilidad
- Personal Operativo

## Módulos Implementados

### ✅ A. Eventos (100%)
- Crear eventos con información completa
- Ver lista de eventos con estado (Planeación, En Ejecución, Cerrado)
- Página de detalle del evento
- **Checklists por fase:**
  - Pre-Evento
  - Durante el Evento
  - Post-Evento
- Agregar, completar y eliminar tareas de checklists
- Cambiar estado del evento
- Descargar reporte PDF

### ✅ B. Personal y Contratación (95%)
- Base de datos completa de personal (Luupers)
- Formulario wizard multi-paso para alta/edición
- Campos implementados: datos personales, bancarios, contacto de emergencia, salud, experiencia, rol operativo
- **Carga de documentos** al perfil
- Exportación a Excel/CSV
- **Importación masiva desde Excel:**
  - Descarga de plantilla con todos los campos
  - Hoja de instrucciones incluida
  - Validación de duplicados (email/documento)
  - Reporte de resultados (importados/duplicados/errores)
- **Pendiente:** Flujo de contratación completo, historial de eventos por empleado

### ✅ C. Turnos (100%)
- Calendario visual (react-big-calendar)
- Crear turnos asignados a eventos
- Seleccionar fecha, hora inicio/fin, zona, capacidad
- Asignar personal a turnos
- Validación de capacidad máxima

### ✅ D. Asistencia (100%)
- Dashboard con KPIs (Total, Presentes, Ausentes, Tardanzas)
- Registro de asistencia por fecha y evento
- Botones para marcar: Presente, Tarde, Ausente
- Gráficos de estadísticas (Recharts)
- Datos en tiempo real desde la API

### ✅ E. Inventario (100%)
- Catálogo de ítems con stock y costo
- Movimientos de entrada/salida
- Alertas de stock bajo
- **Dashboard de Inventario completo:**
  - KPIs: Total ítems, Valor total, Stock bajo, Sin stock
  - Gráficos de distribución por categoría
  - Tabla de valorización con totales
  - **Kardex** por ítem con historial de movimientos
  - Actividad reciente

### ✅ F. Incidentes (100%)
- Registro de incidentes con categoría y severidad
- Ubicación GPS con captura desde navegador
- **Carga de fotos:**
  - Subir múltiples fotos por incidente
  - Vista previa y visualización completa
  - Eliminación de fotos
  - Almacenamiento en base64
- Notificaciones automáticas para incidentes críticos/altos
- Auditoría de todas las acciones

### ⏳ G. Reportes y KPIs (50%)
- Dashboard principal con estadísticas
- Generación de PDF por evento
- **Pendiente:** KPIs globales, reportes personalizados

### ⏳ H. Administración (90%)
- Autenticación JWT implementada
- **Sistema RBAC implementado:**
  - Roles definidos: super_admin, admin_ops, coordinador, bodega, comercial, contabilidad, luuper
  - Permisos por recurso (events:*, staff:*, inventory:*, etc.)
  - Middleware `require_permission()` para proteger endpoints
- **UI de Gestión de Usuarios:**
  - Lista de usuarios con filtros
  - Crear, editar, eliminar usuarios
  - Cambiar roles y estado (activo/inactivo)
  - Restablecer contraseñas
- **Logs de Auditoría:**
  - Registro automático en eventos, incidentes, inventario
  - Visualización de historial con filtros
  - Estadísticas de actividad
- **Sistema de Notificaciones:**
  - Campana con contador de no leídas
  - Alertas automáticas de stock bajo
  - Alertas automáticas de incidentes críticos
  - Notificaciones de cambio de estado de eventos
  - Marcar como leídas
- **Pendiente:** Logs más detallados en staff e inventario

## Credenciales de Prueba
- **Email:** admin@luup.com
- **Password:** adminpassword

## URLs
- **Frontend:** http://localhost:3000
- **Backend API:** https://workforce-attendance.preview.emergentagent.com/api

## Endpoints Principales
- `POST /api/auth/login` - Autenticación
- `GET /api/events/` - Listar eventos
- `GET /api/events/{id}` - Detalle de evento
- `POST /api/events/{id}/checklist` - Agregar tarea al checklist
- `PUT /api/events/{id}/checklist/{item_id}` - Actualizar tarea
- `GET /api/staff/` - Listar personal
- `GET /api/staff/shifts` - Listar turnos
- `POST /api/staff/shifts` - Crear turno
- `POST /api/staff/attendance` - Registrar asistencia
- `GET /api/staff/attendance/{event_id}` - Obtener asistencia por evento
- `GET /api/dashboard/stats` - Estadísticas del dashboard

## Arquitectura de Archivos
```
/app/
├── backend/
│   ├── models/         # Modelos Pydantic
│   ├── routes/         # Endpoints de la API
│   ├── middleware/     # Auth middleware
│   ├── utils/          # Utilidades (auth, etc.)
│   ├── database.py     # Conexión MongoDB
│   └── server.py       # FastAPI app
└── frontend/
    ├── src/
    │   ├── components/ # Componentes reutilizables
    │   ├── pages/      # Páginas de la aplicación
    │   ├── services/   # Llamadas a la API
    │   └── context/    # Auth context
    └── package.json
```

## Tareas Completadas (2026-02-02)
1. ✅ Reorganización de rutas en backend para evitar conflictos
2. ✅ Implementación de Checklists por fase de evento
3. ✅ Página de detalle del evento con UI completa
4. ✅ Dashboard de Asistencia conectado con API real
5. ✅ Funcionalidad de marcar asistencia (Presente/Tarde/Ausente)
6. ✅ Calendario de turnos con datos reales
7. ✅ Tests automatizados con 94% backend / 100% frontend

## Tareas Completadas (2026-02-03)
1. ✅ Sistema RBAC (Role-Based Access Control) implementado
2. ✅ Dashboard de Inventario con métricas completas
3. ✅ Kardex por ítem con historial de movimientos
4. ✅ Valorización del inventario con totales
5. ✅ Gráficos de distribución por categoría
6. ✅ UI de administración de usuarios completa
7. ✅ Sistema de logs de auditoría
8. ✅ Sistema de notificaciones con campana en sidebar
9. ✅ Importación masiva de personal desde Excel con plantilla descargable
10. ✅ Auditoría integrada en eventos e incidentes
11. ✅ Notificaciones automáticas para incidentes críticos
12. ✅ Notificaciones de cambio de estado de eventos
13. ✅ Carga de fotos en incidentes con vista previa

## Tareas Pendientes

### P0 - Alta Prioridad
- [ ] Integrar auditoría en todas las rutas (eventos, staff, inventario)
- [ ] Notificaciones automáticas para incidentes críticos

### P1 - Media Prioridad
- [ ] Flujo de contratación de personal
- [ ] Historial de eventos por empleado
- [ ] Carga de fotos en incidentes
- [ ] Logs de auditoría

### P2 - Baja Prioridad
- [ ] KPIs globales
- [ ] Reportes personalizados
- [ ] Integración con servicios de notificación (email/push)

## Notas Técnicas
- Las rutas de la API deben mantener consistencia con barras finales
- El modelo Staff tiene un formulario wizard de 5 pasos
- Los checklists se almacenan como objeto embebido en el evento
- La asistencia se indexa por evento_id + staff_id + date
