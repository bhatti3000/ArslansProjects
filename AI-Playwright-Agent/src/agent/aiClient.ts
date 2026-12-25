
import OpenAI from 'openai';
import 'dotenv/config';

const apiKey = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_MODEL;

if (!apiKey) {
  throw new Error('OPENAI_API_KEY is missing from your .env file.');
}

if (!model) {
  throw new Error('OPENAI_MODEL is missing from your .env file.');
}

export const aiClient = new OpenAI({
  apiKey
});

export async function testAIConnection(): Promise<void> {
  const response = await aiClient.responses.create({
    model,
    input: 'Reply with exactly: AI connection successful.'
  });

  console.log('OpenAI API response:');
  console.log(response.output_text);
}
