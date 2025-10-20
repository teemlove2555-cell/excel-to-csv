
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
} from '@/components/ui/sidebar';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FileSpreadsheet, Home, LogOut, ShoppingCart, Users, UserCircle } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth, useUser } from '@/firebase';
import { signOut } from 'firebase/auth';
import { useRouter } from 'next/navigation';
import { useToast } from '@/hooks/use-toast';
import { Button } from '@/components/ui/button';


const menuItems = [
  { href: '/admin', label: 'Excel Converter', icon: Home },
  { href: '/admin/hs', label: 'แยกคอลัมน์', icon: FileSpreadsheet },
  { href: '/admin/hs-single', label: 'HS ขายสด', icon: FileSpreadsheet },
  { href: '/admin/iv', label: 'IV ขายเชื่อ', icon: FileSpreadsheet },
  { href: '/admin/hp', label: 'HP ซื้อสด', icon: FileSpreadsheet },
  { href: '/admin/rr', label: 'RR ซื้อเชื่อ', icon: FileSpreadsheet },
  { href: '/admin/oe', label: 'OE ค่าใช้จ่าย', icon: FileSpreadsheet },
  { href: '/admin/hsst', label: 'HSST ขายสดหลายรายการ', icon: FileSpreadsheet },
  { href: '/admin/ivst', label: 'IVST ขายเชื่อ หลายรายการ', icon: FileSpreadsheet },
  { href: '/admin/hpst', label: 'HPST ซื้อสดหลายรายการ', icon: FileSpreadsheet },
  { href: '/admin/rrst', label: 'RRST ซื้อเชื่อหลายรายการ', icon: FileSpreadsheet },
  { href: '/admin/oest', label: 'OEST ค่าใช้จ่ายหลายรายการ', icon: FileSpreadsheet },
  { href: '/admin/re', label: 'RE รับชำระหนี้', icon: FileSpreadsheet },
  { href: '/admin/ps', label: 'PS จ่ายชำระหนี้', icon: FileSpreadsheet },
  { href: '/admin/marketplace', label: 'Shopee/Tiktok/Lazada', icon: ShoppingCart },
  { href: '/admin/shopee', label: 'Shopee', icon: ShoppingCart },
  { href: '/admin/tiktok', label: 'Tiktok', icon: ShoppingCart },
  { href: '/admin/lazada', label: 'Lazada', icon: ShoppingCart },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const auth = useAuth();
  const { user } = useUser();
  const router = useRouter();
  const { toast } = useToast();

  const handleLogout = async () => {
    try {
      await signOut(auth);
      // This will trigger the onAuthStateChanged listener and middleware
      // to redirect to the login page.
       toast({
        title: 'Logged Out',
        description: 'You have been successfully logged out.',
      });
      router.push('/login');
    } catch (error: any) {
       toast({
        variant: 'destructive',
        title: 'Logout Failed',
        description: error.message,
      });
    }
  };
  
  const currentPage = menuItems.find(item => item.href === pathname)?.label || 'Dashboard';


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
             <SidebarMenuItem>
                <SidebarMenuButton onClick={handleLogout}>
                    <LogOut />
                    Logout
                </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarFooter>
        </Sidebar>
        <SidebarInset>
          <div className="p-4 flex items-center justify-between gap-2 border-b">
            <div className='flex items-center gap-2'>
              <SidebarTrigger />
              <h2 className="text-xl font-semibold">{currentPage}</h2>
            </div>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                      <Avatar className="h-9 w-9">
                          <AvatarImage src={user?.photoURL || ''} alt={user?.displayName || 'User'} />
                          <AvatarFallback>
                              {user?.email?.charAt(0).toUpperCase() || <UserCircle />}
                          </AvatarFallback>
                      </Avatar>
                  </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                      <div className="flex flex-col space-y-1">
                          <p className="text-sm font-medium leading-none">{user?.displayName || 'Guest'}</p>
                          <p className="text-xs leading-none text-muted-foreground">
                              {user?.email}
                          </p>
                      </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onClick={handleLogout}>
                      <LogOut className="mr-2 h-4 w-4" />
                      <span>Log out</span>
                  </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
          <div className="p-4">{children}</div>
        </SidebarInset>
      </SidebarProvider>
  );
}
