---
name: auth-panel
description: Implementa sesión, login, protección de rutas, selector de club y permisos por rol (owner/staff) en pelota-ya-dashboard usando cookies httpOnly de la API. Usar al tocar login, middleware.ts, el layout autenticado, el manejo de 401/403 o la visibilidad de acciones por rol. Zona sensible: avisar antes de cambiar el esquema de auth.
---

# Auth del panel

**Zona sensible.** Cambios al mecanismo de sesión se consultan con el usuario y se revisan con el subagente `security-reviewer`.

## Mecanismo
- `POST /auth/login` en la API setea cookies `httpOnly; Secure; SameSite=Lax` (access + refresh). El dashboard **no lee ni guarda tokens** (nada de `localStorage`/`sessionStorage`).
- Si dashboard y API están en subdominios distintos (`panel.pelotaya.com.ar` / `api.pelotaya.com.ar`), la cookie va con `Domain=.pelotaya.com.ar`. En local, proxy de Next (`rewrites`) para mismo origen.
- `GET /me` devuelve usuario + clubes con rol. Se cachea con TanStack Query.

## Protección
- `middleware.ts`: si no hay cookie de sesión → redirect a `/login?next=<ruta>`. (Chequeo de presencia; la validez la confirma la API.)
- `api-client`: ante 401 intenta un refresh una vez; si falla → `/login`.
- Ruta `/[clubId]/...` de un club al que no pertenece → la API responde 404 → página "No tenés acceso a este club".

## Roles en la UI
```ts
const can = usePermissions(clubId); // { manageCourts, managePrices, manageTeam, manageBookings }
{can.managePrices && <Button>Editar precios</Button>}
```
- `owner`: todo. `staff`: agenda, reservas, bloqueos, turnos fijos, clientes.
- Ocultar en la UI es comodidad; la autorización real está en la API.

## Login
- Email + contraseña, mostrar/ocultar contraseña, "Recordarme" = refresh más largo.
- Errores genéricos ("Email o contraseña incorrectos"); bloqueo temporal tras intentos (lo maneja la API, mostrar su mensaje).
- Recuperar contraseña por email (cuando exista el servicio de mail).

## Tests
E2E: login OK → `/hoy`; credenciales malas → mensaje; staff no ve "Precios"; acceso a club ajeno → pantalla sin acceso.
