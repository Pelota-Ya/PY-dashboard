import { api } from '@/lib/api-client';
import type {
  Agenda,
  AgendaMonth,
  AgendaWeek,
  BlockGroup,
  BlockRangeInput,
  BlockRangePreview,
  BlockRangeResult,
  ClubAlerts,
  ClubMember,
  ClubPlan,
  ClubNotifications,
  ClubStats,
  CourtDeletion,
  CustomerDetail,
  CustomerSummary,
  CourtInput,
  CustomerTier,
  ManualBookingInput,
  Me,
  PanelBooking,
  PanelClub,
  PanelCourt,
  PasswordLink,
  PasswordLinkPreview,
  RecurringBooking,
  RecurringBookingInput,
  RecurringBookingPatch,
  RecurringPreview,
  StaffInput,
  StatsPeriod,
  TrustAction,
  WebBookingSettings,
} from '@/lib/types/panel';

export const authService = {
  login: (email: string, password: string) =>
    api<Me>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  logout: () => api<void>('/auth/logout', { method: 'POST' }),
  me: () => api<Me>('/auth/me'),
  /** Link que le mandamos al dueño por WhatsApp: mirarlo no lo gasta. */
  passwordLink: (token: string) => api<PasswordLinkPreview>(`/auth/password-link/${encodeURIComponent(token)}`),
  /** Guarda la contraseña, cierra las otras sesiones y deja la del panel abierta. */
  setPassword: (token: string, password: string) =>
    api<Me>(`/auth/password-link/${encodeURIComponent(token)}`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),
};

/** Tope de la API por llamada a cancel-batch (ver docs/contrato-api.md). */
export const MAX_BATCH_CANCEL = 50;

const club = (id: string) => `/clubs/${encodeURIComponent(id)}`;

