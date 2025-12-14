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
    const [isDragOver, setIsDragOver] = useState(false);

    const onDrop = useCallback(
        (acceptedFiles: File[]) => {
            if (acceptedFiles.length > 0) {
                // Simplified: Just pass file. Options are handled by parent/defaults.
                onUpload(acceptedFiles[0], {
                    numClips: 3, // Default
                    aspectRatio: "9:16", // Default
                    noiseReduction: false, // Default
                    nrMethod: "afftdn", // Default
                });
            }
        },
        [onUpload]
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
            {/* Settings Bar Removed as per user request (Upload means only Upload) */}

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
