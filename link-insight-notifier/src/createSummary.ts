import { generateArticleSummary } from './geminiSummaryClient.ts';

export default async (textContent: string): Promise<string> => {
  return await generateArticleSummary(textContent);
};
