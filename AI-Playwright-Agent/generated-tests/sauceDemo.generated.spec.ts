import { test, expect } from '@playwright/test';

test.describe('AI Generated SauceDemo Tests', () => {

  test('Verify login page availability and controls', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    await expect(page).toHaveTitle('Swag Labs');
    await expect(page.getByPlaceholder('Username')).toBeEnabled();
    await expect(page.getByPlaceholder('Password')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Login' })).toBeEnabled();
  });

  test('Verify Username field attributes and placeholder', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const username = page.locator('#user-name');
    await expect(username).toHaveAttribute('type', 'text');
    await expect(username).toHaveAttribute('placeholder', 'Username');
    await expect(username).toHaveAccessibleName('Username');
  });

  test('Verify Password field attributes and placeholder', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const password = page.locator('#password');
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveAttribute('placeholder', 'Password');
    await expect(password).toHaveAccessibleName('Password');
  });

  test('Verify Login button attributes', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const login = page.locator('#login-button');
    await expect(login).toHaveAttribute('type', 'submit');
    await expect(login).toHaveAccessibleName('Login');
    await expect(login).toBeEnabled();
  });
});
