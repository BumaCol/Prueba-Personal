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
- **Pendiente:** Historial de eventos por empleado

### ✅ C. Turnos V2 (100%) - ACTUALIZADO 2026-02-03
- **Asignación masiva de turnos** por rango de fechas
- Selección múltiple de empleados con checkboxes
- Calendario visual (react-big-calendar) como vista secundaria
- Crear turnos asignados a eventos con fecha inicio/fin
- Seleccionar hora inicio/fin, zona
- Vista de lista con todas las asignaciones
- Cancelación de asignaciones

### ✅ D. Asistencia V2 (100%) - ACTUALIZADO 2026-02-03
- **Dashboard con KPIs:**
  - Total esperados, Presentes, Ausentes, Pendientes
  - Items en uso y valor total
- **Check-in con entrega de items de inventario:**
  - Selección de items individuales
  - Aplicación de Kits predefinidos
  - Control de cantidad
  - Actualización automática de stock (current_stock → assigned_stock)
- **Check-out con gestión de devoluciones:**
  - Estados: Devuelto, Gastado, Dañado, Perdido
  - Actualización de inventario según estado
  - Registro de movimientos para items perdidos/dañados
- **Cálculo automático de tardanza** (minutos tarde vs hora de turno)
- **Búsqueda de empleados** por nombre o documento
- Solo estados "Presente" y "Ausente" (tardanza es automática)
- Registro de asistencia por fecha y evento

### ✅ E. Inventario (100%)
- Catálogo de ítems con stock y costo
- **Nuevo campo:** `assigned_stock` para items asignados a personal
- Movimientos de entrada/salida
- Alertas de stock bajo
- **Vista lista/cuadrícula** con selector toggle
- **Buscador de ítems** por nombre o código
- **Eliminación de ítems** (solo super_admin)
- **Dashboard de Inventario completo:**
  - KPIs: Total ítems, Valor total, Stock bajo, Sin stock
  - Gráficos de distribución por categoría
  - Tabla de valorización con totales
  - **Kardex** por ítem con historial de movimientos
  - Actividad reciente
  - **Historial de asignaciones mejorado:**
    - Filtros por evento, ítem, empleado, documento, estado, fechas
    - Exportación a Excel
- **Kits de inventario:**
  - Creación de kits predefinidos (ej: "Kit VIP")
  - Aplicación de kits durante check-in
- **Importación/Exportación:**
  - Descarga de plantilla Excel
  - Importación masiva de ítems
  - Exportación del catálogo a Excel
  - Exportación de movimientos a Excel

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

### ✅ H. Administración (90%)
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

## Credenciales de Prueba
- **Email:** admin@luup.com
- **Password:** adminpassword

## URLs
- **Frontend:** https://stock-control-v2.preview.emergentagent.com
- **Backend API:** https://stock-control-v2.preview.emergentagent.com/api

## Endpoints Principales - Asistencia V2
- `POST /api/attendance/assignments` - Crear asignación masiva de turnos
- `GET /api/attendance/assignments` - Listar asignaciones
- `GET /api/attendance/assignments/by-date/{date}` - Personal por fecha
- `DELETE /api/attendance/assignments/{id}` - Cancelar asignación
- `POST /api/attendance/check-in` - Check-in con items
- `POST /api/attendance/check-out/{id}` - Check-out con devoluciones
- `POST /api/attendance/mark-absent` - Marcar ausente
- `GET /api/attendance/records` - Registros con filtros y búsqueda
- `GET /api/attendance/dashboard/{event_id}/{date}` - Dashboard de asistencia
- `POST /api/attendance/kits` - Crear kit de inventario
- `GET /api/attendance/kits` - Listar kits

## Arquitectura de Archivos
```
/app/
├── backend/
│   ├── models/
│   │   ├── attendance.py     # Modelos de asistencia V2
│   │   └── inventory.py      # Modelos con assigned_stock
│   ├── routes/
│   │   ├── attendance_v2.py  # Endpoints de asistencia V2
│   │   └── ...
│   ├── middleware/
│   ├── utils/
│   ├── database.py
│   └── server.py
└── frontend/
    ├── src/
    │   ├── components/
    │   ├── pages/
    │   │   ├── AttendanceV2.js  # UI de asistencia
    │   │   ├── ShiftsV2.js      # UI de turnos
    │   │   └── ...
    │   ├── services/api.js
    │   └── context/
    └── package.json
```

## Tareas Completadas (2026-02-05) - Sesión Actual
1. ✅ **Mejoras al Módulo de Inventario:**
   - Endpoint DELETE para eliminar ítems (protegido para super_admin)
   - Endpoint para exportar movimientos a Excel
   - Historial de asignaciones con filtro por ítem específico
   - UI con vista lista/cuadrícula ya existente verificada
   - Buscador por nombre/código verificado
   - Dashboard con filtros mejorados funcionando
2. ✅ Testing completo: 17/17 tests backend pasando, UI 100% funcional

## Tareas Completadas (2026-02-03) - Sesión Anterior
1. ✅ Corrección de bug de Mixed Content (redirect_slashes=False)
2. ✅ Verificación de check-in con items de inventario (funcionando)
3. ✅ Testing completo: 19/19 tests backend, 100% frontend
4. ✅ Corrección de serialización ObjectId en creación de kits

## Tareas Pendientes

### P1 - Alta Prioridad
- [ ] Verificar flujo de Check-out mejorado (especificar cantidades: devuelto, gastado, perdido) - Prueba end-to-end pendiente
- [ ] Historial de eventos por empleado

### P2 - Media Prioridad
- [ ] Sesión de verificación con usuario
- [ ] KPIs globales
- [ ] Reportes personalizados

### P3 - Baja Prioridad
- [ ] Refactorizar manejo de rutas en backend (middleware para normalizar URLs)
- [ ] Integración con servicios de notificación externos (email/push)

## Notas Técnicas
- `redirect_slashes=False` en FastAPI para evitar redirecciones HTTP
- Las rutas usan `"/"` como endpoint raíz con el prefix del router
- El modelo de inventario tiene `assigned_stock` para tracking de items en uso
- La tardanza se calcula automáticamente comparando hora de check-in vs hora de turno
