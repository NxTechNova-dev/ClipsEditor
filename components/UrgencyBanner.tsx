"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useState, useEffect } from "react";

const UrgencyBanner = () => {
  const [banner, setBanner] = useState<any>(null);
  const [timeLeft, setTimeLeft] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const fetchBanner = async () => {
      try {
        const res = await fetch("/api/urgency-banner");
        if (res.ok) {
          const data = await res.json();
          if (data) {
            setBanner(data);
            setIsVisible(true);
            if (data.endDate) {
              const end = new Date(data.endDate).getTime();
              const now = new Date().getTime();
              const diff = Math.max(0, Math.floor((end - now) / 1000));
              setTimeLeft(diff);
            } else {
              // Default 3 hours if no end date
              setTimeLeft(3 * 60 * 60);
            }
          }
        }
      } catch (error) {
        console.error("Failed to fetch banner", error);
      }
    };
    fetchBanner();
  }, []);

  useEffect(() => {
    if (timeLeft <= 0) return;
    const timer = setInterval(() => {
      setTimeLeft(prev => prev > 0 ? prev - 1 : 0);
    }, 1000);
    return () => clearInterval(timer);
  }, [timeLeft]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isVisible || !banner) return null;

  return (
    <motion.div
      initial={{ y: 100, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 100, opacity: 0 }}
      className="fixed bottom-0 left-0 right-0 z-50 bg-white text-black p-3 sm:p-4 shadow-[0_-10px_40px_rgba(0,0,0,0.1)] border-t border-purple-100"
    >
      <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 relative">
        <button
          onClick={() => setIsVisible(false)}
          className="absolute top-0 right-0 p-2 sm:hidden text-gray-400 hover:text-black"
        >
          ×
        </button>

        <div className="flex items-center gap-3 sm:gap-4 w-full sm:w-auto">
          <span className="text-2xl hidden sm:block">⏰</span>
          <div className="flex flex-col sm:block text-center sm:text-left w-full sm:w-auto">
            <p className="font-bold text-base sm:text-lg leading-tight">
              {banner.text} {timeLeft > 0 && <span className="text-purple-600">expires in {formatTime(timeLeft)}</span>}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-center">
          <Link href={banner.link || "/dashboard"} className="w-full sm:w-auto">
            <button className="w-full sm:w-auto bg-[#FFD700] hover:bg-[#F59E0B] text-black font-bold py-2 sm:py-3 px-6 rounded-lg transition-all duration-300 hover:scale-105 shadow-md text-sm sm:text-base whitespace-nowrap">
              {banner.btnText || "🚀 Claim Now"}
            </button>
          </Link>
          <button
            onClick={() => setIsVisible(false)}
            className="hidden sm:block text-black/50 hover:text-black text-2xl px-2"
          >
            ×
          </button>
        </div>
      </div>
    </motion.div>
  );
};

export default UrgencyBanner;