
"use client";

import * as React from 'react';
import { useState, useRef, useMemo, useCallback, useEffect } from 'react';
import * as xlsx from 'xlsx';
import { useToast } from "@/hooks/use-toast";
import { format, parseISO, isValid, parse } from 'date-fns';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Upload, FileCheck2, Loader2, Download, X, Settings, FileSpreadsheet, Sheet } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";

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
        const isoAttempt = parseISO(value);
        if (isValid(isoAttempt)) {
            date = isoAttempt;
        } else {
            const commonFormats = [
                'yyyy-MM-dd HH:mm:ss', 'yyyy-MM-dd HH:mm', 'yyyy-MM-dd',
                'MM/dd/yyyy HH:mm:ss', 'MM/dd/yyyy', 'M/d/yy',
                'dd/MM/yyyy', 'dd-MM-yyyy', 'd/M/yyyy'
            ];
            for (const fmt of commonFormats) {
                const parsed = parse(value, fmt, new Date());
                if (isValid(parsed)) {
                    date = parsed;
                    break;
                }
            }
        }
    } else if (typeof value === 'number' && value > 0) {
        // Excel serial date number
        const excelEpoch = new Date(Date.UTC(1899, 11, 30));
        const jsDate = new Date(excelEpoch.getTime() + value * 86400000);
        if (isValid(jsDate)) {
             date = jsDate;
        }
    }

    if (date && isValid(date)) {
        return format(date, 'dd/MM/yy');
    }

    const stringValue = String(value);
    const timePartIndex = stringValue.search(/\s\d{1,2}:\d{2}/);
    if (timePartIndex > -1) {
        return stringValue.substring(0, timePartIndex);
    }
    
    return stringValue;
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

  const isPurchase = useMemo(() => title?.includes('ซื้อเชื่อ'), [title]);

  const TEMPLATE_HEADERS: string[] = useMemo(() => {
    let headers = [
        isPurchase ? 'RR' : 'IV', 'วันที่', 'INV', 'รหัสผู้จำหน่าย', 'ชื่อผู้จำหน่าย/บริการ', 'TAXID', 'OR',
        'รหัสสินค้า', 'ชื่อสินค้า', 'จำนวน', 'ราคาต่อหน่วย', 'ส่วนลด', 'ภาษีมูลค่าเพิ่ม', 'จำนวนเงินรวม',
        'รหัสสินค้า Non Vat', 'สินค้า Non Vat', 'จำนวน Non Vat', 'มูลค่าสินค้า/บริการ Non Vat', 'อธิบาย', 'รอบ'
    ];
    
    if (isPurchase) {
      headers[0] = 'RR/เลขที่ใบรับสินค้า';
      headers = headers.map(h => h === 'ราคาต่อหน่วย' ? 'มูลค่าสินค้า/บริการ' : h);
      headers = headers.map(h => h === 'อธิบาย' ? 'หมายเหตุ' : h);
      headers = headers.map(h => h === 'INV' ? 'เลขที่บิล' : h);
      headers = headers.map(h => h === 'จำนวนเงินรวม' ? 'ยอดเงินสุทธิ' : h);
      headers = headers.filter(h => h !== 'ส่วนลด' && h !== 'หมายเหตุ' && h !== 'รอบ' && h !== 'รหัสสินค้า' && h !== 'ชื่อสินค้า');
    } else {
      headers[0] = 'IV/เลขที่เอกสาร';
      headers = headers.map(h => h === 'INV' ? 'อ้างอิง' : h);
      headers = headers.map(h => h === 'จำนวนเงินรวม' ? 'ยอดเงินสุทธิ' : h);
      headers = headers.filter(h => h !== 'รอบ' && h !== 'อธิบาย');
    }

    if (!isPurchase) {
      headers = headers.map(h => h === 'ชื่อผู้จำหน่าย/บริการ' ? 'ชื่อลูกค้า' : h);
      headers = headers.map(h => h === 'รหัสผู้จำหน่าย' ? 'รหัสลูกค้า' : h);
    }
    return headers;
  }, [isPurchase]);
  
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
        
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet, { defval: '' });

        if (jsonData.length === 0) {
            setOriginalSheet({ data: [], headers: [] });
            toast({ variant: "default", title: "Sheet is empty" });
            setIsLoading('idle');
            return;
        }

        const headers = Object.keys(jsonData[0] || {});
        const validHeaders = headers.filter(h => h && !h.startsWith('__EMPTY'));

        setOriginalSheet({ data: jsonData, headers: validHeaders });
        setHeaderMapping(TEMPLATE_HEADERS.reduce((acc, h) => ({ ...acc, [h]: null }), {}));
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
        const wb = xlsx.read(data, { type: 'array'});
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
            // Manually add hardcoded values that are no longer in TEMPLATE_HEADERS
            if (isPurchase) {
              newRow['รหัสสินค้า'] = '5130-01-7';
              newRow['ชื่อสินค้า'] = 'ซื้อสินค้าเพื่อขาย';
            } else {
              newRow['รหัสสินค้า'] = '4100-01';
              newRow['ชื่อสินค้า'] = 'รายได้จากการขายสินค้า';
              newRow['จำนวน'] = 1;
              newRow['ราคาต่อหน่วย'] = ''; // Or some other default
              newRow['ส่วนลด'] = ''; // Or some other default
            }

            for (const templateHeader of TEMPLATE_HEADERS) {
                const sourceHeader = headerMapping[templateHeader];
                let value = '';

                if (sourceHeader && originalRow[sourceHeader] !== undefined) {
                    value = originalRow[sourceHeader];
                }
                
                if (templateHeader === 'วันที่') {
                    newRow[templateHeader] = formatDateValue(value);
                } else {
                    newRow[templateHeader] = value;
                }
            }
            
            // Re-add keys that were filtered out from TEMPLATE_HEADERS but are needed in the final sheet
            if (isPurchase) {
                if (!newRow.hasOwnProperty('จำนวน')) newRow['จำนวน'] = 1;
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
  }, [originalSheet, headerMapping, toast, isPurchase, TEMPLATE_HEADERS]);
  
  useEffect(() => {
      handleProcess();
  }, [headerMapping, originalSheet, handleProcess]);

  const handleSheetChange = (sheetName: string) => {
    if (workbook) {
        setSelectedSheet(sheetName);
        processSheet(workbook, sheetName);
    }
  }


  const processedPreviewContent = useMemo(() => {
    if (!processedData) return '';
    const finalHeaders = [
      ...TEMPLATE_HEADERS,
      ...(isPurchase ? [] : ['รหัสสินค้า', 'ชื่อสินค้า', 'จำนวน', 'ราคาต่อหน่วย', 'ส่วนลด'])
    ].filter((v, i, a) => a.indexOf(v) === i);
    return generatePreviewHtml(processedData, finalHeaders);
  }, [processedData, TEMPLATE_HEADERS, isPurchase]);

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
      // Define the full set of headers for the output file, including the ones not in the mapping UI
      let finalHeaders;
      if (isPurchase) {
        finalHeaders = [
          'RR/เลขที่ใบรับสินค้า', 'วันที่', 'เลขที่บิล', 'รหัสผู้จำหน่าย', 'ชื่อผู้จำหน่าย/บริการ', 'TAXID', 'OR',
          'รหัสสินค้า', 'ชื่อสินค้า', 'จำนวน', 'ภาษีมูลค่าเพิ่ม', 'ยอดเงินสุทธิ',
          'รหัสสินค้า Non Vat', 'สินค้า Non Vat', 'จำนวน Non Vat', 'มูลค่าสินค้า/บริการ Non Vat'
        ];
      } else {
        finalHeaders = [
          'IV/เลขที่เอกสาร', 'วันที่', 'อ้างอิง', 'รหัสลูกค้า', 'ชื่อลูกค้า', 'TAXID', 'OR',
          'รหัสสินค้า', 'ชื่อสินค้า', 'จำนวน', 'ราคาต่อหน่วย', 'ส่วนลด', 'ภาษีมูลค่าเพิ่ม', 'ยอดเงินสุทธิ',
          'รหัสสินค้า Non Vat', 'สินค้า Non Vat', 'จำนวน Non Vat', 'มูลค่าสินค้า/บริการ Non Vat'
        ];
      }


      const worksheet = xlsx.utils.json_to_sheet(processedData, { header: finalHeaders });
      const workbook = xlsx.utils.book_new();
      xlsx.utils.book_append_sheet(workbook, worksheet, "Sheet1");

      const wbout = xlsx.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([wbout], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });

      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      const fileName = file ? file.name.replace(/\.(xlsx|xls|csv)$/, '_iv_mapped.xlsx') : 'iv_mapped.xlsx';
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
                              <SelectValue placeholder="เลือกคอลัมน์ต้นทาง" />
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

    
    

    