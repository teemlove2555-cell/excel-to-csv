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
The user wants to split a single string of text, where words are separated by one or more spaces, into multiple distinct columns.

CRITICAL INSTRUCTIONS:
1.  **Split by Space**: Each row of the input data contains a single string. You must parse this string and split it into multiple values using one or more spaces as the delimiter. Each resulting word or value becomes a separate column.
2.  **Generate Headers from First Row**: The very first row of the raw data is the source for the headers. You must split this first row's string by spaces to create the headers for the new columns. For example, if the first row is "รหัส รายละเอียด หน่วยนับ", the output headers must be ["รหัส", "รายละเอียด", "หน่วยนับ"].
3.  **Process Data Rows**: For all subsequent rows, you must split the string in the same way (by spaces) and map the resulting values to the headers you generated. Ensure each output data row is an object where keys are the headers and values are the corresponding split parts of the string.
4.  **Handle Varying Spaces**: Treat multiple consecutive spaces as a single delimiter. For example, 'value1  value2' should be split into 'value1' and 'value2'.
5.  **Maintain Column Count**: Every row in the final output data array must have the same number of columns as defined by the headers. If a row has fewer parts after splitting than there are headers, you must pad the remaining columns with empty strings ('').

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
