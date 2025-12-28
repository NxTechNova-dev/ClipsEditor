"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { UploadZone, UploadOptions } from "./UploadZone";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "@/hooks/use-toast";
import { Loader2, Trash2, Video, Clock, Play, Scissors, Music, Crop, Copy, Image as ImageIcon } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    createVideoProcessingJob,
    uploadVideoOnly,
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
    uploadedAt: string;
    // add other fields as needed
}

import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function MediaLibrary() {
    const { data: session } = useSession();
    const [videos, setVideos] = useState<VideoData[]>([]);
    const [clips, setClips] = useState<any[]>([]);
    const [images, setImages] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isClipsLoading, setIsClipsLoading] = useState(false);
    const [isImagesLoading, setIsImagesLoading] = useState(false);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);
    const [statusMessage, setStatusMessage] = useState("");

    // Delete Dialog State
    const [videoToDelete, setVideoToDelete] = useState<string | null>(null);
    const [isDeleteDialogOpen, setIsDeleteDialogOpen] = useState(false);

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

    // Fetch clips (reels)
    const fetchClips = async () => {
        try {
            setIsClipsLoading(true);
            const response = await fetch("/api/clips");
            if (response.ok) {
                const data = await response.json();
                setClips(data.clips || []);
            }
        } catch (error) {
            console.error("Error fetching clips:", error);
        } finally {
            setIsClipsLoading(false);
        }
    };

    // Fetch images
    const fetchImages = async () => {
        try {
            setIsImagesLoading(true);
            const response = await fetch("/api/images");
            if (response.ok) {
                const data = await response.json();
                setImages(data.images || []);
            }
        } catch (error) {
            console.error("Error fetching images:", error);
        } finally {
            setIsImagesLoading(false);
        }
    };

    useEffect(() => {
        if (session?.user) {
            fetchVideos();
            fetchClips();
            fetchImages();
        }
    }, [session]);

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

    const handleUpload = async (file: File, options: UploadOptions) => {
        if (!session?.user?.id) return;

        try {
            setIsUploading(true);
            setUploadProgress(10);
            setStatusMessage("Extracting metadata...");

            // 1. Extract Metadata
            const metadata = await getVideoMetadata(file);
            const duration = Math.round(metadata.duration);
            const resolution = `${metadata.width}x${metadata.height}`; // e.g., 1920x1080

            // Determine Aspect Ratio
            const ratio = metadata.width / metadata.height;
            let aspectRatio = "Original";
            if (Math.abs(ratio - 9 / 16) < 0.05) aspectRatio = "9:16";
            else if (Math.abs(ratio - 16 / 9) < 0.05) aspectRatio = "16:9";
            else if (Math.abs(ratio - 1) < 0.05) aspectRatio = "1:1";
            else aspectRatio = `${metadata.width}:${metadata.height}`;

            // Determine simpler resolution label (e.g., 1080p)
            const minDim = Math.min(metadata.width, metadata.height);
            let resolutionLabel = "HD";
            if (minDim >= 2160) resolutionLabel = "4K";
            else if (minDim >= 1440) resolutionLabel = "2K";
            else if (minDim >= 1080) resolutionLabel = "1080p";
            else if (minDim >= 720) resolutionLabel = "720p";
            else resolutionLabel = `${minDim}p`;

            setUploadProgress(20);
            setStatusMessage("Uploading Video...");

            // 2. Upload Only (Storage)
            const jobResponse = await uploadVideoOnly(
                file,
                (progress) => {
                    setUploadProgress(Math.round(progress));
                    setStatusMessage("Uploading Video...");
                },
                {
                    duration: metadata.duration,
                    width: metadata.width,
                    height: metadata.height,
                    aspectRatio: aspectRatio
                }
            );

            if (!jobResponse.ok) {
                const errorText = await jobResponse.text();
                let errorData;
                try {
                    errorData = JSON.parse(errorText);
                } catch {
                    errorData = { error: errorText || "Upload failed" };
                }

                if (jobResponse.status === 402) {
                    throw new Error(errorData.error || "Insufficient credits");
                }
                throw new Error(errorData.error || `Upload failed (${jobResponse.status})`);
            }

            const result = JSON.parse(await jobResponse.text());

            if (result.success) {
                setStatusMessage("Upload Complete");
                setUploadProgress(100);
                toast({ title: "Success", description: "Video uploaded to library." });
                fetchVideos();
                setIsUploading(false);
            } else {
                throw new Error(result.error || "Upload failed");
            }
            return;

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

                // Ensure progress is a valid number, default to current or 0
                const validProgress = typeof statusData.progress === 'number' && !isNaN(statusData.progress)
                    ? statusData.progress
                    : 0;

                setUploadProgress((prev) => Math.max(prev, 40, validProgress)); // Keep at least 40% if started

                if (statusData.status === "completed") {
                    clearInterval(pollingIntervalRef.current as NodeJS.Timeout);
                    setIsUploading(false);
                    setUploadProgress(100);
                    toast({ title: "Success", description: "Upload complete!" });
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

    const handleDeleteClick = (videoId: string) => {
        setVideoToDelete(videoId);
        setIsDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!videoToDelete) return;

        try {
            const res = await fetch(`/api/videos/${videoToDelete}`, { method: "DELETE" });
            if (res.ok) {
                setVideos(prev => prev.filter(v => v.id !== videoToDelete));
                toast({ title: "Deleted", description: "Video deleted." });
            } else {
                throw new Error("Delete failed");
            }
        } catch (e) {
            toast({ title: "Error", description: "Could not delete video.", variant: "destructive" });
        } finally {
            setIsDeleteDialogOpen(false);
            setVideoToDelete(null);
        }
    };

    // Filter helper
    const filterVideos = (tab: string) => {
        if (tab === "all") return videos;
        return videos.filter(v => v.aspectRatio === tab);
    };

    // Image upload handler
    const imageInputRef = useRef<HTMLInputElement>(null);

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate type
        const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/gif"];
        if (!allowedTypes.includes(file.type)) {
            toast({ title: "Invalid file type", description: "Please upload JPEG, PNG, WebP, or GIF", variant: "destructive" });
            return;
        }

        try {
            setStatusMessage("Uploading image...");
            setIsUploading(true);
            setUploadProgress(30);

            const formData = new FormData();
            formData.append("file", file);
            formData.append("category", "general");

            const response = await fetch("/api/images", {
                method: "POST",
                body: formData,
            });

            setUploadProgress(80);

            if (!response.ok) {
                const data = await response.json();
                throw new Error(data.error || "Upload failed");
            }

            const result = await response.json();
            setUploadProgress(100);
            toast({ title: "Success", description: "Image uploaded!" });
            fetchImages();

        } catch (err: any) {
            toast({ title: "Upload Failed", description: err.message, variant: "destructive" });
        } finally {
            setIsUploading(false);
            setUploadProgress(0);
            if (imageInputRef.current) imageInputRef.current.value = "";
        }
    };

    // Delete image handler
    const handleDeleteImage = async (id: string) => {
        try {
            const res = await fetch(`/api/images?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                setImages(prev => prev.filter(img => img.id !== id));
                toast({ title: "Deleted", description: "Image deleted." });
            } else {
                const data = await res.json();
                throw new Error(data.error || "Delete failed");
            }
        } catch (err: any) {
            toast({ title: "Error", description: err.message || "Could not delete image.", variant: "destructive" });
        }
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
                            <div className="flex flex-col items-center gap-1">
                                <p className="text-muted-foreground font-medium">{statusMessage}</p>
                                <p className="text-xs text-muted-foreground">{uploadProgress}%</p>
                            </div>
                            <div className="w-full max-w-md h-2 bg-secondary rounded-full overflow-hidden">
                                <div className="h-full bg-primary transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            <UploadZone onUpload={handleUpload} disabled={isUploading} />

                            {/* Image Upload */}
                            <div className="flex items-center justify-center gap-2 pt-2 border-t border-border/30">
                                <span className="text-sm text-muted-foreground">Or upload an image:</span>
                                <input
                                    type="file"
                                    ref={imageInputRef}
                                    accept="image/jpeg,image/png,image/webp,image/gif"
                                    onChange={handleImageUpload}
                                    className="hidden"
                                />
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => imageInputRef.current?.click()}
                                    className="gap-2"
                                >
                                    <ImageIcon className="w-4 h-4" />
                                    Upload Image
                                </Button>
                            </div>
                        </div>
                    )}
                </CardContent>
            </Card>

            {/* Library Section */}
            <Tabs defaultValue="all" className="w-full">
                <TabsList className="mb-4 bg-black/40 border border-white/10 text-gray-400">
                    <TabsTrigger value="all" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">All Media</TabsTrigger>
                    <TabsTrigger value="images" className="data-[state=active]:bg-blue-600 data-[state=active]:text-white">🖼️ Images ({images.length})</TabsTrigger>
                    <TabsTrigger value="reels" className="data-[state=active]:bg-pink-600 data-[state=active]:text-white">🎬 Reels ({clips.length})</TabsTrigger>
                    <TabsTrigger value="9:16" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">Portrait (9:16)</TabsTrigger>
                    <TabsTrigger value="16:9" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">Landscape (16:9)</TabsTrigger>
                    <TabsTrigger value="1:1" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white">Square (1:1)</TabsTrigger>
                </TabsList>

                {/* Images Tab */}
                <TabsContent value="images" className="mt-0">
                    {isImagesLoading ? (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {[1, 2, 3, 4].map(i => (
                                <div key={i} className="aspect-square bg-muted animate-pulse rounded-xl" />
                            ))}
                        </div>
                    ) : images.length === 0 ? (
                        <div className="text-center py-20 text-muted-foreground">
                            <ImageIcon className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p>No images uploaded yet.</p>
                            <p className="text-sm mt-2">Upload images to see them here.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                            {images.map((image) => (
                                <ImageCard key={image.id} image={image} onDelete={handleDeleteImage} />
                            ))}
                        </div>
                    )}
                </TabsContent>

                {/* Reels Tab */}
                <TabsContent value="reels" className="mt-0">
                    {isClipsLoading ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {[1, 2, 3].map(i => (
                                <div key={i} className="h-64 bg-muted animate-pulse rounded-xl" />
                            ))}
                        </div>
                    ) : clips.length === 0 ? (
                        <div className="text-center py-20 text-muted-foreground">
                            <Scissors className="w-12 h-12 mx-auto mb-4 opacity-50" />
                            <p>No reels generated yet.</p>
                            <p className="text-sm mt-2">Generate clips from your videos to see them here.</p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {clips.map((clip) => (
                                <ClipCard key={clip.id} clip={clip} />
                            ))}
                        </div>
                    )}
                </TabsContent>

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
                                    <VideoCard key={video.id} video={video} onDelete={handleDeleteClick} />
                                ))}
                            </div>
                        )}
                    </TabsContent>
                ))}
            </Tabs>

            <AlertDialog open={isDeleteDialogOpen} onOpenChange={setIsDeleteDialogOpen}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                            This action cannot be undone. This will permanently delete the video and its clips.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}

function VideoCard({ video, onDelete }: { video: VideoData & { resolution?: string, fileSize?: number }, onDelete: (id: string) => void }) {
    // Helper for relative time with granular units
    const getRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return "Recently";

        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffInSeconds < 60) {
            return `${Math.max(1, diffInSeconds)}s ago`;
        }

        const minutes = Math.floor(diffInSeconds / 60);
        if (minutes < 60) return `${minutes}m ago`;

        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;

        const days = Math.floor(hours / 24);
        if (days < 30) return `${days}d ago`;

        const months = Math.floor(days / 30);
        if (months < 12) return `${months}mo ago`;

        const years = Math.floor(months / 12);
        return `${years}y ago`;
    };

    // Parse combined Ratio|Resolution
    const rawRatio = video.aspectRatio || "";
    const [aspectRatio, resolution] = rawRatio.includes('|')
        ? rawRatio.split('|')
        : [rawRatio, video.resolution]; // Fallback to video.resolution if available or just raw

    // Helper for duration MM:SS
    const formatDuration = (seconds: number) => {
        if (!seconds) return "--:--";
        const m = Math.floor(seconds / 60);
        const s = Math.round(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    // Helper for file size
    const formatSize = (bytes: number) => {
        if (!bytes) return "";
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const isFailed = video.status === 'FAILED';
    const isReady = video.status === 'UPLOADED';
    const isCompleted = video.status === 'COMPLETED' || video.status === 'completed';

    // Status Badge Logic
    let badgeText = video.status;
    let badgeClass = "bg-black/60 backdrop-blur-md";

    if (isReady) {
        badgeText = "Ready";
        badgeClass = "bg-blue-600 border-0 text-white";
    } else if (isCompleted) {
        badgeText = "Processed";
        badgeClass = "bg-green-600 border-0 text-white";
    } else if (isFailed) {
        badgeText = "Failed";
        badgeClass = "bg-red-600 border-0 text-white";
    } else {
        // Processing/Analazyzing/Transcribing
        badgeClass = "bg-yellow-500 text-black border-0";
    }

    return (
        <Card className={`overflow-hidden group hover:shadow-lg transition-shadow bg-[#130720] border-white/10 ${isFailed ? 'border-destructive/50 border-2' : ''}`}>
            <div className="aspect-video bg-black relative">
                {video.originalUrl ? (
                    <video
                        src={video.originalUrl}
                        className="w-full h-full object-contain cursor-pointer"
                        controls
                        playsInline
                        preload="metadata"
                        crossOrigin="anonymous"
                        key={video.originalUrl}
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-white/20 hover:text-white/40 cursor-pointer transition-colors" onClick={() => toast({ title: "Playback Failed", description: "Video source not available. Please re-upload.", variant: "destructive" })}>
                        <Play className="w-16 h-16 fill-current opacity-70" />
                    </div>
                )}

                {/* Status Overlay */}
                <div className="absolute top-2 right-2 pointer-events-none z-10">
                    <Badge className={badgeClass}>
                        {badgeText}
                    </Badge>
                </div>
                {/* Duration Overlay */}
                {video.duration > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded pointer-events-none z-10">
                        {formatDuration(video.duration)}
                    </div>
                )}
            </div>
            <CardContent className="p-4">
                <h3 className="font-semibold truncate mb-1 text-white" title={video.title}>{video.title || "Untitled Video"}</h3>
                <div className="text-xs text-gray-400 flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                        <Clock className="w-3 h-3" />
                        {getRelativeTime(video.uploadedAt)}
                        <span>•</span>
                        <span>{aspectRatio}</span>
                        {resolution && (
                            <>
                                <span>•</span>
                                <span className="font-mono bg-white/10 px-1 rounded">{resolution}</span>
                            </>
                        )}
                    </div>
                    {video.fileSize && (
                        <div className="text-[10px] opacity-70">
                            {formatSize(video.fileSize)}
                        </div>
                    )}
                </div>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-between items-center gap-2">
                <div className="flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive/90 hover:bg-destructive/10" onClick={() => onDelete(video.id)}>
                        <Trash2 className="w-4 h-4" />
                    </Button>
                    {/* Copy Link */}
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-gray-400 hover:text-white hover:bg-white/10"
                        title="Copy Link"
                        onClick={async () => {
                            try {
                                const baseUrl = typeof window !== 'undefined' ? window.location.origin : '';
                                await navigator.clipboard.writeText(`${baseUrl}${video.originalUrl}`);
                                toast({ title: "Link Copied!", description: "Video URL copied to clipboard." });
                            } catch {
                                toast({ title: "Copy Failed", description: "Could not copy link.", variant: "destructive" });
                            }
                        }}
                    >
                        <Copy className="w-4 h-4" />
                    </Button>
                </div>

                <div className="flex gap-2">
                    {/* Add Music */}
                    <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 bg-gray-800 hover:bg-gray-700 text-white"
                        title="Add Music"
                        onClick={() => window.location.href = `/dashboard/enhance/music?videoId=${video.id}`}
                    >
                        <Music className="w-4 h-4" />
                    </Button>

                    {/* Resize */}
                    <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 bg-gray-800 hover:bg-gray-700 text-white"
                        title="Social Resize"
                        onClick={() => window.location.href = `/dashboard/repurpose/resize?videoId=${video.id}`}
                    >
                        <Crop className="w-4 h-4" />
                    </Button>

                    {/* Clips Action */}
                    <Button
                        variant={isCompleted ? "default" : "secondary"}
                        size="sm"
                        className={`h-8 px-3 text-xs ${isCompleted ? "bg-green-600 hover:bg-green-700" : "bg-purple-600 hover:bg-purple-700"} text-white border-0`}
                        title={isCompleted ? "View Generated Clips" : "Generate Short Clips"}
                        onClick={() => {
                            // Always go to clips page - if completed, it will show the clips list
                            window.location.href = `/dashboard/repurpose/clips?videoId=${video.id}`;
                        }}
                    >
                        {isCompleted ? "View Clips" : "Create Clips"}
                    </Button>
                </div>
            </CardFooter>
        </Card>
    );
}

// Clip Card for Reels tab
function ClipCard({ clip }: { clip: any }) {
    const formatDuration = (seconds: number) => {
        if (!seconds) return "--:--";
        const m = Math.floor(seconds / 60);
        const s = Math.round(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <Card className="overflow-hidden group hover:shadow-lg transition-shadow bg-[#130720] border-white/10">
            <div className="aspect-video bg-black relative">
                {clip.url ? (
                    <video
                        src={clip.url}
                        className="w-full h-full object-contain cursor-pointer"
                        controls
                        playsInline
                        preload="metadata"
                    />
                ) : (
                    <div className="absolute inset-0 flex items-center justify-center text-white/20">
                        <Play className="w-16 h-16 fill-current opacity-70" />
                    </div>
                )}
                {/* Duration */}
                {clip.duration && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded z-10">
                        {formatDuration(clip.duration)}
                    </div>
                )}
                {/* Reel Badge */}
                <div className="absolute top-2 left-2 z-10">
                    <Badge className="bg-pink-600 text-white border-0">🎬 Reel</Badge>
                </div>
            </div>
            <CardContent className="p-4">
                <h3 className="font-semibold truncate mb-1 text-white" title={clip.title}>
                    {clip.title || "Untitled Clip"}
                </h3>
                <p className="text-xs text-gray-400 truncate">{clip.video?.title || "Source video"}</p>
            </CardContent>
            <CardFooter className="p-4 pt-0 flex justify-end gap-2">
                <Button
                    variant="default"
                    size="sm"
                    className="h-8 px-3 text-xs bg-purple-600 hover:bg-purple-700 text-white border-0"
                    onClick={() => {
                        window.location.href = `/dashboard/edit?clipId=${clip.id}&videoUrl=${encodeURIComponent(clip.url || '')}`;
                    }}
                >
                    Edit Clip
                </Button>
            </CardFooter>
        </Card>
    );
}

// Image Card for Images tab
function ImageCard({ image, onDelete }: { image: any, onDelete: (id: string) => void }) {
    const getRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return "Recently";
        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);
        if (diffInSeconds < 60) return `${Math.max(1, diffInSeconds)}s ago`;
        const minutes = Math.floor(diffInSeconds / 60);
        if (minutes < 60) return `${minutes}m ago`;
        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;
        const days = Math.floor(hours / 24);
        return `${days}d ago`;
    };

    const formatSize = (bytes: number) => {
        if (!bytes) return "";
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const copyLink = async () => {
        const baseUrl = window.location.origin;
        const fullUrl = `${baseUrl}${image.url}`;
        try {
            await navigator.clipboard.writeText(fullUrl);
            toast({
                title: "Link Copied!",
                description: "Image URL copied to clipboard.",
            });
        } catch (err) {
            toast({
                title: "Copy Failed",
                description: "Could not copy link.",
                variant: "destructive",
            });
        }
    };

    return (
        <Card className="overflow-hidden group hover:shadow-lg transition-shadow bg-[#130720] border-white/10">
            <div className="aspect-square bg-black relative">
                <img
                    src={image.url}
                    alt={image.title || "Image"}
                    className="w-full h-full object-cover cursor-pointer group-hover:scale-105 transition-transform duration-300"
                />
                {/* Copy Link Button Overlay */}
                <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity z-10">
                    <Button
                        variant="secondary"
                        size="icon"
                        className="h-8 w-8 bg-black/70 hover:bg-purple-600 text-white backdrop-blur-sm"
                        title="Copy Link"
                        onClick={(e) => {
                            e.stopPropagation();
                            copyLink();
                        }}
                    >
                        <Copy className="w-4 h-4" />
                    </Button>
                </div>
                {/* Size Badge */}
                {image.size > 0 && (
                    <div className="absolute bottom-2 right-2 bg-black/70 text-white text-xs px-2 py-1 rounded z-10">
                        {formatSize(image.size)}
                    </div>
                )}
            </div>
            <CardContent className="p-3">
                <h3 className="font-medium truncate text-sm text-white" title={image.title}>
                    {image.title || "Untitled"}
                </h3>
                <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-gray-400">{getRelativeTime(image.createdAt)}</span>
                    <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 text-destructive hover:text-destructive/90 hover:bg-destructive/10"
                        onClick={() => onDelete(image.id)}
                    >
                        <Trash2 className="w-3 h-3" />
                    </Button>
                </div>
            </CardContent>
        </Card>
    );
}
