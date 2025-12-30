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
    Video,
    FileEdit,
    Trash2,
    Loader2,
    History
} from "lucide-react";
import HomeHeader from "@/components/HomeHeader";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { AnimatedVideoCard } from "@/components/ui/AnimatedVideoCard";
import { useDrafts } from "@/hooks/useAutosave";
import { deleteDraft } from "@/app/actions/generation";

export default function GeneratePage() {
    const router = useRouter();
    const [prompt, setPrompt] = useState("");
    const { drafts, isLoading: draftsLoading, refresh: refreshDrafts } = useDrafts();

    const handleCustomGenerate = () => {
        if (!prompt.trim()) return;
        router.push(`/dashboard/generate/custom?prompt=${encodeURIComponent(prompt)}`);
    };

    const handleDeleteDraft = async (id: string) => {
        if (!confirm('Delete this draft?')) return;
        await deleteDraft(id);
        refreshDrafts();
    };

    const getTypeLabel = (type: string) => {
        const labels: Record<string, string> = {
            'UGC_AD': 'UGC Ad',
            'VIDEO_AD': 'Video Ad',
            'FACELESS': 'Faceless',
            'TALKING_HEAD': 'Talking Head',
            'CUSTOM': 'Custom'
        };
        return labels[type] || type;
    };

    const getTypeRoute = (type: string) => {
        const routes: Record<string, string> = {
            'UGC_AD': '/dashboard/generate/ugc-ad',
            'VIDEO_AD': '/dashboard/generate/video-ad',
            'FACELESS': '/dashboard/generate/faceless',
            'TALKING_HEAD': '/dashboard/generate/talking-head',
            'CUSTOM': '/dashboard/generate/custom'
        };
        return routes[type] || '/dashboard/generate';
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
                    <Button variant="ghost" asChild className="text-purple-400 hover:text-purple-300">
                        <Link href="/dashboard/generate/history">
                            <History className="w-4 h-4 mr-2" />
                            View Generation History
                        </Link>
                    </Button>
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

                {/* Recent Drafts */}
                <div className="pt-8">
                    <h2 className="text-lg font-semibold text-gray-300 mb-4 flex items-center gap-2">
                        <FileEdit className="w-5 h-5" /> Recent Drafts
                    </h2>
                    {draftsLoading ? (
                        <div className="bg-[#1f1035]/30 border border-white/5 rounded-xl p-8 text-center">
                            <Loader2 className="w-6 h-6 animate-spin mx-auto text-purple-500" />
                        </div>
                    ) : drafts.length === 0 ? (
                        <div className="bg-[#1f1035]/30 border border-white/5 rounded-xl p-8 text-center text-gray-500">
                            No drafts yet. Start creating above!
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {drafts.slice(0, 6).map((draft) => {
                                const productInfo = draft.productInfo as any;
                                return (
                                    <div
                                        key={draft.id}
                                        className="bg-[#1f1035]/50 border border-white/10 rounded-xl p-4 hover:border-purple-500/50 transition-all group"
                                    >
                                        <div className="flex items-start justify-between mb-2">
                                            <Badge variant="outline" className="text-xs">
                                                {getTypeLabel(draft.type)}
                                            </Badge>
                                            <button
                                                onClick={() => handleDeleteDraft(draft.id)}
                                                className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-500 transition-all"
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </button>
                                        </div>
                                        <h3 className="font-medium text-white truncate mb-1">
                                            {draft.title || productInfo?.name || 'Untitled Draft'}
                                        </h3>
                                        <p className="text-xs text-gray-500 mb-3">
                                            Last edited {new Date(draft.updatedAt).toLocaleDateString()}
                                        </p>
                                        <Link href={`${getTypeRoute(draft.type)}?draft=${draft.id}`}>
                                            <Button size="sm" variant="outline" className="w-full">
                                                <FileEdit className="w-3 h-3 mr-2" />
                                                Continue Editing
                                            </Button>
                                        </Link>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
