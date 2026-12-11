import { expect, test } from '@playwright/test';
import { seed } from './support';

test.describe('resumen', () => {
  test('ve los 4 números, cambia de gráfico y de período', async ({ page }, info) => {
    const { club } = seed();
    await page.goto(`/${club.id}/resumen`);
    await expect(page.getByRole('heading', { name: 'Resumen', level: 1 })).toBeVisible();
    // El seed tiene faltazos de hace pocos días: las últimas 4 semanas no están vacías.
    const kpis = page.getByRole('group', { name: 'Números del período' });
    for (const kpi of ['Ocupación', 'Ingresos estimados', 'Reservas online', 'Faltazos']) {
      await expect(kpis.getByRole('button', { name: new RegExp(`^${kpi}`) })).toBeVisible();
    }

    if (info.project.name === 'mobile') {
      // En el celular, un gráfico por vez: la pestaña cambia cuál se ve.
      await expect(page.getByRole('heading', { name: '¿Cuándo se llenan tus canchas?' })).toBeVisible();
      await page.getByRole('group', { name: 'Gráfico' }).getByRole('button', { name: 'Online' }).click();
      await expect(page.getByRole('heading', { name: 'Online contra a mano' })).toBeVisible();
      await expect(page.getByRole('heading', { name: '¿Cuándo se llenan tus canchas?' })).toBeHidden();
      // Tocar un número lleva a su gráfico.
      await kpis.getByRole('button', { name: /^Faltazos/ }).click();
      await expect(page.getByRole('heading', { name: 'Faltazos', level: 2 })).toBeVisible();
    } else {
      // En la compu se ven todos juntos.
      for (const h of ['¿Cuándo se llenan tus canchas?', 'Por cancha', 'Online contra a mano']) {
        await expect(page.getByRole('heading', { name: h })).toBeVisible();
      }
    }

    await page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Este mes' }).click();
    // A principio de mes puede no haber reservas todavía: vale el resumen o el estado vacío.
    await expect(page.getByText(/^Este mes contra|^Sin reservas/)).toBeVisible();
    // El período queda en la URL: al recargar sigue elegido.
    await expect(page).toHaveURL(/\?periodo=this_month$/);
    await page.reload();
    await expect(
      page.getByRole('group', { name: 'Período' }).getByRole('button', { name: 'Este mes' }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  test('si la API falla, avisa y deja reintentar', async ({ page }, info) => {
    test.skip(info.project.name !== 'mobile', 'El manejo del error no depende del tamaño.');
    const { club } = seed();
    await page.route('**/stats?**', (r) =>
      r.fulfill({
        status: 400,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'X', message: 'Falló el resumen.' }),
      }),
    );
    await page.goto(`/${club.id}/resumen`);
    await expect(page.getByRole('alert').filter({ hasText: 'Falló el resumen.' })).toBeVisible();
    await page.unroute('**/stats?**');
    await page.getByRole('button', { name: 'Reintentar' }).click();
    await expect(page.getByRole('group', { name: 'Números del período' })).toBeVisible();
  });
});
