import { expect, test } from '@playwright/test';

// El panel sigue el tema del sistema, también si cambia con la pantalla abierta.
test('el panel toma el modo claro u oscuro del sistema', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/login');
  const body = page.locator('body');
  await expect(body).toHaveCSS('background-color', 'rgb(14, 23, 18)');

  await page.emulateMedia({ colorScheme: 'light' });
  await expect(body).toHaveCSS('background-color', 'rgb(245, 246, 240)');
});
