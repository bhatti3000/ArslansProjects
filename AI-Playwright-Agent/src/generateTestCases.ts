
import 'dotenv/config';
import { mkdir, writeFile } from 'node:fs/promises';
import { BrowserManager } from './browser/browserManager.js';
import { generateTestCases } from './generator/testCaseGenerator.js';

async function main(): Promise<void> {
  const browser = new BrowserManager();

  try {
    console.log('\nStarting AI test case generation...');

    await browser.launch();

    await browser.navigate(
      process.env.BASE_URL ?? 'https://www.saucedemo.com/'
    );

    console.log('Inspecting the website...');

    const inspection = await browser.inspectInteractiveElements();

    console.log(`Detected ${inspection.totalElements} interactive elements.`);

    console.log('\nSending page inspection to OpenAI...');

    const testCases = await generateTestCases(inspection);

    await mkdir('generated-tests', { recursive: true });

    // Save the original page inspection
    await writeFile(
      'generated-tests/page-inspection.json',
      JSON.stringify(inspection, null, 2),
      'utf-8'
    );

    // Save AI-generated test cases
    await writeFile(
      'generated-tests/test-cases.json',
      JSON.stringify(testCases, null, 2),
      'utf-8'
    );

    console.log(`\nGenerated ${testCases.length} test cases.`);
    console.log('Saved page inspection and test cases.');

  } finally {
    await browser.close();
  }
}

main().catch((error: unknown) => {
  console.error('\nTest case generation failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
