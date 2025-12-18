"use client";

import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { UploadCloud, FileVideo, Settings, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

interface UploadZoneProps {
    onUpload: (file: File, options: UploadOptions) => void;
    isUploading?: boolean;
    disabled?: boolean;
}

export interface UploadOptions {
    numClips: number;
    aspectRatio: string;
    noiseReduction: boolean;
    nrMethod: string;
    // New Quality Options
    qualityPreset: 'fast' | 'balanced' | 'quality'; // Maps to CRF 28/23/18
    targetFps: string; // 'original', '30', '60'
    targetRes: string; // 'original', '1080', '720'
}

export function UploadZone({ onUpload, isUploading, disabled }: UploadZoneProps) {
    const [isDragOver, setIsDragOver] = useState(false);

    // State for options
    const [quality, setQuality] = useState<'fast' | 'balanced' | 'quality'>('quality');
    const [fps, setFps] = useState<string>('original');
    const [res, setRes] = useState<string>('original');

    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            if (acceptedFiles.length > 0) {
                onUpload(acceptedFiles[0], {
                    numClips: 3,
                    aspectRatio: "9:16",
                    noiseReduction: false,
                    nrMethod: "afftdn",
                    qualityPreset: quality,
                    targetFps: fps,
                    targetRes: res
                });
            }
        },
        [onUpload, quality, fps, res]
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            "video/*": [".mp4", ".mov", ".avi", ".mkv", ".wmv", ".flv", ".webm"],
        },
        multiple: false,
        disabled: disabled || isUploading,
        onDragEnter: () => setIsDragOver(true),
        onDragLeave: () => setIsDragOver(false),
    });

    return (
        <div className="w-full space-y-4">
            {/* Quality Settings */}
            <div className="grid grid-cols-3 gap-4 p-4 bg-muted/30 rounded-lg border border-border/50">
                <div className="space-y-2">
                    <Label className="text-xs font-medium">Quality Priority</Label>
                    <Select value={quality} onValueChange={(v: any) => setQuality(v)}>
                        <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="quality">High Quality (Slower)</SelectItem>
                            <SelectItem value="balanced">Balanced</SelectItem>
                            <SelectItem value="fast">Fast (Lower Size)</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-medium">Target FPS</Label>
                    <Select value={fps} onValueChange={setFps}>
                        <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="original">Original</SelectItem>
                            <SelectItem value="30">30 FPS</SelectItem>
                            <SelectItem value="60">60 FPS</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-2">
                    <Label className="text-xs font-medium">Target Resolution</Label>
                    <Select value={res} onValueChange={setRes}>
                        <SelectTrigger className="h-8 text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="original">Original</SelectItem>
                            <SelectItem value="1080">1080p (Height)</SelectItem>
                            <SelectItem value="720">720p (Height)</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            {/* Drop Area */}
            <div
                {...getRootProps()}
                className={cn(
                    "relative border-2 border-dashed rounded-xl p-8 sm:p-12 transition-all duration-200 ease-in-out cursor-pointer group",
                    isDragActive
                        ? "border-primary bg-primary/5 shadow-[0_0_20px_rgba(var(--primary-rgb),0.2)]"
                        : "border-border hover:border-primary/50 hover:bg-muted/20",
                    (isUploading || disabled) && "opacity-50 cursor-not-allowed pointer-events-none"
                )}
            >
                <input {...getInputProps()} />

                <div className="flex flex-col items-center justify-center text-center gap-4">
                    <div className={cn(
                        "p-4 rounded-full bg-muted/50 transition-transform duration-200 group-hover:scale-110",
                        isDragActive && "bg-primary/20"
                    )}>
                        {isUploading ? (
                            <Loader2 className="w-8 h-8 text-primary animate-spin" />
                        ) : (
                            <UploadCloud className={cn(
                                "w-8 h-8 text-muted-foreground",
                                isDragActive && "text-primary"
                            )} />
                        )}
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-lg font-semibold tracking-tight">
                            {isUploading ? "Uploading..." : isDragActive ? "Drop video here" : "Upload Video"}
                        </h3>
                        <p className="text-sm text-muted-foreground max-w-xs mx-auto">
                            Drag and drop your video here, or click to browse.
                            <br />
                            <span className="text-xs opacity-70">Supports MP4, MOV, AVI (Max 500MB)</span>
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
