// Espejo de pelota-ya-api/docs/contrato-api.md (secciones Auth y Panel). Actualizar en el mismo PR si cambia la API.

export type ClubRole = 'owner' | 'staff';

export interface Me {
  id: string;
  name: string;
  email: string;
  /** `canSeeStats`: ve el Resumen (el dueño siempre; un encargado, si el dueño le dio acceso). */
  clubs: { id: string; name: string; slug: string; role: ClubRole; canSeeStats: boolean }[];
}

/** Persona del equipo del club. `invited`: todavía no eligió su contraseña (no puede entrar). */
export interface ClubMember {
  id: string;
  userId: string;
  name: string;
  email: string;
  phone: string | null;
  role: ClubRole;
  status: 'active' | 'invited';
  /** Ve el Resumen. El dueño siempre. */
  canSeeStats: boolean;
  lastActiveAt: string | null;
}

/** Link de un solo uso para elegir la contraseña: `<panel>/clave/<token>`, vence a las 72 h. */
export interface PasswordLink {
  token: string;
  expiresAt: string;
}

export interface StaffInput {
  name: string;
  email: string;
  phone?: string;
}

/** A quién saluda la pantalla del link para elegir la contraseña. */
export interface PasswordLinkPreview {
  name: string;
  clubName: string | null;
}

export interface PanelClub {
  id: string;
  name: string;
  slug: string;
  timezone: string;
  cancellationHours: number;
  lifecycle: string;
  webBookings: WebBookingSettings;
}

/** Freno al acaparamiento: topes por nivel de confianza, aprobación de números nuevos y alerta de ráfaga. */
export interface WebBookingSettings {
  maxActiveNew: number;
  maxActiveKnown: number;
  requireApprovalForNew: boolean;
  burstThreshold: number;
  burstWindowMinutes: number;
  /** El jugador elige la cancha. Si no, la API le asigna la primera libre y no se la muestra. */
  playersChooseCourt: boolean;
}

/** Nivel de confianza de un número en el club. blocked = no puede reservar por la web. */
export type CustomerTier = 'new' | 'known' | 'trusted' | 'blocked';
export type TrustAction = 'trust' | 'block' | 'untrust' | 'reset';
export type BookingStatus = 'confirmed' | 'pending_approval' | 'cancelled' | 'no_show' | 'completed';

/** Jugador del club en la lista. Jugados y faltazos incluyen los de canchas borradas; `strikes`, los de 90 días. */
export interface CustomerSummary {
  id: string;
  name: string;
  phone: string;
  tier: CustomerTier;
  strikes: number;
  played: number;
  noShows: number;
  upcoming: number;
  lastPlayedAt: string | null;
  nextAt: string | null;
}

export interface CustomerBooking {
  id: string;
  startsAt: string;
  endsAt: string;
  courtName: string;
  status: BookingStatus;
  source: 'web' | 'manual' | 'recurring';
}

/** Ficha: próximos turnos (el más cercano primero) y los últimos 20 ya empezados (el más nuevo primero). */
export interface CustomerDetail extends CustomerSummary {
  upcomingBookings: CustomerBooking[];
  history: CustomerBooking[];
}

export interface PanelCourt {
  id: string;
  name: string;
  description: string | null;
  sportCode: string;
  slotMinutes: number;
  active: boolean;
  /** El contador de sus turnos arranca y termina solo, a la hora reservada. */
  autoStart: boolean;
  priceRules: { id: string; dayOfWeek: number; startMinute: number; endMinute: number; price: number }[];
}

/** Lo que se pierde al borrar una cancha (GET .../deletion) y lo que se borró (DELETE). */
export interface CourtDeletion {
  courtName: string;
  pastBookings: number;
  upcoming: {
    id: string;
    startsAt: string;
    endsAt: string;
    customerName: string | null;
    customerPhone: string | null;
    /** Turno fijo del que es esta fecha (aunque la hayan movido). Si no está en `recurring`, ese turno fijo sigue. */
    recurringBookingId: string | null;
  }[];
  upcomingBlocks: number;
  /** Turnos fijos que se terminan con la cancha. */
  recurring: {
    id: string;
    dayOfWeek: number;
    startMinute: number;
    weeksOfMonth: number[];
    endsOn: string | null;
    /** Primera fecha que le toca y no está agendada, movida ni salteada. null: solo le quedan las de `upcoming`. */
    nextDate: string | null;
    /** Fechas que se habían pasado a otra cancha: siguen en pie. */
    kept: { startsAt: string; courtName: string }[];
    /** Se había pasado a otra cancha desde esa fecha (YYYY-MM-DD): ahí el turno fijo sigue. */
    continues: { courtName: string; from: string } | null;
    label: string | null;
    customerName: string;
    customerPhone: string;
  }[];
}

