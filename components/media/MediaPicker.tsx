"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Video, Loader2, Play } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";

interface VideoData {
    id: string;
    title: string;
    originalUrl: string;
    duration: number;
    status: string;
    aspectRatio: string;
    uploadedAt: string;
    width?: number; // Optional
    height?: number; // Optional
}

interface MediaPickerProps {
    onSelect: (video: VideoData) => void;
    trigger: React.ReactNode;
}

export function MediaPicker({ onSelect, trigger }: MediaPickerProps) {
    const [videos, setVideos] = useState<VideoData[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [open, setOpen] = useState(false);

    const fetchVideos = async () => {
        try {
            setIsLoading(true);
            const response = await fetch("/api/videos");
            if (response.ok) {
                const data = await response.json();
                // Filter only completed uploads
                const validVideos = (data.videos || []).filter((v: VideoData) =>
                    v.status === 'UPLOADED' || v.status === 'completed' || v.originalUrl
                );
                setVideos(validVideos);
            }
        } catch (error) {
            console.error("Error fetching videos:", error);
            toast({
                title: "Error",
                description: "Failed to load library.",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (open) {
            fetchVideos();
        }
    }, [open]);

    const handleSelect = (video: VideoData) => {
        onSelect(video);
        setOpen(false);
    };

    // Correct format duration helper same as MediaLibrary
    const formatDuration = (seconds: number) => {
        if (!seconds) return "--:--";
        const m = Math.floor(seconds / 60);
        const s = Math.round(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger}
            </DialogTrigger>
            <DialogContent className="max-w-4xl bg-[#130720] border-white/10 text-white max-h-[80vh] overflow-y-auto">
                <DialogHeader>
                    <DialogTitle>Select from Media Library</DialogTitle>
                </DialogHeader>

                <div className="mt-4">
                    {isLoading ? (
                        <div className="flex justify-center py-10">
                            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                        </div>
                    ) : videos.length === 0 ? (
                        <div className="text-center py-10 text-gray-400">
                            <Video className="w-12 h-12 mx-auto mb-2 opacity-50" />
                            <p>No suitable videos found.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {videos.map((video) => (
                                <Card
                                    key={video.id}
                                    className="bg-[#1f1035] border-white/10 hover:border-purple-500 cursor-pointer transition-all group overflow-hidden"
                                    onClick={() => handleSelect(video)}
                                >
                                    <div className="aspect-video bg-black relative">
                                        {video.originalUrl ? (
                                            <video
                                                src={video.originalUrl}
                                                className="w-full h-full object-cover"
                                                preload="metadata"
                                            // No controls, just thumbnail-ish
                                            />
                                        ) : (
                                            <div className="w-full h-full flex items-center justify-center text-white/20">
                                                <Video className="w-8 h-8" />
                                            </div>
                                        )}
                                        <div className="absolute bottom-1 right-1 bg-black/70 text-[10px] px-1 rounded text-white">
                                            {formatDuration(video.duration)}
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        <h4 className="font-medium text-sm truncate text-white" title={video.title}>{video.title}</h4>
                                        <p className="text-xs text-gray-400 mt-1">{new Date(video.uploadedAt).toLocaleDateString()}</p>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>
            </DialogContent>
        </Dialog>
    );
}
