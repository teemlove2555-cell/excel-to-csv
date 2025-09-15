
"use client";

import * as React from 'react';
import { useState, useRef, useCallback, useMemo } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isValid, parse } from 'date-fns';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Upload, FileCheck2, Loader2, Download, Table, X, PlusCircle, FileSpreadsheet } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";


type ParsedSheet = {
  data: any[];
  headers: string[];
};

const formatDateValue = (value: any): string => {
    if (value === null || value === undefined || value === '') return '';

    let date: Date | null = null;
    
    // Attempt to parse string first, this is the most common case from sheet_to_json with raw: false
    if (typeof value === 'string') {
        // Handle common Excel date-time format that might come as string
        const excelDateTimeMatch = value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})\s+(\d{1,2}):(\d{2})$/);
        if (excelDateTimeMatch) {
            const [, day, month, year, hours, minutes] = excelDateTimeMatch;
            const fullYear = year.length === 2 ? parseInt(year, 10) + 2000 : parseInt(year, 10);
            const parsed = new Date(fullYear, parseInt(month, 10) - 1, parseInt(day, 10), parseInt(hours, 10), parseInt(minutes, 10));
            if (isValid(parsed)) {
                date = parsed;
            }
        }
    
        // If not a special string, try ISO and other common formats
        if (!date) {
             const isoAttempt = parseISO(value);
            if (isValid(isoAttempt)) {
                date = isoAttempt;
            } else {
                const commonFormats = [
                    'yyyy-MM-dd HH:mm:ss',
                    'yyyy-MM-dd HH:mm',
                    'yyyy-MM-dd',
                    'MM/dd/yyyy HH:mm:ss',
                    'MM/dd/yyyy',
                    'M/d/yy',
                    'dd/MM/yyyy',
                    'dd-MM-yyyy',
                    'd/M/yyyy'
                ];

                for (const fmt of commonFormats) {
                    const parsed = parse(value, fmt, new Date());
                    if (isValid(parsed)) {
                        date = parsed;
                        break;
                    }
                }
            }
        }
    }
    // It's already a valid date object from xlsx library with cellDates: true
    else if (value instanceof Date) {
        if (isValid(value)) {
            date = value;
        }
    } 
    // It's an Excel serial date number
    else if (typeof value === 'number' && value > 0) {
        const excelEpoch = new Date(Date.UTC(1899, 11, 30));
        const jsDate = new Date(excelEpoch.getTime() + value * 86400000);
        if (isValid(jsDate) && jsDate.getUTCFullYear() > 1899 && jsDate.getUTCFullYear() < 2200) {
             date = jsDate;
        }
    }
    
    if (date && isValid(date)) {
        return format(date, 'dd/MM/yy');
    }

    // Return original value if it can't be parsed as a date, stripping time if present
    const stringValue = String(value);
    const timePartIndex = stringValue.search(/\s\d{1,2}:\d{2}/);
    if (timePartIndex > -1) {
        return stringValue.substring(0, timePartIndex);
    }
    
    return stringValue;
};


const processDataWithFormattedDates = (data: any[]): any[] => {
    return data.map(row => {
        const newRow: Record<string, any> = {};
        for (const key in row) {
            newRow[key] = formatDateValue(row[key]);
        }
        return newRow;
    });
};

