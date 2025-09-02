'use server';

/**
 * @fileOverview This file defines a Genkit flow to filter Excel data based on user-selected headers using an LLM.
 *
 * - filterExcelData: A function that takes Excel data and selected headers, then returns a filtered dataset preview.
 * - FilterExcelDataInput: The input type for the filterExcelData function, including the Excel data and selected headers.
 * - FilterExcelDataOutput: The return type for the filterExcelData function, representing the filtered dataset preview.
 */

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

const FilterExcelDataInputSchema = z.object({
  excelData: z.string().describe('The Excel data as a JSON string.'),
  selectedHeaders: z.array(z.string()).describe('The headers selected by the user.'),
});
export type FilterExcelDataInput = z.infer<typeof FilterExcelDataInputSchema>;

const FilterExcelDataOutputSchema = z.object({
  filteredDataPreview: z.string().describe('A preview of the filtered data in a table format.'),
});
export type FilterExcelDataOutput = z.infer<typeof FilterExcelDataOutputSchema>;

export async function filterExcelData(input: FilterExcelDataInput): Promise<FilterExcelDataOutput> {
  return filterExcelDataFlow(input);
}

const prompt = ai.definePrompt({
  name: 'filterExcelDataPrompt',
  input: {schema: FilterExcelDataInputSchema},
  output: {schema: FilterExcelDataOutputSchema},
  prompt: `You are an expert data filterer. You will receive Excel data as a JSON string, and a list of headers selected by the user.
Your task is to filter the data based on the selected headers and return a preview of the filtered data in a table format that can be displayed on a webpage.

Excel Data: {{{excelData}}}
Selected Headers: {{#each selectedHeaders}}{{{this}}}{{#unless @last}}, {{/unless}}{{/each}}

Ensure that the filtered data preview is well-formatted and easy to read.
`,
});

const filterExcelDataFlow = ai.defineFlow(
  {
    name: 'filterExcelDataFlow',
    inputSchema: FilterExcelDataInputSchema,
    outputSchema: FilterExcelDataOutputSchema,
  },
  async input => {
    const {output} = await prompt(input);
    return output!;
  }
);
