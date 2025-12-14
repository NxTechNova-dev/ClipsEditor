"use client";

import { useState, useRef, useEffect } from "react";
import { cn } from "@/lib/utils";
import { Play } from "lucide-react";

interface AnimatedVideoCardProps {
    title: string;
    imageSrc: string;
    videoSrc?: string;
    className?: string;
    aspectRatio?: "video" | "square" | "portrait";
    isSelected?: boolean;
    onClick?: () => void;
    showLabel?: boolean;
}

export function AnimatedVideoCard({
    title,
    imageSrc,
    videoSrc,
    className,
    aspectRatio = "portrait",
    isSelected = false,
    onClick,
    showLabel = true, // Default to true to match screenshot "GENERAL", "SELFIE" labels
}: AnimatedVideoCardProps) {
    const [isHovered, setIsHovered] = useState(false);
    const videoRef = useRef<HTMLVideoElement>(null);

    // Handle hover play/pause
    useEffect(() => {
        if (videoSrc && videoRef.current) {
            if (isHovered) {
                videoRef.current.currentTime = 0;
                const playPromise = videoRef.current.play();
                if (playPromise !== undefined) {
                    playPromise.catch((error) => {
                        console.error("Video play failed:", error);
                    });
                }
            } else {
                videoRef.current.pause();
                videoRef.current.currentTime = 0;
            }
        }
    }, [isHovered, videoSrc]);

    return (
        <div
            className={cn(
                "relative group cursor-pointer rounded-xl overflow-hidden transition-all duration-300",
                // Selection state from screenshot: Yellow border if selected
                isSelected ? "ring-2 ring-yellow-400" : "hover:ring-2 hover:ring-purple-500/50",
                className
            )}
            onMouseEnter={() => setIsHovered(true)}
            onMouseLeave={() => setIsHovered(false)}
            onClick={onClick}
        >
            {/* Aspect Ratio Container */}
            <div
                className={cn(
                    "w-full relative bg-gray-900",
                    aspectRatio === "video" && "aspect-video",
                    aspectRatio === "square" && "aspect-square",
                    aspectRatio === "portrait" && "aspect-[3/4]" // Matches common vertical video ratio
                )}
            >
                {/* Placeholder Image (Always visible if no video playing) */}
                <img
                    src={imageSrc}
                    alt={title}
                    className={cn(
                        "w-full h-full object-cover transition-opacity duration-500",
                        isHovered && videoSrc ? "opacity-0" : "opacity-100"
                    )}
                />

                {/* Video Layer */}
                {videoSrc && (
                    <video
                        ref={videoRef}
                        src={videoSrc}
                        muted
                        loop
                        playsInline
                        className={cn(
                            "absolute inset-0 w-full h-full object-cover transition-opacity duration-500",
                            isHovered ? "opacity-100" : "opacity-0"
                        )}
                    />
                )}

                {/* Overlay Gradient (Bottom) for text readability */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent pointer-events-none" />

                {/* Label (Bottom Left - Matching Screenshot) */}
                {showLabel && (
                    <div className="absolute bottom-3 left-3 z-10">
                        <h3 className="text-white font-bold text-lg uppercase tracking-wide drop-shadow-md">
                            {title}
                        </h3>
                    </div>
                )}

                {/* Play Icon Hint (Optional - Centered) */}
                {/* <div className={cn(
            "absolute inset-0 flex items-center justify-center transition-opacity duration-300",
            isHovered ? "opacity-0" : "opacity-30"
        )}>
            <Play fill="white" className="w-12 h-12 text-white drop-shadow-lg" />
        </div> */}
            </div>
        </div>
    );
}
