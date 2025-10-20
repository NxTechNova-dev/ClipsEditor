"use client"

import { type LucideIcon } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"

interface NavbarFeature {
  key: string;
  title: string;
  isEnabled: boolean;
  isVisible: boolean;
  order: number;
}

export function NavMain({
  items,
}: {
  items: {
    title: string
    url: string
    icon?: React.ElementType
    isActive?: boolean
    key?: string
  }[]
}) {
  const [featureSettings, setFeatureSettings] = useState<Map<string, NavbarFeature>>(new Map());
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeatureSettings();
  }, []);

  const fetchFeatureSettings = async () => {
    try {
      const res = await fetch("/api/admin/navbar-features");
      const data = await res.json();
      
      if (data.features) {
        const settingsMap = new Map();
        data.features.forEach((f: NavbarFeature) => {
          settingsMap.set(f.key, f);
        });
        setFeatureSettings(settingsMap);
      }
    } catch (error) {
      console.error("Error fetching navbar features:", error);
    } finally {
      setLoading(false);
    }
  };

  const getFeatureKey = (title: string): string => {
    return title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
  };

  const shouldShowItem = (item: any): boolean => {
    const key = item.key || getFeatureKey(item.title);
    const setting = featureSettings.get(key);
    if (!setting) return true;
    return setting.isVisible;
  };

  const isItemEnabled = (item: any): boolean => {
    const key = item.key || getFeatureKey(item.title);
    const setting = featureSettings.get(key);
    if (!setting) return true;
    return setting.isEnabled;
  };

  const visibleItems = items.filter(shouldShowItem);

  return (
    <SidebarGroup>
      <SidebarMenu>
        {visibleItems.map((item) => {
          const enabled = isItemEnabled(item);
          
          return (
            <SidebarMenuItem key={item.title}>
              <SidebarMenuButton asChild>
                <a 
                  href={enabled ? item.url : "#"}
                  className={cn(
                    "flex items-center gap-3 px-4 py-3 rounded-md transition-colors relative",
                    !enabled && "opacity-50 cursor-not-allowed",
                    item.isActive && enabled
                      ? "bg-purple-100 text-purple-600" 
                      : enabled
                      ? "hover:bg-gray-100 dark:hover:bg-gray-700"
                      : "hover:bg-gray-50"
                  )}
                  onClick={(e) => !enabled && e.preventDefault()}
                >
                  {item.icon && (
                    <span className={cn(
                      "flex items-center justify-center w-6 h-6",
                      item.isActive && enabled ? "text-purple-600" : enabled ? "text-gray-500" : "text-gray-400"
                    )}>
                      <item.icon size={20} />
                    </span>
                  )}
                  <span className={cn(
                    "text-base font-medium",
                    !enabled && "text-gray-400"
                  )}>
                    {item.title}
                  </span>
                  {!enabled && (
                    <span className="ml-auto px-2 py-0.5 text-xs bg-yellow-100 text-yellow-700 rounded-full font-medium">
                      Upcoming
                    </span>
                  )}
                </a>
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  )
}
