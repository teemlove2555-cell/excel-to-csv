/**
 * @fileOverview An AI agent for extracting structured customer and order information from unstructured text based on a specific columnar format.
 *
 * - extractCustomerInfo - The primary function to process the text block.
 * - CustomerInfoInput - The input type for the extraction function (a single text string).
 * - CustomerInfoOutput - The structured output type containing customer and order details mapped to specific columns.
 */
'use server';

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const CustomerInfoInputSchema = z.string().describe('A block of text containing customer and order information.');
export type CustomerInfoInput = z.infer<typeof CustomerInfoInputSchema>;

// New schema based on user's column requirements (A, B, C, D, F, G)
export const CustomerInfoOutputSchema = z.object({
  orderId: z.string().optional().describe('Column A: The order identifier, typically at the start of the text (e.g., "3/1").'),
  name: z.string().optional().describe('Column B: The full name of the customer.'),
  address: z.string().optional().describe('Column C: The full shipping address, combined into a single line.'),
  phone: z.string().optional().describe('Column D: The 10-digit contact phone number. Extract only the numbers.'),
  socialMedia: z.string().optional().describe('Column F: The social media handle or name, if provided (e.g., "FB: นิทยา สมอนา").'),
  orderDetails: z.string().optional().describe('Column G: All remaining details including items, freebies, payment method, and total price, combined into a single multi-line string.'),
});
export type CustomerInfoOutput = z.infer<typeof CustomerInfoOutputSchema>;


export async function extractCustomerInfo(input: CustomerInfoInput): Promise<CustomerInfoOutput> {
  return extractCustomerInfoFlow(input);
}

const prompt = ai.definePrompt({
  name: 'extractCustomerInfoPrompt',
  input: {schema: CustomerInfoInputSchema},
  output: {schema: CustomerInfoOutputSchema},
  prompt: `You are an expert data entry specialist. Your task is to meticulously extract information from the provided Thai text block and structure it into a specific format based on designated columns.

CRITICAL INSTRUCTIONS:
1.  **Analyze the entire text block** to identify each distinct piece of information.
2.  **orderId (Column A):** Extract the unique order identifier, which is usually the very first line of the text (e.g., "3/1").
3.  **name (Column B):** Extract the customer's full name.
4.  **address (Column C):** Extract the entire shipping address and combine it into a single line.
5.  **phone (Column D):** Extract the 10-digit phone number. Do not include any text like "โทร.".
6.  **socialMedia (Column F):** Extract the social media handle (e.g., "FB: นิทยา สมอนา").
7.  **orderDetails (Column G):** This is the most important. Combine EVERYTHING ELSE into this single field. This includes all ordered items, special characters (like ✔️, 🎉, Set2️⃣), bonus/free items ("แถม"), payment method, and total price. Preserve the line breaks from the original text for this field.

Text to process:
{{{input}}}
`,
});

const extractCustomerInfoFlow = ai.defineFlow(
  {
    name: 'extractCustomerInfoFlow',
    inputSchema: CustomerInfoInputSchema,
    outputSchema: CustomerInfoOutputSchema,
  },
  async (input) => {
    const {output} = await prompt(input);
    if (!output) {
      throw new Error('Failed to extract customer information. The AI model did not return a valid output.');
    }
    // Ensure phone is just numbers
    if (output.phone) {
        output.phone = output.phone.replace(/\D/g, '');
    }
    return output;
  }
);
