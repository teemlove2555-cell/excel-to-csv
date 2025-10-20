
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function TrackingPage() {
  return (
    <div className="w-full">
      <Card>
        <CardHeader>
          <CardTitle>ระบบติดตามงาน</CardTitle>
          <CardDescription>
            หน้านี้สำหรับติดตามสถานะและรายละเอียดของงานต่างๆ
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>เนื้อหาของระบบติดตามงานจะแสดงที่นี่</p>
        </CardContent>
      </Card>
    </div>
  );
}
