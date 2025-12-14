"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
    Sparkles,
    User,
    Ghost,
    Megaphone,
    Smartphone,
    ArrowRight,
    Wand2,
    Video
} from "lucide-react";
import HomeHeader from "@/components/HomeHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AnimatedVideoCard } from "@/components/ui/AnimatedVideoCard";

export default function GeneratePage() {
    const router = useRouter();
    const [prompt, setPrompt] = useState("");

    const handleCustomGenerate = () => {
        if (!prompt.trim()) return;
        router.push(`/dashboard/generate/custom?prompt=${encodeURIComponent(prompt)}`);
    };

    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans">
            <div className="p-6 md:p-8 space-y-8 max-w-7xl mx-auto">
                <HomeHeader pageName="Creation Studio" />

                {/* header section */}
                <div className="text-center space-y-4 py-8">
                    <h1 className="text-4xl md:text-5xl font-bold text-white tracking-tight">
                        Creation Studio
                    </h1>
                    <p className="text-gray-400 text-lg max-w-2xl mx-auto">
                        Turn your ideas into professional videos. Start from a prompt or choose a format.
                    </p>
                </div>

                {/* Start from Scratch */}
                <div className="bg-[#1f1035]/50 border border-white/5 rounded-2xl p-6 md:p-8 backdrop-blur-sm max-w-3xl mx-auto ring-1 ring-white/10 hover:ring-purple-500/30 transition-all">
                    <div className="flex items-center gap-3 mb-4">
                        <Wand2 className="w-5 h-5 text-purple-400" />
                        <h2 className="text-xl font-semibold">Start from Scratch</h2>
                    </div>
                    <div className="space-y-4">
                        <Textarea
                            placeholder="Describe the video you want to create... (e.g., 'A 30s cinematic trailer for a coffee shop with upbeat jazz music')"
                            className="bg-[#130720] border-white/10 min-h-[120px] text-lg resize-none focus:ring-purple-500/50"
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                        />
                        <div className="flex justify-between items-center">
                            <div className="text-sm text-gray-500">
                                or paste a script to get started
                            </div>
                            <Button
                                onClick={handleCustomGenerate}
                                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 text-white shadow-lg shadow-purple-900/20 px-8"
                                disabled={!prompt.trim()}
                            >
                                <Sparkles className="w-4 h-4 mr-2" />
                                Generate Video
                            </Button>
                        </div>
                    </div>
                </div>

                {/* Specialized Workflows */}
                <div className="space-y-6">
                    <div className="flex items-center gap-4">
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                        <span className="text-gray-400 text-sm font-medium uppercase tracking-widest">Or choose a format</span>
                        <div className="h-px flex-1 bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                        {/* Talking Head */}
                        <Link href="/dashboard/generate/talking-head" className="block">
                            <AnimatedVideoCard
                                title="Talking Head"
                                imageSrc="/assets/generate/talking-head.png"
                                videoSrc="" // TODO: Add preview video
                                aspectRatio="portrait"
                                className="h-full border border-white/5 hover:border-purple-500/50"
                            />
                            <div className="mt-3 px-1">
                                <p className="text-sm text-gray-400">AI Avatars that speak your script. Perfect for explainers.</p>
                            </div>
                        </Link>

                        {/* Faceless Video */}
                        <Link href="/dashboard/generate/faceless" className="block">
                            <AnimatedVideoCard
                                title="Faceless Video"
                                imageSrc="/assets/generate/faceless.png"
                                videoSrc="" // TODO: Add preview video
                                aspectRatio="portrait"
                                className="h-full border border-white/5 hover:border-purple-500/50"
                            />
                            <div className="mt-3 px-1">
                                <p className="text-sm text-gray-400">Stock footage & AI scenes with voiceovers.</p>
                            </div>
                        </Link>

                        {/* Video Ad */}
                        <Link href="/dashboard/generate/video-ad" className="block">
                            <AnimatedVideoCard
                                title="Video Ad"
                                imageSrc="/assets/generate/video-ad.png"
                                videoSrc="" // TODO: Add preview video
                                aspectRatio="portrait"
                                className="h-full border border-white/5 hover:border-purple-500/50"
                            />
                            <div className="mt-3 px-1">
                                <p className="text-sm text-gray-400">High-converting scripts designed to sell products.</p>
                            </div>
                        </Link>

                        {/* UGC Ad */}
                        <Link href="/dashboard/generate/ugc-ad" className="block">
                            <AnimatedVideoCard
                                title="UGC Style"
                                imageSrc="/assets/generate/ugc-ad.png"
                                videoSrc="" // TODO: Add preview video
                                aspectRatio="portrait"
                                className="h-full border border-white/5 hover:border-purple-500/50"
                            />
                            <div className="mt-3 px-1">
                                <p className="text-sm text-gray-400">Authentic, influencer-style videos for social proof.</p>
                            </div>
                        </Link>
                    </div>
                </div>

                {/* Recent AI Projects Row (Placeholder for now) */}
                <div className="pt-8">
                    <h2 className="text-lg font-semibold text-gray-300 mb-4 flex items-center gap-2">
                        <Video className="w-5 h-5" /> Recent Drafts
                    </h2>
                    <div className="bg-[#1f1035]/30 border border-white/5 rounded-xl p-8 text-center text-gray-500">
                        No recent drafts found. Start creating above!
                    </div>
                </div>
            </div>
        </div>
    );
}