export const clubService = {
  get: (clubId: string) => api<PanelClub>(club(clubId)),
  courts: (clubId: string) => api<PanelCourt[]>(`${club(clubId)}/courts`),
  /** Solo el dueño. El id lo genera el formulario: reintentar no la duplica. */
  createCourt: (clubId: string, input: CourtInput & { id: string }) =>
    api<PanelCourt>(`${club(clubId)}/courts`, { method: 'POST', body: JSON.stringify(input) }),
  /** Solo el dueño. Si quedan turnos fuera del horario nuevo responde BOOKINGS_OUTSIDE_SCHEDULE, salvo confirmOutside. */
  updateCourt: (clubId: string, courtId: string, input: CourtInput & { active: boolean; confirmOutside?: boolean }) =>
    api<PanelCourt>(`${club(clubId)}/courts/${encodeURIComponent(courtId)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  /** Solo el dueño. Si los cronómetros de esas canchas arrancan solos. Devuelve todas las canchas del club. */
  setAutoStart: (clubId: string, courtIds: string[], autoStart: boolean) =>
    api<PanelCourt[]>(`${club(clubId)}/courts/auto-start`, {
      method: 'PATCH',
      body: JSON.stringify({ courtIds, autoStart }),
    }),
  /** Solo el dueño. Qué se pierde si se borra la cancha. */
  courtDeletion: (clubId: string, courtId: string) =>
    api<CourtDeletion>(`${club(clubId)}/courts/${encodeURIComponent(courtId)}/deletion`),
  /** Solo el dueño. Borra la cancha y todo lo suyo, sin vuelta atrás. Devuelve lo borrado (para avisar). */
  deleteCourt: (clubId: string, courtId: string) =>
    api<CourtDeletion>(`${club(clubId)}/courts/${encodeURIComponent(courtId)}`, { method: 'DELETE' }),
  agenda: (clubId: string, date: string) => api<Agenda>(`${club(clubId)}/agenda?date=${encodeURIComponent(date)}`),
  /** Semana de lunes a domingo que contiene `date`: cada día, igual que `agenda`. */
  agendaWeek: (clubId: string, date: string) =>
    api<AgendaWeek>(`${club(clubId)}/agenda/week?date=${encodeURIComponent(date)}`),
  /** Turnos y libres de cada día de `month` (YYYY-MM). */
  agendaMonth: (clubId: string, month: string) =>
    api<AgendaMonth>(`${club(clubId)}/agenda/month?month=${encodeURIComponent(month)}`),
  /** Cambia cuando cambió algo del club. Sin cambios la API responde 304 y el navegador devuelve la anterior. */
  version: (clubId: string) => api<{ version: string }>(`${club(clubId)}/version`),
  alerts: (clubId: string) => api<ClubAlerts>(`${club(clubId)}/alerts`),
  ackBurst: (clubId: string) => api<void>(`${club(clubId)}/alerts/burst/ack`, { method: 'POST' }),
  /** Solo el dueño. */
  updateWebBookings: (clubId: string, s: WebBookingSettings) =>
    api<WebBookingSettings>(`${club(clubId)}/settings/web-bookings`, { method: 'PATCH', body: JSON.stringify(s) }),
};

/** Equipo del club (solo el dueño): encargados que manejan la agenda. */
export const membersService = {
  list: (clubId: string) => api<ClubMember[]>(`${club(clubId)}/members`),
  /** Solo emails nuevos: uno que ya tiene cuenta da EMAIL_TAKEN (lo suma el equipo). */
  invite: (clubId: string, input: StaffInput) =>
    api<{ member: ClubMember; link: PasswordLink }>(`${club(clubId)}/members`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  /** Link nuevo mientras no eligió su contraseña. Anula el anterior. */
  newLink: (clubId: string, memberId: string) =>
    api<PasswordLink>(`${club(clubId)}/members/${encodeURIComponent(memberId)}/link`, { method: 'POST' }),
  /** Da o quita a un encargado el acceso al Resumen (ingresos y métricas). */
  update: (clubId: string, memberId: string, input: { canSeeStats: boolean }) =>
    api<ClubMember>(`${club(clubId)}/members/${encodeURIComponent(memberId)}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  /** Pierde el acceso al club en el momento. */
  remove: (clubId: string, memberId: string) =>
    api<void>(`${club(clubId)}/members/${encodeURIComponent(memberId)}`, { method: 'DELETE' }),
};

/** Página de la lista de jugadores (la API manda hasta 100; el panel pide de a 50). */
export const CUSTOMERS_PAGE = 50;

export const customersService = {
  /** Por nombre sin tildes; `q` busca por nombre o celular (completo o en parte). */
  list: (clubId: string, q: string, offset: number) =>
    api<{ total: number; items: CustomerSummary[] }>(
      `${club(clubId)}/customers?${new URLSearchParams({ ...(q && { q }), limit: String(CUSTOMERS_PAGE), offset: String(offset) })}`,
    ),
  detail: (clubId: string, customerId: string) =>
    api<CustomerDetail>(`${club(clubId)}/customers/${encodeURIComponent(customerId)}`),
  /** block: cualquier encargado. trust y reset: solo el dueño. */
  trust: (clubId: string, customerId: string, action: TrustAction) =>
    api<{ tier: CustomerTier; strikes: number }>(`${club(clubId)}/customers/${encodeURIComponent(customerId)}/trust`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    }),
};

