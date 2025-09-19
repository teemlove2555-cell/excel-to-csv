
"use client";

import * as React from 'react';
import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isValid, parse, addDays } from 'date-fns';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, FileCheck2, Loader2, Download, X, Settings, FileSpreadsheet, Sheet } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

type ParsedSheet = {
  data: any[];
  headers: string[];
};

type HeaderMapping = {
    [key: string]: string | null;
};

const formatDateValue = (value: any): string => {
    if (value === null || value === undefined || value === '') return '';

    let date: Date | null = null;

    if (value instanceof Date) {
        if (isValid(value)) {
            date = value;
        }
    } else if (typeof value === 'string') {
        // Attempt to parse common string date formats
        const commonFormats = [
            'dd/MM/yyyy HH:mm:ss', 'dd/MM/yyyy HH:mm', 'dd/MM/yyyy',
            'yyyy-MM-dd HH:mm:ss', 'yyyy-MM-dd HH:mm', 'yyyy-MM-dd',
            'MM/dd/yyyy HH:mm:ss', 'MM/dd/yyyy', 'M/d/yy',
            'dd-MM-yyyy', 'd/M/yyyy'
        ];
        
        let parsedDate = parseISO(value); // Try ISO format first
        if (isValid(parsedDate)) {
            date = parsedDate;
        } else {
            for (const fmt of commonFormats) {
                const parsed = parse(value, fmt, new Date());
                if (isValid(parsed)) {
                    date = parsed;
                    break;
                }
            }
        }

    } else if (typeof value === 'number' && value > 0) {
        // Handle Excel serial date number
        // Excel's epoch starts on 1899-12-30 (or 1900-01-01 depending on system, but 1899-12-30 is safer)
        // and it has a bug where it considers 1900 a leap year.
        const excelEpoch = new Date('1899-12-30T00:00:00Z');
        // We need to add the number of days to the epoch.
        // The subtraction of 1 is to account for Excel's leap year bug.
        const jsDate = addDays(excelEpoch, value - (value > 59 ? 1 : 0));
         if (isValid(jsDate)) {
             date = jsDate;
        }
    }

    if (date && isValid(date)) {
        return format(date, 'dd/MM/yy');
    }

    // Fallback for values that couldn't be parsed as dates
    const stringValue = String(value);
    const timePartIndex = stringValue.search(/\s\d{1,2}:\d{2}/);
    if (timePartIndex > -1) {
        // If it looks like a date with time, just return the date part
        return stringValue.substring(0, timePartIndex);
    }
    
    return stringValue;
};


