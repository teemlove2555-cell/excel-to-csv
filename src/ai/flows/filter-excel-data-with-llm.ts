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
  rawData: z.string().describe('The raw stringified data from the Excel sheet, typically in TSV (Tab-Separated Values) format.'),
  query: z.string().describe('The user query describing which column to split and how to structure the data.'),
});
export type FilterExcelDataInput = z.infer<typeof FilterExcelDataInputSchema>;

const FilterExcelDataOutputSchema = z.object({
  headers: z.array(z.string()).describe('The headers for the columns of the processed data.'),
  data: z.array(z.record(z.string(), z.any())).describe('The processed data, as an array of objects.'),
});
export type FilterExcelDataOutput = z.infer<typeof FilterExcelDataOutputSchema>;

export async function filterExcelDataWithLlm(input: FilterExcelDataInput): Promise<FilterExcelDataOutput> {
  return filterExcelDataFlow(input);
}

const prompt = ai.definePrompt({
  name: 'filterExcelDataPrompt',
  input: { schema: FilterExcelDataInputSchema },
  output: { schema: FilterExcelDataOutputSchema },
  prompt: `You are an expert data processor. Your task is to process the provided data, identify a specific column to split, and restructure the data accordingly.

CRITICAL INSTRUCTIONS: You must follow these rules exactly.
1.  **Identify Target Column**: The user query will specify which column needs to be split. The raw data is provided as a single string, representing rows of data. The first line of the raw data contains the headers.
2.  **Analyze Delimiters**: The target column's content uses a combination of spaces and tabs as delimiters. Any sequence of one or more whitespace characters (spaces or tabs) must be treated as a SINGLE delimiter. For example, 'A  B', 'A\\t\\tB', and 'A \\tB' should all result in two separate pieces of data: ["A", "B"].
3.  **Generate New Headers**: The very first part of the target column's content (from the first data row) must be used to generate new column headers. Split the string in that first part by any whitespace sequence. For example, if the content is "รหัส รายละเอียด หน่วยนับ", the new headers MUST be ["รหัส", "รายละเอียด", "หน่วยนับ"].
4.  **Process and Split Data Rows**: For every subsequent data row, you must split the content of the target column by any whitespace sequence in the same way.
5.  **Reconstruct Data**: Create a new set of data. This new data should include all the original columns EXCEPT the target column that was split. In place of the split column, insert the newly generated columns from the split operation.
6.  **Handle Empty Fields and Maintain Column Count**: Each new column generated from the split must be an object where keys are the new headers. If a row has fewer parts after splitting than there are new headers, you MUST pad the remaining columns with empty strings (''). If a row has more parts after splitting, you must truncate the extra parts.
7.  **Final Headers**: The final 'headers' output must be the list of original headers (minus the split column) with the new headers inserted at the position of the original split column.
8.  **Final Data**: The final 'data' output must be an array of objects, where each object represents a row with all original (non-split) data and the new data from the split columns.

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