export default function ExcelConverter({ title }: { title?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<xlsx.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [sheetData, setSheetData] = useState<ParsedSheet | null>(null);
  const [selectedHeaders, setSelectedHeaders] = useState<string[]>([]);
  const [previewContent, setPreviewContent] = useState<string>('');
  const [dataForExport, setDataForExport] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'generating'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [groupRows, setGroupRows] = useState<boolean>(true);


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
    setSheetData(null);
    setSelectedHeaders([]);
    setPreviewContent('');
    setDataForExport([]);
    setError(null);
    setIsLoading('idle');
    setGroupRows(true);
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

  const processSheet = useCallback((wb: xlsx.WorkBook, sheetName: string) => {
    try {
        if (!wb.SheetNames.includes(sheetName)) {
            throw new Error(`Sheet "${sheetName}" not found in the workbook.`);
        }
        const worksheet = wb.Sheets[sheetName];
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { raw: false, defval: '' });

        if (jsonData.length === 0) {
            setSheetData({ data: [], headers: [] });
            setSelectedHeaders([]);
            toast({
                variant: "default",
                title: "Sheet is empty",
                description: `Sheet "${sheetName}" has no data.`,
            });
            return;
        }

        const processedData = processDataWithFormattedDates(jsonData);
        const headers = Object.keys(processedData[0] || {});
        setSheetData({ data: processedData, headers: headers.filter(h => h) });
        setSelectedHeaders(headers); // Select all by default
        setError(null);
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during sheet processing.";
        setError(errorMessage);
        toast({
            variant: "destructive",
            title: "Sheet Processing Error",
            description: errorMessage,
        });
        setSheetData(null);
        setSelectedHeaders([]);
    }
  }, [toast]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    if (!selectedFile) return;

    if (!selectedFile.name.match(/\.(xlsx|xls)$/)) {
        toast({
            variant: "destructive",
            title: "Invalid File Type",
            description: "Please upload a valid Excel file (.xlsx or .xls).",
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
        const wb = xlsx.read(data, { type: 'array' });
        
        setWorkbook(wb);
        const names = wb.SheetNames;
        setSheetNames(names);
        
        const firstSheetName = names[0];
        if(firstSheetName) {
            setSelectedSheet(firstSheetName);
            processSheet(wb, firstSheetName);
        } else {
            throw new Error("No sheets found in the Excel file.");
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
        setSheetData(null);
        setPreviewContent('');
        setDataForExport([]);
        processSheet(workbook, sheetName);
        setIsLoading('idle');
    }
  }, [workbook, processSheet]);

  const handleToggleHeader = (header: string) => {
    setSelectedHeaders(prev => 
      prev.includes(header) ? prev.filter(h => h !== header) : [...prev, header]
    );
  };
  
  const generatePreviewHtml = (data: any[]) => {
    if (data.length === 0) return '';
    const headers = Object.keys(data[0]);
    const headerRow = `<thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead>`;
    const bodyRows = data.slice(0, 10).map(row => `<tr>${headers.map(h => `<td>${row[h] === undefined ? '' : row[h]}</td>`).join('')}</tr>`).join('');
    return `<table>${headerRow}<tbody>${bodyRows}</tbody></table>`;
  };

  const handleGeneratePreview = useCallback(() => {
    if (!sheetData || selectedHeaders.length === 0) {
      setPreviewContent('');
      setDataForExport([]);
      return;
    }

    setIsLoading('generating');
    setPreviewContent('');
    setError(null);

    const filteredForExport = sheetData.data.map(row => 
        selectedHeaders.reduce((acc, header) => {
            if (row[header] !== undefined) {
                acc[header] = row[header];
            }
            return acc;
        }, {} as Record<string, any>)
    );
    setDataForExport(filteredForExport);

    const previewHtml = generatePreviewHtml(filteredForExport);
    setPreviewContent(previewHtml);

    setIsLoading('idle');

  }, [sheetData, selectedHeaders]);

  const handleDownload = () => {
    if (dataForExport.length === 0) {
      toast({
        variant: 'destructive',
        title: 'No Data',
        description: 'There is no data to download.',
      });
      return;
    }

    try {
      let dataToSheet = dataForExport;

      if (groupRows) {
        const dataWithBlanks = [];
        const firstColumnHeader = selectedHeaders[0];
        const blankRow = selectedHeaders.reduce((acc, header) => {
          acc[header] = '';
          return acc;
        }, {} as Record<string, any>);

        if (!firstColumnHeader) {
           throw new Error("No columns selected for download.");
        }

        for (let i = 0; i < dataForExport.length; i++) {
          const currentRow = dataForExport[i];
          dataWithBlanks.push(currentRow);

          const nextRow = dataForExport[i + 1];
          
          if (nextRow) {
            const currentValue = currentRow[firstColumnHeader];
            const nextValue = nextRow[firstColumnHeader];
            if (currentValue !== nextValue) {
              dataWithBlanks.push(blankRow);
            }
          }
        }
        dataToSheet = dataWithBlanks;
      }
      
      const worksheet = xlsx.utils.json_to_sheet(dataToSheet, { header: selectedHeaders });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const fileName = file ? file.name.replace(/\.(xlsx|xls)$/, '_modified.xlsx') : 'data.xlsx';
      link.setAttribute('href', url);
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
  
  const moveHeader = (header: string, direction: 'left' | 'right') => {
    const index = selectedHeaders.indexOf(header);
    if (index === -1) return;

    const newIndex = direction === 'left' ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= selectedHeaders.length) return;

    const newHeaders = [...selectedHeaders];
    [newHeaders[index], newHeaders[newIndex]] = [newHeaders[newIndex], newHeaders[index]];
    setSelectedHeaders(newHeaders);
  };

  const availableHeaders = useMemo(() => {
    if (!sheetData) return [];
    return sheetData.headers.filter(h => !selectedHeaders.includes(h));
  }, [sheetData, selectedHeaders]);

  React.useEffect(() => {
    handleGeneratePreview();
  }, [selectedHeaders, handleGeneratePreview]);

  return (
    <Card className="w-full max-w-4xl mx-auto shadow-2xl">
      <CardHeader>
        <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">{title || 'Excel File Tool'}</CardTitle>
        <CardDescription>อัปโหลดไฟล์ Excel, เลือกคอลัมน์, และดาวน์โหลดเป็นไฟล์ Excel ใหม่</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {!file && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg border-border hover:border-primary transition-colors">
            <Upload className="w-12 h-12 text-muted-foreground mb-4" />
             <h3 className="text-lg font-semibold mb-2">1. อัปโหลดไฟล์</h3>
            <Button onClick={handleFileSelect} disabled={isLoading !== 'idle'}>
              {isLoading === 'reading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isLoading === 'reading' ? 'กำลังอ่านไฟล์...' : 'อัปโหลดไฟล์ Excel'}
            </Button>
            <p className="text-xs text-muted-foreground mt-2">ไฟล์ .xlsx หรือ .xls เท่านั้น</p>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".xlsx, .xls" />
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
                                {sheetData ? `${sheetData.data.length} แถว ในชีต "${selectedSheet}"` : 'พร้อมที่จะประมวลผล'}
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
                        <Label htmlFor="sheet-selector">เลือกชีต</Label>
                        <Select value={selectedSheet} onValueChange={handleSheetChange}>
                            <SelectTrigger id="sheet-selector" className="max-w-xs">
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

        {sheetData && (
          <div className="space-y-4 my-4">
            <div>
              <h3 className="text-lg font-semibold mb-2">2. เลือกคอลัมน์</h3>
              <p className="text-sm text-muted-foreground mb-4">เลือกและจัดเรียงคอลัมน์ที่คุณต้องการให้มีในไฟล์ Excel</p>
              
              <div className="flex items-center gap-2 mb-4">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="outline" disabled={availableHeaders.length === 0}>
                      <PlusCircle className="mr-2 h-4 w-4" />
                      เพิ่มคอลัมน์
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent className="w-56">
                    <ScrollArea className="h-72">
                      {availableHeaders.map(header => (
                        <DropdownMenuItem key={header} onSelect={(e) => { e.preventDefault(); handleToggleHeader(header); }}>
                          {header}
                        </DropdownMenuItem>
                      ))}
                    </ScrollArea>
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="destructive" onClick={() => setSelectedHeaders([])}>ล้างทั้งหมด</Button>
              </div>

              <div className="p-4 border rounded-md min-h-[100px]">
                <div className="flex flex-wrap gap-2">
                  {selectedHeaders.map((header, index) => (
                    <Badge key={header} variant="secondary" className="text-base py-1 px-3 flex items-center gap-2">
                       <button onClick={() => moveHeader(header, 'left')} disabled={index === 0} className="disabled:opacity-50">
                         &#x25C0;
                       </button>
                      <span>{header}</span>
                      <button onClick={() => moveHeader(header, 'right')} disabled={index === selectedHeaders.length - 1} className="disabled:opacity-50">
                         &#x25B6;
                       </button>
                      <button onClick={() => handleToggleHeader(header)} className="ml-2 rounded-full outline-none ring-offset-background focus:ring-2 focus:ring-ring focus:ring-offset-2">
                        <X className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                      </button>
                    </Badge>
                  ))}
                  {selectedHeaders.length === 0 && (
                     <p className="text-sm text-muted-foreground">ไม่มีคอลัมน์ที่เลือก</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
        
        {previewContent && (
            <>
                <div className="flex items-center space-x-2 my-4">
                    <Switch id="group-rows" checked={groupRows} onCheckedChange={setGroupRows} />
                    <Label htmlFor="group-rows">รวมกลุ่มเดียวกัน (เว้นบรรทัด)</Label>
                </div>
                <Separator />
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างข้อมูล</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูลที่คุณเลือก (สูงสุด 10 แถว)</p>
                    <ScrollArea className="h-64 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: previewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(previewContent || dataForExport.length > 0) && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={dataForExport.length === 0} size="lg" variant="success">
                    <Download className="mr-2 h-4 w-4" />
                    ดาวน์โหลด XLSX
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}

    