export default function TiktokConverter({ title }: { title?: string }) {
  const [file, setFile] = useState<File | null>(null);
  const [workbook, setWorkbook] = useState<xlsx.WorkBook | null>(null);
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheet, setSelectedSheet] = useState<string>('');
  const [originalSheet, setOriginalSheet] = useState<ParsedSheet | null>(null);
  const [processedData, setProcessedData] = useState<any[] | null>(null);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'processing'>('idle');
  const [error, setError] = useState<string | null>(null);
  const [groupRows, setGroupRows] = useState<boolean>(true);

  const TEMPLATE_HEADERS: string[] = useMemo(() => {
    return [
      'หมายเลขคำสั่งซื้อ/OrderID',
      'IV/เลขที่เอกสาร',
      'วันที่ทำการสั่งซื้อ',
      'รหัสลูกค้า',
      'ประเภทVAT',
      'เลขอ้างอิง Parent SKU',
      'Express',
      'ชื่อสินค้า',
      'จำนวน',
      'ราคาขาย',
      'ส่วนลด',
      'ราคาขายสุทธิ',
      'รหัสค่าขนส่ง',
      'ค่าขนส่ง',
      'จำนวนค่าขนส่ง',
      'ค่าจัดส่งที่ชำระโดยผู้ซื้อ',
      'ส่วนลดท้ายบิล',
      'NEXT'
    ];
  }, []);
  
  const [headerMapping, setHeaderMapping] = useState<HeaderMapping>(
    TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {})
  );

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  
  useEffect(() => {
    setHeaderMapping(TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {}));
  }, [TEMPLATE_HEADERS]);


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
    setGroupRows(true);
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
    setIsLoading('reading');
    try {
        if (!sheetName || !wb.SheetNames.includes(sheetName)) {
            throw new Error(`Sheet "${sheetName}" not found or invalid.`);
        }
        const worksheet = wb.Sheets[sheetName];
        
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '', cellDates: true, raw: false });

        if (jsonData.length === 0) {
            setOriginalSheet({ data: [], headers: [] });
            toast({ variant: "default", title: "Sheet is empty" });
            setIsLoading('idle');
            return;
        }

        const headers = Object.keys(jsonData[0] || {});
        const validHeaders = headers.filter(h => h && !h.startsWith('__EMPTY'));

        setOriginalSheet({ data: jsonData, headers: validHeaders });
        
        const initialMapping = TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {} as HeaderMapping);
        if (validHeaders.length > 0) {
            initialMapping['หมายเลขคำสั่งซื้อ/OrderID'] = validHeaders[0] || null; // Column A
            initialMapping['วันที่ทำการสั่งซื้อ'] = validHeaders[24] || null; // Column Y
            initialMapping['เลขอ้างอิง Parent SKU'] = validHeaders[6] || null; // Column G
            initialMapping['ชื่อสินค้า'] = validHeaders[7] || null; // Column H
            initialMapping['จำนวน'] = validHeaders[9] || null; // Column J
            initialMapping['ราคาขายสุทธิ'] = validHeaders[11] || null; // Column L
            initialMapping['ส่วนลด'] = validHeaders[14] || null; // Column O
            initialMapping['ค่าจัดส่งที่ชำระโดยผู้ซื้อ'] = validHeaders[16] || null; // Column Q
        }
        setHeaderMapping(initialMapping);

        setProcessedData(null);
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
    } finally {
        setIsLoading('idle');
    }
  }, [toast, TEMPLATE_HEADERS]);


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
        const wb = xlsx.read(data, { type: 'array', cellDates: true});
        setWorkbook(wb);
        setSheetNames(wb.SheetNames);
        if (wb.SheetNames.length > 0) {
            setSelectedSheet(wb.SheetNames[0]);
            processSheet(wb, wb.SheetNames[0]);
        } else {
            toast({ variant: "destructive", title: "No Sheets Found"});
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
  
  const handleMappingChange = (templateHeader: string, sourceHeader: string) => {
    setHeaderMapping(prev => ({ ...prev, [templateHeader]: sourceHeader === 'null' ? null : sourceHeader }));
  };

  const handleProcess = useCallback(() => {
    if (!originalSheet) {
      setProcessedData(null);
      return;
    }
    
    setIsLoading('processing');
    setError(null);

    try {
        const mappedData = originalSheet.data.map(originalRow => {
            const newRow: Record<string, any> = {};
            
            for (const templateHeader of TEMPLATE_HEADERS) {
                const sourceHeader = headerMapping[templateHeader];
                let value = '';

                if (templateHeader === 'ประเภทVAT') {
                    value = 1;
                } else if (templateHeader === 'รหัสค่าขนส่ง') {
                    value = '4200-09';
                } else if (templateHeader === 'ค่าขนส่ง') {
                    value = 'ค่าขนส่ง';
                } else if (templateHeader === 'จำนวนค่าขนส่ง') {
                    value = 1;
                } else if (sourceHeader && originalRow[sourceHeader] !== undefined) {
                    value = originalRow[sourceHeader];
                }
                
                if (templateHeader === 'วันที่ทำการสั่งซื้อ') {
                    newRow[templateHeader] = formatDateValue(value);
                } else {
                    newRow[templateHeader] = value;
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
  }, [originalSheet, headerMapping, toast, TEMPLATE_HEADERS]);
  
  useEffect(() => {
      if (originalSheet) {
          handleProcess();
      }
  }, [headerMapping, originalSheet, handleProcess]);

  const handleSheetChange = (sheetName: string) => {
    if (workbook) {
        setSelectedSheet(sheetName);
        processSheet(workbook, sheetName);
    }
  }


  const processedPreviewContent = useMemo(() => {
    if (!processedData) return '';
    return generatePreviewHtml(processedData, TEMPLATE_HEADERS);
  }, [processedData, TEMPLATE_HEADERS]);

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
      let dataToSheet = processedData;

      if (groupRows) {
        const dataWithBlanks: any[] = [];
        const groupColumnHeader = 'หมายเลขคำสั่งซื้อ/OrderID';
        const blankRow = TEMPLATE_HEADERS.reduce((acc, header) => {
          acc[header] = '';
          return acc;
        }, {} as Record<string, any>);

        for (let i = 0; i < processedData.length; i++) {
          const currentRow = processedData[i];
          dataWithBlanks.push(currentRow);

          const nextRow = processedData[i + 1];
          
          if (nextRow) {
            const currentValue = currentRow[groupColumnHeader];
            const nextValue = nextRow[groupColumnHeader];
            if (currentValue !== nextValue) {
              dataWithBlanks.push(blankRow);
            }
          }
        }
        dataToSheet = dataWithBlanks;
      }

      const worksheet = xlsx.utils.json_to_sheet(dataToSheet, { header: TEMPLATE_HEADERS });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_tiktok_mapped.xlsx') : 'tiktok_mapped.xlsx';
      link.setAttribute('href', url);
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err)
 {
      const errorMessage = err instanceof Error ? err.message : 'An unknown error occurred during Excel file generation.';
      toast({
        variant: 'destructive',
        title: 'Download Error',
        description: errorMessage,
      });
    }
  };
  
  const usedSourceHeaders = useMemo(() => {
    return Object.values(headerMapping).filter((h): h is string => !!h && h !== 'null');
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
                                {originalSheet ? `${originalSheet.data.length} แถว ในชีท '${selectedSheet}'` : 'พร้อมที่จะประมวลผล'}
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
                    <Label htmlFor="sheet-select">เลือกชีท</Label>
                    <Select value={selectedSheet} onValueChange={handleSheetChange}>
                      <SelectTrigger id="sheet-select">
                        <SelectValue placeholder="เลือกชีทที่ต้องการ" />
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
        
        <div className="space-y-4 my-4">
          <div>
            <h3 className="text-lg font-bold mb-2">2. จับคู่คอลัมน์</h3>
            <p className="text-sm text-muted-foreground mb-4">เลือกคอลัมน์จากไฟล์ของคุณ (Source) ให้ตรงกับคอลัมน์เป้าหมาย (Target)</p>
            <div className="p-4 border rounded-md">
              <div className="grid grid-cols-1 gap-4">
                  {TEMPLATE_HEADERS.map(templateHeader => {
                    const currentSourceHeader = headerMapping[templateHeader];
                    const availableHeaders = originalSheet?.headers.filter(h => 
                        !usedSourceHeaders.includes(h) || h === currentSourceHeader
                    ) || [];

                    return (
                        <div key={templateHeader} className="space-y-2">
                          <Label htmlFor={`map-${templateHeader}`}>
                              {templateHeader} <span className="text-muted-foreground text-xs">(Target)</span>
                          </Label>
                          <Select
                              value={currentSourceHeader || ''}
                              onValueChange={(value) => handleMappingChange(templateHeader, value)}
                              disabled={!originalSheet}
                          >
                            <SelectTrigger id={`map-${templateHeader}`}>
                              <SelectValue placeholder="เลือกคอลัมน์ต้นทาง (อัปโหลดไฟล์ก่อน)" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="null">-- ไม่ต้องเลือก --</SelectItem>
                              {availableHeaders.map((sourceHeader, index) => (
                                <SelectItem key={`${sourceHeader}-${index}`} value={sourceHeader}>
                                  {sourceHeader}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                    );
                  })}
              </div>
            </div>
          </div>
        </div>
        
        {processedData && (
            <>
                <div className="flex items-center space-x-2 my-4">
                    <Switch id="group-rows" checked={groupRows} onCheckedChange={setGroupRows} />
                    <Label htmlFor="group-rows">รวมกลุ่มเดียวกัน (เว้นบรรทัด)</Label>
                </div>
                <div>
                    <h3 className="text-lg font-semibold mb-2 mt-4">3. ตัวอย่างข้อมูลที่จับคู่แล้ว</h3>
                    <p className="text-sm text-muted-foreground mb-4">นี่คือตัวอย่างข้อมูล 10 แถวแรกตามรูปแบบใหม่</p>
                    <div className="h-80 border rounded-md overflow-auto">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: processedPreviewContent }} />
                    </div>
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


    