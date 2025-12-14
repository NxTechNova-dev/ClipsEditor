"use client";

import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2, Play, Video as VideoIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";

interface VideoData {
    id: string;
    title: string;
    originalUrl: string;
    duration: number;
    status: string;
    aspectRatio?: string;
    resolution?: string;
    uploadedAt: string;
}

interface MediaSelectorProps {
    isOpen: boolean;
    onClose: () => void;
    onSelect: (video: VideoData) => void;
}

export function MediaSelector({ isOpen, onClose, onSelect }: MediaSelectorProps) {
    const [videos, setVideos] = useState<VideoData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        if (isOpen) {
            fetchVideos();
        }
    }, [isOpen]);

    const fetchVideos = async () => {
        try {
            setIsLoading(true);
            setError(null);

            // Fetch all videos, not just completed ones, so users can use original uploads even if processing failed
            const response = await fetch("/api/videos?limit=50");

            if (response.ok) {
                const data = await response.json();
                setVideos(data.videos || []);
            } else {
                setError("Failed to load videos");
            }
        } catch (error) {
            console.error("Error fetching videos:", error);
            setError("Error loading library");
        } finally {
            setIsLoading(false);
        }
    };

    const formatDuration = (seconds: number) => {
        if (!seconds) return "--:--";
        const m = Math.floor(seconds / 60);
        const s = Math.round(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-w-4xl max-h-[80vh] overflow-hidden flex flex-col bg-[#130720] border-purple-500/20 text-white">
                <DialogHeader>
                    <DialogTitle className="text-xl font-bold">Select from Library</DialogTitle>
                </DialogHeader>

                <div className="flex-1 overflow-y-auto p-2 min-h-[300px]">
                    {isLoading ? (
                        <div className="flex flex-col items-center justify-center h-64 space-y-4">
                            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                            <p className="text-gray-400">Loading your media...</p>
                        </div>
                    ) : error ? (
                        <div className="flex flex-col items-center justify-center h-64 space-y-4">
                            <VideoIcon className="w-12 h-12 text-red-400/50" />
                            <p className="text-red-400">{error}</p>
                            <Button variant="outline" onClick={fetchVideos}>Try Again</Button>
                        </div>
                    ) : videos.length === 0 ? (
                        <div className="flex flex-col items-center justify-center h-64 space-y-4">
                            <VideoIcon className="w-12 h-12 text-gray-600" />
                            <p className="text-gray-500">No processing-ready videos found.</p>
                            <Button variant="link" onClick={() => window.open('/dashboard/media', '_blank')}>Go to Upload</Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {videos.map((video) => (
                                <Card
                                    key={video.id}
                                    className="cursor-pointer group hover:ring-2 hover:ring-purple-500 transition-all border-white/10 bg-black/20 overflow-hidden"
                                    onClick={() => onSelect(video)}
                                >
                                    <div className="aspect-video bg-black/50 relative">
                                        {video.originalUrl ? (
                                            <video
                                                src={video.originalUrl + "#t=0.5"}
                                                className="w-full h-full object-cover"
                                                preload="metadata"
                                            />
                                        ) : (
                                            <div className="absolute inset-0 flex items-center justify-center">
                                                <VideoIcon className="w-8 h-8 text-gray-600" />
                                            </div>
                                        )}
                                        <div className="absolute bottom-1 right-1 bg-black/70 text-[10px] px-1.5 py-0.5 rounded text-white">
                                            {formatDuration(video.duration)}
                                        </div>
                                    </div>
                                    <div className="p-2">
                                        <h4 className="font-medium text-xs text-white truncate" title={video.title}>{video.title}</h4>
                                        <div className="flex items-center justify-between mt-1">
                                            <span className="text-[10px] text-gray-500">
                                                {new Date(video.uploadedAt).toLocaleDateString()}
                                            </span>
                                            {video.aspectRatio && (
                                                <Badge variant="outline" className="text-[9px] h-4 px-1 border-white/10 text-gray-400">
                                                    {video.aspectRatio}
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>

                <DialogFooter className="mt-4 border-t border-white/5 pt-4">
                    <Button variant="ghost" onClick={onClose} className="text-gray-400 hover:text-white">Cancel</Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
