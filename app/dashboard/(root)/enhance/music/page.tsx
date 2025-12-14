```javascript
"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2 } from "lucide-react";
import { Play } from "lucide-react"; // Assuming Play icon is used and needs to be imported
import { toast } from "@/components/ui/use-toast"; // Assuming toast is used and needs to be imported

// ... (existing imports)

interface VideoData {
    id: string;
    title: string;
    thumbnailUrl?: string;
    duration: number;
    createdAt: string;
}

// Internal component that uses search params
function AddMusicContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const videoIdParam = searchParams.get("videoId");

    const [activeTab, setActiveTab] = useState("ai-gen");
    // ... (existing state)

    // Video Selection State
    const [showVideoSelector, setShowVideoSelector] = useState(false);
    const [userVideos, setUserVideos] = useState<VideoData[]>([]);
    const [isLoadingVideos, setIsLoadingVideos] = useState(false);

    // ... (existing effects)

    const fetchUserVideos = async () => {
        try {
            setIsLoadingVideos(true);
            const response = await fetch("/api/videos");
            if (response.ok) {
                const data = await response.json();
                setUserVideos(data.videos || []);
            }
        } catch (error) {
            console.error("Failed to fetch videos", error);
            toast({ variant: "destructive", title: "Error", description: "Could not load your videos." });
        } finally {
            setIsLoadingVideos(false);
        }
    };

    const handleApplyMusic = () => {
        if (!selectedTrack) return;

        if (!videoIdParam) {
            setShowVideoSelector(true);
            fetchUserVideos();
            return;
        }

        // Existing logic for when videoId is present
        applyMusicToVideo(videoIdParam);
    };

    const applyMusicToVideo = (targetVideoId: string) => {
        toast({ title: "Success", description: `Music track applied to video.` });
        // Redirect to editor with the video and music context
        // For now, redirecting to editor for the selected video
        setTimeout(() => router.push(`/ dashboard / edit ? videoId = ${ targetVideoId } `), 1000);
    };

    const handleVideoSelect = (vid: VideoData) => {
        setShowVideoSelector(false);
        applyMusicToVideo(vid.id);
    };

    // ... (existing render)

    return (
        <div className="container mx-auto py-8 max-w-5xl space-y-6">
            {/* ... (existing JSX) */}

            <div className="fixed bottom-0 left-0 right-0 p-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50 md:pl-72">
                <div className="container max-w-5xl flex justify-between items-center">
                    <p className="text-sm text-muted-foreground">
                        {selectedTrack ? "1 track selected" : "No track selected"}
                    </p>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                        <Button onClick={handleApplyMusic} disabled={!selectedTrack}>Apply to Video</Button>
                    </div>
                </div>
            </div>
            <div className="h-16" />

            {/* Video Selection Dialog */}
            <Dialog open={showVideoSelector} onOpenChange={setShowVideoSelector}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Select a Video</DialogTitle>
                        <DialogDescription>
                            Choose a video to apply the selected music track to.
                        </DialogDescription>
                    </DialogHeader>

                    {isLoadingVideos ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                    ) : userVideos.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                            <p>No videos found.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                            {userVideos.map((video) => (
                                <Card
                                    key={video.id}
                                    className="cursor-pointer hover:border-primary transition-colors hover:bg-muted/50 group"
                                    onClick={() => handleVideoSelect(video)}
                                >
                                    <div className="aspect-video bg-black/20 relative rounded-t-lg overflow-hidden">
                                        {/* Placeholder or Thumbnail */}
                                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground bg-secondary/30">
                                            <Play className="w-8 h-8 opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                        <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded">
                                            {formatDuration(video.duration)}
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        <h4 className="font-medium text-sm line-clamp-1" title={video.title}>{video.title || "Untitled Video"}</h4>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {new Date(video.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
        </div>
    );
}

export default function AddMusicPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        }>
            <AddMusicContent />
        </Suspense>
    );
}

function formatDuration(seconds: number) {
    if (!seconds) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${ mins }:${ secs.toString().padStart(2, '0') } `;
}
