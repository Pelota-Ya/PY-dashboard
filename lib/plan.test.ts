import { describe, expect, it } from 'vitest';
import {
  attentionText,
  formatDate,
  needsAttention,
  periodLabel,
  planBadge,
  planBar,
  planDueLabel,
  planHint,
} from '@/lib/plan';
import { formatDateMedium } from '@/lib/format';
import type { PlanPayment } from '@/lib/types/panel';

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

  it('arma la píldora y la línea del estado', () => {
    expect(planBadge({ trialEndsOn: null, state: 'none', dueOn: null, daysLeft: null })).toBeNull();
    expect(planBadge({ trialEndsOn: '2026-12-31', state: 'trial', dueOn: '2026-12-31', daysLeft: 20 })).toEqual({
      tone: 'ok',
      text: 'Prueba gratis',
    });
    expect(planBadge({ trialEndsOn: '2027-01-17', state: 'trial', dueOn: '2027-02-17', daysLeft: 62 })?.text).toBe(
      'Al día',
    );
    expect(planBadge({ trialEndsOn: null, state: 'active', dueOn: '2026-12-22', daysLeft: 5 })).toEqual({
      tone: 'warn',
      text: 'Vence en 5 días',
    });
    expect(planBadge({ trialEndsOn: null, state: 'active', dueOn: '2026-12-17', daysLeft: 0 })?.text).toBe('Vence hoy');
    expect(planBadge({ trialEndsOn: null, state: 'overdue', dueOn: '2026-12-10', daysLeft: -7 })?.tone).toBe('bad');

    expect(planBadge({ trialEndsOn: '2026-12-22', state: 'trial', dueOn: '2026-12-22', daysLeft: 5 })?.text).toBe(
      'Vence en 5 días',
    );
    expect(planBadge({ trialEndsOn: null, state: 'overdue', dueOn: '2026-12-10', daysLeft: -7 })?.text).toBe('Vencido');

    expect(planDueLabel({ state: 'trial', trialEndsOn: '2026-12-31', dueOn: '2026-12-31' })).toBe(
      'Prueba gratis hasta el',
    );
    expect(planDueLabel({ state: 'trial', trialEndsOn: '2027-01-17', dueOn: '2027-02-17' })).toBe('Pagado hasta el');
    expect(planDueLabel({ state: 'overdue', trialEndsOn: null, dueOn: '2026-12-10' })).toBe('Venció el');
    expect(formatDateMedium('2027-09-30')).toBe('30 sep 2027');

    expect(planHint({ state: 'active', daysLeft: 62 })).toBe('Tenés Pelota Ya hasta ese día · faltan 62 días');
    expect(planHint({ state: 'active', daysLeft: 1 })).toBe('Pagá antes de ese día para no cortar las reservas.');
    expect(planHint({ state: 'overdue', daysLeft: -1 })).toBe('Venció hace 1 día. Pagá el mes para ponerte al día.');
  });

  it('arma la barra del abono', () => {
    const none = { trialEndsOn: null, payments: [] };
    expect(planBar({ ...none, state: 'overdue', dueOn: '2026-12-10', daysLeft: -7 })).toBeNull();
    expect(planBar({ ...none, state: 'none', dueOn: null, daysLeft: null })).toBeNull();

    // Hoy 17/12, prueba hasta 16/01 (31 días) y pagado hasta 15/02 (30 días más).
    const trial = planBar({ ...none, trialEndsOn: '2027-01-16', state: 'trial', dueOn: '2027-02-15', daysLeft: 60 });
    expect(trial?.trial).toBeCloseTo(31 / 61);
    expect(trial?.now).toBe(0);
    expect(
      planBar({ ...none, trialEndsOn: '2026-12-31', state: 'trial', dueOn: '2026-12-31', daysLeft: 14 })?.trial,
    ).toBe(1);
    // Sin el pago vigente en la lista, arranca hoy.
    expect(planBar({ ...none, state: 'active', dueOn: '2026-12-30', daysLeft: 13 })?.now).toBe(0);
    expect(trial?.legend).toEqual([
      ['Prueba gratis', 'hasta 16/01'],
      ['Pagado', '17/01 al 15/02'],
    ]);

    // Pagado del 01/12 al 30/12, hoy 17/12.
    const pay: PlanPayment = {
      id: '1',
      amount: 25000,
      method: 'transfer',
      paidOn: '2026-12-01',
      periodFrom: '2026-12-01',
      periodTo: '2026-12-31',
    };
    const active = planBar({ trialEndsOn: null, payments: [pay], state: 'active', dueOn: '2026-12-30', daysLeft: 13 });
    expect(active?.trial).toBe(0);
    expect(active?.now).toBeCloseTo(16 / 30);
    expect(active?.legend).toEqual([
      ['Pagado desde', '01/12'],
      ['Vence', '30/12'],
    ]);
  });

  it('arma el aviso', () => {
    expect(attentionText({ state: 'overdue', daysLeft: -1 })).toBe('Tu plan de Pelota Ya está vencido.');
    expect(attentionText({ state: 'trial', daysLeft: 0 })).toBe('Tu prueba gratis vence hoy.');
    expect(attentionText({ state: 'active', daysLeft: 3 })).toBe('Tu plan vence en 3 días.');
  });
});