const bookingAction = (clubId: string, bookingId: string, action: string) =>
  api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/${action}`, { method: 'POST' });

export const bookingsService = {
  /**
   * `idempotencyKey`: una por hoja abierta. Si el pedido llega dos veces (se cortó y el encargado tocó "Guardar" de
   * nuevo) devuelve la reserva que ya se creó; con otra cancha u horario, ALREADY_SAVED.
   */
  create: (clubId: string, input: ManualBookingInput, idempotencyKey: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings`, {
      method: 'POST',
      body: JSON.stringify({ ...input, idempotencyKey }),
    }),
  cancel: (clubId: string, bookingId: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: 'POST' }),
  /** Cambia el día, la hora, la duración o la cancha sin cancelarlo (misma reserva, mismo código). */
  move: (clubId: string, bookingId: string, input: { courtId: string; startsAt: string; endsAt: string }) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/move`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  noShow: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'no-show'),
  attended: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'attended'),
  /** "Empezó" ahora, o a la hora que se indique. Cuenta como "vino". */
  start: (clubId: string, bookingId: string, startedAt?: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/start`, {
      method: 'POST',
      body: JSON.stringify({ startedAt }),
    }),
  /** Deshace "Empezó" (se tocó por error). */
  unstart: (clubId: string, bookingId: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/start`, { method: 'DELETE' }),
  /** "Terminó": se fueron y la cancha quedó libre (deja de verse el contador en todos los dispositivos). */
  end: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'end'),
  /** Deshace "Terminó" (se tocó por error). */
  unend: (clubId: string, bookingId: string) =>
    api<PanelBooking>(`${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/end`, { method: 'DELETE' }),
  approve: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'approve'),
  reject: (clubId: string, bookingId: string) => bookingAction(clubId, bookingId, 'reject'),
  /** La API acepta hasta 50 por llamada: una ráfaga grande se cancela en tandas. */
  cancelBatch: async (clubId: string, bookingIds: string[]) => {
    let cancelled = 0;
    for (let i = 0; i < bookingIds.length; i += MAX_BATCH_CANCEL) {
      const r = await api<{ cancelled: number }>(`${club(clubId)}/bookings/cancel-batch`, {
        method: 'POST',
        body: JSON.stringify({ bookingIds: bookingIds.slice(i, i + MAX_BATCH_CANCEL) }),
      });
      cancelled += r.cancelled;
    }
    return { cancelled };
  },
};

const blocks = (clubId: string, groupId?: string) =>
  `${club(clubId)}/blocks${groupId ? `/${encodeURIComponent(groupId)}` : ''}`;

/** "Bloquear varios" (lluvia, feriado, vacaciones). Dueño y staff. */
export const blocksService = {
  /** Qué se bloquearía y qué turnos se cancelarían. No guarda nada. */
  preview: (clubId: string, input: BlockRangeInput) =>
    api<BlockRangePreview>(`${blocks(clubId)}/preview`, { method: 'POST', body: JSON.stringify(input) }),
  /**
   * Bloquea y cancela los turnos que el encargado vio (`confirmCancelIds`). Si entró uno nuevo responde
   * BLOCK_PREVIEW_STALE y no guarda nada: hay que volver a pedir la vista previa.
   */
  create: (clubId: string, input: BlockRangeInput, confirmCancelIds: string[]) =>
    api<BlockRangeResult>(blocks(clubId), {
      method: 'POST',
      body: JSON.stringify({ ...input, confirmCancelIds }),
    }),
  group: (clubId: string, groupId: string) => api<BlockGroup>(blocks(clubId, groupId)),
  /** Quita los bloqueos del grupo que todavía no terminaron. Los turnos cancelados no vuelven. */
  removeGroup: (clubId: string, groupId: string) =>
    api<{ removed: number }>(`${blocks(clubId, groupId)}/remove`, { method: 'POST' }),
};

const recurring = (clubId: string, id?: string) =>
  `${club(clubId)}/recurring-bookings${id ? `/${encodeURIComponent(id)}` : ''}`;

/** Turnos fijos. Los maneja cualquier encargado (dueño o staff). */
export const recurringService = {
  list: (clubId: string) => api<RecurringBooking[]>(recurring(clubId)),
  /**
   * El id lo genera el formulario: reintentar no lo duplica. Si alguna fecha futura choca con otro turno fijo, una
   * reserva o un bloqueo, no se crea y responde RECURRING_CLASH con un mensaje que dice con cuál.
   */
  create: (clubId: string, input: RecurringBookingInput & { id: string }) =>
    api<RecurringBooking>(recurring(clubId), { method: 'POST', body: JSON.stringify(input) }),
  /**
   * Edición sin dar de baja. Si cambia el horario (día, hora, duración, semanas o cancha) reagenda sus fechas futuras
   * (`cancelledCount` = las del horario viejo que se cancelaron); si alguna nueva choca, no guarda nada. Con
   * `fromDate` más adelante, el turno fijo se parte en dos y devuelve el nuevo (otro id).
   */
  update: (clubId: string, id: string, input: RecurringBookingPatch) =>
    api<{ recurringBooking: RecurringBooking; cancelledCount: number }>(recurring(clubId, id), {
      method: 'PATCH',
      body: JSON.stringify(input),
    }),
  /** Cómo quedarían las próximas fechas con ese cambio, y si se puede guardar. No guarda nada. */
  preview: (clubId: string, id: string, input: RecurringBookingPatch) =>
    api<RecurringPreview>(`${recurring(clubId, id)}/preview`, { method: 'POST', body: JSON.stringify(input) }),
  /** "Este lunes vienen a las 22": cambia una sola fecha. Si la hora está ocupada, RECURRING_CLASH dice con qué. */
  moveDate: (
    clubId: string,
    id: string,
    date: string,
    input: { courtId: string; startMinute: number; durationMinutes: number },
  ) =>
    api<RecurringBooking>(`${recurring(clubId, id)}/dates/${encodeURIComponent(date)}/move`, {
      method: 'POST',
      body: JSON.stringify(input),
    }),
  /** Baja: cancela sus fechas futuras. */
  end: (clubId: string, id: string) =>
    api<{ recurringBooking: RecurringBooking; cancelledCount: number }>(`${recurring(clubId, id)}/end`, {
      method: 'POST',
    }),
  /** "Este martes no vienen": cancela esa fecha (o la deja salteada si todavía no estaba agendada). */
  skip: (clubId: string, id: string, date: string) =>
    api<RecurringBooking>(`${recurring(clubId, id)}/skip`, { method: 'POST', body: JSON.stringify({ date }) }),
  /** Deshace "saltear": vuelve a agendar esa fecha si sigue libre (si no, RECURRING_CLASH dice con qué choca). */
  unskip: (clubId: string, id: string, date: string) =>
    api<RecurringBooking>(`${recurring(clubId, id)}/unskip`, { method: 'POST', body: JSON.stringify({ date }) }),
  /** El encargado ya resolvió el choque de esa fecha: deja de avisarse. */
  resolveConflict: (clubId: string, conflictId: string) =>
    api<{ id: string; resolved: true }>(
      `${club(clubId)}/recurring-conflicts/${encodeURIComponent(conflictId)}/resolve`,
      {
        method: 'POST',
      },
    ),
};

const recurringRequest = (clubId: string, bookingId: string, action: 'approve' | 'reject') =>
  `${club(clubId)}/bookings/${encodeURIComponent(bookingId)}/recurring-request/${action}`;

/** Pedidos de turno fijo que hace el jugador al reservar por la web ("quiero este horario todas las semanas"). */
export const recurringRequestService = {
  /** Pendientes de reservas activas que todavía no se jugaron, por fecha. */
  pending: (clubId: string) => api<PanelBooking[]>(`${club(clubId)}/recurring-requests`),
  /**
   * "Hacerlo fijo": crea el turno fijo con el día, la hora y la duración de esa reserva, que pasa a ser su primera
   * fecha. Errores: RECURRING_CLASH (dice con qué choca), OUTSIDE_HOURS, CUSTOMER_BLOCKED, NOT_PENDING.
   */
  approve: (clubId: string, bookingId: string) =>
    api<{ booking: PanelBooking; recurringBooking: RecurringBooking }>(recurringRequest(clubId, bookingId, 'approve'), {
      method: 'POST',
    }),
  /** "No": la reserva de ese día sigue en pie. */
  reject: (clubId: string, bookingId: string) =>
    api<PanelBooking>(recurringRequest(clubId, bookingId, 'reject'), { method: 'POST' }),
};

export const statsService = {
  /** Resumen del período y del anterior, para comparar. El dueño, o un encargado con acceso (si no, 403 STATS_FORBIDDEN). */
  get: (clubId: string, period: StatsPeriod, sport?: string) =>
    api<ClubStats>(`${club(clubId)}/stats?${new URLSearchParams({ period, ...(sport ? { sport } : {}) })}`),
};

export const notificationService = {
  list: (clubId: string) => api<ClubNotifications>(`${club(clubId)}/notifications`),
  /** `until`: la más nueva que se vio en pantalla, así no se da por vista una que entró en el medio. */
  seen: (clubId: string, until: string) =>
    api<void>(`${club(clubId)}/notifications/seen`, { method: 'POST', body: JSON.stringify({ until }) }),
  dismiss: (clubId: string, key: string) =>
    api<void>(`${club(clubId)}/notifications/dismiss`, { method: 'POST', body: JSON.stringify({ key }) }),
  clear: (clubId: string, until: string) =>
    api<void>(`${club(clubId)}/notifications/clear`, { method: 'POST', body: JSON.stringify({ until }) }),
};

export const planService = {
  /** Plan del club en Pelota Ya: vencimiento, precio y cómo pagar. Solo el dueño (403 para un encargado). */
  get: (clubId: string) => api<ClubPlan>(`${club(clubId)}/billing`),
};
