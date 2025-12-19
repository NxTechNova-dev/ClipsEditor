"use client";

import { useSession } from "next-auth/react";
import Link from "next/link";
import {
    User,
    Ghost,
    Film,
    Scissors,
    Bot,
    Crop,
    Edit3,
    Music,
    Mic,
    Sparkles,
    Clock,
    Video
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { useState, useEffect } from "react";
import HomeHeader from "@/components/HomeHeader";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import VideoStatusCard from "@/components/repurpose/VideoStatusCard";

export default function DashboardHome() {
    const { data: session } = useSession();
    const router = useRouter();
    const { toast } = useToast();
    const [recentVideos, setRecentVideos] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    useEffect(() => {
        // Check for subscription success
        const searchParams = new URLSearchParams(window.location.search);
        if (searchParams.get('subscription_success') === 'true') {
            toast({
                title: "Subscription Activated",
                description: "Your plan has been successfully updated. Enjoy!",
                variant: "default",
            });
            // Clean URL
            window.history.replaceState({}, document.title, window.location.pathname);
        }
    }, [toast]);

    useEffect(() => {
        const fetchRecentVideos = async () => {
            try {
                const response = await fetch("/api/videos");
                if (response.ok) {
                    const data = await response.json();
                    setRecentVideos(data.videos?.slice(0, 5) || []);
                }
            } catch (error) {
                console.error("Error fetching videos:", error);
            } finally {
                setIsLoading(false);
            }
        };

        if (session?.user) {
            fetchRecentVideos();
        }
    }, [session]);

    const HeroTile = ({ title, icon: Icon, description, subOptions, gradient, href, highlight }: any) => (
        <div className={`relative group overflow-hidden rounded-3xl p-1 ${highlight ? 'ring-2 ring-purple-500 shadow-[0_0_20px_rgba(168,85,247,0.4)]' : ''}`}>
            <div className={`absolute inset-0 bg-gradient-to-br ${gradient} opacity-20 group-hover:opacity-30 transition-opacity`} />
            <div className="absolute inset-0 backdrop-blur-3xl" />

            <div className="relative h-full bg-[#130720]/80 backdrop-blur-md rounded-[20px] p-6 flex flex-col justify-between border border-white/5 group-hover:border-purple-500/30 transition-all">
                <div>
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center mb-4 bg-gradient-to-br ${gradient}`}>
                        <Icon className="text-white w-6 h-6" />
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-2">{title}</h3>
                    <p className="text-gray-400 text-sm mb-4 min-h-[40px]">{description}</p>
                </div>

                {/* Sub-options revealed on hover */}
                <div className="space-y-2 opacity-80 group-hover:opacity-100 transition-opacity">
                    {subOptions.map((opt: any, idx: number) => (
                        <Link key={idx} href={opt.href} className="flex items-center text-sm text-gray-300 hover:text-white hover:translate-x-1 transition-all group/link">
                            <div className="w-1.5 h-1.5 rounded-full bg-purple-500 mr-2 group-hover/link:bg-white transition-colors" />
                            {opt.label}
                        </Link>
                    ))}
                </div>

                <Link href={href} className="absolute inset-0 z-0" aria-label={`Go to ${title}`} />
            </div>
        </div>
    );


    const getVideoMetadata = (file: File): Promise<{ duration: number; width: number; height: number }> => {
        return new Promise((resolve, reject) => {
            const video = document.createElement('video');
            video.preload = 'metadata';
            video.onloadedmetadata = () => {
                window.URL.revokeObjectURL(video.src);
                resolve({
                    duration: video.duration,
                    width: video.videoWidth,
                    height: video.videoHeight
                });
            };
            video.onerror = () => reject("Failed to load video metadata");
            video.src = window.URL.createObjectURL(file);
        });
    };

    const handleQuickUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !session?.user?.id) return;

        try {
            setIsUploading(true);
            setUploadProgress(10);
            toast({ title: "Starting Upload", description: "Analyzing video..." });

            // 1. Metadata
            const metadata = await getVideoMetadata(file);

            setUploadProgress(30);

            // 2. Upload (Using default balanced settings)
            const { uploadVideoOnly } = await import("@/lib/api"); // Dynamic import to avoid circular deps if any

            const jobResponse = await uploadVideoOnly(
                file,
                (progress) => setUploadProgress(Math.round(progress)),
                { duration: metadata.duration, width: metadata.width, height: metadata.height }
            );

            if (!jobResponse.ok) throw new Error("Upload failed");

            const result = JSON.parse(await jobResponse.text());
            if (result.success) {
                setUploadProgress(100);
                toast({ title: "Upload Complete", description: "Video added to Media Library." });
                // Optional: Redirect to media library or just reset
                setTimeout(() => setIsUploading(false), 2000);
            } else {
                throw new Error(result.error);
            }

        } catch (error: any) {
            console.error(error);
            toast({ title: "Upload Failed", description: error.message, variant: "destructive" });
            setIsUploading(false);
        }
    };

    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans p-6 md:p-8 space-y-10">
            <HomeHeader pageName="Dashboard" />

            {/* 🌟 HERO CATEGORIES */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* 1️⃣ Generate with AI */}
                <HeroTile
                    title="Generate with AI"
                    icon={Sparkles}
                    description="Turn ideas into full videos with Veo. Start from scratch or use a template."
                    gradient="from-blue-500 to-cyan-500"
                    href="/dashboard/generate"
                    subOptions={[
                        { label: "Start from Scratch", href: "/dashboard/generate" },
                        { label: "Talking Head", href: "/dashboard/generate/talking-head" },
                        { label: "Faceless Video", href: "/dashboard/generate/faceless" },
                        { label: "Video Ads", href: "/dashboard/generate/video-ad" },
                        { label: "UGC Style", href: "/dashboard/generate/ugc-ad" },
                    ]}
                />

                {/* 2️⃣ Repurpose (Highlighted) */}
                <HeroTile
                    title="Repurpose"
                    icon={Scissors}
                    description="Turn long content into viral shorts. The ultimate growth hack."
                    gradient="from-purple-600 to-pink-600"
                    highlight={true}
                    href="/dashboard/repurpose/clips"
                    subOptions={[
                        { label: "Long → Short (AI Clipper)", href: "/dashboard/repurpose/clips" },
                        { label: "Auto-Caption", href: "/dashboard/repurpose/captions" },
                        { label: "AI Clips", href: "/dashboard/repurpose/clips" },
                        { label: "Social Resizing", href: "/dashboard/repurpose/resize" },
                    ]}
                />

                {/* 3️⃣ Edit & Enhance */}
                <HeroTile
                    title="Edit & Enhance"
                    icon={Edit3}
                    description="Polish your content with pro tools and AI enhancements."
                    gradient="from-emerald-500 to-teal-500"
                    href="/dashboard/edit"
                    subOptions={[
                        { label: "Open Editor", href: "/dashboard/edit" },
                        { label: "Audio Cleanup", href: "/dashboard/enhance/audio" },
                        { label: "Add Music", href: "/dashboard/enhance/music" },
                        { label: "Auto-Caption", href: "/dashboard/repurpose/captions" },
                    ]}
                />
            </div>

            {/* 🎬 Quick Actions */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                    { label: "Create Script", icon: Mic, href: "/dashboard/generate/video-ad" },
                    { label: "Upload Footage", icon: Film, href: "/dashboard/media" },
                    { label: "Generate AI Scene", icon: Ghost, href: "/dashboard/generate/faceless" },
                    { label: "Start with Template", icon: Crop, href: "/dashboard/templates" },
                ].map((action, idx) => (
                    <Link key={idx} href={action.href}>
                        <div className="bg-[#1f1035] hover:bg-[#2d1b4e] border border-white/5 rounded-xl p-4 flex items-center justify-center gap-3 transition-colors cursor-pointer group">
                            <action.icon className="w-5 h-5 text-gray-400 group-hover:text-white" />
                            <span className="font-medium text-gray-300 group-hover:text-white">{action.label}</span>
                        </div>
                    </Link>
                ))}
            </div>

            {/* 📤 Quick Upload (Replaces Recent Projects) */}
            <div className="space-y-4">
                <h2 className="text-xl font-bold text-gray-200 flex items-center gap-2">
                    <Film className="w-5 h-5 text-purple-400" />
                    Quick Upload
                </h2>

                <div className="relative group">
                    <div className="absolute inset-0 bg-gradient-to-r from-purple-600/20 to-pink-600/20 rounded-2xl blur-lg opacity-50 group-hover:opacity-100 transition-opacity" />
                    <label className="relative block w-full h-32 bg-[#1f1035] border-2 border-dashed border-white/10 rounded-2xl hover:border-purple-500/50 hover:bg-[#2a1645] transition-all cursor-pointer overflow-hidden">
                        <input
                            type="file"
                            className="hidden"
                            accept="video/*"
                            disabled={isUploading}
                            onChange={handleQuickUpload}
                        />

                        <div className="absolute inset-0 flex items-center justify-center gap-6">
                            {isUploading ? (
                                <div className="flex flex-col items-center animate-in fade-in zoom-in">
                                    <div className="w-12 h-12 rounded-full border-4 border-white/10 border-t-purple-500 animate-spin mb-3" />
                                    <div className="text-sm font-medium text-purple-200">Uploading to Library... {uploadProgress}%</div>
                                </div>
                            ) : (
                                <>
                                    <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 group-hover:bg-purple-500/20 transition-all">
                                        <div className="relative">
                                            <Film className="w-6 h-6 text-gray-400 group-hover:text-purple-300" />
                                            <Plus className="w-3 h-3 absolute -bottom-1 -right-1 text-white bg-purple-500 rounded-full" />
                                        </div>
                                    </div>
                                    <div className="text-left">
                                        <h3 className="text-lg font-semibold text-white group-hover:text-purple-300 transition-colors">Upload Video</h3>
                                        <p className="text-sm text-gray-400">Drag & drop or click to add to Media Library</p>
                                    </div>
                                </>
                            )}
                        </div>

                        {/* Progress Bar Background */}
                        {isUploading && (
                            <div className="absolute bottom-0 left-0 h-1 bg-purple-500 transition-all duration-300 ease-out" style={{ width: `${uploadProgress}%` }} />
                        )}
                    </label>
                </div>
            </div>

            {/* 📂 Subcategories */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 pt-6 border-t border-white/5">

                {/* AI Creation */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">AI Creation</h3>
                    <div className="space-y-2">
                        <Link href="/dashboard/generate/custom" className="block p-3 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/20 rounded-lg"><User className="w-4 h-4 text-blue-400" /></div>
                                <div>
                                    <div className="font-medium text-gray-200">Talking Head</div>
                                    <div className="text-xs text-gray-500">Create AI Avatars</div>
                                </div>
                            </div>
                        </Link>
                        <Link href="/dashboard/generate/faceless" className="block p-3 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500/20 rounded-lg"><Ghost className="w-4 h-4 text-purple-400" /></div>
                                <div>
                                    <div className="font-medium text-gray-200">Faceless Creator</div>
                                    <div className="text-xs text-gray-500">Auto-generate scenes</div>
                                </div>
                            </div>
                        </Link>
                    </div>
                </div>

                {/* AI Repurposing */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">AI Repurposing</h3>
                    <div className="space-y-2">
                        <Link href="/dashboard/repurpose/clips" className="block p-3 rounded-lg bg-gradient-to-r from-purple-900/20 to-transparent border border-purple-500/20">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500 rounded-lg"><Scissors className="w-4 h-4 text-white" /></div>
                                <div>
                                    <div className="font-medium text-white">Long → Short</div>
                                    <div className="text-xs text-purple-300">Viral AI Clips</div>
                                </div>
                            </div>
                        </Link>
                        <Link href="/dashboard/repurpose/captions" className="block p-3 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-pink-500/20 rounded-lg"><Bot className="w-4 h-4 text-pink-400" /></div>
                                <div>
                                    <div className="font-medium text-gray-200">Auto Captions</div>
                                    <div className="text-xs text-gray-500">Add subtitles instantly</div>
                                </div>
                            </div>
                        </Link>
                    </div>
                </div>

                {/* Enhancement Tools */}
                <div className="space-y-4">
                    <h3 className="text-sm font-semibold text-gray-400 uppercase tracking-wider">Enhancement Tools</h3>
                    <div className="space-y-2">
                        <Link href="/dashboard/enhance/music" className="block p-3 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500/20 rounded-lg"><Music className="w-4 h-4 text-emerald-400" /></div>
                                <div>
                                    <div className="font-medium text-gray-200">Music & Voice</div>
                                    <div className="text-xs text-gray-500">Enhance audio</div>
                                </div>
                            </div>
                        </Link>
                        <Link href="/dashboard/edit" className="block p-3 rounded-lg hover:bg-white/5 transition-colors">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-yellow-500/20 rounded-lg"><Sparkles className="w-4 h-4 text-yellow-400" /></div>
                                <div>
                                    <div className="font-medium text-gray-200">Motion Effects</div>
                                    <div className="text-xs text-gray-500">Add professionalism</div>
                                </div>
                            </div>
                        </Link>
                    </div>
                </div>

            </div>
        </div>
    );
}
