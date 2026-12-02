import { generatePdfSummary } from './geminiSummaryClient.ts';

export default async (pdfPath: string): Promise<string> => {
  return await generatePdfSummary(pdfPath);
};
