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
}

export function UploadZone({ onUpload, isUploading, disabled }: UploadZoneProps) {
    const [numClips, setNumClips] = useState<number>(3);
    const [aspectRatio, setAspectRatio] = useState<string>("9:16");
    const [noiseReduction, setNoiseReduction] = useState<boolean>(false);
    const [nrMethod, setNrMethod] = useState<string>("afftdn");
    const [isDragOver, setIsDragOver] = useState(false);

    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            if (acceptedFiles.length > 0) {
                onUpload(acceptedFiles[0], {
                    numClips,
                    aspectRatio,
                    noiseReduction,
                    nrMethod,
                });
            }
        },
        [onUpload, numClips, aspectRatio, noiseReduction, nrMethod]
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
            {/* Settings Bar */}
            <div className="flex flex-wrap items-center gap-4 p-4 bg-muted/30 rounded-lg border border-border/50">
                <div className="flex items-center gap-2">
                    <Label htmlFor="aspect-ratio" className="text-sm font-medium">Aspect Ratio:</Label>
                    <Select value={aspectRatio} onValueChange={setAspectRatio} disabled={isUploading || disabled}>
                        <SelectTrigger id="aspect-ratio" className="w-[180px] h-8 text-xs">
                            <SelectValue placeholder="Select aspect ratio" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="9:16">9:16 (Vertical)</SelectItem>
                            <SelectItem value="16:9">16:9 (Landscape)</SelectItem>
                            <SelectItem value="1:1">1:1 (Square)</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex items-center gap-2">
                    <Label htmlFor="num-clips" className="text-sm font-medium">Clips:</Label>
                    <Select value={String(numClips)} onValueChange={(v) => setNumClips(Number(v))} disabled={isUploading || disabled}>
                        <SelectTrigger id="num-clips" className="w-[80px] h-8 text-xs">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <SelectItem key={n} value={String(n)}>{n}</SelectItem>
                            ))}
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
