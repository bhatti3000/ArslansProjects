import 'dotenv/config';
import { readFile, writeFile, mkdir } from 'node:fs/promises';

import type {
  InteractionDiscoveryResult
} from './browser/interactionDiscovery.js';

import {
  createAIInteractionPlan
} from './generator/interactionPlanner.js';

async function main(): Promise<void> {
  console.log('\nStarting AI Interaction Planner...');

  const discoveryPath =
    'generated-tests/interaction-discovery.json';

  const discoveryContent = await readFile(
    discoveryPath,
    'utf-8'
  );

  const discovery =
    JSON.parse(discoveryContent) as InteractionDiscoveryResult;

  console.log(`Website: ${discovery.url}`);
  console.log(`Page title: ${discovery.title}`);
  console.log(`Discovered elements: ${discovery.totalElements}`);

  const plan = await createAIInteractionPlan(discovery);

  await mkdir('generated-tests', { recursive: true });

  const outputPath =
    'generated-tests/ai-interaction-plan.json';

  await writeFile(
    outputPath,
    JSON.stringify(plan, null, 2),
    'utf-8'
  );

  console.log('\nAI Interaction Planner completed.');
  console.log(`Planned interactions: ${plan.interactions.length}`);
  console.log(`Rejected high-risk elements: ${plan.rejectedElements.length}`);

  for (const interaction of plan.interactions) {
    console.log(`\n${interaction.accessibleName}`);
    console.log(`Objective: ${interaction.testObjective}`);
    console.log(
      `Actions: ${interaction.actions.map(action => action.action).join(', ')}`
    );
    console.log(`Priority: ${interaction.priority}`);
  }

  for (const rejected of plan.rejectedElements) {
    console.log(
      `\nExcluded: ${rejected.accessibleName} (${rejected.elementSelector})`
    );
    console.log(`Reason: ${rejected.reason}`);
  }

  console.log(`\nPlan saved to ${outputPath}`);
}

main().catch((error: unknown) => {
  console.error('\nAI Interaction Planner failed:');

  if (error instanceof Error) {
    console.error(error.message);
  } else {
    console.error(error);
  }

  process.exitCode = 1;
});