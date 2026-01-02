"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Scissors, FolderOpen, Share2, User } from "lucide-react";

const links = [
  { href: "/dashboard/home", label: "Home", icon: Home },
  { href: "/dashboard/repurpose/clips", label: "Clip", icon: Scissors },
  { href: "/dashboard/media", label: "Library", icon: FolderOpen },
  { href: "/dashboard/social-dashboard", label: "Schedule", icon: Share2 },
  { href: "/dashboard/account", label: "Profile", icon: User },
];

export function MobileActionBar() {
  const pathname = usePathname();

  return (
    <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0b0b12]/95 backdrop-blur-xl border-t border-white/10">
      <div className="flex items-center justify-between px-3 py-2">
        {links.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className="flex-1 flex flex-col items-center gap-1 py-2 text-xs text-white/70 hover:text-white"
            >
              <div
                className={`flex items-center justify-center h-10 w-10 rounded-full transition-colors ${
                  isActive ? "bg-white/15 text-white" : "bg-white/5 text-white/80"
                }`}
                aria-label={item.label}
              >
                <Icon size={18} />
              </div>
              <span className={isActive ? "text-white font-medium" : "text-white/70"}>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

export default MobileActionBar;
