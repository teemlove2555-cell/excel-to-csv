
"use client";

import * as React from 'react';
import { useState, useRef, useMemo } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileCheck2, Loader2, Download, X, Settings } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ParsedSheet = {
  data: any[];
  headers: string[];
};

export default function SplitColumnConverter({ title }: { title?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [originalSheet, setOriginalSheet] = useState<ParsedSheet | null>(null);
  const [processedSheet, setProcessedSheet] = useState<ParsedSheet | null>(null);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'processing'>('idle');
  const [error, setError] = useState<string | null>(null);

  const [columnToSplit, setColumnToSplit] = useState<string>('');
  const [delimiter, setDelimiter] = useState<string>('\\n');

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const resetState = () => {
    setFile(null);
    setOriginalSheet(null);
    setProcessedSheet(null);
    setError(null);
    setIsLoading('idle');
    setColumnToSplit('');
    setDelimiter('\\n');
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };
  
  const generatePreviewHtml = (data: any[], headers: string[]) => {
    if (data.length === 0) return '';
    const headerRow = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const bodyRows = data.slice(0, 10).map(row => `<tr>${headers.map(h => `<td>${row[h] === undefined ? '' : row[h]}</td>`).join('')}</tr>`).join('');
    return `<table>${headerRow}<tbody>${bodyRows}</tbody></table>`;
  };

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
        
        let workbook;
        if (selectedFile.name.endsWith('.csv')) {
            const csvData = typeof fileContent === 'string' ? fileContent : new TextDecoder('utf-8').decode(fileContent as ArrayBuffer);
            workbook = xlsx.read(csvData, { type: 'string' });
        } else {
            workbook = xlsx.read(fileContent as ArrayBuffer, { type: 'array' });
        }
        
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

        if (jsonData.length < 1) {
            throw new Error("The selected sheet is empty.");
        }
        
        const headers: string[] = jsonData[0].map(String);
        const dataRows = jsonData.slice(1).map(rowArray => {
          const row: {[key: string]: any} = {};
          headers.forEach((header, index) => {
            row[header] = rowArray[index];
          });
          return row;
        });

        setOriginalSheet({ data: dataRows, headers });
        if (headers.length > 0) {
          setColumnToSplit(headers[0]);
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

  const handleProcess = () => {
    if (!originalSheet || !columnToSplit) {
      toast({
        variant: "destructive",
        title: "Processing Error",
        description: "Please select a column to split.",
      });
      return;
    }
    
    setIsLoading('processing');
    setProcessedSheet(null);
    setError(null);

    try {
      let effectiveDelimiter = delimiter;
      if (delimiter === '\\n') {
          effectiveDelimiter = '\n';
      } else if (delimiter ==='\\t') {
          effectiveDelimiter = '\t';
      } else if (delimiter === 'character') {
          effectiveDelimiter = '';
      }


      let maxNewColumns = 0;
      const processedData = originalSheet.data.map(row => {
        const cellValue = row[columnToSplit] || '';
        const splitValues = typeof cellValue === 'string' ? cellValue.split(effectiveDelimiter) : [cellValue];
        
        if (splitValues.length > maxNewColumns) {
          maxNewColumns = splitValues.length;
        }
        return { ...row, __splitValues: splitValues };
      });

      const newHeaders: string[] = [];
      const newColumnNames: string[] = [];
      for (let i = 1; i <= maxNewColumns; i++) {
        newColumnNames.push(`${columnToSplit}_${i}`);
      }

      originalSheet.headers.forEach(header => {
        if (header === columnToSplit) {
          newHeaders.push(...newColumnNames);
        } else {
          newHeaders.push(header);
        }
      });

      const finalData = processedData.map(row => {
        const newRow: {[key: string]: any} = {};
        originalSheet.headers.forEach(header => {
          if (header === columnToSplit) {
            newColumnNames.forEach((newColName, i) => {
              newRow[newColName] = row.__splitValues[i] || '';
            });
          } else {
            newRow[header] = row[header];
          }
        });
        return newRow;
      });

      setProcessedSheet({ data: finalData, headers: newHeaders });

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

  const originalPreviewContent = useMemo(() => {
    if (!originalSheet) return '';
    return generatePreviewHtml(originalSheet.data, originalSheet.headers);
  }, [originalSheet]);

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
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_split.xlsx') : 'data.xlsx';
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
        <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title || 'Split Column Tool'}</CardTitle>
        <CardDescription>อัปโหลดไฟล์, เลือกคอลัมน์ที่จะแยก, และดาวน์โหลดไฟล์ใหม่</CardDescription>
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
            <div className="p-4 border rounded-lg bg-secondary/30">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <FileCheck2 className="h-8 w-8 text-green-500" />
                        <div>
                            <p className="font-semibold">{file.name}</p>
                            <p className="text-sm text-muted-foreground">
                                {originalSheet ? `${originalSheet.data.length} แถว.` : 'พร้อมที่จะประมวลผล'}
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={resetState}>
                        <X className="h-4 w-4" />
                        <span className="sr-only">ล้างไฟล์</span>
                    </Button>
                </div>
            </div>
        )}
        
        {originalSheet && originalPreviewContent && (
             <div>
                <h3 className="text-lg font-semibold mb-2 mt-4">ตัวอย่างข้อมูลดิบ</h3>
                <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูลจากไฟล์ที่คุณอัปโหลด (สูงสุด 10 แถว)</p>
                <ScrollArea className="h-64 border rounded-md">
                    <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: originalPreviewContent }} />
                </ScrollArea>
            </div>
        )}

        {originalSheet && (
          <div className="space-y-4 my-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">2. ตั้งค่าการแยกคอลัมน์</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-4 border rounded-md">
                  <div className="space-y-2">
                    <Label htmlFor="column-to-split">เลือกคอลัมน์ที่จะแยก</Label>
                    <Select value={columnToSplit} onValueChange={setColumnToSplit}>
                      <SelectTrigger id="column-to-split">
                        <SelectValue placeholder="เลือกคอลัมน์" />
                      </SelectTrigger>
                      <SelectContent>
                        {originalSheet.headers.map((header, index) => (
                          <SelectItem key={`${header}-${index}`} value={header}>{header}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="delimiter">เลือกตัวคั่น</Label>
                    <Select value={delimiter} onValueChange={setDelimiter}>
                      <SelectTrigger id="delimiter">
                        <SelectValue placeholder="เลือกตัวคั่น" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={'\\n'}>ขึ้นบรรทัดใหม่ (\\n)</SelectItem>
                        <SelectItem value={'\\t'}>แท็บ (\\t)</SelectItem>
                        <SelectItem value={' '}>ช่องว่าง (Space)</SelectItem>
                        <SelectItem value={'character'}>แบ่งทุกตัวอักษร (Each Character)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="flex items-end">
                    <Button onClick={handleProcess} disabled={isLoading !== 'idle'} className="w-full">
                      {isLoading === 'processing' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Settings className="mr-2 h-4 w-4" />}
                      ประมวลผล
                    </Button>
                  </div>
              </div>
            </div>
          </div>
        )}
        
        {processedSheet && processedPreviewContent && (
            <>
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างข้อมูลที่ประมวลผลแล้ว</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูลที่ถูกประมวลผลแล้ว (สูงสุด 10 แถว)</p>
                    <ScrollArea className="h-64 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: processedPreviewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(processedSheet && processedSheet.data.length > 0) && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={processedSheet.data.length === 0} size="lg" variant="success">
                    <Download className="mr-2 h-4 w-4" />
                    ดาวน์โหลด XLSX
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
