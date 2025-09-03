/**
 * @fileoverview A flow for filtering and transforming Excel data using an LLM.
 *
 * This file defines a Genkit flow that takes raw data from an Excel file,
 * along with a user-specified query, and uses a language model to filter,
 * transform, and structure the data into a desired format.
 *
 * The main exported interface is:
 * - `filterExcelDataWithLlm`: The async function to call the flow.
 * - `FilterExcelDataInput`: The Zod schema for the flow's input.
 * - `FilterExcelDataOutput`: The Zod schema for the flow's output.
 */
'use server';

import { ai } from '@/ai/genkit';
import { z } from 'zod';

const FilterExcelDataInputSchema = z.object({
  rawData: z.string().describe('The raw stringified data from the Excel sheet.'),
  query: z.string().describe('The user query describing how to filter and structure the data.'),
});
export type FilterExcelDataInput = z.infer<typeof FilterExcelDataInputSchema>;

const FilterExcelDataOutputSchema = z.object({
  headers: z.array(z.string()).describe('The headers for the columns of the processed data.'),
  data: z.array(z.record(z.string(), z.any())).describe('The processed data, as an array of objects.'),
  maxNewColumns: z.number().describe('The maximum number of new columns created from splitting.'),
});
export type FilterExcelDataOutput = z.infer<typeof FilterExcelDataOutputSchema>;

export async function filterExcelDataWithLlm(input: FilterExcelDataInput): Promise<FilterExcelDataOutput> {
  return filterExcelDataFlow(input);
}

const prompt = ai.definePrompt({
  name: 'filterExcelDataPrompt',
  input: { schema: FilterExcelDataInputSchema },
  output: { schema: FilterExcelDataOutputSchema },
  prompt: `You are an expert data processor. Your task is to process the given raw data based on the user's query.
The user wants to split a column into multiple new columns.
You need to identify the column to split and the delimiter from the user's query.

CRITICAL INSTRUCTIONS:
1.  **Handle Empty Values**: If there are consecutive delimiters (e.g., 'value1,,value3'), treat the content between them as an empty string and create a separate column for it.
2.  **Handle Spaces**: Treat multiple spaces around a delimiter as a single delimiter. Do not treat spaces as delimiters themselves unless explicitly told to. Preserve leading/trailing spaces within the actual data values if they are not part of the delimiter sequence. For example, if splitting by ',', ' apple , banana ' should result in two columns: ' apple ' and ' banana '.
3.  **Automatic Delimiter**: If the query does not specify a delimiter, assume the delimiter is a newline character ('\\n').

Return the new headers (the original column name that was split should be replaced by the new split column names) and the processed data.

User Query: {{{query}}}

Raw Data:
{{{rawData}}}
`,
});

const filterExcelDataFlow = ai.defineFlow(
  {
    name: 'filterExcelDataFlow',
    inputSchema: FilterExcelDataInputSchema,
    outputSchema: FilterExcelDataOutputSchema,
  },
  async (input) => {
    const { output } = await prompt(input);
    return output!;
  }
);
