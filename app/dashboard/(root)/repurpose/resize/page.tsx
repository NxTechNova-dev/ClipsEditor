"use client";

import { useSession } from "next-auth/react";
import { useState, useRef, useEffect } from "react";
import { redirect } from "next/navigation";
import HomeHeader from "@/components/HomeHeader";
import { Crop, Upload, Loader2, CheckCircle, FileVideo, Layout, Download, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MediaSelector } from "@/components/media/MediaSelector";
import { toast } from "@/hooks/use-toast";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function ResizePage() {
    const { data: session } = useSession();
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);
    const [selectedVideo, setSelectedVideo] = useState<any>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isComplete, setIsComplete] = useState(false);
    const [targetRatio, setTargetRatio] = useState("9:16");
    const [resultClip, setResultClip] = useState<any>(null);

    // Polling State
    const [jobId, setJobId] = useState<string | null>(null);
    const pollingRef = useRef<NodeJS.Timeout | null>(null);

    // Safety check
    if (session === null) return null;

    const handleVideoSelect = (video: any) => {
        setSelectedVideo(video);
        setIsSelectorOpen(false);
        setIsComplete(false);
        setResultClip(null);
        setJobId(null);
    };

    const handleGenerate = async () => {
        if (!selectedVideo) return;

        setIsProcessing(true);
        setIsComplete(false);
        setResultClip(null);

        const formData = new FormData();
        formData.append("source_video_id", selectedVideo.id);
        formData.append("aspect_ratio", targetRatio);
        formData.append("num_clips", "1"); // Just one optimized crop
        formData.append("auto_caption", "false");

        // Pass duration for estimate
        formData.append("duration", selectedVideo.duration?.toString() || "60");

        try {
            const res = await fetch("/api/v1/videos/process", {
                method: "POST",
                body: formData
            });

            if (res.ok) {
                const data = await res.json();
                if (data.data?.processingId) {
                    setJobId(data.data.processingId);
                    toast({ title: "Started", description: "Resizing video..." });
                } else {
                    throw new Error("No Job ID returned");
                }
            } else {
                throw new Error("Failed to start processing");
            }
        } catch (e) {
            toast({
                title: "Error",
                description: "Failed to resize video.",
                variant: "destructive"
            });
            setIsProcessing(false);
        }
    };

    // Polling Logic
    useEffect(() => {
        if (!isProcessing || !jobId) return;

        const poll = async () => {
            try {
                // Polling the NEW video ID (jobId) status
                const res = await fetch(`/api/v1/videos/${jobId}/status`);
                if (res.ok) {
                    const data = await res.json();

                    if (data.status === 'COMPLETED') {
                        setIsProcessing(false);
                        setIsComplete(true);

                        // Get the generated clips
                        if (data.clips && data.clips.length > 0) {
                            setResultClip(data.clips[0]); // Show first/best clip
                            toast({ title: "Success", description: "Video resized successfully!" });
                        } else {
                            // Fallback if no clips (shouldn't happen on success)
                            toast({ variant: "destructive", title: "Warning", description: "Process finished but no output found." });
                        }
                    } else if (data.status === 'FAILED') {
                        setIsProcessing(false);
                        toast({ variant: "destructive", title: "Failed", description: "Resize processing failed." });
                    }
                }
            } catch (e) {
                console.error("Polling error", e);
            }
        };

        pollingRef.current = setInterval(poll, 3000);

        return () => {
            if (pollingRef.current) clearInterval(pollingRef.current);
        };
    }, [isProcessing, jobId]);


    return (
        <div className="min-h-screen bg-[#0a0118] pb-10">
            <HomeHeader pageName="Social Resize" />

            <div className="max-w-4xl mx-auto px-6 md:px-8 pt-10 space-y-8">

                {/* Header */}
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center p-4 bg-pink-500/10 rounded-full">
                        <Crop className="w-10 h-10 text-pink-500" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Social Resize</h1>
                    <p className="text-gray-400 max-w-lg mx-auto">
                        Intelligently crop and resize your videos for any platform.
                    </p>
                </div>

                {/* Main Action Area */}
                <Card className="bg-[#130720] border-white/10 p-8 text-center min-h-[350px] flex flex-col items-center justify-center space-y-6">
                    {isProcessing ? (
                        <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                            <Loader2 className="w-16 h-16 text-pink-500 animate-spin mx-auto" />
                            <h3 className="text-xl font-semibold text-white">Resizing Video...</h3>
                            <p className="text-gray-400">Analyzing subjects and cropping. This may take a minute.</p>
                        </div>
                    ) : isComplete ? (
                        <div className="space-y-6 animate-in fade-in zoom-in duration-300 w-full max-w-md mx-auto">
                            <div className="flex items-center justify-center gap-2 text-green-400">
                                <CheckCircle className="w-6 h-6" />
                                <span className="font-semibold text-lg">Resize Complete!</span>
                            </div>

                            {/* Preview Player */}
                            {resultClip && (
                                <div className="rounded-xl overflow-hidden border border-white/10 bg-black aspect-auto max-h-[400px]">
                                    <video
                                        src={resultClip.url}
                                        controls
                                        className="w-full h-full object-contain"
                                        playsInline
                                    />
                                </div>
                            )}

                            <div className="flex gap-4 justify-center pt-4">
                                <Button variant="outline" onClick={() => { setIsComplete(false); setSelectedVideo(null); }}>
                                    Resize Another
                                </Button>
                                {resultClip && (
                                    <Button
                                        className="bg-pink-600 hover:bg-pink-700 gap-2"
                                        onClick={() => window.open(resultClip.url, '_blank')}
                                    >
                                        <Download className="w-4 h-4" />
                                        Download
                                    </Button>
                                )}
                                <Button
                                    className="bg-purple-600 hover:bg-purple-700 gap-2"
                                    onClick={() => {
                                        window.location.href = `/dashboard/edit?videoId=${selectedVideo.id}&clipId=${resultClip?.id || ''}`;
                                    }}
                                >
                                    Open in Editor
                                </Button>
                            </div>
                        </div>
                    ) : !selectedVideo ? (
                        <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            <div className="w-20 h-20 bg-white/5 border-2 border-dashed border-white/10 rounded-2xl flex items-center justify-center mx-auto">
                                <Upload className="w-8 h-8 text-gray-400" />
                            </div>
                            <div>
                                <h3 className="text-lg font-medium text-white">Select a Video</h3>
                                <p className="text-gray-400 text-sm mt-1">Choose from your library to resize</p>
                            </div>
                            <Button
                                onClick={() => setIsSelectorOpen(true)}
                                className="bg-white text-black hover:bg-gray-200 min-w-[200px]"
                            >
                                Select from Library
                            </Button>
                        </div>
                    ) : (
                        <div className="w-full max-w-md space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
                            {/* Selected File */}
                            <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex items-center gap-4 text-left">
                                <div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center flex-shrink-0">
                                    <FileVideo className="w-8 h-8 text-gray-400" />
                                </div>
                                <div className="flex-1 overflow-hidden">
                                    <h4 className="font-medium text-white truncate">{selectedVideo.title}</h4>
                                    <p className="text-xs text-gray-500 mt-1">{Math.round(selectedVideo.duration)}s • {new Date(selectedVideo.uploadedAt).toLocaleDateString()}</p>
                                </div>
                                <Button variant="ghost" size="sm" onClick={() => setSelectedVideo(null)} className="text-gray-400 hover:text-white">
                                    Change
                                </Button>
                            </div>

                            {/* Aspect Ratio Selector */}
                            <div className="space-y-3 text-left">
                                <label className="text-sm font-medium text-gray-300 ml-1">Target Aspect Ratio</label>
                                <Tabs value={targetRatio} onValueChange={setTargetRatio} className="w-full">
                                    <TabsList className="w-full grid grid-cols-3 bg-white/5">
                                        <TabsTrigger value="9:16">9:16 (TikTok)</TabsTrigger>
                                        <TabsTrigger value="1:1">1:1 (Square)</TabsTrigger>
                                        <TabsTrigger value="16:9">16:9 (Wide)</TabsTrigger>
                                    </TabsList>
                                </Tabs>
                            </div>

                            <Button
                                onClick={handleGenerate}
                                className="w-full bg-pink-600 hover:bg-pink-700 py-6 text-lg"
                            >
                                <Layout className="w-5 h-5 mr-2" />
                                Resize Video
                            </Button>
                        </div>
                    )}
                </Card>
            </div>

            <MediaSelector
                isOpen={isSelectorOpen}
                onClose={() => setIsSelectorOpen(false)}
                onSelect={handleVideoSelect}
            />
        </div>
    );
}

