"use client";

import { useEffect, useState } from "react";
import { Progress } from "@/components/ui/progress";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, CheckCircle2, AlertCircle, Video, Download, Edit } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";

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
                    setError("Processing failed");
                    clearInterval(pollInterval);
                }

                if (attempts > maxAttempts) {
                    setError("Timeout");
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
        <Card className={`bg-[#1f1035] border-white/10 animate-in fade-in slide-in-from-bottom-2 ${className || 'mb-3'}`}>
            <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-3">
                        <div className={`p-2 rounded-full ${isComplete ? 'bg-green-500/20' : isFailed ? 'bg-red-500/20' : 'bg-purple-500/20'}`}>
                            {isComplete ? <CheckCircle2 className="w-5 h-5 text-green-400" /> :
                                isFailed ? <AlertCircle className="w-5 h-5 text-red-400" /> :
                                    <Video className="w-5 h-5 text-purple-400" />}
                        </div>
                        <div>
                            <h4 className="font-medium text-white text-sm">{title}</h4>
                            <p className="text-xs text-gray-400 flex items-center gap-2">
                                {isFailed ? (
                                    <span className="text-red-400">{error}</span>
                                ) : (
                                    <>
                                        {!isComplete && <Loader2 className="w-3 h-3 animate-spin" />}
                                        {statusMessage}
                                    </>
                                )}
                            </p>
                        </div>
                    </div>
                    <Badge variant={isComplete ? "default" : "secondary"} className={isComplete ? "bg-green-600" : "bg-purple-900/50"}>
                        {isComplete ? "Ready" : `${progress}%`}
                    </Badge>
                </div>

                {!isComplete && !isFailed && (
                    <Progress value={progress} className="h-1.5 bg-gray-800" indicatorClassName="bg-purple-500 transition-all duration-500" />
                )}

                {isComplete && (
                    <div className="mt-4 space-y-2">
                        {clips.length > 0 ? (
                            clips.map((clip, idx) => (
                                <div key={idx} className="flex items-center justify-between bg-black/20 p-2 rounded border border-white/5 hover:border-white/10 transition-colors">
                                    <div className="flex items-center gap-2 overflow-hidden">
                                        <div className="w-6 h-6 bg-purple-900/50 rounded flex items-center justify-center shrink-0">
                                            <Video className="w-3 h-3 text-purple-400" />
                                        </div>
                                        <span className="text-xs text-gray-300 truncate max-w-[120px]" title={clip.title}>{clip.title || `Clip ${idx + 1}`}</span>
                                    </div>
                                    <div className="flex gap-1 shrink-0">
                                        <a href={clip.url} download className="p-1.5 hover:bg-white/10 rounded transition-colors" title="Download">
                                            <Download className="w-3.5 h-3.5 text-gray-400 hover:text-blue-400" />
                                        </a>
                                        <a href={`/dashboard/edit?videoUrl=${encodeURIComponent(clip.url)}`} className="p-1.5 hover:bg-white/10 rounded transition-colors" title="Edit">
                                            <Edit className="w-3.5 h-3.5 text-gray-400 hover:text-purple-400" />
                                        </a>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="mt-2 text-right">
                                <a href={`/dashboard/edit?videoUrl=${encodeURIComponent(`/outputs/${jobId}/clip1.mp4`)}`} className="text-xs text-purple-300 hover:text-purple-200 underline">
                                    View Result
                                </a>
                            </div>
                        )}
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
