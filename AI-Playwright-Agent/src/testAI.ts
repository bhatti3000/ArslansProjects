
import { testAIConnection } from './agent/aiClient.js';

async function main(): Promise<void> {
  try {
    await testAIConnection();
  } catch (error) {
    console.error('\nOpenAI connection failed:');

    if (error instanceof Error) {
      console.error(error.message);
    } else {
      console.error(error);
    }

    process.exitCode = 1;
  }
}

main();
