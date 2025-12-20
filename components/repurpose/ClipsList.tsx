"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Video, Download, ExternalLink, Loader2 } from "lucide-react";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface Clip {
    id: string;
    title: string;
    url: string;
    duration: number;
    previewText?: string;
    createdAt: string;
    video: {
        title: string;
    };
}

export function ClipsList() {
    const [clips, setClips] = useState<Clip[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchClips = async () => {
        try {
            const response = await fetch("/api/clips?limit=20");
            if (!response.ok) {
                throw new Error("Failed to fetch clips");
            }
            const data = await response.json();
            setClips(data.clips || []);
        } catch (err) {
            console.error("Error fetching clips:", err);
            setError("Failed to load your clips.");
        } finally {
            setIsLoading(false);
        }
    };

    const [upscalingId, setUpscalingId] = useState<string | null>(null);

    const handleUpscale = async (clipId: string) => {
        if (upscalingId) return;
        setUpscalingId(clipId);
        setError(null);

        try {
            // 1. Trigger Upscale
            const response = await fetch('/api/clips/upscale', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ clipId })
            });

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || 'Failed to start upscaling');
            }

            const { requestId } = await response.json();

            // 2. Poll for status
            const pollInterval = setInterval(async () => {
                try {
                    const statusRes = await fetch(`/api/clips/upscale?requestId=${requestId}&originalClipId=${clipId}`);
                    if (!statusRes.ok) return; // Keep waiting or handle error?

                    const statusData = await statusRes.json();

                    if (statusData.status === 'COMPLETED') {
                        clearInterval(pollInterval);
                        setUpscalingId(null);
                        // Refresh clips to show the new one
                        fetchClips();
                    } else if (statusData.status === 'FAILED') {
                        clearInterval(pollInterval);
                        setUpscalingId(null);
                        setError("Upscaling failed. Please try again.");
                    }
                    // Else: still processing, continue loop
                } catch (e) {
                    console.error("Polling error", e);
                }
            }, 2000);

            // Timeout after 60s
            setTimeout(() => {
                clearInterval(pollInterval);
                if (upscalingId === clipId) {
                    setUpscalingId(null);
                    setError("Upscaling taking too long. Check back later.");
                }
            }, 60000);

        } catch (err: any) {
            console.error(err);
            setError(err.message || "Something went wrong sending the request");
            setUpscalingId(null);
        }
    };

    useEffect(() => {
        fetchClips();
    }, []);

    if (isLoading) {
        return (
            <div className="flex justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-10 bg-[#1f1035] rounded-xl border border-red-900/50 text-red-300">
                {error}
            </div>
        );
    }

    if (clips.length === 0) {
        return (
            <div className="text-center py-16 bg-gradient-to-b from-[#1f1035] to-[#130720] rounded-xl border border-white/5">
                <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Video className="w-8 h-8 text-purple-400" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2">No clips yet</h3>
                <p className="text-gray-400 text-sm max-w-sm mx-auto">
                    Upload a video above and our AI will automatically identify the most viral-worthy moments.
                </p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h2 className="text-xl font-semibold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-purple-400" />
                Your Clips
                <Badge variant="secondary" className="ml-2 bg-white/10">{clips.length}</Badge>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {clips.map((clip) => (
                    <Card key={clip.id} className="bg-[#1f1035] border-white/5 hover:border-purple-500/50 transition-all group overflow-hidden">
                        <div className="aspect-[9/16] bg-black relative max-h-44">
                            {/* Video Preview with error handling */}
                            <video
                                src={clip.url}
                                className="w-full h-full object-cover"
                                controls
                                preload="metadata"
                                onError={(e) => {
                                    const target = e.target as HTMLVideoElement;
                                    target.style.display = 'none';
                                    const parent = target.parentElement;
                                    if (parent && !parent.querySelector('.error-placeholder')) {
                                        const placeholder = document.createElement('div');
                                        placeholder.className = 'error-placeholder absolute inset-0 flex flex-col items-center justify-center bg-black/80 text-gray-500 text-xs';
                                        placeholder.innerHTML = '<svg class="w-8 h-8 mb-1 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"></path></svg><span>Processing</span>';
                                        parent.appendChild(placeholder);
                                    }
                                }}
                            />
                            <Badge className="absolute top-1 right-1 bg-black/60 backdrop-blur-md text-[10px] px-1.5 py-0">
                                {Math.round(clip.duration)}s
                            </Badge>
                        </div>

                        <CardContent className="p-2">
                            <h3 className="font-medium text-white text-xs truncate" title={clip.title}>
                                {clip.title || "Untitled"}
                            </h3>
                            <p className="text-[10px] text-gray-500 truncate">
                                {formatDistanceToNow(new Date(clip.createdAt), { addSuffix: true })}
                            </p>
                        </CardContent>

                        <CardFooter className="p-2 pt-0 flex gap-1">
                            <Button asChild size="sm" variant="ghost" className="flex-1 h-7 text-[10px] px-2 text-gray-400 hover:text-white hover:bg-white/10">
                                <a href={clip.url} download target="_blank" rel="noopener noreferrer">
                                    <Download className="w-3 h-3" />
                                </a>
                            </Button>
                            <Button
                                size="sm"
                                className="flex-1 h-7 text-[10px] px-2 bg-purple-600 hover:bg-purple-500 text-white"
                                onClick={() => handleUpscale(clip.id)}
                                disabled={upscalingId !== null}
                            >
                                {upscalingId === clip.id ? (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                    <ExternalLink className="w-3 h-3" />
                                )}
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </div>
    );
}
