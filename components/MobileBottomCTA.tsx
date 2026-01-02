"use client";

import Link from "next/link";
import { motion } from "framer-motion";

/**
 * Mobile-first floating CTA to accelerate sign-up → first clip.
 * Positioned above the urgency banner (bottom spacing) and hidden on desktop.
 */
export function MobileBottomCTA() {
  // Positioned above the urgency banner to avoid overlap; only visible on small screens.
  return (
    <motion.div
      initial={{ y: 40, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.25 }}
      className="fixed bottom-20 inset-x-0 z-40 px-4 md:hidden"
    >
      <div className="mx-auto max-w-md rounded-2xl bg-white/10 backdrop-blur-lg border border-white/15 shadow-2xl p-4 flex items-center justify-between gap-3">
        <div className="text-sm text-white/80 leading-tight">
          <p className="font-semibold text-white">Start your first clip</p>
          <p className="text-xs text-white/70">Upload or paste a link — AI auto-finds hooks.</p>
        </div>
        <Link
          href="/sign-up"
          className="shrink-0 bg-[#FFD700] text-black font-semibold px-4 py-2 rounded-full text-sm shadow-md hover:bg-[#f4c800] transition-colors"
        >
          Start
        </Link>
      </div>
    </motion.div>
  );
}

export default MobileBottomCTA;
