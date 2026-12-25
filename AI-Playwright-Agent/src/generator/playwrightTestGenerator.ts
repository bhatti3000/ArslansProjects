
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import type { GeneratedTestCase } from './testCaseGenerator.js';

async function main(): Promise<void> {
  const inputPath = 'generated-tests/test-cases.json';
  const outputPath = 'tests/sauceDemo.generated.spec.ts';

  // Read AI-generated test cases
  const rawData = await readFile(inputPath, 'utf-8');
  const testCases = JSON.parse(rawData) as GeneratedTestCase[];

  // Select the four test cases we can currently automate
  const selectedCases = testCases.filter((testCase) =>
    ['TC-001', 'TC-002', 'TC-003', 'TC-006'].includes(testCase.id)
  );

  if (selectedCases.length === 0) {
    throw new Error('No matching test cases found in test-cases.json.');
  }

  const tests = selectedCases.map((testCase) => {
    switch (testCase.id) {
      case 'TC-001':
        return `
  test('${testCase.title}', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    await expect(page).toHaveTitle('Swag Labs');
    await expect(page.getByPlaceholder('Username')).toBeEnabled();
    await expect(page.getByPlaceholder('Password')).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Login' })).toBeEnabled();
  });`;

      case 'TC-002':
        return `
  test('${testCase.title}', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const username = page.locator('#user-name');
    await expect(username).toHaveAttribute('type', 'text');
    await expect(username).toHaveAttribute('placeholder', 'Username');
    await expect(username).toHaveAccessibleName('Username');
  });`;

      case 'TC-003':
        return `
  test('${testCase.title}', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const password = page.locator('#password');
    await expect(password).toHaveAttribute('type', 'password');
    await expect(password).toHaveAttribute('placeholder', 'Password');
    await expect(password).toHaveAccessibleName('Password');
  });`;

      case 'TC-006':
        return `
  test('${testCase.title}', async ({ page }) => {
    await page.goto('https://www.saucedemo.com/');
    const login = page.locator('#login-button');
    await expect(login).toHaveAttribute('type', 'submit');
    await expect(login).toHaveAccessibleName('Login');
    await expect(login).toBeEnabled();
  });`;

      default:
        return '';
    }
  }).join('\n');

  const source = [
    "import { test, expect } from '@playwright/test';",
    '',
    "test.describe('AI Generated SauceDemo Tests', () => {",
    tests,
    '});',
    ''
  ].join('\n');

  await mkdir('tests', { recursive: true });
  await writeFile(outputPath, source, 'utf-8');

  console.log(`Generated ${selectedCases.length} Playwright tests.`);
  console.log(`Saved to: ${outputPath}`);
}

main().catch((error: unknown) => {
  console.error('Test generation failed:', error);
  process.exitCode = 1;
});
