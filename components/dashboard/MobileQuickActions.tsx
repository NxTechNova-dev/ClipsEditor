"use client";

import Link from "next/link";
import { Zap, UploadCloud, Scissors, CalendarDays } from "lucide-react";

const actions = [
  {
    href: "/dashboard/repurpose/clips",
    title: "Auto-clip",
    description: "AI finds hooks from your video",
    icon: Scissors,
  },
  {
    href: "/dashboard/media",
    title: "Upload/Link",
    description: "Drop a file or paste a URL",
    icon: UploadCloud,
  },
  {
    href: "/dashboard/social-dashboard",
    title: "Schedule",
    description: "Post to TikTok/YouTube",
    icon: CalendarDays,
  },
];

export function MobileQuickActions() {
  return (
    <div className="md:hidden px-4 pt-4 pb-2 space-y-3 bg-[#0a0118]">
      <div className="flex items-center gap-2 text-white">
        <Zap size={18} className="text-yellow-400" />
        <p className="text-sm font-semibold">Jump back in</p>
      </div>
      <div className="grid grid-cols-1 gap-3">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-3 hover:border-white/20 transition-colors"
            >
              <div className="h-10 w-10 rounded-lg bg-white/10 flex items-center justify-center text-white">
                <Icon size={18} />
              </div>
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-white">{action.title}</span>
                <span className="text-xs text-white/70">{action.description}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default MobileQuickActions;
