/**
 * @fileOverview An AI agent for extracting structured customer and order information from unstructured text.
 *
 * - extractCustomerInfo - The primary function to process the text block.
 * - CustomerInfoInput - The input type for the extraction function (a single text string).
 * - CustomerInfoOutput - The structured output type containing customer and order details.
 */
'use server';

import {ai} from '@/ai/genkit';
import {z} from 'genkit';

export const CustomerInfoInputSchema = z.string().describe('A block of text containing customer and order information.');
export type CustomerInfoInput = z.infer<typeof CustomerInfoInputSchema>;

export const CustomerInfoOutputSchema = z.object({
  customer: z.object({
    name: z.string().optional().describe('The full name of the customer.'),
    address: z.string().optional().describe('The full shipping address.'),
    phone: z.string().optional().describe('The contact phone number.'),
    socialMedia: z.string().optional().describe('The social media handle or name, if provided (e.g., Facebook, Line, etc.).'),
  }).describe('Contact information for the customer.'),
  order: z.object({
    items: z.array(z.string()).describe('A list of all items in the order, including any free or bonus items.'),
    paymentMethod: z.string().optional().describe('The payment method (e.g., "เก็บเงินปลายทาง", "โอนเงิน").'),
    totalPrice: z.string().optional().describe('The total price of the order, including currency and units.'),
  }).describe('Details about the order.'),
});
export type CustomerInfoOutput = z.infer<typeof CustomerInfoOutputSchema>;


export async function extractCustomerInfo(input: CustomerInfoInput): Promise<CustomerInfoOutput> {
  return extractCustomerInfoFlow(input);
}


const prompt = ai.definePrompt({
  name: 'extractCustomerInfoPrompt',
  input: {schema: CustomerInfoInputSchema},
  output: {schema: CustomerInfoOutputSchema},
  prompt: `You are an expert data entry specialist. Your task is to meticulously extract customer and order information from the provided text block.
The text is in Thai. Identify and extract the following details: name, address, phone number, social media (if any), ordered items, payment method, and total price.

CRITICAL INSTRUCTIONS:
1.  Analyze the entire text block to identify each piece of information.
2.  Extract the data and populate the corresponding fields in the JSON output.
3.  If a piece of information is not present in the text, leave the corresponding field empty or as null.
4.  **Full Name:** Combine all parts of the customer's name (first name, last name, title) into the single 'name' field.
5.  **Full Address:** Combine all lines and parts of the address into a single string for the 'address' field.
6.  **Phone Number:** Extract only the 10-digit phone number.
7.  **Social Media:** Extract the social media handle (e.g., "FB: นิทยา สมอนา").
8.  **All Items:** For order items, list each distinct item, including any "แถม" (bonus/free) items, as a separate string in the 'items' array.
9.  The total price should be extracted as a string, exactly as it appears in the text.
10. The payment method should be extracted as a string.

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
    return output;
  }
);
