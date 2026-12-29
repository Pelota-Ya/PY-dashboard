# CLAUDE.md — pelota-ya-dashboard

Panel del **club** (dueño y encargados). Es lo que el cliente que paga usa todos los días. Leer también el `CLAUDE.md` de la raíz.

> Boilerplate del MVP creado el 2026-11-30 con el diseño **Pasto**: login (cookie httpOnly de la API), agenda del día (reservas + huecos libres agrupados por hora, refresco solo: `useClubRefresh` pregunta cada 30 s si cambió algo y recién ahí pide los datos), nuevo turno / bloqueo (react-hook-form + zod), detalle con llamar / WhatsApp / cancelar, canchas y precios en lectura. Pendiente: turnos fijos (pantalla "Próximamente") y clientes (sin ruta ni menú hasta que exista), vista semana.

**Comandos:** `npm run dev` (http://localhost:3002, necesita la API en 3001 y el seed) · `npm run lint && npm run typecheck && npm test && npm run build` · `npm run e2e` (Playwright contra la API real, celular y compu; skill `e2e-playwright`). Lógica pura de la agenda en `lib/agenda.ts` y esquema del formulario en `lib/schemas/booking.ts`, ambos con tests.

**Rutas reales hoy:** `/login`, `/` (redirige al primer club), `/[clubId]/hoy?fecha=`, `/[clubId]/cronometros` (una tarjeta por cancha con el contador del turno en juego), `/[clubId]/turnos-fijos`, `/[clubId]/resumen?periodo=` (métricas; solo el dueño y los encargados con acceso, propuesta M1 "Tablero" de `pelota-ya-diseno/propuestas/metricas/`; lógica de presentación en `lib/stats.ts`, la API calcula todo), `/[clubId]/clientes`, `/[clubId]/club`. La tabla de abajo es el plan completo.

## Objetivo de UX

El encargado tiene que poder, **desde el celular y en segundos**: ver qué pasa hoy, cargar el turno que le pidieron por teléfono, bloquear una cancha y saber quién viene. Si el panel es más lento que anotar en un cuaderno, el club lo abandona.

## Stack

Next.js 15.5 (App Router, webpack) + React 19 + TypeScript estricto · Tailwind 4 con tokens Pasto + componentes propios (`components/ui-pasto.tsx`) · react-hook-form + zod · TanStack Query · @date-fns/tz · Vitest. Node 24. (recharts y Playwright se suman cuando haga falta.)

## Rutas (MVP)

```
/login                               email + contraseña
/[clubId]/hoy                        Agenda del día (pantalla principal)
/[clubId]/agenda?fecha=…&vista=dia|semana
/[clubId]/reservas/nueva             (sheet en mobile) reserva manual o bloqueo
/[clubId]/turnos-fijos               lista + alta/baja + conflictos
/[clubId]/clientes                   jugadores (nombre, teléfono, historial, no-shows)
/[clubId]/canchas                    canchas, deporte, duración          (solo owner)
/[clubId]/precios                    franjas horarias y precios          (solo owner)
/[clubId]/configuracion              datos del club, link, política de cancelación, equipo (owner)
/[clubId]/resumen                    ocupación, ingresos estimados, horarios pico
```

Un usuario puede pertenecer a varios clubes: selector de club en el header si tiene más de uno.

## Reglas específicas

- **Auth con cookies httpOnly** que setea la API; el dashboard nunca guarda tokens en `localStorage`. `middleware.ts` redirige a `/login` si no hay sesión. (Lección de Juanita Deco: JWT en localStorage = expuesto a XSS.)
- La UI oculta lo que el rol no puede hacer, pero **la API es la que autoriza** (la UI no es seguridad).
- La agenda se refresca sola (refetch cada 30–60 s y al volver a la pestaña) para ver reservas web nuevas.
- Acciones destructivas (cancelar turno, borrar turno fijo) con confirmación y, cuando se pueda, "Deshacer" en el toast.
- Tablas → en mobile se convierten en tarjetas/listas, no tablas con scroll horizontal.

## Deuda técnica / lecciones

- **Precios: nunca `z.coerce.number()` ni `Number()` sobre lo que escribe el encargado.** En es-AR el punto es de miles: `Number('38.000')` da 38, y un turno de $38.000 se guardaba como $38 (2026-12-05). Usar `pesosSchema()` de `lib/schemas/price.ts`, que acepta "38.000" y "$ 38.000" y rechaza la coma. Todo campo con esquema tiene que mostrar su error en pantalla: si no, el botón de guardar parece no hacer nada.
- **Nada de `<Suspense>` ni `loading.tsx` debajo de `app/[clubId]/layout.tsx`** (2026-12-15). Ese límite se hidrata después del layout, y para entonces el layout ya pudo traer el club a la caché de TanStack Query: el componente dibuja el nombre donde el server dibujó el skeleton y React tira el error #418. Las rutas del club se arman en cada pedido, así que `useSearchParams` no lo pide. Para reproducirlo: cargar `/<club>/hoy` con la caché deshabilitada y **sin** frenar la red (con red lenta casi no aparece), con un usuario de varios clubes.

## Skills de este repo

`/agenda-grilla` · `/formularios-panel` · `/auth-panel` · `/turnos-fijos-ui` · `/metricas-club`. Compartidas en la raíz: `ui-shadcn`, `nextjs-buenas-practicas`, `cliente-api`, `e2e-playwright`, `dominio-reservas`.