export type BookingSource = 'web' | 'manual' | 'recurring';
export type RecurringRequestStatus = 'pending' | 'approved' | 'rejected';

export type PaymentMethod = 'cash' | 'transfer';

export interface TurnPayment {
  id: string;
  amount: number;
  method: PaymentMethod;
  /** Por cuántos jugadores pagaron. */
  players: number;
  at: string;
  /** Quién lo anotó (null si se borró el usuario). */
  byName: string | null;
  voided: { at: string; byName: string | null } | null;
}

export interface PanelBooking {
  id: string;
  courtId: string;
  startsAt: string;
  endsAt: string;
  status: BookingStatus;
  kind: 'booking' | 'block';
  source: BookingSource;
  code: string | null;
  price: number | null;
  blockReason: string | null;
  /** Bloqueo cargado con "Bloquear varios": se puede quitar con todo su grupo. */
  blockGroupId: string | null;
  recurringBookingId: string | null;
  /** Qué fecha del turno fijo es (YYYY-MM-DD); null si no es de un turno fijo. */
  occurrenceDate: string | null;
  /** El encargado cambió solo esta fecha del turno fijo (hora, duración o cancha). */
  moved: boolean;
  /** Último cambio de día, hora o cancha desde el panel: cuándo y qué encargado (null si se borró el usuario). */
  lastMove: { at: string; byName: string | null } | null;
  /** Cuándo se canceló y quién: `byName` es el encargado (null si no fue el club, si es de antes de guardarlo o si se borró). */
  cancellation: { at: string; by: 'club' | 'customer' | 'system'; byName: string | null } | null;
  /** Pidió desde la web este horario todas las semanas: pendiente, aprobado (ya es turno fijo) o no aprobado. */
  recurringRequest: RecurringRequestStatus | null;
  /** Nivel del cliente CUANDO reservó por la web (marca "Nuevo"). null en manuales y fijos. */
  customerTier: Exclude<CustomerTier, 'blocked'> | null;
  approvedAt: string | null;
  /** Hora real en que empezaron a jugar (el encargado marcó "Empezó"); null si no se marcó. */
  startedAt: string | null;
  /** Hora en que el encargado marcó "Terminó" (se fueron); null si no se marcó. */
  endedAt: string | null;
  cancelReason: 'approval_expired' | null;
  /** Nombre que escribió quien reservó por la web. */
  submittedName: string | null;
  /** Reservó con un nombre distinto al que el club tiene para ese teléfono. */
  nameMismatch: boolean;
  /** null si no se cobra: bloqueos, cancelados, "no vino", sin aprobar, sin precio o de antes de que existiera el cobro. */
  paymentStatus: 'unpaid' | 'partial' | 'paid' | null;
  /** Cuántos juegan, y cuántos es lo normal en el deporte de la cancha. */
  players: number;
  usualPlayers: number;
  paidAmount: number;
  paidPlayers: number;
  dueAmount: number;
  playersLeft: number;
  /** Cuánto pagan 1, 2… `playersLeft` jugadores: lo calcula la API. */
  playerAmounts: number[];
  payments: TurnPayment[];
  /** tier y strikes: nivel y "no vino" vigentes HOY. */
  customer: { id: string; name: string; phone: string; tier: CustomerTier | null; strikes: number | null } | null;
}

interface PendingGroup {
  count: number;
  total: number;
  items: PanelBooking[];
}

/** Turnos terminados a los que les falta plata. `items` de días anteriores trae los 100 más recientes. */
export interface PendingPayments {
  count: number;
  total: number;
  today: PendingGroup;
  earlier: PendingGroup;
}

export interface ClubNotification {
  /** Identifica el hecho, no la reserva: si después se cancela, es otra. */
  key: string;
  type:
    | 'pending_approval'
    | 'recurring_conflict'
    | 'recurring_request'
    | 'customer_cancelled'
    | 'approval_expired'
    | 'new_booking';
  at: string;
  customerName: string | null;
  courtName: string;
  startsAt: string;
  unread: boolean;
}

export interface ClubNotifications {
  unread: number;
  items: ClubNotification[];
}

