"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Video, Download, Edit, ArrowLeft, CheckCircle2, AlertCircle, FileJson, Music, Play, Eye, Clock, Sparkles, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

interface Segment {
    start: number;
    end: number;
    title: string;
    filename: string;
    reason: string;
    virality_score?: number;
}

export default function VideoResultsPage() {
    const params = useParams();
    const router = useRouter();
    const videoId = params.id as string;

    const [loading, setLoading] = useState(true);
    const [video, setVideo] = useState<any>(null);
    const [clips, setClips] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);
    const [segments, setSegments] = useState<Segment[]>([]);
    const [loadingSegments, setLoadingSegments] = useState(false);

    useEffect(() => {
        const fetchResults = async () => {
            try {
                const res = await fetch(`/api/v1/videos/${videoId}/status`);
                if (!res.ok) {
                    if (res.status === 404) throw new Error("Video not found");
                    throw new Error("Failed to load results");
                }
                const data = await res.json();

                setVideo({ id: videoId, status: data.data.status, ...data.data });

                if (data.data.clips) {
                    setClips(data.data.clips);
                }
            } catch (err: any) {
                setError(err.message);
            } finally {
                setLoading(false);
            }
        };

        if (videoId) {
            fetchResults();
        }
    }, [videoId]);

    const loadSegments = async () => {
        if (!video?.clipsPlanUrl || segments.length > 0) return;
        setLoadingSegments(true);
        try {
            const res = await fetch(video.clipsPlanUrl);
            if (res.ok) {
                const data = await res.json();
                setSegments(data);
            }
        } catch (e) {
            console.error("Failed to load segments", e);
        } finally {
            setLoadingSegments(false);
        }
    };

    const formatDuration = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-[#0a0118] flex items-center justify-center">
                <Loader2 className="w-8 h-8 text-purple-500 animate-spin" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen bg-[#0a0118] flex flex-col items-center justify-center text-white p-4">
                <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
                <h1 className="text-2xl font-bold mb-2">Error Loading Results</h1>
                <p className="text-gray-400 mb-6">{error}</p>
                <Button onClick={() => router.push('/dashboard')} variant="outline">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Dashboard
                </Button>
            </div>
        );
    }

    const isCompleted = video?.status === 'COMPLETED';
    const isFailed = video?.status === 'FAILED';

    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans p-6 md:p-8 space-y-8">
            <div className="flex items-center gap-4 mb-8">
                <Link href="/dashboard" className="p-2 hover:bg-white/5 rounded-full transition-colors">
                    <ArrowLeft className="w-6 h-6 text-gray-400" />
                </Link>
                <div>
                    <h1 className="text-2xl font-bold">Generation Results</h1>
                    <p className="text-gray-400 text-sm">Review and export your clips</p>
                </div>
            </div>

            {/* Main Status Card */}
            <Card className="bg-[#1f1035] border-white/10">
                <CardContent className="p-6">
                    <div className="flex items-start justify-between">
                        <div className="flex items-center gap-4">
                            <div className="p-3 bg-purple-500/20 rounded-xl">
                                <Video className="w-8 h-8 text-purple-400" />
                            </div>
                            <div>
                                <h2 className="text-xl font-semibold mb-1">
                                    {isCompleted ? 'Processing Complete' : isFailed ? 'Processing Failed' : 'Processing...'}
                                </h2>
                                <p className="text-gray-400 text-sm">Job ID: {videoId}</p>
                                {video?.error && (
                                    <p className="text-red-400 text-sm mt-2 max-w-md">{video.error}</p>
                                )}
                            </div>
                        </div>
                        <Badge className={`px-3 py-1 border-0 ${isCompleted ? 'bg-green-500/20 text-green-400' :
                            isFailed ? 'bg-red-500/20 text-red-400' :
                                'bg-yellow-500/20 text-yellow-400'
                            }`}>
                            {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 mr-2" />}
                            {isFailed && <AlertCircle className="w-3.5 h-3.5 mr-2" />}
                            {video?.status || 'Unknown'}
                        </Badge>
                    </div>
                </CardContent>
            </Card>

            {/* Pipeline Steps - Detailed View */}
            <Card className="bg-[#1f1035] border-white/10">
                <CardContent className="p-6">
                    <h3 className="text-lg font-semibold mb-6 text-white">Pipeline Steps</h3>
                    <div className="space-y-4">
                        {/* Step 1: Video Upload */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className="w-8 h-8 rounded-full bg-green-500/20 flex items-center justify-center text-green-400 text-sm font-bold">1</div>
                                <div>
                                    <p className="font-medium text-white">Video Upload</p>
                                    <p className="text-xs text-gray-400">Original video file</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                <Badge className="bg-green-500/20 text-green-400 border-0">Complete</Badge>
                                {video?.originalUrl && (
                                    <a href={video.originalUrl} target="_blank" rel="noopener noreferrer">
                                        <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                            <Play className="w-3 h-3 mr-1" /> Play
                                        </Button>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Step 2: Audio Extraction */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${(video?.audioUrl || clips.length > 0) ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>2</div>
                                <div>
                                    <p className="font-medium text-white">Audio Extraction</p>
                                    <p className="text-xs text-gray-400">Extracted audio for transcription</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {video?.audioUrl ? (
                                    <>
                                        <Badge className="bg-green-500/20 text-green-400 border-0">Complete</Badge>
                                        <a href={video.audioUrl} target="_blank" rel="noopener noreferrer">
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                                <Play className="w-3 h-3 mr-1" /> Play
                                            </Button>
                                        </a>
                                        <a href={video.audioUrl} download>
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                                <Download className="w-3 h-3 mr-1" /> Download
                                            </Button>
                                        </a>
                                    </>
                                ) : clips.length > 0 ? (
                                    <Badge className="bg-green-500/20 text-green-400 border-0">Complete ✓</Badge>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 3: Transcription */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${(video?.wordTimestampUrl || clips.length > 0) ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>3</div>
                                <div>
                                    <p className="font-medium text-white">Transcription</p>
                                    <p className="text-xs text-gray-400">Word-level timestamps via AI</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {video?.wordTimestampUrl ? (
                                    <>
                                        <Badge className="bg-green-500/20 text-green-400 border-0">Complete</Badge>
                                        <a href={video.wordTimestampUrl} target="_blank" rel="noopener noreferrer">
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                                <Eye className="w-3 h-3 mr-1" /> View
                                            </Button>
                                        </a>
                                        <a href={video.wordTimestampUrl} download>
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                                <Download className="w-3 h-3 mr-1" /> Download
                                            </Button>
                                        </a>
                                    </>
                                ) : clips.length > 0 ? (
                                    <Badge className="bg-green-500/20 text-green-400 border-0">Complete ✓</Badge>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 4: AI Clip Selection - with segments viewer */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${(video?.clipsPlanUrl || clips.length > 0) ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>4</div>
                                <div>
                                    <p className="font-medium text-white">AI Clip Selection</p>
                                    <p className="text-xs text-gray-400">LLM identifies viral segments</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {video?.clipsPlanUrl ? (
                                    <>
                                        <Badge className="bg-green-500/20 text-green-400 border-0">Complete</Badge>

                                        {/* Segments Viewer Dialog */}
                                        <Dialog>
                                            <DialogTrigger asChild>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    className="border-white/10 text-xs h-8"
                                                    onClick={loadSegments}
                                                >
                                                    <Sparkles className="w-3 h-3 mr-1" /> View Segments
                                                </Button>
                                            </DialogTrigger>
                                            <DialogContent className="bg-[#1f1035] border-white/10 text-white max-w-2xl max-h-[80vh] overflow-y-auto">
                                                <DialogHeader>
                                                    <DialogTitle className="flex items-center gap-2">
                                                        <Sparkles className="w-5 h-5 text-purple-400" />
                                                        AI Selected Segments ({segments.length})
                                                    </DialogTitle>
                                                </DialogHeader>
                                                <div className="space-y-4 mt-4">
                                                    {loadingSegments ? (
                                                        <div className="flex items-center justify-center py-8">
                                                            <Loader2 className="w-6 h-6 animate-spin text-purple-400" />
                                                        </div>
                                                    ) : segments.length > 0 ? (
                                                        segments.map((seg, idx) => (
                                                            <div key={idx} className="p-4 bg-black/30 rounded-lg border border-white/5 space-y-2">
                                                                <div className="flex items-start justify-between">
                                                                    <h4 className="font-medium text-white">{seg.title}</h4>
                                                                    {seg.virality_score && (
                                                                        <Badge className="bg-purple-500/20 text-purple-400 border-0">
                                                                            Score: {seg.virality_score}
                                                                        </Badge>
                                                                    )}
                                                                </div>
                                                                <div className="flex items-center gap-4 text-sm text-gray-400">
                                                                    <span className="flex items-center gap-1">
                                                                        <Clock className="w-3.5 h-3.5" />
                                                                        {formatDuration(seg.start)} - {formatDuration(seg.end)}
                                                                    </span>
                                                                    <span>
                                                                        Duration: {(seg.end - seg.start).toFixed(1)}s
                                                                    </span>
                                                                </div>
                                                                <p className="text-sm text-gray-300">{seg.reason}</p>
                                                            </div>
                                                        ))
                                                    ) : (
                                                        <p className="text-gray-400 text-center py-4">No segments found</p>
                                                    )}
                                                </div>
                                            </DialogContent>
                                        </Dialog>

                                        <a href={video.clipsPlanUrl} download>
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs h-8">
                                                <Download className="w-3 h-3 mr-1" /> JSON
                                            </Button>
                                        </a>
                                    </>
                                ) : clips.length > 0 ? (
                                    <Badge className="bg-green-500/20 text-green-400 border-0">Complete ✓</Badge>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 5: Video Cutting */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${clips.length > 0 ? 'bg-green-500/20 text-green-400' : isFailed ? 'bg-red-500/20 text-red-400' : 'bg-yellow-500/20 text-yellow-400'}`}>5</div>
                                <div>
                                    <p className="font-medium text-white">Video Processing</p>
                                    <p className="text-xs text-gray-400">FFmpeg cuts and resizes clips</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {clips.length > 0 ? (
                                    <Badge className="bg-green-500/20 text-green-400 border-0">{clips.length} Clips Generated</Badge>
                                ) : isFailed ? (
                                    <Badge className="bg-red-500/20 text-red-400 border-0">Failed</Badge>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">0 Clips</Badge>
                                )}
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>

            {/* Clips Grid */}
            <div className="space-y-4">
                <h3 className="text-lg font-semibold flex items-center gap-2">
                    Generated Clips <Badge variant="secondary">{clips.length}</Badge>
                </h3>

                {clips.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                        {clips.map((clip, idx) => (
                            <Card key={idx} className="bg-[#1f1035] border-white/5 hover:border-purple-500/50 transition-all group overflow-hidden flex flex-col">
                                {/* Video Preview - Vertical 9:16 - Matches ClipsList */}
                                <div className="aspect-[9/16] bg-black relative flex-shrink-0 group-hover:opacity-90 transition-opacity">
                                    <video
                                        src={clip.url}
                                        className="w-full h-full object-cover"
                                        controls
                                        preload="metadata"
                                        onError={(e) => {
                                            const target = e.target as HTMLVideoElement;
                                            target.style.display = 'none';
                                            const parent = target.parentElement;
                                            if (parent && !parent.querySelector('.error-placeholder')) {
                                                const div = document.createElement('div');
                                                div.className = 'error-placeholder absolute inset-0 flex items-center justify-center text-gray-500 text-xs';
                                                div.innerText = 'Video unavailable';
                                                parent.appendChild(div);
                                            }
                                        }}
                                    />
                                    {/* Source Aspect Ratio Badge - Shows actual video dimensions */}
                                    {video?.aspectRatio && (
                                        <Badge
                                            className="absolute top-2 right-2 bg-black/80 text-[9px] px-1.5 py-0.5 border-0 backdrop-blur-sm"
                                        >
                                            {video.aspectRatio}
                                        </Badge>
                                    )}
                                </div>
                                <div className="p-3 flex-1 flex flex-col gap-2">
                                    <div className="flex justify-between items-start gap-2">
                                        <h4 className="font-medium text-white text-sm line-clamp-2" title={clip.title}>
                                            {clip.title || `Clip ${idx + 1}`}
                                        </h4>
                                        <Badge variant="outline" className="bg-white/5 text-[10px] border-white/10 shrink-0">
                                            {clip.duration ? `${Math.round(clip.duration)}s` : '--'}
                                        </Badge>
                                    </div>
                                    {/* Action Buttons - Edit & Download */}
                                    <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
                                        <Button
                                            asChild
                                            size="sm"
                                            variant="outline"
                                            className="h-8 text-xs border-white/10 text-gray-300 hover:text-white hover:bg-white/10"
                                        >
                                            <a href={clip.url} download={clip.filename || `clip_${idx}.mp4`}>
                                                <Download className="w-3.5 h-3.5 mr-1.5" />
                                                Save
                                            </a>
                                        </Button>
                                        <Button
                                            asChild
                                            size="sm"
                                            className="h-8 text-xs bg-purple-600 hover:bg-purple-500 text-white border-0"
                                        >
                                            <Link href={`/dashboard/edit?clipId=${clip.id}&videoUrl=${encodeURIComponent(clip.url)}&wordTimestampsUrl=${encodeURIComponent(clip.wordTimestampUrl || clip.subtitleUrl || '')}&clipStartTime=${clip.startTime || 0}&clipEndTime=${clip.endTime || 0}`}>
                                                <Edit className="w-3.5 h-3.5 mr-1.5" />
                                                Edit
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            </Card>
                        ))}
                    </div>
                ) : (
                    <div className="text-center py-12 bg-[#1f1035]/30 rounded-xl border border-dashed border-white/10">
                        <p className="text-gray-400">No clips found. The video might still be processing or no clips were generated.</p>
                        <Button
                            className="mt-4"
                            variant="secondary"
                            onClick={() => window.location.reload()}
                        >
                            Refresh Results
                        </Button>
                    </div>
                )}
            </div>
        </div>
    );
}
