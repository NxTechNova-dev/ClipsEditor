"use client";

import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, CheckCircle2, AlertCircle, Video } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import { useToast } from "@/components/ui/use-toast";

interface VideoStatusCardProps {
    jobId: string;
    initialStatus?: string;
    title?: string;
    onComplete?: () => void;
    className?: string; // Added className
}

export default function VideoStatusCard({ jobId, initialStatus = "QUEUED", title = "Processing Video", onComplete, className }: VideoStatusCardProps) {
    const [status, setStatus] = useState(initialStatus);
    const [clips, setClips] = useState<any[]>([]);
    const [progress, setProgress] = useState(0);
    const [statusMessage, setStatusMessage] = useState("Initializing...");
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();
    const { toast } = useToast();

    useEffect(() => {
        let pollInterval: NodeJS.Timeout;
        let attempts = 0;
        const maxAttempts = 300; // 10 minutes

        const checkStatus = async () => {
            try {
                attempts++;
                const res = await fetch(`/api/v1/videos/${jobId}/status`);
                if (!res.ok) throw new Error("Status check failed");
                const data = await res.json();
                const currentStatus = data.data?.status;

                if (data.data?.clips) {
                    setClips(data.data.clips);
                }

                setStatus(currentStatus);

                // Map Status
                if (currentStatus === 'QUEUED') {
                    setProgress(5);
                    setStatusMessage("Queued...");
                } else if (currentStatus === 'UPLOADING' || currentStatus === 'UPLOADED') {
                    setProgress(15);
                    setStatusMessage("Finalizing upload...");
                } else if (currentStatus === 'EXTRACTING_AUDIO') {
                    setProgress(30);
                    setStatusMessage("Extracting audio...");
                } else if (currentStatus === 'TRANSCRIBING') {
                    setProgress(50);
                    setStatusMessage("Transcribing AI...");
                } else if (currentStatus === 'PROCESSING') {
                    setProgress(65);
                    setStatusMessage("Processing...");
                } else if (currentStatus === 'ANALYZING') {
                    setProgress(85);
                    setStatusMessage("Identifying viral clips...");
                } else if (['COMPLETED', 'completed', 'succeeded'].includes(currentStatus)) {
                    setProgress(100);
                    setStatusMessage("Done!");
                    if (onComplete) onComplete();
                    router.refresh();
                    clearInterval(pollInterval);
                } else if (['FAILED', 'failed'].includes(currentStatus)) {
                    const errorMsg = data.data?.error || "Processing failed";
                    // Only show ID if available, cleaner message
                    setError(errorMsg);
                    toast({
                        variant: "destructive",
                        title: "Processing Failed",
                        description: errorMsg
                    });
                    clearInterval(pollInterval);
                }

                if (attempts > maxAttempts) {
                    setError("Timeout");
                    toast({
                        variant: "destructive",
                        title: "Processing Timeout",
                        description: "The video processing took too long."
                    });
                    clearInterval(pollInterval);
                }

            } catch (e) {
                console.error("Poll error", e);
            }
        };

        // Initial check
        checkStatus();

        // Start polling if not complete
        if (!['COMPLETED', 'completed', 'succeeded', 'FAILED', 'failed'].includes(status)) {
            pollInterval = setInterval(checkStatus, 3000);
        }

        return () => clearInterval(pollInterval);
    }, [jobId]);

    const isComplete = ['COMPLETED', 'completed', 'succeeded'].includes(status);
    const isFailed = ['FAILED', 'failed'].includes(status) || error;

    return (
        <Card
            className={`bg-[#1f1035] border-white/10 animate-in fade-in slide-in-from-bottom-2 cursor-pointer hover:border-purple-500/50 transition-all ${className || 'mb-3'}`}
            onClick={() => isComplete && router.push(`/dashboard/results/${jobId}`)}
        >
            <CardContent className="p-4">
                <div className="flex justify-between items-center mb-3">
                    <div className="flex items-center gap-3">
                        <div className={`p-2.5 rounded-full ${isComplete ? 'bg-green-500/20' : isFailed ? 'bg-red-500/20' : 'bg-purple-500/20'}`}>
                            {isComplete ? <CheckCircle2 className="w-5 h-5 text-green-400" /> :
                                isFailed ? <AlertCircle className="w-5 h-5 text-red-400" /> :
                                    <Video className="w-5 h-5 text-purple-400 animate-pulse" />}
                        </div>
                        <div>
                            <h4 className="font-medium text-white text-sm truncate max-w-[200px]">{title}</h4>
                            <div className="flex items-center gap-2 mt-0.5">
                                {isFailed ? (
                                    <span className="text-xs text-red-400">{error}</span>
                                ) : (
                                    <span className="text-xs text-gray-400 flex items-center gap-1.5">
                                        {!isComplete && <Loader2 className="w-3 h-3 animate-spin text-purple-400" />}
                                        {statusMessage}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <Badge
                        variant={isComplete ? "default" : "secondary"}
                        className={`${isComplete ? "bg-green-600 hover:bg-green-500" : isFailed ? "bg-red-600" : "bg-purple-600"} text-white`}
                    >
                        {isComplete ? "Ready" : isFailed ? "Failed" : `${progress}%`}
                    </Badge>
                </div>

                {!isComplete && !isFailed && (
                    <Progress value={progress} className="h-2 bg-gray-800 rounded-full" indicatorClassName="bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-500" />
                )}

                {isComplete && (
                    <div className="mt-3 pt-3 border-t border-white/10 flex justify-end">
                        <a
                            href={`/dashboard/results/${jobId}`}
                            className="text-sm text-purple-300 hover:text-purple-200 font-medium flex items-center gap-1"
                            onClick={(e) => e.stopPropagation()}
                        >
                            View {clips.length} Clips →
                        </a>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
