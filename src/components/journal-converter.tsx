
"use client";

import * as React from 'react';
import { useState, useRef, useMemo } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileCheck2, Loader2, Download, X, Settings, BookKey } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type ParsedSheet = {
  data: any[];
  headers: string[];
};

interface JournalEntry {
    ลำดับ: number | string;
    วันที่: string;
    เลขที่: string;
    รหัสบัญชี: string;
    ชื่อบัญชี: string;
    รายการ: string;
    เดบิต: number | string;
    เครดิต: number | string;
}

export default function JournalConverter({ title }: { title?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<xlsx.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [originalSheet, setOriginalSheet] = useState<ParsedSheet | null>(null);
  const [processedData, setProcessedData] = useState<JournalEntry[] | null>(null);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'processing'>('idle');
  const [error, setError] = useState<string | null>(null);

  const [debitColumn, setDebitColumn] = useState<string>('');
  const [creditColumn, setCreditColumn] = useState<string>('');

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
    setProcessedData(null);
    setError(null);
    setIsLoading('idle');
    setDebitColumn('');
    setCreditColumn('');
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };
  
  const generatePreviewHtml = (data: JournalEntry[]) => {
    if (data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const headerRow = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const bodyRows = data.slice(0, 10).map(row => 
        `<tr>${headers.map(h => `<td>${row[h as keyof JournalEntry] === undefined ? '' : row[h as keyof JournalEntry]}</td>`).join('')}</tr>`
    ).join('');
    return `<table>${headerRow}<tbody>${bodyRows}</tbody></table>`;
  };

  const processSheet = (wb: xlsx.WorkBook, sheetName: string) => {
    try {
        if (!wb.SheetNames.includes(sheetName)) {
            throw new Error(`Sheet "${sheetName}" not found in the workbook.`);
        }
        const worksheet = wb.Sheets[sheetName];
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonData.length === 0) {
            setOriginalSheet({ data: [], headers: [] });
            toast({
                variant: "default",
                title: "Sheet is empty",
                description: `Sheet "${sheetName}" has no data.`,
            });
            return;
        }

        const headers: string[] = Object.keys(jsonData[0]);
        setOriginalSheet({ data: jsonData, headers });
        setError(null);
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during sheet processing.";
        setError(errorMessage);
        toast({
            variant: "destructive",
            title: "Sheet Processing Error",
            description: errorMessage,
        });
        setOriginalSheet(null);
    }
  }

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.match(/\.(xlsx|xls|csv)$/)) {
        toast({
            variant: "destructive",
            title: "Invalid File Type",
            description: "Please upload a valid Excel or CSV file (.xlsx, .xls, .csv).",
        });
        return;
    }

    resetState();
    setFile(selectedFile);
    setIsLoading('reading');

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const fileContent = e.target?.result;
        if (!fileContent) {
            throw new Error("Could not read file content.");
        }
        
        let wb;
        if (selectedFile.name.endsWith('.csv')) {
            const csvData = typeof fileContent === 'string' ? fileContent : new TextDecoder('utf-8').decode(fileContent as ArrayBuffer);
            wb = xlsx.read(csvData, { type: 'string' });
        } else {
            wb = xlsx.read(fileContent as ArrayBuffer, { type: 'array' });
        }
        
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        const firstSheetName = wb.SheetNames[0];

        if (firstSheetName) {
            setSelectedSheet(firstSheetName);
            processSheet(wb, firstSheetName);
        } else {
            throw new Error("No sheets found in file.");
        }
        
      } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during file processing.";
        setError(errorMessage);
        toast({
            variant: "destructive",
            title: "File Processing Error",
            description: errorMessage,
        });
        resetState();
      } finally {
        setIsLoading('idle');
      }
    };
    reader.onerror = () => {
        toast({
            variant: "destructive",
            title: "File Read Error",
            description: "Could not read the selected file.",
        });
        resetState();
    };

    if (selectedFile.name.endsWith('.csv')) {
        reader.readAsText(selectedFile, 'UTF-8');
    } else {
        reader.readAsArrayBuffer(selectedFile);
    }
  };

  const handleSheetChange = (sheetName: string) => {
    if (workbook && sheetName) {
        setIsLoading('reading');
        setSelectedSheet(sheetName);
        setOriginalSheet(null);
        setProcessedData(null);
        processSheet(workbook, sheetName);
        setIsLoading('idle');
    }
  }

  const handleProcess = () => {
    if (!originalSheet || !debitColumn || !creditColumn) {
      toast({
        variant: "destructive",
        title: "Processing Error",
        description: "Please select columns for Debit and Credit.",
      });
      return;
    }
    
    setIsLoading('processing');
    setProcessedData(null);
    setError(null);

    try {
        const journalEntries: JournalEntry[] = originalSheet.data.map((row, index) => {
            const debitValue = parseFloat(row[debitColumn]) || 0;
            const creditValue = parseFloat(row[creditColumn]) || 0;

            return {
                ลำดับ: index + 1,
                วันที่: row['วันที่'] || '',
                เลขที่: row['เลขที่'] || '',
                รหัสบัญชี: row['รหัส'] || row['รหัสบัญชี'] || '',
                ชื่อบัญชี: row['ชื่อบัญชี'] || row['รายละเอียด'] || '',
                รายการ: row['รายการ'] || '',
                เดบิต: debitValue > 0 ? debitValue : '',
                เครดิต: creditValue > 0 ? creditValue : '',
            };
        });

      setProcessedData(journalEntries);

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
  };

  const processedPreviewContent = useMemo(() => {
    if (!processedData) return '';
    return generatePreviewHtml(processedData);
  }, [processedData]);

  const handleDownload = () => {
    if (!processedData || processedData.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Data',
        description: 'There is no data to download.',
      });
      return;
    }

    try {
        const totalDebit = processedData.reduce((sum, entry) => sum + (typeof entry.เดบิต === 'number' ? entry.เดบิต : 0), 0);
        const totalCredit = processedData.reduce((sum, entry) => sum + (typeof entry.เครดิต === 'number' ? entry.เครดิต : 0), 0);

        const dataForSheet: JournalEntry[] = [
            ...processedData,
            {
                ลำดับ: '',
                วันที่: '',
                เลขที่: '',
                รหัสบัญชี: '',
                ชื่อบัญชี: '',
                รายการ: 'รวม',
                เดบิต: totalDebit,
                เครดิต: totalCredit,
            }
        ];

      const worksheet = xlsx.utils.json_to_sheet(dataForSheet, { 
          header: ['ลำดับ', 'วันที่', 'เลขที่', 'รหัสบัญชี', 'ชื่อบัญชี', 'รายการ', 'เดบิต', 'เครดิต']
      });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_journal.xlsx') : 'journal.xlsx';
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
            <BookKey className="w-8 h-8 text-primary" />
            <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title || 'Journal Converter'}</CardTitle>
        </div>
        <CardDescription>อัปโหลดไฟล์ Excel เพื่อแปลงเป็นรูปแบบสมุดรายวัน</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {!file && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg border-border hover:border-primary transition-colors">
            <Upload className="w-12 h-12 text-muted-foreground mb-4" />
             <h3 className="text-lg font-semibold mb-2">1. อัปโหลดไฟล์</h3>
            <Button onClick={handleFileSelect} disabled={isLoading !== 'idle'}>
              {isLoading === 'reading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isLoading === 'reading' ? 'กำลังอ่านไฟล์...' : 'อัปโหลดไฟล์ Excel/CSV'}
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
                                {originalSheet ? `${originalSheet.data.length} แถว ในชีต "${selectedSheet}"` : 'พร้อมที่จะประมวลผล'}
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
                        <Label htmlFor="sheet-selector-journal">เลือกชีต</Label>
                        <Select value={selectedSheet} onValueChange={handleSheetChange}>
                            <SelectTrigger id="sheet-selector-journal" className="max-w-xs">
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
              <h3 className="text-lg font-semibold mb-2">2. ตั้งค่าการแปลง</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 border rounded-md">
                  <div className="space-y-2">
                    <Label htmlFor="debit-column">เลือกคอลัมน์เดบิต (Debit)</Label>
                    <Select value={debitColumn} onValueChange={setDebitColumn}>
                      <SelectTrigger id="debit-column">
                        <SelectValue placeholder="เลือกคอลัมน์" />
                      </SelectTrigger>
                      <SelectContent>
                        {originalSheet.headers.map((header, index) => (
                          <SelectItem key={`debit-${header}-${index}`} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="credit-column">เลือกคอลัมน์เครดิต (Credit)</Label>
                    <Select value={creditColumn} onValueChange={setCreditColumn}>
                      <SelectTrigger id="credit-column">
                        <SelectValue placeholder="เลือกคอลัมน์" />
                      </SelectTrigger>
                      <SelectContent>
                        {originalSheet.headers.map((header, index) => (
                          <SelectItem key={`credit-${header}-${index}`} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleProcess} disabled={isLoading !== 'idle' || !debitColumn || !creditColumn} className="w-full">
                      {isLoading === 'processing' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Settings className="mr-2 h-4 w-4" />}
                      ประมวลผล
                    </Button>
                  </div>
              </div>
            </div>
          </div>
        )}
        
        {processedData && processedPreviewContent && (
            <>
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างสมุดรายวัน</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูลที่แปลงแล้ว (สูงสุด 10 แถว)</p>
                    <ScrollArea className="h-64 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: processedPreviewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(processedData && processedData.length > 0) && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={processedData.length === 0} size="lg" variant="success">
                    <Download className="mr-2 h-4 w-4" />
                    ดาวน์โหลดไฟล์ Journal
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}

    