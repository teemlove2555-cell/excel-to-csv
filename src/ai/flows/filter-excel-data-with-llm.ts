/**
 * @fileoverview Utility for processing Excel data.
 * This file defines a server-side function to read and process an Excel file buffer.
 * It splits a single column into multiple new columns based on newline characters.
 *
 * The main exported interface is:
 * - `processExcelData`: The async function to call for processing.
 */
'use server';

import * as xlsx from 'xlsx';
import { z } from 'zod';

// Define the input schema for the function
const ProcessExcelDataInputSchema = z.object({
  fileBuffer: z.any().describe('The buffer of the uploaded Excel file.'),
  columnToSplit: z.string().describe('The name of the column to be split.'),
});
export type ProcessExcelDataInput = z.infer<typeof ProcessExcelDataInputSchema>;

// Define the successful output schema
const ProcessExcelDataOutputSchema = z.object({
  success: z.literal(true),
  headers: z.array(z.string()).describe('The headers for the columns of the processed data.'),
  data: z.array(z.record(z.string(), z.any())).describe('The processed data, as an array of objects.'),
});

// Define the error output schema
const ProcessExcelDataErrorSchema = z.object({
  success: z.literal(false),
  error: z.string().describe('The error message.'),
});

// Define a union for the return type
const ProcessExcelDataResultSchema = z.union([
  ProcessExcelDataOutputSchema,
  ProcessExcelDataErrorSchema,
]);

export type ProcessExcelDataResult = z.infer<typeof ProcessExcelDataResultSchema>;


/**
 * Processes an Excel file buffer to split a column into multiple new columns based on newlines.
 * @param input The input object containing the file buffer and the column to split.
 * @returns An object containing the new headers and data, or an error message.
 */
export async function processExcelData(
  input: ProcessExcelDataInput
): Promise<ProcessExcelDataResult> {
  try {
    const { fileBuffer, columnToSplit } = ProcessExcelDataInputSchema.parse(input);

    if (!columnToSplit) {
      return { success: false, error: "กรุณาเลือกคอลัมน์ที่ต้องการแยก" };
    }

    const workbook = xlsx.read(fileBuffer, { type: 'buffer' });
    const firstSheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[firstSheetName];

    // Convert sheet to JSON array of objects
    const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

    if (jsonData.length === 0) {
      return { success: false, error: "ไฟล์ Excel ว่างเปล่า" };
    }

    const originalHeaders = Object.keys(jsonData[0]);
    if (!originalHeaders.includes(columnToSplit)) {
      return { success: false, error: `ไม่พบคอลัมน์ '${columnToSplit}' ในไฟล์ Excel.` };
    }

    let maxSplitLength = 0;
    const processedData = jsonData.map(row => {
      const cellValue = String(row[columnToSplit] || '');
      const splitValues = cellValue.split(/\r?\n/).filter(line => line.trim() !== '');
      
      if (splitValues.length > maxSplitLength) {
        maxSplitLength = splitValues.length;
      }
      
      const newRow: Record<string, any> = { ...row };
      delete newRow[columnToSplit]; // Remove original split column
      
      splitValues.forEach((value, index) => {
        newRow[`คอลัมน์ ${index + 1}`] = value;
      });

      return newRow;
    });

    // Create new headers
    const newHeaders = originalHeaders.filter(h => h !== columnToSplit);
    for (let i = 0; i < maxSplitLength; i++) {
        newHeaders.push(`คอลัมน์ ${i + 1}`);
    }
    
    // Final data normalization to ensure all rows have all new headers
    const finalData = processedData.map(row => {
        const normalizedRow: Record<string, any> = {};
        for (const header of newHeaders) {
            normalizedRow[header] = row[header] || '';
        }
        return normalizedRow;
    });


    return { success: true, headers: newHeaders, data: finalData };

  } catch (err) {
    console.error("Error processing Excel file:", err);
    const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during processing.";
    return { success: false, error: errorMessage };
  }
}
