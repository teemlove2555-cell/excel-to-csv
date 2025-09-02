import ExcelConverter from '@/components/excel-converter';

export default function Home() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center p-4 sm:p-8">
      <ExcelConverter />
    </main>
  );
}
