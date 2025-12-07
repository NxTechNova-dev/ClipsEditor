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
  Database,
  Lightbulb,
  Ghost,
  Megaphone,
  Film,
  Scissors,
  Wand2,
  Music,
  Mic,
  Clapperboard,
  Crop,
  Layers,
  Sparkles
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
    // 1. Dashboard Main
    navMain: [
      {
        title: "Home",
        url: "/dashboard/home",
        icon: HomeIcon,
        isActive: pathname === "/dashboard/home",
        key: "home",
      },
      {
        title: "Media Library",
        url: "/dashboard/media",
        icon: FolderOpen,
        isActive: pathname === "/dashboard/media",
        key: "media-library",
      },
      {
        title: "My Videos",
        url: "/dashboard/videos",
        icon: Video,
        isActive: pathname === "/dashboard/videos",
        key: "my-videos",
        featureKey: FeatureKey.ai_clip_generation,
      },
    ],
    // 2. Create New
    createNew: [
      {
        title: "Video from Idea",
        url: "/dashboard/create/idea",
        icon: Lightbulb,
        isActive: pathname === "/dashboard/create/idea",
        key: "create-idea",
      },
      {
        title: "Talking Head (AI)",
        url: "/dashboard/create/talking-head",
        icon: User,
        isActive: pathname === "/dashboard/create/talking-head",
        key: "create-talking-head",
      },
      {
        title: "Faceless Video",
        url: "/dashboard/create/faceless",
        icon: Ghost,
        isActive: pathname === "/dashboard/create/faceless",
        key: "create-faceless",
      },
      {
        title: "Ads / Scripts",
        url: "/dashboard/create/ads",
        icon: Megaphone,
        isActive: pathname === "/dashboard/create/ads",
        key: "create-ads",
      },
      {
        title: "B-Roll Generator",
        url: "/dashboard/create/b-roll",
        icon: Film,
        isActive: pathname === "/dashboard/create/b-roll",
        key: "create-broll",
      },
    ],
    // 3. Repurpose
    repurpose: [
      {
        title: "Long → Short",
        url: "/dashboard/repurpose/clips",
        icon: Scissors,
        isActive: pathname === "/dashboard/repurpose/clips",
        key: "repurpose-clips",
      },
      {
        title: "Auto-Caption",
        url: "/dashboard/repurpose/captions",
        icon: Bot,
        isActive: pathname === "/dashboard/repurpose/captions",
        key: "repurpose-captions",
      },
      {
        title: "Social Resizing",
        url: "/dashboard/repurpose/resize",
        icon: Crop,
        isActive: pathname === "/dashboard/repurpose/resize",
        key: "repurpose-resize",
      },
    ],
    // 4. Edit & Enhance
    editEnhance: [
      {
        title: "Editor",
        url: "/dashboard/edit",
        icon: Edit3,
        isActive: pathname.startsWith("/dashboard/edit"),
        key: "editor",
      },
      {
        title: "Add Music",
        url: "/dashboard/enhance/music",
        icon: Music,
        isActive: pathname === "/dashboard/enhance/music",
        key: "enhance-music",
      },
      {
        title: "Audio Cleanup",
        url: "/dashboard/enhance/audio",
        icon: Mic,
        isActive: pathname === "/dashboard/enhance/audio",
        key: "enhance-audio",
      },
    ],
    // 5. Data / Utils
    utils: [
      {
        title: "Templates",
        url: "/dashboard/templates",
        icon: Palette,
        isActive: pathname === "/dashboard/templates",
        key: "templates",
      },
      {
        title: "Analytics",
        url: "/dashboard/analytics",
        icon: BarChart3,
        isActive: pathname === "/dashboard/analytics",
        key: "analytics",
      },
      {
        title: "Storage",
        url: "/dashboard/storage",
        icon: Database,
        isActive: pathname === "/dashboard/storage",
        key: "storage",
      },
    ]
  }

  // Weather widget data
  const weatherData = {
    temperature: "26°C",
    condition: "Haze",
    alert: 3
  }

  return (
    <Sidebar collapsible="icon" {...props} className="border-r border-border/50 bg-background">
      <div className="absolute top-5 right-3 hidden sm:block">
        <SidebarTrigger />
      </div>
      <SidebarHeader className="pt-4 pb-2">
        <CompanyLogo teams={data.logo} />
      </SidebarHeader>
      <SidebarContent className="gap-0">
        <NavMain items={data.navMain} />

        <NavMain label="Create New" items={data.createNew} />
        <NavMain label="Repurpose" items={data.repurpose} />
        <NavMain label="Edit & Enhance" items={data.editEnhance} />

        <NavMain label="Library & Data" items={data.utils} />

        {/* Admin Dashboard Button - Only visible on mobile for admin users */}
        {isAdmin && (
          <div className="px-4 py-2 sm:hidden">
            <h1 className="pl-1">Admin</h1>
            <Link href="/admin/dashboard" className="flex items-center gap-2 px-3 py-2 rounded-md ">
              <LayoutDashboard size={20} className="mr-2" />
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
