"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import HomeHeader from "@/components/HomeHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Loader2, Video, Download, Edit, ArrowLeft, CheckCircle2, AlertCircle, FileJson, Music } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";

export default function VideoResultsPage() {
    const params = useParams();
    const router = useRouter();
    const videoId = params.id as string;

    const [loading, setLoading] = useState(true);
    const [video, setVideo] = useState<any>(null);
    const [clips, setClips] = useState<any[]>([]);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        const fetchResults = async () => {
            try {
                // Fetch status which gives us everything including clips
                const res = await fetch(`/api/v1/videos/${videoId}/status`);
                if (!res.ok) {
                    if (res.status === 404) throw new Error("Video not found");
                    throw new Error("Failed to load results");
                }
                const data = await res.json();

                // We might need to fetch the full video object if status doesn't return title/etc
                // But status usually returns just status/progress. 
                // Let's also fetch the video details from the standard API if needed, 
                // but effectively we can try to use what we have or hit the video endpoint

                // Let's hit the main video endpoint too for metadata like title
                const videoRes = await fetch(`/api/videos?limit=50`); // Simple workaround to find video in list or add /api/videos/[id] endpoint
                // Ideally we should have a single video endpoint /api/videos/[id]
                // Checking current API... usually we have it.
                // If not, we rely on the status response if we enriched it, OR we just use the list.

                setVideo({ id: videoId, status: data.data.status, ...data.data }); // merging

                if (data.data.clips) {
                    setClips(data.data.clips);
                }

                // If status gives us limited info, let's try to get more
                // For now, let's assume we can get by or add a proper fetch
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
                                <h2 className="text-xl font-semibold mb-1">Processing Complete</h2>
                                <p className="text-gray-400 text-sm">Job ID: {videoId}</p>
                            </div>
                        </div>
                        <Badge className="bg-green-500/20 text-green-400 border-0 px-3 py-1">
                            <CheckCircle2 className="w-3.5 h-3.5 mr-2" />
                            Completed
                        </Badge>
                    </div>
                </CardContent>
            </Card>

            {/* Pipeline Steps - Detailed View */}
            <Card className="bg-[#1f1035] border-white/10">
                <CardContent className="p-6">
                    <h3 className="text-lg font-semibold mb-6 text-white flex items-center gap-2">
                        Pipeline Steps
                    </h3>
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
                                        <Button size="sm" variant="outline" className="border-white/10 text-xs">
                                            <Video className="w-3 h-3 mr-1" /> View
                                        </Button>
                                    </a>
                                )}
                            </div>
                        </div>

                        {/* Step 2: Audio Extraction */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${video?.audioUrl ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>2</div>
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
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs">
                                                <Music className="w-3 h-3 mr-1" /> Play/Download
                                            </Button>
                                        </a>
                                    </>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 3: Transcription */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${video?.wordTimestampUrl ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>3</div>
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
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs">
                                                <FileJson className="w-3 h-3 mr-1" /> View JSON
                                            </Button>
                                        </a>
                                        <a href={video.wordTimestampUrl} download>
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs">
                                                <Download className="w-3 h-3 mr-1" /> Download
                                            </Button>
                                        </a>
                                    </>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 4: AI Clip Selection */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${video?.clipsPlanUrl ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>4</div>
                                <div>
                                    <p className="font-medium text-white">AI Clip Selection</p>
                                    <p className="text-xs text-gray-400">LLM identifies viral segments</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {video?.clipsPlanUrl ? (
                                    <>
                                        <Badge className="bg-green-500/20 text-green-400 border-0">Complete</Badge>
                                        <a href={video.clipsPlanUrl} target="_blank" rel="noopener noreferrer">
                                            <Button size="sm" variant="outline" className="border-white/10 text-xs">
                                                <FileJson className="w-3 h-3 mr-1" /> View Segments
                                            </Button>
                                        </a>
                                    </>
                                ) : (
                                    <Badge className="bg-yellow-500/20 text-yellow-400 border-0">Pending</Badge>
                                )}
                            </div>
                        </div>

                        {/* Step 5: Video Cutting */}
                        <div className="flex items-center justify-between p-4 bg-black/20 rounded-lg border border-white/5">
                            <div className="flex items-center gap-4">
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${clips.length > 0 ? 'bg-green-500/20 text-green-400' : 'bg-yellow-500/20 text-yellow-400'}`}>5</div>
                                <div>
                                    <p className="font-medium text-white">Video Processing</p>
                                    <p className="text-xs text-gray-400">FFmpeg cuts and resizes clips</p>
                                </div>
                            </div>
                            <div className="flex items-center gap-2">
                                {clips.length > 0 ? (
                                    <Badge className="bg-green-500/20 text-green-400 border-0">{clips.length} Clips Generated</Badge>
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
                    generated Clips <Badge variant="secondary">{clips.length}</Badge>
                </h3>

                {clips.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {clips.map((clip, idx) => (
                            <Card key={idx} className="bg-[#1f1035]/50 border-white/10 overflow-hidden group hover:border-purple-500/50 transition-all">
                                <div className="aspect-[9/16] bg-black/50 relative flex items-center justify-center">
                                    <video
                                        src={clip.url}
                                        className="w-full h-full object-cover"
                                        controls
                                    />
                                </div>
                                <div className="p-4 space-y-4">
                                    <div>
                                        <h4 className="font-medium text-white truncate" title={clip.title}>{clip.title || `Clip ${idx + 1}`}</h4>
                                        <div className="flex items-center gap-2 mt-1">
                                            <Badge variant="outline" className="text-[10px] border-white/10 text-gray-400">
                                                {clip.duration ? `${Math.round(clip.duration)}s` : '00:00'}
                                            </Badge>
                                            <Badge variant="outline" className="text-[10px] border-white/10 text-gray-400">
                                                9:16
                                            </Badge>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-2 gap-3">
                                        <a href={clip.url} download className="contents">
                                            <Button variant="secondary" size="sm" className="w-full bg-white/5 hover:bg-white/10 border-0 text-gray-300">
                                                <Download className="w-3.5 h-3.5 mr-2" />
                                                Download
                                            </Button>
                                        </a>
                                        <Link href={`/dashboard/edit?videoUrl=${encodeURIComponent(clip.url)}`} className="contents">
                                            <Button size="sm" className="w-full bg-purple-600 hover:bg-purple-500 text-white border-0">
                                                <Edit className="w-3.5 h-3.5 mr-2" />
                                                Edit
                                            </Button>
                                        </Link>
                                    </div>

                                    {/* Debug: Trimmed Video */}
                                    {clip.trimmedUrl && (
                                        <div className="pt-2 border-t border-white/5">
                                            <a href={clip.trimmedUrl} target="_blank" rel="noopener noreferrer">
                                                <Button size="sm" variant="ghost" className="w-full text-xs text-gray-500 hover:text-white h-6">
                                                    View Raw Trim (Processing Step 1)
                                                </Button>
                                            </a>
                                        </div>
                                    )}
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
