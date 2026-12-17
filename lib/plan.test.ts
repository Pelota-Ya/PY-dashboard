import { describe, expect, it } from 'vitest';
import { attentionText, formatDate, needsAttention, periodLabel, planSummary } from '@/lib/plan';

describe('plan', () => {
  it('formatea fechas y períodos (periodTo no incluido)', () => {
    expect(formatDate('2026-12-17')).toBe('17/12/2026');
    expect(periodLabel({ periodFrom: '2026-12-17', periodTo: '2027-01-17' })).toBe('17/12/2026 al 16/01/2027');
  });

  it('avisa vencido o a 7 días o menos', () => {
    expect(needsAttention({ state: 'overdue', daysLeft: -3 })).toBe(true);
    expect(needsAttention({ state: 'active', daysLeft: 7 })).toBe(true);
    expect(needsAttention({ state: 'trial', daysLeft: 0 })).toBe(true);
    expect(needsAttention({ state: 'active', daysLeft: 8 })).toBe(false);
    expect(needsAttention({ state: 'none', daysLeft: null })).toBe(false);
  });

  it('resume el estado', () => {
    expect(planSummary({ trialEndsOn: null, state: 'none', dueOn: null, daysLeft: null })).toBe(
      'Todavía no hay un plan cargado para tu club.',
    );
    expect(planSummary({ trialEndsOn: null, state: 'trial', dueOn: '2026-12-31', daysLeft: 1 })).toBe(
      'Prueba gratis hasta el 31/12/2026 · falta 1 día',
    );
    expect(planSummary({ trialEndsOn: null, state: 'active', dueOn: '2026-12-17', daysLeft: 0 })).toBe(
      'Pagado hasta el 17/12/2026 · vence hoy',
    );
    expect(planSummary({ trialEndsOn: null, state: 'overdue', dueOn: '2026-12-10', daysLeft: -7 })).toBe(
      'Venció el 10/12/2026 · hace 7 días',
    );
    expect(planSummary({ trialEndsOn: '2027-01-15', state: 'trial', dueOn: '2027-02-15', daysLeft: 60 })).toBe(
      'Prueba gratis hasta el 15/01/2027 · pagado hasta el 15/02/2027',
    );
  });

  it('arma el aviso', () => {
    expect(attentionText({ state: 'overdue', daysLeft: -1 })).toBe('Tu plan de Pelota Ya está vencido.');
    expect(attentionText({ state: 'trial', daysLeft: 0 })).toBe('Tu prueba gratis vence hoy.');
    expect(attentionText({ state: 'active', daysLeft: 3 })).toBe('Tu plan vence en 3 días.');
  });
});
