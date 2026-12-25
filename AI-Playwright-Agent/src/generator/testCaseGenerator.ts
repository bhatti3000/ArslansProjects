
import { aiClient } from '../agent/aiClient.js';
import type { PageInspection } from '../browser/pageInspector.js';

export interface GeneratedTestCase {
  id: string;
  title: string;
  objective: string;
  priority: 'high' | 'medium' | 'low';
  steps: string[];
  expectedResult: string;
  evidenceBasis: string;
  requiresTestData: boolean;
}

export async function generateTestCases(
  inspection: PageInspection
): Promise<GeneratedTestCase[]> {
  const model = process.env.OPENAI_MODEL;

  if (!model) {
    throw new Error('OPENAI_MODEL is missing from the .env file.');
  }

  const response = await aiClient.responses.create({
    model,
    instructions: `
You are an experienced software test engineer.

Analyse the supplied browser page inspection and generate useful
manual test cases for the page.

Rules:
- Use only information supported by the inspection.
- Do not invent buttons, fields, links, messages or page behaviour.
- Do not invent login credentials or test data.
- You may propose actions involving controls that were actually detected.
- If an expected result cannot be established from the inspection,
  clearly say that it must be confirmed during test execution.
- Avoid duplicate test cases.
- Return only valid JSON, without Markdown or code fences.
- Return an object with a "testCases" array.
- Each test case must contain:
  id, title, objective, priority, steps, expectedResult,
  evidenceBasis, requiresTestData.
- Priority must be high, medium or low.
- requiresTestData must be a boolean.
`,
    input: JSON.stringify(inspection)
  });

  const output = response.output_text;

  if (!output) {
    throw new Error('The AI returned an empty response.');
  }

  let parsed: unknown;

  try {
    parsed = JSON.parse(output);
  } catch {
    throw new Error(`The AI response was not valid JSON:\n${output}`);
  }

  if (
    typeof parsed !== 'object' ||
    parsed === null ||
    !('testCases' in parsed) ||
    !Array.isArray(parsed.testCases)
  ) {
    throw new Error('The AI response does not contain a valid testCases array.');
  }

  return parsed.testCases as GeneratedTestCase[];
}
