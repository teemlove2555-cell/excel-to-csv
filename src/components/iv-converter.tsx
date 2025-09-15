"use client";

import * as React from 'react';
import { useState, useRef, useMemo, useCallback } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Upload, FileCheck2, Loader2, Download, X, Settings, FileSpreadsheet } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

type ParsedSheet = {
  data: any[];
  headers: string[];
};

const TEMPLATE_HEADERS: string[] = [
    'ลำดับ', 'IV', 'วันที่', 'INV', 'รหัสลูกค้า', 'ชื่อลูกค้า', 'TAXID', 'OR', 
    'รหัสสินค้า', 'ชื่อสินค้า', 'จำนวน', 'ราคาต่อหน่วย', 'ส่วนลด', 'VAT', 'รวมทั้งสิ้น'
];

type HeaderMapping = {
    [key: string]: string | null;
};

export default function IvConverter({ title }: { title?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<xlsx.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [originalSheet, setOriginalSheet] = useState<ParsedSheet | null>(null);
  const [processedData, setProcessedData] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'processing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [headerMapping, setHeaderMapping] = useState<HeaderMapping>(
    TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {})
  );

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
    setHeaderMapping(TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {}));
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const generatePreviewHtml = (data: any[], headers: string[]) => {
    if (data.length === 0) return '';
    const headerRow = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const bodyRows = data.slice(0, 10).map(row => 
        `<tr>${headers.map(h => `<td>${row[h] === undefined ? '' : row[h]}</td>`).join('')}</tr>`
    ).join('');
    return `<table>${headerRow}<tbody>${bodyRows}</tbody></table>`;
  };

  const processSheet = useCallback((wb: xlsx.WorkBook, sheetName: string) => {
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

        const headers = Object.keys(jsonData[0]);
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
  }, [toast]);


  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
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

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const wb = xlsx.read(data, { type: 'array', cellDates: true });
        
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        const firstSheetName = wb.SheetNames[0];

        if (firstSheetName) {
            setSelectedSheet(firstSheetName);
            processSheet(wb, firstSheetName);
        } else {
            throw new Error("No sheets found in Excel file.");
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
    reader.readAsArrayBuffer(selectedFile);
  };
  
  const handleSheetChange = useCallback((sheetName: string) => {
    if (workbook && sheetName) {
        setIsLoading('reading');
        setSelectedSheet(sheetName);
        // Clear old sheet data and mappings before processing new one
        setOriginalSheet(null);
        setProcessedData(null);
        setHeaderMapping(TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {}));
        
        // Process the new sheet, which will trigger a re-render
        processSheet(workbook, sheetName);
        setIsLoading('idle');
    }
  }, [workbook, processSheet]);

  const handleMappingChange = (templateHeader: string, sourceHeader: string) => {
    setHeaderMapping(prev => ({ ...prev, [templateHeader]: sourceHeader }));
  };

  const handleProcess = () => {
    if (!originalSheet) {
      toast({ variant: "destructive", title: "No data to process" });
      return;
    }
    
    setIsLoading('processing');
    setError(null);

    try {
        const mappedData = originalSheet.data.map(originalRow => {
            const newRow: Record<string, any> = {};
            for (const templateHeader of TEMPLATE_HEADERS) {
                const sourceHeader = headerMapping[templateHeader];
                if (sourceHeader && originalRow.hasOwnProperty(sourceHeader)) {
                    newRow[templateHeader] = originalRow[sourceHeader];
                } else {
                    newRow[templateHeader] = ''; // Keep it blank if not mapped or not found
                }
            }
            return newRow;
        });

        setProcessedData(mappedData);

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
    return generatePreviewHtml(processedData, TEMPLATE_HEADERS);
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
      const worksheet = xlsx.utils.json_to_sheet(processedData, { header: TEMPLATE_HEADERS });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_iv_mapped.xlsx') : 'iv_mapped.xlsx';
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

  const isProcessable = useMemo(() => {
    return Object.values(headerMapping).some(v => v !== null);
  }, [headerMapping]);

  return (
    <Card className="w-full max-w-6xl mx-auto shadow-2xl">
      <CardHeader>
        <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-8 h-8 text-primary" />
            <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title || 'จับคู่ข้อมูล'}</CardTitle>
        </div>
        <CardDescription>อัปโหลดไฟล์ Excel, จับคู่คอลัมน์กับเทมเพลต, และดาวน์โหลดไฟล์ที่จัดรูปแบบแล้ว</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {!file && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg border-border hover:border-primary transition-colors">
            <Upload className="w-12 h-12 text-muted-foreground mb-4" />
             <h3 className="text-lg font-semibold mb-2">1. อัปโหลดไฟล์ Excel</h3>
            <Button onClick={handleFileSelect} disabled={isLoading !== 'idle'}>
              {isLoading === 'reading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isLoading === 'reading' ? 'กำลังอ่าน...' : 'เลือกไฟล์'}
            </Button>
            <p className="text-xs text-muted-foreground mt-2">.xlsx, .xls, .csv</p>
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
                        <Label htmlFor="sheet-selector-iv">เลือกชีต</Label>
                        <Select value={selectedSheet} onValueChange={handleSheetChange}>
                            <SelectTrigger id="sheet-selector-iv" className="max-w-xs">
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
              <h3 className="text-lg font-semibold mb-2">2. จับคู่คอลัมน์</h3>
              <p className="text-sm text-muted-foreground mb-4">เลือกคอลัมน์จากไฟล์ของคุณ (Source) ให้ตรงกับคอลัมน์เป้าหมาย (Target)</p>
              <ScrollArea className="h-72 p-4 border rounded-md">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-4">
                    {TEMPLATE_HEADERS.map(templateHeader => (
                      <div key={templateHeader} className="space-y-2">
                        <Label htmlFor={`map-${templateHeader}`}>
                            {templateHeader} <span className="text-muted-foreground text-xs">(Target)</span>
                        </Label>
                        <Select
                            value={headerMapping[templateHeader] || ''}
                            onValueChange={(value) => handleMappingChange(templateHeader, value)}
                        >
                          <SelectTrigger id={`map-${templateHeader}`}>
                            <SelectValue placeholder="เลือกคอลัมน์ต้นทาง" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="null">-- ไม่ต้องเลือก --</SelectItem>
                            {originalSheet.headers.map((sourceHeader, index) => (
                              <SelectItem key={`${sourceHeader}-${index}`} value={sourceHeader}>
                                {sourceHeader}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                </div>
              </ScrollArea>
               <div className="flex justify-center mt-4">
                    <Button onClick={handleProcess} disabled={isLoading !== 'idle' || !isProcessable}>
                      {isLoading === 'processing' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Settings className="mr-2 h-4 w-4" />}
                      ประมวลผลและดูตัวอย่าง
                    </Button>
                </div>
            </div>
          </div>
        )}
        
        {processedData && (
            <>
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างข้อมูลที่จับคู่แล้ว</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูล 10 แถวแรกตามรูปแบบใหม่</p>
                    <ScrollArea className="h-80 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: processedPreviewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(processedData && processedData.length > 0) && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={isLoading !== 'idle'} size="lg" variant="success">
                    <Download className="mr-2 h-4 w-4" />
                    ดาวน์โหลดไฟล์ที่จับคู่แล้ว
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
