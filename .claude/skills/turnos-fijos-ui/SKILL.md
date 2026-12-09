---
name: turnos-fijos-ui
description: Implementa la gestión de turnos fijos (reservas recurrentes semanales) en pelota-ya-dashboard — alta, baja, pausa, excepciones de una fecha y resolución de conflictos. Usar al tocar /turnos-fijos, el toggle "Repetir todas las semanas" o la visualización de turnos fijos en la agenda.
---

# Turnos fijos (UI)

Reglas de negocio en la skill raíz `dominio-reservas` (sección Turnos fijos).

## Lista (`/turnos-fijos`)
- Agrupada por día de la semana: "Martes · 21:00 · Cancha 1 · Los del laburo (Juan 11-2345-6789)".
- Filtros: cancha, día, activos/pausados.
- Badge de **conflictos** arriba de todo si hay ocurrencias que no se pudieron generar ("2 turnos fijos chocan con un bloqueo el 9/12 → Resolver").

## Alta
Desde el toggle en reserva manual o botón "Nuevo turno fijo": cancha, día de semana, hora, duración, cliente, desde (default: próxima ocurrencia), hasta (opcional), precio (default de la franja; editable).
Antes de guardar, **preview de las próximas 4 fechas** con estado (✓ libre / ⚠ ocupado) para que el encargado vea conflictos antes.

## Acciones
- **Saltar una fecha** ("este martes no vienen"): cancela solo esa ocurrencia.
- **Pausar** (vacaciones): no genera ocurrencias entre fechas.
- **Dar de baja**: confirma, cancela ocurrencias futuras, conserva historial.
- **Cambiar horario**: baja + alta nueva internamente, mostrado como edición.

## Resolución de conflictos
Por cada conflicto: mover a otra cancha libre a la misma hora (sugerida), mover de horario, o saltar esa fecha.

## Tests
E2E: crear turno fijo → aparece en la agenda de las próximas semanas; saltar una fecha; conflicto con bloqueo se muestra y se resuelve.
