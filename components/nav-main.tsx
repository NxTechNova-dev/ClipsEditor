"use client"

import {
  SidebarGroup,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar"
import { cn } from "@/lib/utils"
import { useState, useEffect } from "react"
import { FeatureKey } from "@/data/featureRegistry"

type FeatureAccessMap = Partial<Record<FeatureKey, boolean>>
type NavItem = {
  title: string
  url: string
  icon?: React.ElementType
  isActive?: boolean
  key?: string
  featureKey?: FeatureKey
}

export function NavMain({
  items,
  label,
}: {
  items: NavItem[]
  label?: string
}) {
  const [featureAccess, setFeatureAccess] = useState<FeatureAccessMap>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchFeatureSettings();
  }, []);

  const fetchFeatureSettings = async () => {
    try {
      const res = await fetch("/api/features/user");
      if (!res.ok) return;

      const data = await res.json();
      if (Array.isArray(data.features)) {
        const map: FeatureAccessMap = {};
        data.features.forEach((feature: { key: FeatureKey; enabled: boolean }) => {
          map[feature.key] = !!feature.enabled;
        });
        setFeatureAccess(map);
      }
    } catch (error) {
      console.error("Error fetching user features:", error);
    } finally {
      setLoading(false);
    }
  };

  const shouldShowItem = (item: NavItem): boolean => {
    if (!item.featureKey) return true;
    if (loading) return false;
    return !!featureAccess[item.featureKey];
  };

  const isItemEnabled = (item: NavItem): boolean => {
    if (!item.featureKey) return true;
    if (loading) return false;
    return !!featureAccess[item.featureKey];
  };

  const visibleItems = items.filter(shouldShowItem);

  if (visibleItems.length === 0) return null;

  return (
    <SidebarGroup>
      {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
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
                      ? "bg-purple-500/20 text-purple-300 border border-purple-500/30"
                      : enabled
                        ? "text-gray-400 hover:bg-white/5 hover:text-white"
                        : "hover:bg-transparent"
                  )}
                  onClick={(e) => !enabled && e.preventDefault()}
                >
                  {item.icon && (
                    <span className={cn(
                      "flex items-center justify-center w-6 h-6",
                      item.isActive && enabled ? "text-purple-300" : enabled ? "text-gray-400 group-hover:text-white" : "text-gray-500"
                    )}>
                      <item.icon size={20} />
                    </span>
                  )}
                  <span className={cn(
                    "text-base font-medium",
                    !enabled && "text-gray-500"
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
