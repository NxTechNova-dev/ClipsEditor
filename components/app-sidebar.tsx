"use client"

import * as React from "react"
import {
  AudioWaveform,
  BookOpen,
  Bot,
  Command,
  DollarSign,
  Frame,
  GalleryVerticalEnd,
  HomeIcon,
  LayoutDashboard,
  Map,
  PieChart,
  Settings2,
  SquareTerminal,
  Share2,
  BarChart,
  Code2,
  Edit3,
  Video,
  FolderOpen,
  BarChart3,
  Palette,
  User,
  HelpCircle,
  Database
} from "lucide-react"

import { NavMain } from "@/components/nav-main"
import { NavProjects } from "@/components/nav-projects"
import { NavUser } from "@/components/nav-user"
import { UserCredits } from "@/components/user-credits"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar"
import Link from "next/link"
import { CompanyLogo } from "./company-logo"
import { useSession } from 'next-auth/react'
import { GrSchedule } from "react-icons/gr"
import { MdAutoFixNormal } from "react-icons/md"
import { usePathname, useRouter } from 'next/navigation'
import { useLogoContext } from "@/context/LogoContext"
import { Role, ROUTES } from "@/lib/constants"
import { useState, useEffect } from "react"
import { FeatureKey } from "@/data/featureRegistry"

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
  const { data: session, status } = useSession()
  const { state } = useSidebar()
  const pathname = usePathname()
  const { branding } = useLogoContext()
  const [isAdmin, setIsAdmin] = useState(false)
  const router = useRouter()
  
  const isCollapsed = state === "collapsed"
  
  // Check if user is admin based on session data
  useEffect(() => {
    // Set admin status based on session rather than localStorage
    if (session?.user?.role === Role.ADMIN) {
      setIsAdmin(true)
    } else {
      setIsAdmin(false)
    }
    
    // If session status is loading, don't do anything yet
    if (status === 'loading') return
    
    // If not authenticated, redirect to login
    if (status === 'unauthenticated' && !pathname.includes('/login') && !pathname.includes('/sign-up')) {
      router.push('/login')
    }
  }, [session, status, pathname, router])

  // This is sample data.
  const data = {
    user: {
      name: session?.user?.name || "",
      email: session?.user?.email || "",
      avatar: session?.user?.image || "/default-avatar.png",
      id: session?.user?.id || "user-1",
    },
    logo: {
      logo: "/editurLogo.png",
      name: branding.siteName,
      link: "/dashboard/home"
    },
    navMain: [
      {
        title: "Home",
        url: "/dashboard/home",
        icon: HomeIcon,
        isActive: pathname === "/dashboard/home",
        key: "home",
      },
      {
        title: "My Videos",
        url: "/dashboard/videos",
        icon: Video,
        isActive: pathname === "/dashboard/videos",
        key: "my-videos",
        featureKey: FeatureKey.ai_clip_generation,
      },
      {
        title: "Editor",
        url: "/dashboard/edit",
        icon: Edit3,
        isActive: pathname.startsWith("/dashboard/edit"),
        key: "editor",
        featureKey: FeatureKey.ai_clip_generation,
      },
      {
        title: "Faceless Video",
        url: "/dashboard/home?feature=faceless",
        icon: MdAutoFixNormal,
        isActive: pathname === "/dashboard/home",
        key: "faceless-video",
        featureKey: FeatureKey.faceless_video,
      },
      {
        title: "API",
        url: ROUTES.API_DASHBOARD,
        icon: Code2,
        isActive: pathname === ROUTES.API_DASHBOARD,
        key: "api",
        featureKey: FeatureKey.api_access,
      },
      {
        title: "Publish & Schedule",
        url: "/dashboard/schedule",
        icon: GrSchedule,
        isActive: pathname === "/dashboard/schedule",
        key: "publish-schedule",
        featureKey: FeatureKey.direct_publishing,
      },
      {
        title: "Social Accounts",
        url: "/dashboard/social-accounts",
        icon: Share2,
        isActive: pathname === "/dashboard/social-accounts",
        key: "social-accounts",
        featureKey: FeatureKey.social_accounts,
      },
      {
        title: "Social Dashboard",
        url: "/dashboard/social-dashboard",
        icon: BarChart,
        isActive: pathname === "/dashboard/social-dashboard",
        key: "social-dashboard",
        featureKey: FeatureKey.analytics_dashboard,
      },
      {
        title: "Credits & Add-ons",
        url: "/dashboard/credits",
        icon: DollarSign,
        isActive: pathname === "/dashboard/credits",
        key: "credits",
      },
      {
        title: "Analytics",
        url: "/dashboard/analytics",
        icon: BarChart3,
        isActive: pathname === "/dashboard/analytics",
        key: "analytics",
        featureKey: FeatureKey.analytics_dashboard,
      },
      {
        title: "Templates",
        url: "/dashboard/templates",
        icon: Palette,
        isActive: pathname === "/dashboard/templates",
        key: "templates",
        featureKey: FeatureKey.templates_library,
      },
      {
        title: "Account",
        url: `/dashboard/account/${session?.user?.id || 'user-1'}`,
        icon: User,
        isActive: pathname.startsWith("/dashboard/account"),
        key: "account",
      },
      {
        title: "Storage",
        url: "/dashboard/storage",
        icon: Database,
        isActive: pathname === "/dashboard/storage",
        key: "storage",
        featureKey: FeatureKey.storage_management,
      },
      {
        title: "Help",
        url: "/dashboard/help",
        icon: HelpCircle,
        isActive: pathname === "/dashboard/help",
        key: "help",
      },
      {
        title: "Subscription",
        url: "/dashboard/pricing",
        icon: DollarSign,
        isActive: pathname === "/dashboard/pricing",
        key: "subscription",
      },
    ],
    projects: [
      {
        name: "Design Engineering",
        url: "#",
        icon: Frame,
      },
      {
        name: "Sales & Marketing",
        url: "#",
        icon: PieChart,
      },
      {
        name: "Travel",
        url: "#",
        icon: Map,
      },
    ],
  }

  // Weather widget data
  const weatherData = {
    temperature: "26°C",
    condition: "Haze",
    alert: 3
  }

  return (
    <Sidebar collapsible="icon" {...props}>
      <div className="absolute top-5 right-3 hidden sm:block">
        <SidebarTrigger />
      </div>
      <SidebarHeader className="pt-4 pb-2">
        <CompanyLogo teams={data.logo} />
      </SidebarHeader>
      <SidebarContent>
        <NavMain items={data.navMain} />
        {/* Admin Dashboard Button - Only visible on mobile for admin users */}
        {isAdmin && (
          <div className="px-4 py-2 sm:hidden">
            <h1 className="pl-1">Admin</h1>
            <Link href="/admin/dashboard" className="flex items-center gap-2 px-3 py-2 rounded-md ">
              <LayoutDashboard size={20} className="mr-2"/>
              <span>Admin Dashboard</span>
            </Link>
          </div>
        )}
        {/* <NavProjects projects={data.projects} /> */}
      </SidebarContent>
      <SidebarFooter className="flex flex-col gap-4">
        <UserCredits collapsed={isCollapsed} />
        <NavUser user={data?.user} />
        
        
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}
