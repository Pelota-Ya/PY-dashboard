---
name: agenda-grilla
description: Implementa la agenda del club en pelota-ya-dashboard — grilla canchas × horarios (día y semana), vista mobile tipo lista/timeline, creación rápida tocando un hueco, colores por estado/origen y refresco automático. Usar al tocar /hoy, /agenda o cualquier componente de grilla, timeline o calendario del panel.
---

# Agenda del club

Es la pantalla más usada del producto. Prioridades: **legible de un vistazo, rápida, usable con el pulgar.**

## Vistas
| Viewport | Vista por defecto | Detalle |
|---|---|---|
| Mobile (< 768) | **Lista/timeline por cancha** con tabs o chips de cancha, o "Todas" en lista cronológica | Cada turno: hora, cliente, teléfono (tocar = llamar/WhatsApp), estado, origen. Huecos libres visibles como "Libre 19:00–20:00 · + Cargar". |
| Tablet/Desktop | **Grilla**: columnas = canchas, filas = franjas de 30 min | Bloques posicionados por hora de inicio/fin; tocar un hueco abre "Nueva reserva" con cancha y hora precargadas. |
| Semana | Grilla días × horas por cancha seleccionada | Para turnos fijos y planificación. |

## Codificación visual (tokens del design system)
- `web` (reservó online) · `manual` (cargó el encargado) · `recurring` (turno fijo) · `block` (bloqueo, con patrón rayado) · `cancelled` (oculto por defecto; toggle "Ver canceladas").
- Nunca solo color: ícono pequeño + texto (ej. 🔁 en turno fijo → usar ícono `Repeat` de lucide).
- Línea de "ahora" en la vista del día. Turnos pasados atenuados.

## Interacciones
- Tocar turno → sheet con detalle: cliente, teléfono (llamar / WhatsApp con mensaje pre-armado), precio, origen, acciones (marcar no vino, cancelar, mover).
- Tocar hueco → sheet de nueva reserva precargada (skill `formularios-panel`).
- Navegación de días: flechas + swipe en mobile + "Hoy". Fecha en URL (`?fecha=`).
- Desktop: drag para mover un turno (fase posterior; en MVP "Mover" desde el detalle).

## Datos
- `GET /clubs/:clubId/agenda?from&to` → turnos del rango + horarios de apertura por cancha. La grilla **no** calcula disponibilidad: usa lo que devuelve la API.
- El refresco lo hace un solo sondeo, `useClubRefresh` (`GET /clubs/:id/version` cada 30 s): si cambió, vuelve a pedir lo que esté bajo `['agenda' | 'notifications' | 'alerts', clubId]`. Una consulta nueva de la agenda va bajo esa key, **sin `refetchInterval`** y con `refetchOnWindowFocus: false`. Al crear/cancelar, invalidar la key de ese día.
- Posicionamiento: `top = (startMinutes - openMinutes) / slotHeightMinutes * rowPx` en un componente puro testeable (`layoutBookings()`), con manejo de franjas que cruzan medianoche.

## Rendimiento
Día típico: 4–8 canchas × 15 h. Renderizar bloques absolutos (no una celda por cada 15 min). Semana: memoizar por día.

## Tests
Unit de `layoutBookings` (posiciones, cruces de medianoche, turnos de 90 min). E2E: ver agenda de hoy, tocar hueco → crear → aparece; cancelar → desaparece.
