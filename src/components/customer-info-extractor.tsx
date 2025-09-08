
"use client";

import * as React from 'react';
import { useState } from 'react';
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Sparkles, Copy, Check } from 'lucide-react';
import { extractCustomerInfo, type CustomerInfoOutput } from '@/ai/flows/extract-customer-info';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

export default function CustomerInfoExtractor() {
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<CustomerInfoOutput | null>(null);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  const { toast } = useToast();

  const handleExtract = async () => {
    if (!inputText.trim()) {
      toast({
        variant: "destructive",
        title: "No Input",
        description: "Please paste some text to extract information from.",
      });
      return;
    }

    setIsLoading(true);
    setError(null);
    setExtractedData(null);

    try {
      const result = await extractCustomerInfo(inputText);
      setExtractedData(result);
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : "An unknown error occurred during extraction.";
      setError(errorMessage);
      toast({
        variant: "destructive",
        title: "Extraction Error",
        description: errorMessage,
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleCopy = () => {
    if (!extractedData) return;

    const headers = ["ชื่อ", "ที่อยู่", "เบอร์โทร", "โซเชียลมีเดีย", "รายการ", "วิธีชำระเงิน", "ราคารวม"];
    const values = [
      extractedData.customer.name,
      extractedData.customer.address,
      extractedData.customer.phone,
      extractedData.customer.socialMedia,
      extractedData.order.items.join(', '),
      extractedData.order.paymentMethod,
      extractedData.order.totalPrice,
    ].map(v => `"${(v || '').toString().replace(/"/g, '""')}"`).join('\t'); // Handle quotes and ensure string conversion

    const tsv = [headers.join('\t'), values].join('\n');

    navigator.clipboard.writeText(tsv).then(() => {
      setIsCopied(true);
      setTimeout(() => setIsCopied(false), 2000);
      toast({ title: "คัดลอกแล้ว!", description: "ข้อมูลพร้อมสำหรับนำไปวางใน Excel" });
    }).catch(err => {
      toast({ variant: 'destructive', title: "Copy Failed", description: "Could not copy text to clipboard." });
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 w-full max-w-7xl mx-auto">
      <Card className="w-full shadow-2xl lg:col-span-2">
        <CardHeader>
          <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Customer Info Extractor</CardTitle>
          <CardDescription>วางข้อความข้อมูลลูกค้าที่นี่ แล้ว AI จะทำการสกัดข้อมูลสำคัญให้คุณ</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Textarea
              placeholder="วางข้อความที่คัดลอกมาที่นี่... เช่น ข้อมูลจาก Facebook, LINE"
              className="min-h-[300px] text-base"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              disabled={isLoading}
            />
            <Button onClick={handleExtract} disabled={isLoading} className="w-full" size="lg">
              {isLoading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="mr-2 h-4 w-4" />
              )}
              {isLoading ? 'กำลังสกัดข้อมูล...' : 'สกัดข้อมูลด้วย AI'}
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="lg:col-span-3">
        <Card className="h-full">
            <CardHeader>
                <div className="flex items-center justify-between">
                    <CardTitle>ข้อมูลที่สกัดแล้ว</CardTitle>
                    {extractedData && (
                        <Button variant="outline" onClick={handleCopy}>
                            {isCopied ? <Check className="mr-2 h-4 w-4 text-green-500" /> : <Copy className="mr-2 h-4 w-4" />}
                            {isCopied ? 'คัดลอกแล้ว' : 'คัดลอกเป็นตาราง'}
                        </Button>
                    )}
                </div>
                <CardDescription>
                    นี่คือข้อมูลที่ AI สกัดจากข้อความที่คุณป้อน
                </CardDescription>
            </CardHeader>
            <CardContent>
                {isLoading && (
                  <div className="flex flex-col items-center justify-center p-8 space-y-4 h-full">
                    <Loader2 className="w-12 h-12 text-primary animate-spin" />
                    <p className="text-lg font-semibold text-muted-foreground">AI กำลังทำงาน...</p>
                    <p className="text-sm text-muted-foreground">กรุณารอสักครู่ ระบบกำลังวิเคราะห์ข้อมูลของคุณ</p>
                  </div>
                )}
                
                {error && !isLoading && (
                    <div className="p-4 border rounded-lg bg-destructive/10 text-destructive flex items-center justify-center h-full">
                        <p>เกิดข้อผิดพลาด: {error}</p>
                    </div>
                )}

                {extractedData && !isLoading && (
                    <Table>
                        <TableHeader>
                            <TableRow>
                                <TableHead>หัวข้อ</TableHead>
                                <TableHead>ข้อมูล</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            <TableRow>
                                <TableCell className="font-medium">ชื่อ</TableCell>
                                <TableCell>{extractedData.customer.name}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell className="font-medium">ที่อยู่</TableCell>
                                <TableCell>{extractedData.customer.address}</TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell className="font-medium">เบอร์โทร</TableCell>
                                <TableCell>{extractedData.customer.phone}</TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell className="font-medium">โซเชียลมีเดีย</TableCell>
                                <TableCell>{extractedData.customer.socialMedia}</TableCell>
                            </TableRow>
                            <TableRow>
                                <TableCell className="font-medium">รายการ</TableCell>
                                <TableCell>
                                    <div className="flex flex-col gap-1">
                                        {extractedData.order.items.map((item, index) => (
                                            <Badge key={index} variant="secondary">{item}</Badge>
                                        ))}
                                    </div>
                                </TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell className="font-medium">วิธีชำระเงิน</TableCell>
                                <TableCell>{extractedData.order.paymentMethod}</TableCell>
                            </TableRow>
                             <TableRow>
                                <TableCell className="font-medium">ราคารวม</TableCell>
                                <TableCell className="font-semibold text-primary">{extractedData.order.totalPrice}</TableCell>
                            </TableRow>
                        </TableBody>
                    </Table>
                )}

                {!isLoading && !error && !extractedData && (
                    <div className="text-center text-muted-foreground py-12">
                        <p>ผลลัพธ์จะแสดงที่นี่หลังจากทำการสกัดข้อมูล</p>
                    </div>
                )}
            </CardContent>
        </Card>
      </div>
    </div>
  );
}
