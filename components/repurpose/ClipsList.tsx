"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Video, Calendar, Download, ExternalLink, Loader2 } from "lucide-react";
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
            <div className="text-center py-12 bg-[#1f1035] rounded-xl border border-white/5">
                <Video className="w-12 h-12 text-gray-600 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-white">No clips generated yet</h3>
                <p className="text-gray-400 mt-2">Upload a video above to start generating clips.</p>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                <Video className="w-6 h-6 text-purple-400" />
                Your Clips
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {clips.map((clip) => (
                    <Card key={clip.id} className="bg-[#1f1035] border-white/5 hover:border-purple-500/50 transition-all group overflow-hidden">
                        <div className="aspect-[9/16] bg-black relative">
                            {/* Video Preview or Placeholder */}
                            <video
                                src={clip.url}
                                className="w-full h-full object-cover"
                                controls
                                preload="metadata"
                            />
                            <Badge className="absolute top-2 right-2 bg-black/60 backdrop-blur-md">
                                {Math.round(clip.duration)}s
                            </Badge>
                        </div>

                        <CardContent className="p-4">
                            <h3 className="font-semibold text-white truncate mb-1" title={clip.title}>
                                {clip.title || "Untitled Clip"}
                            </h3>
                            <p className="text-xs text-gray-400 truncate mb-3">
                                Source: {clip.video?.title || "Unknown video"}
                            </p>

                            {clip.previewText && (
                                <p className="text-sm text-gray-300 line-clamp-2 bg-[#130720] p-2 rounded-md mb-3 min-h-[3rem]">
                                    "{clip.previewText}"
                                </p>
                            )}

                            <div className="flex items-center text-xs text-gray-500 gap-1">
                                <Calendar className="w-3 h-3" />
                                {formatDistanceToNow(new Date(clip.createdAt), { addSuffix: true })}
                            </div>
                        </CardContent>

                        <CardFooter className="p-4 pt-0 flex gap-2">
                            <Button asChild size="sm" variant="outline" className="w-full border-gray-700 hover:bg-white/5 text-gray-300">
                                <a href={clip.url} download target="_blank" rel="noopener noreferrer">
                                    <Download className="w-4 h-4 mr-2" />
                                    Download
                                </a>
                            </Button>
                            <Button
                                size="sm"
                                variant="secondary"
                                className="w-full bg-purple-900/40 hover:bg-purple-900/60 text-purple-200 border border-purple-800"
                                onClick={() => handleUpscale(clip.id)}
                            >
                                {upscalingId === clip.id ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                        Upscaling...
                                    </>
                                ) : (
                                    <>
                                        <ExternalLink className="w-4 h-4 mr-2" />
                                        Upscale
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </Card>
                ))}
            </div>
        </div>
    );
}
