import { useQuery } from '@tanstack/react-query';
import { addDays, formatTime, localDate } from '@/lib/format';
import { clubService } from '@/lib/services/panel.service';
import { hasLiveTurns } from '@/lib/turn-timer';

/**
 * La agenda de un día, refrescada sola. Sin `fecha`: la de hoy. Con `followLastNight` (Cronómetros), de madrugada
 * sigue en la de anoche mientras le queden contadores.
 */
export function useDayAgenda(clubId: string, fecha: string | null, { followLastNight = false } = {}) {
  const club = useQuery({ queryKey: ['club', clubId], queryFn: () => clubService.get(clubId) });
  // La agenda no espera al club: con señal mala sería un viaje más. Hasta tenerlo, "hoy" sale de la zona por defecto
  // (la de casi todos los clubes); si el club usa otra y cambia el día, se pide el que corresponde.
  const tz = club.data?.timezone ?? 'America/Argentina/Buenos_Aires';
  const today = localDate(new Date().toISOString(), tz);
  const yesterday = addDays(today, -1);
  // Turnos que cruzan la medianoche (23:30–00:30): de madrugada, si ayer todavía hay contadores, se queda en ayer.
  const night = followLastNight && !fecha && Number(formatTime(new Date().toISOString(), tz).slice(0, 2)) < 6;
  const lastNight = useQuery({
    queryKey: ['agenda', clubId, yesterday],
    queryFn: () => clubService.agenda(clubId, yesterday),
    enabled: night,
    refetchInterval: 30_000,
  });
  const date = fecha ?? (night && lastNight.data && hasLiveTurns(lastNight.data, new Date()) ? yesterday : today);

  // Se refresca sola para ver las reservas online que van entrando.
  const agenda = useQuery({
    queryKey: ['agenda', clubId, date],
    queryFn: () => clubService.agenda(clubId, date),
    enabled: !(night && lastNight.isLoading),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });

  return {
    agenda,
    tz,
    today,
    date,
    // El club solo cuenta mientras no hay agenda: pueden llegar en cualquier orden.
    loading: (club.isLoading && !agenda.data) || agenda.isLoading || (night && lastNight.isLoading),
    // La agenda sale sin esperar al club, pero su error se muestra recién con el club: con un club ajeno el 403 lo
    // explica el layout ("No tenés acceso a este club"), no un "Reintentar" que no va a andar.
    loadError: club.error ?? (club.isSuccess ? agenda.error : null),
    retry: () => (club.error ? club.refetch() : agenda.refetch()),
  };
}
