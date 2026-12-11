import { randomBytes } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { API, seed, sheet, uniqueEmail, uniqueName } from './support';

test.describe('equipo del club', () => {
  test('la dueña suma un encargado, él entra con el link, no ve lo que es de la dueña, y al quitarlo queda afuera', async ({
    page,
    browser,
  }) => {
    const { club } = seed();
    const name = uniqueName('Encargado');
    await page.goto(`/${club.id}/club`);

    await page.getByRole('button', { name: 'Sumar encargado' }).click();
    const invite = sheet(page, 'Sumar encargado');
    await invite.getByLabel(/^Nombre/).fill(name);
    await invite.getByLabel(/^Email/).fill(uniqueEmail('encargado'));
    await invite.getByRole('button', { name: 'Sumar encargado' }).click();
    const firstLink = await sheet(page, 'Encargado sumado').getByLabel('Link').inputValue();
    await page.keyboard.press('Escape');

    // El link se perdió: la dueña genera otro y el primero deja de servir.
    await page.getByRole('button', { name: `Link nuevo para ${name}` }).click();
    const link = await sheet(page, 'Link nuevo').getByLabel('Link').inputValue();
    expect(link).not.toBe(firstLink);
    await page.keyboard.press('Escape');

    // El encargado, en su celular (sin la sesión de la dueña).
    const staffContext = await browser.newContext({
      viewport: page.viewportSize(),
      locale: 'es-AR',
      timezoneId: 'America/Argentina/Buenos_Aires',
    });
    try {
      const staff = await staffContext.newPage();
      await staff.goto(firstLink);
      await expect(staff.getByRole('heading', { name: 'Este link ya no sirve' })).toBeVisible();

      await staff.goto(link);
      const password = `E2e-${randomBytes(9).toString('base64url')}`;
      await staff.getByLabel('Contraseña nueva').fill(password);
      await staff.getByLabel('Repetila').fill(password);
      await staff.getByRole('button', { name: 'Guardar y entrar' }).click();
      await expect(staff).toHaveURL(new RegExp(`/${club.id}/hoy`));

      // Ve el club en modo lectura: ni equipo, ni canchas, ni ajustes del freno.
      await staff.goto(`/${club.id}/club`);
      await expect(staff.getByText('Las canchas y los precios los cambia el dueño del club.')).toBeVisible();
      await expect(staff.getByText('Solo el dueño del club puede cambiarlo.')).toBeVisible();
      await expect(
        staff.getByRole('button', { name: /^(Sumar encargado|Agregar cancha|Editar |Guardar ajustes)/ }),
      ).toHaveCount(0);
      await expect(staff.getByText(name, { exact: true })).toHaveCount(0); // la lista del equipo no está
      // Y la API se lo niega aunque lo pida directo.
      expect((await staff.request.get(`${API}/clubs/${club.id}/members`)).status()).toBe(403);

      // La dueña lo quita: en el próximo pedido ya está afuera.
      await page.getByRole('button', { name: `Quitar a ${name}` }).click();
      await sheet(page, `¿Quitar a ${name}?`)
        .getByRole('button', { name: `Quitar a ${name}` })
        .click();
      await expect(page.getByText(`${name} ya no puede entrar al panel`)).toBeVisible();

      expect((await staff.request.get(`${API}/auth/me`)).status()).toBe(401);
      await staff.goto(`/${club.id}/hoy`);
      await expect(staff).toHaveURL(/\/login/);
    } finally {
      await staffContext.close();
    }
  });
});
