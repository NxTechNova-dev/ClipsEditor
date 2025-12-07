"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { UploadZone, UploadOptions } from "./UploadZone";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Loader2, Trash2, Video, Clock } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    createVideoProcessingJob,
    getJobStatus,
    saveVideoToDatabase,
    checkApiHealth
} from "@/lib/api";
import { calculateInputCredits } from "@/lib/credits";

interface VideoData {
    id: string;
    title: string;
    originalUrl: string;
    duration: number;
    status: string;
    aspectRatio: string;
    createdAt: string;
    // add other fields as needed
}

export function MediaLibrary() {
    const { data: session } = useSession();
    const [videos, setVideos] = useState<VideoData[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [statusMessage, setStatusMessage] = useState("");

    const pollingIntervalRef = useRef<NodeJS.Timeout | null>(null);

    // Fetch videos
    const fetchVideos = async () => {
        try {
            setIsLoading(true);
            const response = await fetch("/api/videos");
            if (response.ok) {
                const data = await response.json();
                setVideos(data.videos || []);
            }
        } catch (error) {
            console.error("Error fetching videos:", error);
            toast({
                title: "Error",
                description: "Failed to load videos.",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        if (session?.user) {
            fetchVideos();
        }
    }, [session]);

    const handleUpload = async (file: File, options: UploadOptions) => {
        if (!session?.user?.id) return;

        try {
            setIsUploading(true);
            setUploadProgress(10);
            setStatusMessage("Uploading...");

            // 1. Check storage/credits (simplified check here, API does heavy lifting)
            // 2. Upload/Process
            const jobResponse = await createVideoProcessingJob(
                file,
                options.numClips,
                options.aspectRatio,
                options.noiseReduction,
                options.nrMethod
            );

            if (!jobResponse.ok) throw new Error("Upload failed");

            const uploadResult = await jobResponse.json();
            setUploadProgress(40);
            setStatusMessage("Processing...");

            // 3. Save to DB
            const dbResponse = await saveVideoToDatabase(
                file,
                uploadResult.processing_id,
                options.aspectRatio,
                options.numClips,
                0 // we don't have exact duration here easily without expensive frontend check, using 0 or getting from response if available
            );

            if (!dbResponse.ok) {
                if (dbResponse.status === 402) {
                    throw new Error("Insufficient credits");
                }
                throw new Error("Database save failed");
            }

            const dbResult = await dbResponse.json();
            const videoId = dbResult.video?.id;

            // 4. Poll Status
            setStatusMessage("Analyzing video...");
            startStatusPolling(uploadResult.processing_id, videoId);

        } catch (error: any) {
            console.error("Upload error:", error);
            toast({
                title: "Upload Failed",
                description: error.message,
                variant: "destructive",
            });
            setIsUploading(false);
        }
    };

    const startStatusPolling = (processingId: string, videoId: string | undefined) => {
        if (pollingIntervalRef.current) clearInterval(pollingIntervalRef.current);

        pollingIntervalRef.current = setInterval(async () => {
            try {
                const statusRes = await getJobStatus(processingId);
                if (!statusRes.ok) return;

                const statusData = await statusRes.json();
                setUploadProgress(Math.max(40, statusData.progress));

                if (statusData.status === "completed") {
                    clearInterval(pollingIntervalRef.current as NodeJS.Timeout);
                    setIsUploading(false);
                    setUploadProgress(100);
                    toast({ title: "Success", description: "Video processed successfully!" });
                    fetchVideos(); // Refresh list
                } else if (statusData.status === "failed") {
                    clearInterval(pollingIntervalRef.current as NodeJS.Timeout);
                    setIsUploading(false);
                    toast({ title: "Failed", description: statusData.error || "Processing failed.", variant: "destructive" });
                }
            } catch (e) {
                console.error(e);
            }
        }, 2000);
    };

    const handleDelete = async (videoId: string) => {
        if (!confirm("Delete this video?")) return;
        try {
            const res = await fetch(`/api/videos/${videoId}`, { method: "DELETE" });
            if (res.ok) {
                setVideos(prev => prev.filter(v => v.id !== videoId));
                toast({ title: "Deleted", description: "Video deleted." });
            } else {
                throw new Error("Delete failed");
            }
        } catch (e) {
            toast({ title: "Error", description: "Could not delete video.", variant: "destructive" });
        }
    };

    // Filter helper
    const filterVideos = (tab: string) => {
        if (tab === "all") return videos;
        return videos.filter(v => v.aspectRatio === tab);
    };

    return (
        <div className="space-y-8">
            {/* Upload Section */}
            <Card className="border-dashed border-2 bg-muted/10">
                <CardHeader>
                    <CardTitle className="text-xl">Upload New Media</CardTitle>
                </CardHeader>
                <CardContent>
                    {isUploading ? (
                        <div className="flex flex-col items-center justify-center py-10 space-y-4">
                            <Loader2 className="w-10 h-10 animate-spin text-primary" />
                            <p className="text-muted-foreground">{statusMessage} ({uploadProgress}%)</p>
                            <div className="w-full max-w-md h-2 bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                            </div>
                        </div>
                    ) : (
                        <UploadZone onUpload={handleUpload} disabled={isUploading} />
                    )}
                </CardContent>
            </Card>

            {/* Library Section */}
            <Tabs defaultValue="all" className="w-full">
                <TabsList className="mb-4">
                    <TabsTrigger value="all">All Media</TabsTrigger>
                    <TabsTrigger value="9:16">Portrait (9:16)</TabsTrigger>
                    <TabsTrigger value="16:9">Landscape (16:9)</TabsTrigger>
                    <TabsTrigger value="1:1">Square (1:1)</TabsTrigger>
                </TabsList>

                {["all", "9:16", "16:9", "1:1"].map((tab) => (
                    <TabsContent key={tab} value={tab} className="mt-0">
                        {isLoading ? (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="h-64 bg-muted animate-pulse rounded-xl" />
                                ))}
                            </div>
                        ) : filterVideos(tab).length === 0 ? (
                            <div className="text-center py-20 text-muted-foreground">
                                <Video className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p>No videos found in this category.</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filterVideos(tab).map((video) => (
                                    <VideoCard key={video.id} video={video} onDelete={handleDelete} />
                                ))}
                            </div>
                        )}
                    </TabsContent>
                ))}
            </Tabs>
        </div>
    );
}

