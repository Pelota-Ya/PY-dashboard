import { expect, test } from '@playwright/test';
import { seed, sheet } from './support';

// Solo en el celular: "Desbloquear" borra los faltazos del cliente del seed, y la compu ya no los tendría.

test.describe('clientes', () => {
  test('a uno de confianza le quita la confianza con 2 faltazos (queda bloqueado), desbloquea y bloquea', async ({
    page,
  }, info) => {
    test.skip(info.project.name !== 'mobile', 'Usa los faltazos del seed, que se borran al desbloquear.');
    const { club, strikesCustomer } = seed();
    await page.goto(`/${club.id}/clientes`);
    await page.getByRole('searchbox').fill('Faltón');
    await page.getByRole('button', { name: new RegExp(`^${strikesCustomer.name} `) }).click();
    const card = sheet(page, strikesCustomer.name);

    await expect(card.getByText('De confianza')).toBeVisible();

    // Con 2 faltazos, quitarle la confianza lo bloquea: antes avisa.
    await card.getByRole('button', { name: 'Quitar confianza' }).click();
    await expect(card.getByText(/Con 2 faltazos queda bloqueado para la web/)).toBeVisible();
    await card.getByRole('button', { name: 'Sí, quitar' }).click();
    await expect(page.getByText('Ya no es de confianza: quedó bloqueado para la web')).toBeVisible();

    // Desbloquear borra los faltazos: vuelve a los topes normales.
    await card.getByRole('button', { name: 'Desbloquear' }).click();
    await expect(page.getByText('Listo: vuelve a reservar con los topes normales')).toBeVisible();

    await card.getByRole('button', { name: 'Bloquear para la web' }).click();
    await card.getByRole('button', { name: 'Sí, bloquear' }).click();
    await expect(page.getByText('Bloqueado: ya no puede reservar por la web')).toBeVisible();
    await expect(card.getByRole('button', { name: 'Desbloquear' })).toBeVisible();
  });
});
