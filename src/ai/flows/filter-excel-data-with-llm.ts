/**
 * @fileoverview Utility for processing Excel data.
 * This file defines a server-side function to read and process an Excel file buffer.
 * It uses regular expressions to split a specific column into multiple new columns.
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
 * Processes an Excel file buffer to split a column into multiple columns.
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

    // Convert sheet to an array of arrays (rows)
    const data: any[][] = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

    if (data.length < 2) {
      return { success: false, error: "ไฟล์ Excel ต้องมีอย่างน้อย 2 แถว (1 หัวตาราง, 1 ข้อมูล)." };
    }

    const originalHeaders = data[0].map(String);
    const targetColumnIndex = originalHeaders.findIndex(h => h.trim().toLowerCase() === columnToSplit.trim().toLowerCase());
    
    if (targetColumnIndex === -1) {
        return { success: false, error: `ไม่พบคอลัมน์ '${columnToSplit}' ในไฟล์ Excel.` };
    }

    const dataRows = data.slice(1);
    
    // The first data row contains the new headers
    const newHeadersRaw: string = (dataRows[0][targetColumnIndex] || '').toString();
    // Split by one or more whitespace characters
    const newSubHeaders = newHeadersRaw.split(/\s+/).filter(h => h);

    if (newSubHeaders.length === 0) {
        return { success: false, error: `ไม่สามารถสร้างหัวคอลัมน์ใหม่จากแถวแรกของคอลัมน์ '${columnToSplit}' ได้` };
    }

    const finalHeaders = [
      ...originalHeaders.slice(0, targetColumnIndex),
      ...newSubHeaders,
      ...originalHeaders.slice(targetColumnIndex + 1),
    ];

    const processedData = dataRows.map(row => {
      const targetColumnValue = (row[targetColumnIndex] || '').toString();
      // Split by one or more whitespace characters
      const splitValues = targetColumnValue.split(/\s+/).filter(v => v);

      const newRow: Record<string, any> = {};

      // Add original columns before the target
      originalHeaders.slice(0, targetColumnIndex).forEach((header, i) => {
        newRow[header] = row[i];
      });

      // Add the new split columns
      newSubHeaders.forEach((header, i) => {
        newRow[header] = splitValues[i] || ''; // Pad with empty string if not enough values
      });

      // Add original columns after the target
      originalHeaders.slice(targetColumnIndex + 1).forEach((header, i) => {
        const originalIndex = targetColumnIndex + 1 + i;
        newRow[header] = row[originalIndex];
      });
      
      return newRow;
    });

    return { success: true, headers: finalHeaders, data: processedData };

  } catch (err) {
    console.error("Error processing Excel file:", err);
    const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during processing.";
    return { success: false, error: errorMessage };
  }
}
