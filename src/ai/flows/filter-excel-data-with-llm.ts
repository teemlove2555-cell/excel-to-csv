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
The user wants to split a single column of text into multiple new columns. The delimiter for splitting the text is one or more spaces.

CRITICAL INSTRUCTIONS:
1.  **Split by Space**: Each row of the input data contains a string in a single column. You must split this string into multiple values using one or more spaces as the delimiter. Each resulting value will be a separate column.
2.  **Handle Empty Values**: If there are multiple spaces between non-space characters, this should still be treated as a single delimiter. However, if the original data intended for there to be an empty column, it would be represented by a placeholder like "null" or an empty quoted string. Treat consecutive delimiters (e.g., 'value1,,value3' in a CSV context) as creating an empty string column. For space-delimited text, a sequence like 'value1  value3' should be treated as two columns, 'value1' and 'value3'.
3.  **Generate Headers**: The first row of the raw data should be used to create the headers for the new columns. For example, if the first row is "รหัส รายละเอียด หน่วยนับ", the headers should be "รหัส", "รายละเอียด", "หน่วยนับ".
4.  **Process Data**: For all subsequent rows, split the text into the corresponding columns. Ensure that each row in the output has the same number of columns, padding with empty strings if necessary.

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
