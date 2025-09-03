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
  prompt: `You are a data processing expert. Your task is to process raw data by splitting a single string in each row into multiple columns. The strings are delimited by whitespace, which can be a mix of spaces and tabs.

CRITICAL INSTRUCTIONS: You must follow these rules exactly.
1.  **Analyze Delimiters**: The input data uses a combination of spaces and tabs as delimiters. Any sequence of one or more whitespace characters (spaces, tabs, newlines) should be treated as a SINGLE delimiter.
2.  **Generate Headers from First Row**: The very first row of the raw data MUST be used to generate the column headers. Split the string in the first row by any whitespace sequence. For example, if the first row is "รหัส รายละเอียด หน่วยนับ", the output headers MUST be ["รหัส", "รายละเอียด", "หน่วยนับ"].
3.  **Process Data Rows**: For every subsequent row, you must split the string by any whitespace sequence in the same way. The resulting values must be mapped to the headers generated from the first row. Each output data row must be an object where keys are the headers and values are the corresponding split parts of the string.
4.  **Handle Empty Fields**: If a row's string results in empty fields between delimiters (e.g., from multiple consecutive tab characters which might be interpreted as empty fields in some contexts), you must still preserve the column structure. However, the primary rule is to split by any sequence of whitespace. For example 'A  B' is two columns. 'A		B' is also two columns.
5.  **Maintain Column Count**: Every row in the final output data array must have the same number of columns as defined by the headers. If a row has fewer parts after splitting than there are headers, you must pad the remaining columns with empty strings (''). If it has more parts, truncate the extra parts. The number of headers from the first row dictates the final column count.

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
