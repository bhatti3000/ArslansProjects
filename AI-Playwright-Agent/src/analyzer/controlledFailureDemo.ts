
import 'dotenv/config';
import { chromium, expect } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';

async function main(): Promise<void> {
  const testId = 'DEMO-001';
  const pageUrl = 'https://www.saucedemo.com/';
  const title = 'Controlled failure: verify an intentionally incorrect page title';

  const screenshotDirectory = 'artifacts/execution';
  const screenshotPath = `${screenshotDirectory}/${testId}-failure.png`;
  const reportPath = 'generated-tests/controlled-failure-report.json';

  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();

  const startTime = Date.now();

  let errorMessage = '';

  try {
    console.log('\nStarting controlled failure demonstration...');
    console.log(`Opening: ${pageUrl}`);

    await page.goto(pageUrl);

    console.log(`Actual page title: ${await page.title()}`);
    console.log('Checking an intentionally incorrect expected title...');

    // This assertion is deliberately incorrect to demonstrate failure analysis.
    await expect(page).toHaveTitle('Definitely Not Swag Labs', {
      timeout: 5000
    });

    throw new Error(
      'The controlled failure did not occur because the incorrect assertion passed.'
    );
  } catch (error: unknown) {
    if (
      error instanceof Error &&
      error.message.startsWith(
        'The controlled failure did not occur'
      )
    ) {
      throw error;
    }

    errorMessage =
      error instanceof Error ? error.message : String(error);

    console.log('\nExpected demonstration failure captured.');
  }

  try {
    await mkdir(screenshotDirectory, { recursive: true });
    await mkdir('generated-tests', { recursive: true });

    await page.screenshot({
      path: screenshotPath,
      fullPage: true
    });

    const durationMs = Date.now() - startTime;

    const report = {
      executionDate: new Date().toISOString(),
      pageUrl,
      totalPlanned: 1,
      totalReady: 1,
      passed: 0,
      failed: 1,
      skipped: 0,
      results: [
        {
          id: testId,
          title,
          status: 'failed',
          durationMs,
          error: errorMessage
        }
      ]
    };

    await writeFile(
      reportPath,
      JSON.stringify(report, null, 2),
      'utf-8'
    );

    console.log('\nControlled failure demonstration completed.');
    console.log(`Screenshot: ${screenshotPath}`);
    console.log(`Report: ${reportPath}`);
  } finally {
    await browser.close();
    console.log('Browser closed.');
  }
}

main().catch((error: unknown) => {
  console.error('\nControlled failure demonstration failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