export interface ClubAlerts {
  burst: { count: number; since: string; bookings: PanelBooking[] } | null;
}

export interface Agenda {
  date: string;
  timezone: string;
  courts: {
    id: string;
    name: string;
    sportCode: string;
    slotMinutes: number;
    /** El contador de sus turnos arranca y termina solo, a la hora reservada. */
    autoStart: boolean;
    slots: { startsAt: string; endsAt: string; price: number; free: boolean }[];
  }[];
  bookings: PanelBooking[];
  /** Fechas de turnos fijos que no se pudieron agendar (chocan con otra reserva). */
  recurringConflicts: {
    id: string;
    recurringBookingId: string;
    courtId: string;
    startsAt: string;
    label: string | null;
    customerName: string;
  }[];
}

/** Un día de la Semana: lo mismo que `/agenda?date=` ese día, sin la zona (viene una vez para toda la semana). */
export type AgendaDay = Omit<Agenda, 'timezone'>;

/** `/agenda/week`: de lunes (`from`) a domingo (`to`). */
export interface AgendaWeek {
  from: string;
  to: string;
  timezone: string;
  days: AgendaDay[];
}

/** `/agenda/month`: cuántos turnos y libres tiene cada día, con el mismo criterio que el resumen del Día. */
export interface AgendaMonth {
  month: string;
  timezone: string;
  /** `free`: horarios libres que todavía no empezaron (un día pasado da 0). `open`: alguna cancha abre ese día. */
  days: { date: string; bookings: number; free: number; open: boolean }[];
}

export interface ManualBookingInput {
  kind: 'booking' | 'block';
  courtId: string;
  startsAt: string;
  endsAt: string;
  customerName?: string;
  customerPhone?: string;
  price?: number;
  blockReason?: string;
}

/** Horario con precio como lo carga el dueño: varios días a la vez. endMinute <= startMinute = cruza la medianoche. */
export interface ScheduleBlockInput {
  days: number[];
  startMinute: number;
  endMinute: number;
  price: number;
}

export interface CourtInput {
  name: string;
  description?: string;
  sportCode: string;
  slotMinutes: number;
  schedule: ScheduleBlockInput[];
}

/** Próxima fecha de un turno fijo: agendada, salteada por el club, tapada por un bloqueo o sin agendar porque chocaba. */
export interface RecurringUpcoming {
  /** Qué fecha del turno fijo es (YYYY-MM-DD): la que se manda para saltearla o moverla. */
  date: string;
  startsAt: string;
  endsAt: string;
  courtId: string;
  status: 'booked' | 'skipped' | 'blocked' | 'conflict';
  bookingId: string | null;
  conflictId: string | null;
  /** El encargado cambió solo esta fecha (hora, duración o cancha). */
  moved: boolean;
  /** Un bloqueo tapa esa fecha. En una salteada: no se puede volver a agendar hasta que lo quiten. */
  courtBlocked: boolean;
}

/** Turno fijo: "martes 21:00 en Cancha 1, Los del laburo". */
export interface RecurringBooking {
  id: string;
  courtId: string;
  courtName: string;
  dayOfWeek: number;
  /** Minutos desde las 00:00 en la hora del club. */
  startMinute: number;
  durationMinutes: number;
  /** Qué vez de ese día en el mes le toca (1 a 5), ordenadas. [1, 2, 3, 4, 5] = todas las semanas. */
  weeksOfMonth: number[];
  label: string | null;
  /** null = el de la franja de cada fecha. */
  price: number | null;
  startsOn: string;
  endsOn: string | null;
  active: boolean;
  customer: { id: string; name: string; phone: string };
  upcoming: RecurringUpcoming[];
}

export interface RecurringBookingInput {
  courtId: string;
  dayOfWeek: number;
  startMinute: number;
  durationMinutes?: number;
  weeksOfMonth?: number[];
  customerName: string;
  customerPhone: string;
  label?: string;
  price?: number;
  startsOn?: string;
  endsOn?: string;
}

/** Edición de un turno fijo: lo que no se manda queda igual. `null` borra el nombre o vuelve al precio de la franja. */
export interface RecurringBookingPatch {
  courtId?: string;
  dayOfWeek?: number;
  startMinute?: number;
  durationMinutes?: number;
  weeksOfMonth?: number[];
  customerName?: string;
  customerPhone?: string;
  label?: string | null;
  price?: number | null;
  /** Desde qué fecha rige el cambio. Sin mandar: desde ya. */
  fromDate?: string;
}

