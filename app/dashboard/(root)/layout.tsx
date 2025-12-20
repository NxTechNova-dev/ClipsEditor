import { ThemeProvider } from "next-themes";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import MobileQuickActions from "@/components/dashboard/MobileQuickActions";
import MobileActionBar from "@/components/dashboard/MobileActionBar";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} forcedTheme="dark">
      <SidebarProvider>
        <AppSidebar />
        <div className="absolute top-[18px] left-10 block md:hidden">
          <SidebarTrigger />
        </div>
        {/* Scrollable content area */}
        <div className="flex-1 overflow-auto bg-[#0a0118] text-white min-h-screen pb-24">
          <MobileQuickActions />
          <div className="px-4 md:px-8">
            {children}
          </div>
        </div>
        <MobileActionBar />
      </SidebarProvider>
    </ThemeProvider>
  );
}
