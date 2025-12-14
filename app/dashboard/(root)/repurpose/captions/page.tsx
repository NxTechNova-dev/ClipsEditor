"use client";

import { useSession } from "next-auth/react";
import { useState } from "react";
import { redirect } from "next/navigation";
import HomeHeader from "@/components/HomeHeader";
import { Bot, Upload, Loader2, CheckCircle, FileVideo } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MediaSelector } from "@/components/media/MediaSelector";
import { toast } from "@/hooks/use-toast";

export default function CaptionsPage() {
    const { data: session } = useSession();
    const [isSelectorOpen, setIsSelectorOpen] = useState(false);
    const [selectedVideo, setSelectedVideo] = useState<any>(null);
    const [isProcessing, setIsProcessing] = useState(false);
    const [isComplete, setIsComplete] = useState(false);
    const [targetTemplate, setTargetTemplate] = useState("hormozi");

    // Initial redirect check handled by middleware ideally, but safety check here
    if (session === null) return null; // loading state

    const templates = [
        { id: "hormozi", name: "Hormozi Style", color: "bg-yellow-400 text-black", preview: "BOLD & POPPY" },
        { id: "minimal", name: "Minimalist", color: "bg-white text-black", preview: "Clean & Simple" },
        { id: "karaoke", name: "Karaoke", color: "bg-purple-500 text-white", preview: "Highlighted Words" },
        { id: "typewriter", name: "Typewriter", color: "bg-green-500 text-black", preview: "Typed out..." },
    ];

    const handleVideoSelect = (video: any) => {
        setSelectedVideo(video);
        setIsSelectorOpen(false);
        setIsComplete(false);
    };

    const handleGenerate = async () => {
        if (!selectedVideo) return;

        setIsProcessing(true);
        // Simulator API call
        try {
            await new Promise(resolve => setTimeout(resolve, 3000));
            setIsComplete(true);
            toast({
                title: "Captions Generated",
                description: `Applied ${templates.find(t => t.id === targetTemplate)?.name} template.`,
            });
        } catch (e) {
            toast({
                title: "Error",
                description: "Failed to generate captions.",
                variant: "destructive"
            });
        } finally {
            setIsProcessing(false);
        }
    };

    const handleDownload = () => {
        if (!selectedVideo?.originalUrl) return;
        const link = document.createElement('a');
        link.href = selectedVideo.originalUrl;
        link.download = `captioned_${selectedVideo.title || 'video'}_${targetTemplate}.mp4`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        toast({ title: "Downloading", description: "Your video is downloading..." });
    };

    return (
        <div className="min-h-screen bg-[#0a0118] pb-10">
            <HomeHeader pageName="Auto Captions" />

            <div className="max-w-5xl mx-auto px-6 md:px-8 pt-10 space-y-8">

                {/* Header */}
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center p-4 bg-purple-500/10 rounded-full">
                        <Bot className="w-10 h-10 text-purple-500" />
                    </div>
                    <h1 className="text-3xl font-bold text-white">Auto Captions</h1>
                    <p className="text-gray-400 max-w-lg mx-auto">
                        Automatically transcribe and subtitle your videos with high accuracy.
                    </p>
                </div>

                {/* Main Action Area */}
                <Card className="bg-[#130720] border-white/10 p-8 text-center min-h-[400px] flex flex-col items-center justify-center space-y-6">
                    {isProcessing ? (
                        <div className="space-y-4 animate-in fade-in zoom-in duration-300">
                            <Loader2 className="w-16 h-16 text-purple-500 animate-spin mx-auto" />
                            <h3 className="text-xl font-semibold text-white">Generating Captions...</h3>
                            <p className="text-gray-400">Applying {templates.find(t => t.id === targetTemplate)?.name} template...</p>
                        </div>
                    ) : isComplete && selectedVideo ? (
                        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in zoom-in duration-300">
                            {/* Preview Player */}
                            <div className="space-y-4">
                                <h3 className="text-lg font-medium text-white text-left">Preview</h3>
                                <div className="aspect-video bg-black rounded-lg overflow-hidden border border-white/10 relative group">
                                    <video
                                        src={selectedVideo.originalUrl}
                                        className="w-full h-full object-contain"
                                        controls
                                        autoPlay
                                        muted // Muted for autoplay
                                    />
                                    {/* Mock Caption Overlay */}
                                    <div className="absolute bottom-10 left-0 right-0 text-center pointer-events-none">
                                        <span className={`px-4 py-2 rounded text-lg font-bold ${templates.find(t => t.id === targetTemplate)?.color || 'bg-white text-black'}`}>
                                            {templates.find(t => t.id === targetTemplate)?.preview}
                                        </span>
                                    </div>
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex flex-col justify-center space-y-6 text-left">
                                <div>
                                    <div className="flex items-center gap-2 text-green-500 mb-2">
                                        <CheckCircle className="w-6 h-6" />
                                        <span className="font-semibold text-lg">Captions Ready!</span>
                                    </div>
                                    <p className="text-gray-400">Your video has been successfully transcribed and captioned using the <strong>{templates.find(t => t.id === targetTemplate)?.name}</strong> style.</p>
                                </div>

                                <div className="flex flex-col gap-3">
                                    <Button onClick={handleDownload} className="w-full bg-purple-600 hover:bg-purple-700 py-6 text-lg">
                                        Download Video
                                    </Button>
                                    <Button
                                        variant="outline"
                                        className="w-full py-6 text-lg"
                                        onClick={() => {
                                            const url = `/dashboard/edit?videoId=${selectedVideo.id}&videoUrl=${encodeURIComponent(selectedVideo.originalUrl)}`;
                                            window.location.href = url;
                                        }}
                                    >
                                        Open in Editor
                                    </Button>
                                </div>

                                <Button variant="ghost" onClick={() => setSelectedVideo(null)} className="text-gray-500 hover:text-white">
                                    Process Another Video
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
                                <p className="text-gray-400 text-sm mt-1">Choose from your library to start captioning</p>
                            </div>
                            <Button
                                onClick={() => setIsSelectorOpen(true)}
                                className="bg-white text-black hover:bg-gray-200 min-w-[200px]"
                            >
                                Select from Library
                            </Button>
                        </div>
                    ) : (
                        <div className="w-full max-w-2xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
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

                            {/* Template Selector */}
                            <div className="space-y-4 text-left">
                                <label className="text-sm font-medium text-gray-300 ml-1">Select Caption Style</label>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    {templates.map((t) => (
                                        <div
                                            key={t.id}
                                            onClick={() => setTargetTemplate(t.id)}
                                            className={`cursor-pointer rounded-xl p-3 border-2 transition-all text-center space-y-2 ${targetTemplate === t.id ? 'border-purple-500 bg-purple-500/10' : 'border-white/10 bg-white/5 hover:bg-white/10'}`}
                                        >
                                            <div className={`h-16 rounded-lg flex items-center justify-center text-xs font-bold ${t.color}`}>
                                                {t.preview}
                                            </div>
                                            <p className="text-xs font-medium text-white">{t.name}</p>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <Button
                                onClick={handleGenerate}
                                className="w-full bg-purple-600 hover:bg-purple-700 py-6 text-lg"
                            >
                                <Bot className="w-5 h-5 mr-2" />
                                Generate Captions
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
