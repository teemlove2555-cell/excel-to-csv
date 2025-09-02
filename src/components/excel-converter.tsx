"use client";

import { useState, useRef, useCallback, useMemo } from 'react';
import * as xlsx from 'xlsx';
import { stringify } from 'csv-stringify/sync';
import { useToast } from "@/hooks/use-toast";
import { filterExcelData } from '@/ai/flows/filter-excel-data-with-llm';

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Upload, FileCheck2, Loader2, Download, Table, X } from 'lucide-react';

type ParsedSheet = {
  data: any[];
  headers: string[];
};

export default function ExcelConverter() {
  const [file, setFile] = useState<File | null>(null);
  const [sheetData, setSheetData] = useState<ParsedSheet | null>(null);
  const [selectedHeaders, setSelectedHeaders] = useState<Record<string, boolean>>({});
  const [previewContent, setPreviewContent] = useState<string>('');
  const [dataForCsv, setDataForCsv] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<'idle' | 'reading' | 'generating'>('idle');
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();

  const handleFileSelect = () => {
    fileInputRef.current?.click();
  };

  const resetState = () => {
    setFile(null);
    setSheetData(null);
    setSelectedHeaders({});
    setPreviewContent('');
    setDataForCsv([]);
    setError(null);
    setIsLoading('idle');
    if (fileInputRef.current) {
        fileInputRef.current.value = '';
    }
  };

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
        const workbook = xlsx.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const jsonData: any[] = xlsx.utils.sheet_to_json(worksheet);

        if (jsonData.length === 0) {
            throw new Error("The selected sheet is empty.");
        }

        const headers = Object.keys(jsonData[0]);
        setSheetData({ data: jsonData, headers });
        setSelectedHeaders(headers.reduce((acc, h) => ({ ...acc, [h]: true }), {}));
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
  
  const activeSelectedHeaders = useMemo(() => 
    Object.keys(selectedHeaders).filter(header => selectedHeaders[header]),
    [selectedHeaders]
  );

  const handleGeneratePreview = useCallback(async () => {
    if (!sheetData || activeSelectedHeaders.length === 0) {
      toast({
        variant: "destructive",
        title: "Selection Required",
        description: "Please select at least one column to preview.",
      });
      return;
    }

    setIsLoading('generating');
    setPreviewContent('');
    setError(null);

    // Filter data on client for reliable CSV download
    const filteredForCsv = sheetData.data.map(row => 
        activeSelectedHeaders.reduce((acc, header) => {
            if (row[header] !== undefined) {
                acc[header] = row[header];
            }
            return acc;
        }, {} as Record<string, any>)
    );
    setDataForCsv(filteredForCsv);

    try {
      const result = await filterExcelData({
        excelData: JSON.stringify(sheetData.data),
        selectedHeaders: activeSelectedHeaders,
      });
      setPreviewContent(result.filteredDataPreview);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "Failed to generate AI preview.";
       setError(errorMessage);
       toast({
        variant: "destructive",
        title: "AI Preview Error",
        description: errorMessage,
       });
    } finally {
        setIsLoading('idle');
    }
  }, [sheetData, activeSelectedHeaders, toast]);

  const handleDownload = () => {
    if(dataForCsv.length === 0) {
        toast({
            variant: "destructive",
            title: "No Data",
            description: "There is no data to download.",
        });
        return;
    }
    
    try {
        const csv = stringify(dataForCsv, { header: true });
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);
        link.setAttribute('href', url);
        const fileName = file ? file.name.replace(/\.(xlsx|xls)$/, '.csv') : 'data.csv';
        link.setAttribute('download', fileName);
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    } catch (err) {
        const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during CSV generation.";
        toast({
            variant: "destructive",
            title: "Download Error",
            description: errorMessage,
        });
    }
  };

  return (
    <Card className="w-full max-w-4xl mx-auto shadow-2xl">
      <CardHeader>
        <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Excel to CSV Converter</CardTitle>
        <CardDescription>Upload an Excel file, select columns, and download as a CSV.</CardDescription>
      </CardHeader>

      <CardContent className="space-y-6">
        {!file && (
          <div className="flex flex-col items-center justify-center p-8 border-2 border-dashed rounded-lg border-border hover:border-primary transition-colors">
            <Upload className="w-12 h-12 text-muted-foreground mb-4" />
            <Button onClick={handleFileSelect} disabled={isLoading !== 'idle'}>
              {isLoading === 'reading' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
              {isLoading === 'reading' ? 'Reading File...' : 'Upload Excel File'}
            </Button>
            <p className="text-xs text-muted-foreground mt-2">.xlsx or .xls files only</p>
            <input type="file" ref={fileInputRef} onChange={handleFileChange} className="hidden" accept=".xlsx, .xls" />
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
                                {sheetData ? `${sheetData.data.length} rows found.` : 'Ready to process.'}
                            </p>
                        </div>
                    </div>
                    <Button variant="ghost" size="icon" onClick={resetState}>
                        <X className="h-4 w-4" />
                        <span className="sr-only">Clear file</span>
                    </Button>
                </div>
            </div>
        )}

        {sheetData && (
          <>
            <Separator />
            <div>
              <h3 className="text-lg font-semibold mb-2">2. Select Columns</h3>
              <p className="text-sm text-muted-foreground mb-4">Choose the columns you want to include in your CSV file.</p>
              <ScrollArea className="h-48 p-4 border rounded-md">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                  {sheetData.headers.map(header => (
                    <div key={header} className="flex items-center space-x-2">
                      <Checkbox
                        id={header}
                        checked={selectedHeaders[header] || false}
                        onCheckedChange={(checked) => setSelectedHeaders(prev => ({...prev, [header]: !!checked}))}
                      />
                      <Label htmlFor={header} className="font-normal cursor-pointer">{header}</Label>
                    </div>
                  ))}
                </div>
              </ScrollArea>
            </div>

            <div className="flex justify-center">
                 <Button onClick={handleGeneratePreview} disabled={isLoading === 'generating' || activeSelectedHeaders.length === 0} size="lg">
                    {isLoading === 'generating' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Table className="mr-2 h-4 w-4" />}
                    {isLoading === 'generating' ? 'Generating Preview...' : 'Generate Preview'}
                </Button>
            </div>
          </>
        )}

        {previewContent && (
            <>
                <Separator />
                <div>
                    <h3 className="text-lg font-semibold mb-2">3. Data Preview</h3>
                    <p className="text-sm text-muted-foreground mb-4">This is an AI-generated preview of your selected data.</p>
                    <ScrollArea className="h-64 border rounded-md">
                        <div className="p-1 preview-table" dangerouslySetInnerHTML={{ __html: previewContent }} />
                    </ScrollArea>
                </div>
            </>
        )}
      </CardContent>

      {(previewContent || dataForCsv.length > 0) && (
        <CardFooter className="bg-muted/30 py-4 px-6 rounded-b-lg">
            <div className="flex w-full justify-center">
                 <Button onClick={handleDownload} disabled={dataForCsv.length === 0} size="lg">
                    <Download className="mr-2 h-4 w-4" />
                    Download CSV
                </Button>
            </div>
        </CardFooter>
      )}
    </Card>
  );
}
