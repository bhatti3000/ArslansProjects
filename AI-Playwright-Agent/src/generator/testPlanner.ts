
import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { aiClient } from '../agent/aiClient.js';
import type { PageInspection } from '../browser/pageInspector.js';
import type { GeneratedTestCase } from './testCaseGenerator.js';

type AutomationStatus =
  | 'ready'
  | 'needs_test_data'
  | 'manual_review';

interface PlannedTest {
  id: string;
  title: string;
  objective: string;
  priority: 'high' | 'medium' | 'low';
  automationStatus: AutomationStatus;
  reason: string;
  executionOrder: number;
}

interface TestPlan {
  pageUrl: string;
  pageTitle: string;
  totalAvailableTests: number;
  selectedTests: PlannedTest[];
}

async function main(): Promise<void> {
  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error('OPENAI_MODEL is missing from .env.');
  }

  console.log('\nStarting AI Test Planner v2...');

  const inspectionRaw = await readFile(
    'generated-tests/page-inspection.json',
    'utf-8'
  );

  const inspection = JSON.parse(inspectionRaw) as PageInspection;

  const testCasesRaw = await readFile(
    'generated-tests/test-cases.json',
    'utf-8'
  );

  const testCases = JSON.parse(testCasesRaw) as GeneratedTestCase[];

  if (!Array.isArray(testCases) || testCases.length === 0) {
    throw new Error('No generated test cases were found.');
  }

  // Validate the source test cases before sending them to AI.
  const sourceIds = new Set<string>();

  for (const testCase of testCases) {
    if (
      !testCase.id ||
      !testCase.title ||
      !testCase.objective ||
      !Array.isArray(testCase.steps)
    ) {
      throw new Error('A source test case contains missing or invalid fields.');
    }

    if (sourceIds.has(testCase.id)) {
      throw new Error(`Duplicate source test ID: ${testCase.id}`);
    }

    sourceIds.add(testCase.id);
  }

  console.log(`Page: ${inspection.title}`);
  console.log(`Available scenarios: ${testCases.length}`);
  console.log('\nAsking OpenAI to prepare a validated test plan...');

  const response = await aiClient.responses.create({
    model,
    instructions: `
You are a senior QA test planning engineer.

Select and prioritise test scenarios using the supplied page inspection
and generated test cases.

IMPORTANT IDENTITY RULES:
- Only select IDs that exist in the supplied test cases.
- Copy the exact title for each selected ID.
- Copy the exact objective for each selected ID.
- Never associate one test ID with another test's title or objective.
- Do not rewrite, summarise or paraphrase titles or objectives.
- Never invent test cases.
- Never select the same ID twice.

PLANNING RULES:
- Use the actual inspection as evidence.
- Prioritise important functionality and useful coverage.
- Use only these priorities: high, medium, low.
- Use only these statuses:
  ready, needs_test_data, manual_review.
- A test requiring external credentials or data must not be marked ready.
- Use manual_review when expected behaviour or requirements are unknown.
- Do not assume application behaviour that has not been verified.
- Give each selected test a unique positive executionOrder starting at 1.
- Select relevant scenarios, not necessarily every available scenario.

Return only valid JSON, without Markdown or code fences.

Required structure:
{
  "selectedTests": [
    {
      "id": "TC-001",
      "title": "Exact original title",
      "objective": "Exact original objective",
      "priority": "high",
      "automationStatus": "ready",
      "reason": "Evidence-based explanation",
      "executionOrder": 1
    }
  ]
}
`,
    input: JSON.stringify({
      pageInspection: inspection,
      availableTestCases: testCases
    })
  });

  const output = response.output_text;

  if (!output) {
    throw new Error('OpenAI returned an empty test plan.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(output);
  } catch {
    throw new Error(`OpenAI returned invalid JSON:\n${output}`);
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('selectedTests' in parsed) ||
    !Array.isArray(parsed.selectedTests)
  ) {
    throw new Error('The AI response does not contain selectedTests.');
  }

  if (parsed.selectedTests.length === 0) {
    throw new Error('The AI did not select any test cases.');
  }

  const sourceById = new Map(
    testCases.map(testCase => [testCase.id, testCase])
  );

  const selectedIds = new Set<string>();
  const executionOrders = new Set<number>();
  const selectedTests: PlannedTest[] = [];

  for (const item of parsed.selectedTests) {
    if (typeof item !== 'object' || item === null) {
      throw new Error('Invalid test entry in the AI plan.');
    }

    const candidate = item as Record<string, unknown>;

    const {
      id,
      title,
      objective,
      priority,
      automationStatus,
      reason,
      executionOrder
    } = candidate;

    if (typeof id !== 'string' || !sourceById.has(id)) {
      throw new Error(`AI selected an unknown test ID: ${String(id)}`);
    }

    if (selectedIds.has(id)) {
      throw new Error(`Duplicate test selected: ${id}`);
    }

    const original = sourceById.get(id)!;

    // Exact identity checks: no paraphrasing or mismatched descriptions.
    if (title !== original.title) {
      throw new Error(
        `Title mismatch for ${id}.\n` +
        `Expected: ${original.title}\n` +
        `Received: ${String(title)}`
      );
    }

    if (objective !== original.objective) {
      throw new Error(
        `Objective mismatch for ${id}.\n` +
        `Expected: ${original.objective}\n` +
        `Received: ${String(objective)}`
      );
    }

    if (!['high', 'medium', 'low'].includes(String(priority))) {
      throw new Error(`Invalid priority for ${id}.`);
    }

    if (
      !['ready', 'needs_test_data', 'manual_review']
        .includes(String(automationStatus))
    ) {
      throw new Error(`Invalid automation status for ${id}.`);
    }

    if (
      typeof reason !== 'string' ||
      reason.trim().length === 0
    ) {
      throw new Error(`Missing planning reason for ${id}.`);
    }

    if (
      typeof executionOrder !== 'number' ||
      !Number.isInteger(executionOrder) ||
      executionOrder < 1
    ) {
      throw new Error(`Invalid execution order for ${id}.`);
    }

    if (executionOrders.has(executionOrder)) {
      throw new Error(`Duplicate execution order: ${executionOrder}`);
    }

    if (
      original.requiresTestData &&
      automationStatus === 'ready'
    ) {
      throw new Error(
        `${id} requires test data and cannot be marked ready.`
      );
    }

    selectedIds.add(id);
    executionOrders.add(executionOrder);

    selectedTests.push({
      id,
      title: original.title,
      objective: original.objective,
      priority: priority as PlannedTest['priority'],
      automationStatus: automationStatus as AutomationStatus,
      reason,
      executionOrder
    });
  }

  selectedTests.sort(
    (a, b) => a.executionOrder - b.executionOrder
  );

  const plan: TestPlan = {
    pageUrl: inspection.url,
    pageTitle: inspection.title,
    totalAvailableTests: testCases.length,
    selectedTests
  };

  await mkdir('generated-tests', { recursive: true });

  await writeFile(
    'generated-tests/test-plan.json',
    JSON.stringify(plan, null, 2),
    'utf-8'
  );

  console.log('\nAI Test Planner v2 completed successfully.');
  console.log(`Available scenarios: ${testCases.length}`);
  console.log(`Selected scenarios: ${selectedTests.length}`);
  console.log('\nAutomation status summary:');

  console.log(
    `Ready: ${selectedTests.filter(t => t.automationStatus === 'ready').length}`
  );

  console.log(
    `Needs test data: ${selectedTests.filter(t => t.automationStatus === 'needs_test_data').length}`
  );

  console.log(
    `Manual review: ${selectedTests.filter(t => t.automationStatus === 'manual_review').length}`
  );

  console.log('\nValidated test plan:');
  console.log(JSON.stringify(plan, null, 2));
  console.log('\nSaved to generated-tests/test-plan.json');
}

main().catch((error: unknown) => {
  console.error('\nAI Test Planner v2 failed validation:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});
