import { type Query, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';
import { clubService } from '@/lib/services/panel.service';

const REFRESHED = ['agenda', 'notifications', 'alerts'];

/**
 * El único pedido que se repite solo (cada 30 s): pregunta si cambió algo en el club y recién ahí vuelve a pedir la
 * agenda, los cobros, la campana y las alertas que estén en pantalla. Va una sola vez por pantalla (en la campana).
 */
export function useClubRefresh(clubId: string) {
  const qc = useQueryClient();
  const { data, isError, dataUpdatedAt, errorUpdatedAt } = useQuery({
    queryKey: ['club-version', clubId],
    queryFn: () => clubService.version(clubId),
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
  const version = data?.version;
  // La versión con la que se comparan los datos en pantalla. `null`: todavía no hubo ninguna vuelta.
  const seen = useRef<string | null | undefined>(null);

  useEffect(() => {
    if (!dataUpdatedAt && !errorUpdatedAt) return;
    const mine = (q: Query) => q.queryKey[1] === clubId && REFRESHED.includes(String(q.queryKey[0]));
    const first = seen.current === null;
    const changed = !first && seen.current !== version;
    // Lo que se pidió antes de conocer esta versión puede ser anterior a ella: al abrir, y si justo se está cargando
    // otro día. En esos casos no se da por vista, y la vuelta siguiente pide los datos de nuevo.
    const loading = qc.isFetching({ predicate: (q) => mine(q) && q.state.data === undefined }) > 0;
    if (first) seen.current = undefined;
    else if (!loading) seen.current = version;
    // Si no se pudo preguntar, se piden los datos igual: sin conexión, la pantalla avisa en vez de quedar vieja.
    if (changed || isError) void qc.invalidateQueries({ predicate: mine, refetchType: 'none' });
    // En cada vuelta, no solo al cambiar: también se recupera lo que falló o quedó postergado en la anterior.
    void qc.refetchQueries(
      {
        type: 'active',
        predicate: (q) =>
          mine(q) &&
          (q.state.isInvalidated || q.state.status === 'error') &&
          // Con un cambio de la campana en camino, la respuesta traería de vuelta lo que se está quitando.
          !(q.queryKey[0] === 'notifications' && qc.isMutating({ mutationKey: ['notifications', clubId] })),
      },
      { cancelRefetch: changed },
    );
  }, [qc, clubId, version, isError, dataUpdatedAt, errorUpdatedAt]);
}
