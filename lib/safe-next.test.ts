import { describe, expect, it } from 'vitest';
import { safeNext } from './safe-next';

const O = 'https://panel.canchaya.com.ar';

describe('safeNext', () => {
  it('acepta una ruta interna con query', () =>
    expect(safeNext('/abc/hoy?fecha=2026-12-01', O)).toBe('/abc/hoy?fecha=2026-12-01'));
  it.each(['//evil.com', '/\\evil.com', '/\t/evil.com', 'https://evil.com/x', 'javascript:alert(1)'])(
    'rechaza "%s" (open redirect)',
    (next) => expect(safeNext(next, O)).toBeNull(),
  );
  it('sin next no redirige a ningún lado', () => expect(safeNext(null, O)).toBeNull());
});
