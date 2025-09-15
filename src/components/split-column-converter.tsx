
"use client";

import * as React from 'react';
import { useState, useRef, useMemo, useCallback } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileCheck2, Loader2, Download, X, FileSpreadsheet } from 'lucide-react';
import { processExcelData } from '@/ai/flows/filter-excel-data-with-llm';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type ProcessedSheet = {
  data: any[];
  headers: string[];
};

type OriginalSheet = {
  fileBuffer: ArrayBuffer;
  headers: string[];
  rowCount: number;
};

export default function SplitColumnConverter({ title }: { title?: string, targetColumn?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<xlsx.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [originalSheet, setOriginalSheet] = useState<OriginalSheet | null>(null);
  const [processedSheet, setProcessedSheet] = useState<ProcessedSheet | null>(null);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'processing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [selectedColumn, setSelectedColumn] = useState<string>('');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const resetState = () => {
    setFile(null);
    setWorkbook(null);
    setSheetNames([]);
    setSelectedSheet('');
    setOriginalSheet(null);
    setProcessedSheet(null);
    setError(null);
    setIsLoading('idle');
    setSelectedColumn('');
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const generatePreviewHtml = (data: any[], headers: string[]) => {
    if (data.length === 0) return '';
    const headerRow = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const bodyRows = data.slice(0, 20).map(row => {
      const cells = headers.map(header => `<td>${row[header] === undefined ? '' : row[header]}</td>`).join('');
      return `<tr>${cells}</tr>`;
    }).join('');
    return `<table>${headerRow}<tbody>${bodyRows}</tbody></table>`;
  };

  const processSheet = useCallback(async (wb: xlsx.WorkBook, sheetName: string) => {
    setIsLoading('reading');
    try {
      if (!wb.SheetNames.includes(sheetName)) {
        throw new Error(`Sheet "${sheetName}" not found in the workbook.`);
      }
      const worksheet = wb.Sheets[sheetName];
      const data: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

      if (data.length === 0) {
          throw new Error("Sheet is empty");
      }
      const headers = Object.keys(data[0] || {});
      
      const fileBuffer = xlsx.write(wb, { type: 'buffer', bookType: 'xlsx' });

      setOriginalSheet({ 
          fileBuffer, 
          headers: headers.filter(h => h),
          rowCount: data.length
      });
      setSelectedColumn('');
      setProcessedSheet(null);
      setError(null);

    } catch(err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during sheet processing.";
        setError(errorMessage);
        toast({
            variant: "destructive",
            title: "Sheet Processing Error",
            description: errorMessage,
        });
        setOriginalSheet(null);
    } finally {
        setIsLoading('idle');
    }
  }, [toast]);
  
  const handleProcess = useCallback(async (fileBuffer: ArrayBuffer, column: string) => {
    if (!fileBuffer || !column) {
      setProcessedSheet(null);
      setError(null);
      return;
    }

    setIsLoading('processing');
    setError(null);
    setProcessedSheet(null);

    try {
      const result = await processExcelData({ 
        fileBuffer: fileBuffer,
        columnToSplit: column
      });
      if (!result.success) {
        throw new Error(result.error);
      }
      setProcessedSheet({ data: result.data, headers: result.headers });
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during processing.";
      setError(errorMessage);
      toast({
          variant: "destructive",
          title: "Processing Error",
          description: errorMessage,
      });
    } finally {
      setIsLoading('idle');
    }
  }, [toast]);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.match(/\.(xlsx|xls|csv)$/)) {
        toast({
            variant: "destructive",
            title: "Invalid File Type",
            description: "Please upload a valid Excel or CSV file.",
        });
        return;
    }

    resetState();
    setFile(selectedFile);
    setIsLoading('reading');
    setError(null);

    try {
      const arrayBuffer = await selectedFile.arrayBuffer();
      const wb = xlsx.read(arrayBuffer, { type: 'buffer' });
      setWorkbook(wb);
      setSheetNames(wb.SheetNames);
      const firstSheetName = wb.SheetNames[0];

      if (firstSheetName) {
        setSelectedSheet(firstSheetName);
        await processSheet(wb, firstSheetName);
      } else {
        throw new Error("No sheets found in file.");
      }

    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during processing.";
      setError(errorMessage);
      toast({
          variant: "destructive",
          title: "File Reading Error",
          description: errorMessage,
      });
      resetState();
    }
  };

  const handleSheetChange = async (sheetName: string) => {
    if (workbook && sheetName) {
        setSelectedSheet(sheetName);
        setOriginalSheet(null); // Force re-render of selection UI
        await processSheet(workbook, sheetName);
    }
  }

  const handleColumnSelectionChange = (column: string) => {
    setSelectedColumn(column);
    if (originalSheet) {
        handleProcess(originalSheet.fileBuffer, column);
    }
  };

  const processedPreviewContent = useMemo(() => {
    if (!processedSheet) return '';
    return generatePreviewHtml(processedSheet.data, processedSheet.headers);
  }, [processedSheet]);

  const handleDownload = () => {
    if (!processedSheet || processedSheet.data.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Data',
        description: 'There is no data to download.',
      });
      return;
    }

    try {
      const worksheet = xlsx.utils.json_to_sheet(processedSheet.data, { header: processedSheet.headers });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_processed.xlsx') : 'data_processed.xlsx';
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during Excel file generation.';
      toast({
        variant: 'destructive',
        title: 'Download Error',
        description: errorMessage,
      });
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto shadow-2xl">
      <CardHeader>
        <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-8 h-8 text-primary" />
            <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title || 'แยกคอลัมน์ด้วยการขึ้นบรรทัดใหม่'}</CardTitle>
        </div>
        <CardDescription>อัปโหลดไฟล์ Excel, เลือกคอลัมน์, และระบบจะแยกข้อมูลในคอลัมน์นั้นออกเป็นหลายคอลัมน์โดยใช้การขึ้นบรรทัดใหม่เป็นตัวแบ่ง</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {!file && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg border-border hover:border-primary transition-colors">
            <Upload className="w-12 h-12 text-muted-foreground mb-4" />
             <h3 className="text-lg font-semibold mb-2">1. อัปโหลดไฟล์ของคุณ</h3>
            <Button onClick={handleFileSelect} disabled={isLoading === 'reading'}>
              {isLoading === 'reading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isLoading === 'reading' ? 'กำลังอ่าน...' : 'เลือกไฟล์ Excel/CSV'}
            </Button>
            <p className="text-xs text-muted-foreground mt-2">ไฟล์ .xlsx, .xls, หรือ .csv เท่านั้น</p>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".xlsx,.xls,.csv" />
          </div>
        )}

        {file && (
            <div className="p-4 border rounded-lg bg-secondary/30 space-y-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <FileCheck2 className="h-8 w-8 text-green-500" />
                        <div>
                            <p className="font-semibold">{file.name}</p>
                             <p className="text-sm text-muted-foreground">
                                {originalSheet ? `${originalSheet.rowCount} แถว ในชีต "${selectedSheet}"` : 'อัปโหลดสำเร็จ'}
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={resetState}>
                        <X className="h-4 w-4" />
                        <span className="sr-only">ล้างไฟล์</span>
                    </Button>
                </div>
                {sheetNames.length > 1 && (
                    <div className="space-y-2">
                        <Label htmlFor="sheet-selector-split">เลือกชีต</Label>
                        <Select value={selectedSheet} onValueChange={handleSheetChange}>
                            <SelectTrigger id="sheet-selector-split" className="max-w-xs">
                                <SelectValue placeholder="เลือกชีต..." />
                            </SelectTrigger>
                            <SelectContent>
                                {sheetNames.map(name => (
                                    <SelectItem key={name} value={name}>{name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                )}
            </div>
        )}

        {originalSheet && (
           <div className="space-y-4 my-4">
             <div>
               <h3 className="text-lg font-semibold mb-2">2. เลือกคอลัมน์ที่จะแยก</h3>
               <p className="text-sm text-muted-foreground mb-4">เลือกคอลัมน์จากไฟล์ของคุณ ระบบจะทำการแยกข้อมูลให้อัตโนมัติ</p>
               <div className="max-w-xs">
                 <Select value={selectedColumn} onValueChange={handleColumnSelectionChange}>
                   <SelectTrigger>
                     <SelectValue placeholder="เลือกคอลัมน์..." />
                   </SelectTrigger>
                   <SelectContent>
                     {originalSheet.headers.map((header) => (
                       <SelectItem key={header} value={header}>
                         {header}
                       </SelectItem>
                     ))}
                   </SelectContent>
                 </Select>
               </div>
             </div>
           </div>
        )}

        {isLoading === 'processing' && (
            <div className="flex flex-col items-center justify-center p-8 space-y-4">
              <Loader2 className="w-12 h-12 text-primary animate-spin" />
              <p className="text-lg font-semibold text-muted-foreground">กำลังประมวลผลข้อมูล...</p>
              <p className="text-sm text-muted-foreground">กรุณารอสักครู่ ระบบกำลังแยกข้อมูลของคุณ</p>
            </div>
        )}
        
        {error && isLoading !== 'processing' && (
             <div className="p-4 border rounded-lg bg-destructive/10 text-destructive">
                <p>เกิดข้อผิดพลาด: {error}</p>
             </div>
        )}

        {processedSheet && processedPreviewContent && isLoading === 'idle' && (
            <>
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างข้อมูลที่ประมวลผลแล้ว</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือผลลัพธ์ 20 แถวแรก</p>
                    <ScrollArea className="h-96 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: processedPreviewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(processedSheet && processedSheet.data.length > 0 && isLoading === 'idle') && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={processedSheet.data.length === 0} size="lg" variant="success">
                    <Download className="mr-2 h-4 w-4" />
                    ดาวน์โหลดไฟล์ XLSX ที่ประมวลผลแล้ว
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
