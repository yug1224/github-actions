import { generateYouTubeSummary } from './geminiSummaryClient.ts';

export default async (url: string): Promise<string> => {
  return await generateYouTubeSummary(url);
};
