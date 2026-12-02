/* eslint-disable no-console */
import { streamText } from "ai";
import "dotenv/config";

export async function POST(req: Request) {
  const prompt = `
A company has 150 employees. They want to organize them into teams where:
- Each team has between 8-12 people
- No team should have exactly 10 people
- Teams should be as equal in size as possible
How should they organize the teams?
`;

  const INPUT_PRICE = 0.1;
  const OUTPUT_PRICE = 0.01;

  const { messages } = await req.json();

  const result = streamText({
    messages,
    model: "openai/gpt-5-mini",
    onEnd: ({ usage }) => {
      const cost =
        (usage.inputTokens / 1_000_000) * INPUT_PRICE +
        (usage.outputTokens / 1_000_000) * OUTPUT_PRICE;
      console.log({ ...usage, cost: cost.toFixed(5) });
    },
    prompt,
  });

  return result.toUIMessageStreamResponse();
}

// calculateTokenCount().catch(console.error);
