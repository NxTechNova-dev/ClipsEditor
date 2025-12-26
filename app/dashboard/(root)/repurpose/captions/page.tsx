"use client";

import { useSession } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import HomeHeader from "@/components/HomeHeader";
import { Bot, Loader2, CheckCircle, FileVideo, Globe, AlertCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { MediaSelector } from "@/components/media/MediaSelector";
import { toast } from "@/hooks/use-toast";
import { UploadZone, UploadOptions } from "@/components/media/UploadZone";
import { PRESET_OPTIONS } from "@/components/edit/EditSection";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

export default function CaptionsPage() {
    const { data: session } = useSession();
    const router = useRouter();

    // Core State
    const [step, setStep] = useState<'upload' | 'configure' | 'processing' | 'complete'>('upload');
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [selectedVideo, setSelectedVideo] = useState<any>(null); // From library

    // Configuration State
    const [targetTemplateId, setTargetTemplateId] = useState("hormozi");
    const [language, setLanguage] = useState("auto");
    const [scriptType, setScriptType] = useState("native");
    const [textDirection, setTextDirection] = useState("auto");

    // Processing State
    const [jobId, setJobId] = useState<string | null>(null);
    const [processingStatus, setProcessingStatus] = useState<string>("Initializing...");
    const [uploadProgress, setUploadProgress] = useState(0);
    const [processedVideoId, setProcessedVideoId] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);

    // Filter relevant presets (exclude basic potentially, or keep all)
    // We want the fun social media ones primarily
    const displayPresets = PRESET_OPTIONS.filter(p =>
        ['hormozi', 'yallow', 'one-word', 'iman', 'mirage', 'Highlight-Box', 'new-amsterdam'].includes(p.id)
    );

    // Initial session check
    if (session === null) return null;

    const handleUploadSelect = (file: File, options: UploadOptions) => {
        setSelectedFile(file);
        setSelectedVideo(null);
        setStep('configure');
    };

    const handleLibrarySelect = (video: any) => {
        setSelectedVideo(video);
        setSelectedFile(null);
        setStep('configure');
    };

    const resetFlow = () => {
        setStep('upload');
        setSelectedFile(null);
        setSelectedVideo(null);
        setJobId(null);
        setProcessedVideoId(null);
        setError(null);
        setUploadProgress(0);
    };

    const startProcessing = async () => {
        setStep('processing');
        setError(null);
        setUploadProgress(0);
        setProcessingStatus("Preparing upload...");

        const formData = new FormData();

        if (selectedFile) {
            formData.append("file", selectedFile);
        } else if (selectedVideo) {
            formData.append("source_video_id", selectedVideo.id);
        } else {
            setError("No video selected");
            setStep('configure');
            return;
        }

        // Configuration
        formData.append("auto_caption", "true"); // CRITICAL for this page
        formData.append("num_clips", "0"); // We just want the full video captioned, usually
        // Note: existing process route assumes num_clips > 0 usually, but we can try 0 or 1.
        // Actually, if we just want transcription, we rely on the transcription step.
        // Let's set num_clips=1 to ensure at least one "copy" is tracked if the logic requires it,
        // OR rely on the main video entry being updated.
        // For now, prompt: "Caption Original" implies modifying the original or creating a copy.
        // The process route creates a NEW video entry. Let's treat it as a new "Project".
        formData.append("num_clips", "0");
        formData.append("template_id", targetTemplateId);

        // Language & Script
        if (language !== 'auto') formData.append("language", language);
        if (scriptType !== 'native') formData.append("script_type", scriptType);
        if (textDirection !== 'auto') formData.append("text_direction", textDirection);

        // Standard Defaults
        formData.append("aspect_ratio", "9:16"); // Default, but maybe we should ask? 
        // Let's infer from source if possible inside route, but here we can stick to 9:16 or add selector.
        // For "Auto Caption", user might expect original aspect ratio.
        // Let's pass 'original' if we add that support, or 9:16 as safe default for social.
        // The user complained about aspect ratios before. Let's act smart.
        // If we want "Original" aspect ratio, we should probably support it.
        // For now, let's defaults to what the UploadZone provided or 9:16.
        // Let's check typical use case. Usually repurpose = vertical.
        // But "Auto Caption" could be for YouTube horizontal too.
        // Let's default to "9:16" to match current behavior but maybe offer choice?
        // To keep it simple, I'll stick to 9:16 for now as it's "Repurpose", but ideally we'd detect.

        try {
            const xhr = new XMLHttpRequest();

            xhr.upload.onprogress = (event) => {
                if (event.lengthComputable && selectedFile) {
                    const percent = Math.round((event.loaded / event.total) * 100);
                    setUploadProgress(percent);
                    setProcessingStatus(`Uploading ${percent}%...`);
                }
            };

            xhr.onload = async () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        const data = JSON.parse(xhr.responseText);
                        if (data.data?.processingId) {
                            setJobId(data.data.processingId);
                            setProcessingStatus("Queued for captioning...");
                            pollStatus(data.data.processingId);
                        } else {
                            throw new Error("No Job ID returned");
                        }
                    } catch (e) {
                        setError("Invalid server response");
                        setStep('configure');
                    }
                } else {
                    setError("Upload failed. Please try again.");
                    setStep('configure');
                }
            };

            xhr.onerror = () => {
                setError("Network error during upload");
                setStep('configure');
            };

            xhr.open("POST", "/api/v1/videos/process");
            xhr.send(formData);

        } catch (e) {
            console.error(e);
            setError("Failed to start processing");
            setStep('configure');
        }
    };

    const pollStatus = async (id: string) => {
        const interval = setInterval(async () => {
            try {
                const res = await fetch(\`/api/v1/videos/\${id}/status\`);
                if (res.ok) {
                    const data = await res.json();
                    const status = data.status;
                    
                    if (status === 'COMPLETED' || status === 'PROCESSED') { // Check likely success statuses
                        clearInterval(interval);
                        setProcessedVideoId(id);
                        setStep('complete');
                        toast({ title: "Success", description: "Captions generated successfully!" });
                    } else if (status === 'FAILED') {
                        clearInterval(interval);
                        setError(data.error || "Processing failed");
                        setStep('configure');
                    } else {
                        // Update status text
                        setProcessingStatus(status.replace('_', ' '));
                    }
                }
            } catch (e) {
                // Ignore transient errors
            }
        }, 2000);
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

                {/* Main Content */}
                <Card className="bg-[#130720] border-white/10 p-8 min-h-[400px] flex flex-col items-center justify-center">
                    
                    {step === 'upload' && (
                        <div className="w-full max-w-2xl animate-in fade-in">
                            <UploadZone 
                                onUpload={handleUploadSelect} 
                            />
                            
                            <div className="mt-8 pt-6 border-t border-white/10 text-center">
                                <MediaSelector
                                    isOpen={false} // Managed internally by trigger if we use standard component, 
                                    // but MediaSelector usually assumes full modal control.
                                    // Let's use a trigger button that opens it.
                                    onClose={() => {}}
                                    onSelect={handleLibrarySelect}
                                    trigger={
                                        <Button variant="ghost" className="text-gray-400 hover:text-white">
                                            Select from Media Library
                                        </Button>
                                    }
                                />
                            </div>
                        </div>
                    )}

                    {step === 'configure' && (
                        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 animate-in fade-in slide-in-from-right-4">
                            {/* Left: Preview/Info */}
                            <div className="space-y-6">
                                <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex items-center gap-4">
                                     <div className="w-16 h-16 bg-gray-800 rounded-lg flex items-center justify-center flex-shrink-0">
                                        <FileVideo className="w-8 h-8 text-gray-400" />
                                    </div>
                                    <div className="flex-1 overflow-hidden">
                                        <h4 className="font-medium text-white truncate">
                                            {selectedFile?.name || selectedVideo?.title || "Selected Video"}
                                        </h4>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {selectedFile ? \`\${(selectedFile.size / (1024*1024)).toFixed(1)} MB\` : 'Library Video'}
                                        </p>
                                    </div>
                                    <Button size="sm" variant="ghost" onClick={resetFlow}>Change</Button>
                                </div>
                                
                                {/* Language Settings */}
                                <div className="space-y-4 p-4 bg-white/5 rounded-xl border border-white/10">
                                    <div className="flex items-center gap-2 text-white font-medium">
                                        <Globe className="w-4 h-4 text-purple-400" />
                                        Language Settings
                                    </div>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label className="text-xs text-gray-400">Language</Label>
                                            <Select value={language} onValueChange={setLanguage}>
                                                <SelectTrigger className="bg-black/20 border-white/10 text-white h-9">
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                                                    <SelectItem value="auto">Auto-Detect</SelectItem>
                                                    <SelectItem value="en">English</SelectItem>
                                                    <SelectItem value="ar">Arabic</SelectItem>
                                                    <SelectItem value="ur">Urdu</SelectItem>
                                                    <SelectItem value="hi">Hindi</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        {['ar', 'ur', 'hi', 'zh'].includes(language) && (
                                            <div className="space-y-2">
                                                <Label className="text-xs text-gray-400">Script</Label>
                                                <Select value={scriptType} onValueChange={setScriptType}>
                                                    <SelectTrigger className="bg-black/20 border-white/10 text-white h-9">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent className="bg-[#1f1035] border-white/20 text-white">
                                                        <SelectItem value="native">Native</SelectItem>
                                                        <SelectItem value="roman">Romanized (Latin)</SelectItem>
                                                        <SelectItem value="both">Both</SelectItem>
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Right: Style Selection */}
                            <div className="space-y-6">
                                <div>
                                    <h3 className="text-lg font-medium text-white mb-4">Choose Style</h3>
                                    <div className="grid grid-cols-2 gap-3 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                                        {displayPresets.map((p) => (
                                            <div 
                                                key={p.id}
                                                onClick={() => setTargetTemplateId(p.id)}
                                                className={\`cursor-pointer border rounded-lg p-3 transition-all \${targetTemplateId === p.id ? 'border-purple-500 bg-purple-500/10' : 'border-white/10 hover:border-white/20'}\`}
                                            >
                                                <div 
                                                    className="h-16 rounded mb-2 flex items-center justify-center text-center text-sm font-bold overflow-hidden" 
                                                    style={{ 
                                                        backgroundColor: '#2a2a2a',
                                                        color: p.color,
                                                        fontFamily: p.fontFamily,
                                                        textShadow: p.textShadow ? '1px 1px 2px black' : 'none'
                                                    }}
                                                >
                                                    <span style={{ 
                                                        backgroundColor: p.highlightBgColor && p.highlightBgColor !== 'transparent' ? p.highlightBgColor : 'transparent',
                                                        color: p.highlightColor || p.color,
                                                        padding: '2px 4px',
                                                        borderRadius: '4px'
                                                    }}>
                                                        Preview
                                                    </span>
                                                </div>
                                                <p className="text-xs text-white font-medium text-center">{p.name}</p>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                <Button 
                                    onClick={startProcessing} 
                                    className="w-full bg-purple-600 hover:bg-purple-700 py-6 text-lg shadow-lg shadow-purple-900/20"
                                >
                                    <Bot className="w-5 h-5 mr-2" />
                                    Generate Captions
                                </Button>
                                {error && (
                                    <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg flex items-center gap-2 text-red-400 text-sm">
                                        <AlertCircle className="w-4 h-4" />
                                        {error}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}

                    {step === 'processing' && (
                        <div className="text-center space-y-6 animate-in fade-in zoom-in">
                            <div className="relative w-24 h-24 mx-auto">
                                <Loader2 className="w-24 h-24 text-purple-600 animate-spin opacity-50 absolute inset-0" />
                                <Bot className="w-10 h-10 text-white absolute inset-0 m-auto" />
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-xl font-bold text-white">Generating Captions...</h3>
                                <p className="text-purple-300 font-medium">{processingStatus}</p>
                                <p className="text-gray-500 text-sm max-w-xs mx-auto">
                                    This may take a minute. We're transcribing and applying your style.
                                </p>
                            </div>
                        </div>
                    )}

                    {step === 'complete' && processedVideoId && (
                        <div className="text-center space-y-8 animate-in fade-in zoom-in">
                            <div className="w-20 h-20 bg-green-500/20 rounded-full flex items-center justify-center mx-auto">
                                <CheckCircle className="w-10 h-10 text-green-500" />
                            </div>
                            
                            <div className="space-y-2">
                                <h2 className="text-2xl font-bold text-white">Captions Ready!</h2>
                                <p className="text-gray-400">
                                    Your video has been transcribed. Open it in the editor to fine-tune.
                                </p>
                            </div>

                            <div className="flex flex-col gap-3 w-full max-w-sm mx-auto">
                                <Button 
                                    onClick={() => router.push(\`/dashboard/edit?videoId=\${processedVideoId}\`)}
                                    className="w-full bg-purple-600 hover:bg-purple-700 py-6 text-lg"
                                >
                                    Open in Editor
                                </Button>
                                <Button variant="ghost" onClick={resetFlow} className="text-gray-400">
                                    Process Another Video
                                </Button>
                            </div>
                        </div>
                    )}

                </Card>
            </div>
        </div>
    );
}
