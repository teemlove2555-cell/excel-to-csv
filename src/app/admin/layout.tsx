
'use client';
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
  SidebarTrigger,
  SidebarInset,
  SidebarMenuSkeleton,
} from '@/components/ui/sidebar';
import { FileSpreadsheet, Home, LogOut, ShoppingCart, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/use-auth';


const allMenuItems = [
  { href: '/admin', label: 'Excel Converter', icon: Home, roles: ['admin', 'user'] },
  { href: '/admin/hs', label: 'แยกคอลัมน์', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/hs-single', label: 'HS ขายสด', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/iv', label: 'IV ขายเชื่อ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/hp', label: 'HP ซื้อสด', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/rr', label: 'RR ซื้อเชื่อ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/oe', label: 'OE ค่าใช้จ่าย', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/hsst', label: 'HSST ขายสดหลายรายการ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/ivst', label: 'IVST ขายเชื่อ หลายรายการ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/hpst', label: 'HPST ซื้อสดหลายรายการ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/rrst', label: 'RRST ซื้อเชื่อหลายรายการ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/oest', label: 'OEST ค่าใช้จ่ายหลายรายการ', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/re', label: 'RE รับชำระหนี้', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/ps', label: 'PS จ่ายชำระหนี้', icon: FileSpreadsheet, roles: ['admin', 'user'] },
  { href: '/admin/marketplace', label: 'Shopee/Tiktok/Lazada', icon: ShoppingCart, roles: ['admin', 'user'] },
  { href: '/admin/shopee', label: 'Shopee', icon: ShoppingCart, roles: ['admin', 'user'] },
  { href: '/admin/tiktok', label: 'Tiktok', icon: ShoppingCart, roles: ['admin', 'user'] },
  { href: '/admin/lazada', label: 'Lazada', icon: ShoppingCart, roles: ['admin', 'user'] },
  { href: '/admin/manage-users', label: 'จัดการผู้ใช้งาน', icon: Users, roles: ['admin'] },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  
  const menuItems = allMenuItems.filter(item => user?.role && item.roles.includes(user.role));

  const currentPage = menuItems.find(item => item.href === pathname)?.label || 'Dashboard';

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
  };
  
  if (isLoading) {
    return (
        <SidebarProvider>
            <Sidebar>
                <SidebarHeader>
                     <div className="flex items-center gap-2">
                        <FileSpreadsheet className="w-6 h-6 text-primary" />
                        <h1 className="text-lg font-semibold">Excel Tool</h1>
                    </div>
                </SidebarHeader>
                <SidebarContent>
                    <div className="flex flex-col gap-2 p-2">
                        <SidebarMenuSkeleton showIcon />
                        <SidebarMenuSkeleton showIcon />
                        <SidebarMenuSkeleton showIcon />
                    </div>
                </SidebarContent>
            </Sidebar>
             <SidebarInset>
              <div className="p-4 flex items-center gap-2 border-b">
                <SidebarTrigger />
                <h2 className="text-xl font-semibold">Loading...</h2>
              </div>
              <div className="p-4">{children}</div>
            </SidebarInset>
        </SidebarProvider>
    )
  }

  return (
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="w-6 h-6 text-primary" />
              <h1 className="text-lg font-semibold">Excel Tool</h1>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.href}>
                  <Link href={item.href} passHref>
                    <SidebarMenuButton asChild isActive={pathname === item.href}>
                      <div>
                        <item.icon />
                        {item.label}
                      </div>
                    </SidebarMenuButton>
                  </Link>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarContent>
          <SidebarFooter>
             <SidebarMenu>
                <SidebarMenuItem>
                    <SidebarMenuButton onClick={handleLogout}>
                        <LogOut />
                        ออกจากระบบ
                    </SidebarMenuButton>
                </SidebarMenuItem>
             </SidebarMenu>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <div className="p-4 flex items-center gap-2 border-b">
            <SidebarTrigger />
            <h2 className="text-xl font-semibold">{currentPage}</h2>
          </div>
          <div className="p-4">{children}</div>
        </SidebarInset>
      </SidebarProvider>
  );
}
