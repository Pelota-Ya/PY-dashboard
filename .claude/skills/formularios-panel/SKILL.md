---
name: formularios-panel
description: Construye formularios del panel en cancha-ya-dashboard (reserva manual, bloqueo, cancha, franja de precio, turno fijo, configuración del club) con react-hook-form + zod + shadcn, validación en español, carga rápida desde el celular y manejo de errores de la API. Usar al crear o modificar cualquier formulario, sheet o modal de alta/edición.
---

# Formularios del panel

## Stack
`react-hook-form` + `zodResolver` + componentes `Form*` de shadcn. Esquemas en `lib/schemas/<dominio>.ts`, mensajes en español.

## Reserva manual (el formulario más importante)
Pensado para cargarlo **mientras el encargado habla por teléfono**:
1. Cancha y hora precargadas si vino de tocar un hueco.
2. Cliente: un solo campo que busca por nombre **o** teléfono en clientes existentes (combobox con `cmdk`); si no existe, "Nuevo: <lo tipeado>" y pide el otro dato.
3. Duración: chips con las duraciones válidas de la cancha (60 / 90 / 120).
4. Precio: precargado de la franja, editable (descuentos, amigos del club).
5. Toggle "Repetir todas las semanas" → convierte en turno fijo (lleva a `turnos-fijos-ui`).
6. Botón principal fijo abajo: "Guardar turno". Un `Enter` en desktop guarda.

Tipo "Bloqueo": misma pantalla con selector arriba (Turno | Bloqueo), sin cliente, con motivo (Mantenimiento, Torneo, Lluvia, Otro) y rango libre.

## Reglas generales
- Mobile: formularios en `Sheet` inferior (vaul) a pantalla casi completa; desktop: `Dialog` o panel lateral.
- Teclados correctos: `inputMode="tel"`, `inputMode="numeric"` para precios, `type="time"` nativo para horas.
- Precio: mostrar `$ 38.000` pero guardar entero (sin centavos). Nunca `if (precio)` (descarta 0).
- Validación inline al salir del campo; al enviar con errores, enfocar el primero.
- Errores de la API: `SLOT_TAKEN` → mensaje en el campo de hora + sugerir próximos huecos libres; otros → `Alert` arriba del botón.
- Botón con estado de carga y bloqueo de doble envío.
- Cerrar con cambios sin guardar → confirmar.
- "Guardar y cargar otro" en altas repetitivas (franjas de precio).

## Franjas de precio (`/precios`)
Editor por cancha y día: lista de franjas `desde–hasta · $precio`, botón "Copiar a otros días" y "Copiar a otras canchas". Validar que no se superpongan franjas del mismo día; mostrar preview de cómo quedan los slots.

## Tests
Unit de esquemas zod (horas, precios, teléfonos) y E2E de reserva manual + bloqueo.