/** Cómo quedaría una fecha con la edición (POST .../preview). */
export interface PreviewDate {
  date: string;
  startsAt: string;
  endsAt: string;
  courtId: string;
  status: 'unchanged' | 'free' | 'clash' | 'moved' | 'skipped' | 'cancelled';
  /** Con qué choca: "el turno de Martín del lunes 12/1 a las 22:00". */
  clash: string | null;
}

export interface RecurringPreview {
  dates: PreviewDate[];
  /** El error que daría guardar; null si se puede. */
  problem: { code: string; message: string } | null;
}

/** GET /clubs/:clubId/stats (ver pelota-ya-api/docs/contrato-api.md). */
export type StatsPeriod = 'last_4_weeks' | 'this_month' | 'last_month';

export interface StatsBySource {
  web: number;
  manual: number;
  recurring: number;
}

export interface StatsHeatCell extends StatsBySource {
  /** Día de la jornada: 0 = domingo … 6 = sábado. */
  dayOfWeek: number;
  /** Hora de la jornada: 24, 25… = madrugada de una franja nocturna. */
  hour: number;
  openSlots: number;
  bookedSlots: number;
  /** null si en esa hora no se ofreció ningún turno. */
  occupancy: number | null;
  income: number;
  noShows: number;
}

export interface PeriodStats {
  from: string;
  to: string;
  openSlots: number;
  bookedSlots: number;
  occupancy: number;
  income: number;
  lostIncome: number;
  bookings: number;
  bySource: StatsBySource;
  noShows: number;
  courts: {
    id: string;
    name: string;
    sportCode: string;
    openSlots: number;
    bookedSlots: number;
    occupancy: number;
    income: number;
  }[];
  heatmap: StatsHeatCell[];
  weeks: ({ from: string; to: string } & StatsBySource)[];
  topSlots: { dayOfWeek: number; hour: number; occupancy: number }[];
  noShowCustomers: { customerId: string | null; name: string; count: number }[];
}

export interface ClubStats {
  period: StatsPeriod;
  timezone: string;
  current: PeriodStats;
  previous: PeriodStats;
}

/** "Bloquear varios": canchas, rango de días (YYYY-MM-DD) y todo el día u horario ('HH:mm'). */
export interface BlockRangeInput {
  courtIds: string[];
  fromDate: string;
  toDate: string;
  allDay: boolean;
  startTime?: string;
  endTime?: string;
  reason: string;
}

/** Vista previa: qué se bloquea y qué turnos se cancelarían. No guarda nada. */
export interface BlockRangePreview {
  blocks: number;
  courtIds: string[];
  fromDate: string;
  toDate: string;
  affected: PanelBooking[];
  /** Turnos fijos que quedan tapados en fechas todavía sin agendar. Falta si la API es anterior a este aviso. */
  recurring?: CoveredRecurring[];
}

export interface CoveredRecurring {
  recurringBookingId: string;
  courtId: string;
  label: string | null;
  customerName: string;
  startMinute: number;
  durationMinutes: number;
  /** Fechas tapadas (YYYY-MM-DD), en orden. */
  dates: string[];
}

export interface BlockRangeResult {
  groupId: string;
  created: number;
  cancelled: PanelBooking[];
}

/** Bloqueos de un grupo que siguen activos. */
export interface BlockGroup {
  groupId: string;
  reason: string | null;
  courtIds: string[];
  fromDate: string;
  toDate: string;
  blocks: number;
}

/** none: sin prueba ni pagos; trial: en prueba gratis; active: pagado; overdue: vencido. */
export type PlanState = 'none' | 'trial' | 'active' | 'overdue';

/** Un pago del club a Pelota Ya. Período [periodFrom, periodTo): periodTo no está incluido. */
export interface PlanPayment {
  id: string;
  amount: number;
  method: 'transfer' | 'mercadopago' | 'cash';
  paidOn: string;
  periodFrom: string;
  periodTo: string;
}

/** "Mi plan" (solo el dueño). Fechas YYYY-MM-DD; `dueOn` es el último día cubierto; `daysLeft` 0 = vence hoy. */
export interface ClubPlan {
  trialEndsOn: string | null;
  state: PlanState;
  dueOn: string | null;
  daysLeft: number | null;
  price: number | null;
  howToPay: {
    alias: string | null;
    cbu: string | null;
    holder: string | null;
    mpLink: string | null;
    whatsapp: string | null;
  };
  payments: PlanPayment[];
}
