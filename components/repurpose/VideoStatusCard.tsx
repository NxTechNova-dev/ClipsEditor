"use client";

import { useEffect, useState, useRef } from "react";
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
    className?: string;
}

// Progress ranges for each status
const STATUS_PROGRESS: Record<string, { min: number; max: number; label: string }> = {
    'QUEUED': { min: 0, max: 10, label: 'Queued' },
    'UPLOADING': { min: 10, max: 20, label: 'Uploading...' },
    'UPLOADED': { min: 20, max: 25, label: 'Upload complete' },
    'EXTRACTING_AUDIO': { min: 25, max: 40, label: 'Extracting audio...' },
    'TRANSCRIBING': { min: 40, max: 65, label: 'Transcribing with AI...' },
    'PROCESSING': { min: 65, max: 75, label: 'Processing...' },
    'ANALYZING': { min: 75, max: 95, label: 'Identifying viral clips...' },
    'COMPLETED': { min: 100, max: 100, label: 'Complete!' },
    'FAILED': { min: 0, max: 0, label: 'Failed' },
};

export default function VideoStatusCard({ jobId, initialStatus = "QUEUED", title = "Processing Video", onComplete, className }: VideoStatusCardProps) {
    const [status, setStatus] = useState(initialStatus);
    const [clips, setClips] = useState<any[]>([]);
    const [displayProgress, setDisplayProgress] = useState(0);
    const [statusMessage, setStatusMessage] = useState("Initializing...");
    const [error, setError] = useState<string | null>(null);
    const router = useRouter();
    const { toast } = useToast();

    // Refs for animation
    const targetProgressRef = useRef(0);
    const animationRef = useRef<NodeJS.Timeout | null>(null);

    // Smooth progress animation - increments 1% every 500ms toward target
    useEffect(() => {
        const animate = () => {
            setDisplayProgress(prev => {
                const target = targetProgressRef.current;
                if (prev < target) {
                    // Move toward target, but slow down as we approach
                    const diff = target - prev;
                    const increment = diff > 10 ? 2 : 1;
                    return Math.min(prev + increment, target);
                }
                return prev;
            });
        };

        animationRef.current = setInterval(animate, 500);
        return () => {
            if (animationRef.current) clearInterval(animationRef.current);
        };
    }, []);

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

                // Get progress range for current status
                const statusConfig = STATUS_PROGRESS[currentStatus] || STATUS_PROGRESS['QUEUED'];
                setStatusMessage(statusConfig.label);

                // Set target to max of current range (animation will smooth it)
                targetProgressRef.current = statusConfig.max;

                if (['COMPLETED', 'completed', 'succeeded'].includes(currentStatus)) {
                    setDisplayProgress(100);
                    if (onComplete) onComplete();
                    router.refresh();
                    clearInterval(pollInterval);
                } else if (['FAILED', 'failed'].includes(currentStatus)) {
                    const errorMsg = data.data?.error || "Processing failed";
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
            className={`bg-[#1f1035] border-white/10 ${isComplete ? 'cursor-pointer hover:border-purple-500/50' : ''} transition-all ${className || 'mb-3'}`}
            onClick={() => isComplete && router.push(`/dashboard/results/${jobId}`)}
        >
            <CardContent className="p-4">
                {/* Header Row - Single line, no breaks */}
                <div className="flex items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className={`p-2 rounded-full flex-shrink-0 ${isComplete ? 'bg-green-500/20' : isFailed ? 'bg-red-500/20' : 'bg-purple-500/20'}`}>
                            {isComplete ? <CheckCircle2 className="w-4 h-4 text-green-400" /> :
                                isFailed ? <AlertCircle className="w-4 h-4 text-red-400" /> :
                                    <Video className="w-4 h-4 text-purple-400" />}
                        </div>
                        <div className="min-w-0 flex-1">
                            <h4 className="font-medium text-white text-sm truncate">{title}</h4>
                            <p className="text-xs text-gray-400 truncate flex items-center gap-1.5">
                                {!isComplete && !isFailed && <Loader2 className="w-3 h-3 animate-spin flex-shrink-0" />}
                                {isFailed ? <span className="text-red-400 truncate">{error}</span> : statusMessage}
                            </p>
                        </div>
                    </div>
                    <Badge
                        className={`flex-shrink-0 text-xs px-2 py-0.5 ${isComplete ? "bg-green-600 text-white" :
                                isFailed ? "bg-red-600 text-white" :
                                    "bg-purple-600 text-white"
                            }`}
                    >
                        {isComplete ? "Ready" : isFailed ? "Failed" : `${Math.round(displayProgress)}%`}
                    </Badge>
                </div>

                {/* Progress Bar */}
                {!isComplete && !isFailed && (
                    <Progress
                        value={displayProgress}
                        className="h-1.5 bg-gray-800 rounded-full"
                        indicatorClassName="bg-gradient-to-r from-purple-500 to-pink-500 transition-all duration-300"
                    />
                )}

                {/* Complete State - View Clips Link */}
                {isComplete && (
                    <div className="flex justify-end">
                        <a
                            href={`/dashboard/results/${jobId}`}
                            className="text-sm text-purple-400 hover:text-purple-300 font-medium"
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
