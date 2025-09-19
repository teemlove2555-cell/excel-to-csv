
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

export default function ManageUsersPage() {
  return (
    <div className="w-full">
      <Card>
        <CardHeader>
          <CardTitle>จัดการผู้ใช้งาน</CardTitle>
          <CardDescription>
            หน้านี้สำหรับจัดการข้อมูลผู้ใช้งานในระบบ เช่น เพิ่ม, แก้ไข, หรือลบผู้ใช้งาน
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p>เนื้อหาสำหรับจัดการผู้ใช้งานจะแสดงที่นี่</p>
        </CardContent>
      </Card>
    </div>
  );
}
