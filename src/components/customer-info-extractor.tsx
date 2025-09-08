
"use client";

import * as React from 'react';
import { useState } from 'react';
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Loader2, Sparkles, User, ShoppingCart, Copy, Check } from 'lucide-react';
import { extractCustomerInfo, type CustomerInfoOutput } from '@/ai/flows/extract-customer-info';
import { Separator } from './ui/separator';

export default function CustomerInfoExtractor() {
  const [inputText, setInputText] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [extractedData, setExtractedData] = useState<CustomerInfoOutput | null>(null);
  const [copiedStates, setCopiedStates] = useState<Record<string, boolean>>({});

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

  const handleCopy = (text: string | undefined, key: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      setCopiedStates(prev => ({ ...prev, [key]: true }));
      setTimeout(() => {
        setCopiedStates(prev => ({ ...prev, [key]: false }));
      }, 2000);
      toast({ title: "Copied!", description: `Copied "${key}" to clipboard.` });
    }).catch(err => {
      toast({ variant: 'destructive', title: "Copy Failed", description: "Could not copy text to clipboard." });
    });
  };

  const InfoField = ({ label, value, onCopy, copyKey }: { label: string, value?: string, onCopy: (text: string | undefined, key: string) => void, copyKey: string }) => {
    if (!value) return null;
    return (
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="text-base text-foreground">{value}</p>
        </div>
        <Button variant="ghost" size="icon" onClick={() => onCopy(value, label)}>
          {copiedStates[label] ? <Check className="h-4 w-4 text-green-500" /> : <Copy className="h-4 w-4" />}
        </Button>
      </div>
    );
  };


  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 w-full max-w-6xl mx-auto">
      <Card className="w-full shadow-2xl">
        <CardHeader>
          <CardTitle className="text-2xl font-bold tracking-tight text-primary sm:text-3xl">Customer Info Extractor</CardTitle>
          <CardDescription>วางข้อความข้อมูลลูกค้าที่นี่ แล้ว AI จะทำการสกัดข้อมูลสำคัญให้คุณ</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Textarea
              placeholder="วางข้อความที่คัดลอกมาที่นี่... เช่น ข้อมูลจาก Facebook, LINE"
              className="min-h-[250px] text-base"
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

      <div className="space-y-8">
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
          <>
            <Card>
              <CardHeader className="flex flex-row items-center gap-2">
                <User className="w-6 h-6 text-primary" />
                <CardTitle>ข้อมูลติดต่อ</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <InfoField label="ชื่อ" value={extractedData.customer.name} onCopy={handleCopy} copyKey="ชื่อ" />
                <InfoField label="ที่อยู่" value={extractedData.customer.address} onCopy={handleCopy} copyKey="ที่อยู่" />
                <InfoField label="เบอร์โทร" value={extractedData.customer.phone} onCopy={handleCopy} copyKey="เบอร์โทร" />
                <InfoField label="โซเชียลมีเดีย" value={extractedData.customer.socialMedia} onCopy={handleCopy} copyKey="โซเชียลมีเดีย" />
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center gap-2">
                <ShoppingCart className="w-6 h-6 text-primary" />
                <CardTitle>ข้อมูลการสั่งซื้อ</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {extractedData.order.items.length > 0 && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">รายการ</p>
                    <ul className="list-disc list-inside mt-1 space-y-1">
                      {extractedData.order.items.map((item, index) => (
                        <li key={index} className="text-base text-foreground">{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                <Separator />
                <InfoField label="วิธีชำระเงิน" value={extractedData.order.paymentMethod} onCopy={handleCopy} copyKey="วิธีชำระเงิน" />
                <InfoField label="ราคารวม" value={extractedData.order.totalPrice} onCopy={handleCopy} copyKey="ราคารวม" />
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}