function VideoCard({ video, onDelete }: { video: VideoData, onDelete: (id: string) => void }) {
    return (
        <Card className="overflow-hidden group hover:shadow-lg transition-shadow">
            <div className="aspect-video bg-black relative">
                {/* Placeholder or Thumbnail */}
                <div className="absolute inset-0 flex items-center justify-center text-white/20">
                    <Video className="w-12 h-12" />
                </div>
                {/* Status Overlay */}
                <div className="absolute top-2 right-2">
                    <Badge variant={video.status === 'completed' ? 'default' : 'secondary'}>
                        {video.status}
                    </Badge>
                </div>
                {/* Duration Overlay */}
                {video.duration > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded">
                        {Math.floor(video.duration / 60)}:{(video.duration % 60).toString().padStart(2, '0')}
                    </div>
                )}
            </div>
            <CardContent className="p-4">
                <h3 className="font-semibold truncate mb-1" title={video.title}>{video.title || "Untitled Video"}</h3>
                <div className="text-xs text-muted-foreground flex items-center gap-2">
                    <Clock className="w-3 h-3" />
                    {new Date(video.createdAt).toLocaleDateString()}
                    <span>•</span>
                    <span>{video.aspectRatio}</span>
                </div>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-2">
                <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive/90 hover:bg-destructive/10" onClick={() => onDelete(video.id)}>
                    <Trash2 className="w-4 h-4" />
                </Button>
                <Button variant="outline" size="sm" className="h-8">
                    Create Clips
                </Button>
            </CardFooter>
        </Card>
    );
}
