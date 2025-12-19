"use client";

import { useSearchParams, useRouter } from "next/navigation";
import { useState, useEffect, Suspense } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Loader2, Play, Pause, Music, Upload, Search, Wand2, ArrowLeft } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";

interface VideoData {
    id: string;
    title: string;
    thumbnailUrl?: string;
    duration: number;
    createdAt: string;
}

interface AudioTrack {
    id: string;
    title: string;
    duration: string;
    genre: string;
    url: string; // Preview URL
}

function AddMusicContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const videoIdParam = searchParams.get("videoId");

    const [activeTab, setActiveTab] = useState("ai-gen");

    // AI Gen State
    const [prompt, setPrompt] = useState("");
    const [duration, setDuration] = useState([30]);
    const [mood, setMood] = useState("happy");
    const [isGenerating, setIsGenerating] = useState(false);
    const [generatedTracks, setGeneratedTracks] = useState<AudioTrack[]>([]);

    // Stock/Upload State
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<AudioTrack[]>([]);
    const [isLoadingStock, setIsLoadingStock] = useState(false);

    // Common State
    const [selectedTrack, setSelectedTrack] = useState<string | null>(null);
    const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
    const audioRef = useState<HTMLAudioElement | null>(null); // Ref for audio element

    // Video Selection State
    const [showVideoSelector, setShowVideoSelector] = useState(false);
    const [userVideos, setUserVideos] = useState<VideoData[]>([]);
    const [isLoadingVideos, setIsLoadingVideos] = useState(false);

    // Audio Player
    useEffect(() => {
        // Cleanup audio on unmount
        return () => {
            const audio = document.getElementById('preview-audio') as HTMLAudioElement;
            if (audio) {
                audio.pause();
                audio.src = "";
            }
        }
    }, []);

    // Fetch Stock Music
    useEffect(() => {
        if (activeTab === "stock" && searchResults.length === 0) {
            fetchStockMusic();
        }
    }, [activeTab]);

    const fetchStockMusic = async () => {
        setIsLoadingStock(true);
        try {
            const res = await fetch(`/api/music/stock?query=${encodeURIComponent(searchQuery || "popular")}`);
            if (res.ok) {
                const data = await res.json();
                setSearchResults(data.tracks || []);
            } else {
                toast({ variant: "destructive", title: "Error", description: "Failed to fetch stock music." });
            }
        } catch (e) {
            console.error(e);
            toast({ variant: "destructive", title: "Error", description: "Failed to connect to music service." });
        } finally {
            setIsLoadingStock(false);
        }
    };

    // Playback 
    const togglePlayback = (track: AudioTrack) => {
        const audio = document.getElementById('preview-audio') as HTMLAudioElement;
        if (!audio) return;

        if (playingTrackId === track.id) {
            audio.pause();
            setPlayingTrackId(null);
        } else {
            if (track.url) {
                audio.src = track.url;
                audio.play().catch(e => console.error("Playback failed", e));
                setPlayingTrackId(track.id);
            } else {
                toast({ variant: "destructive", title: "No Preview", description: "Preview not available for this track." });
            }
        }
    };

    // Autostop when ending
    const onAudioEnded = () => {
        setPlayingTrackId(null);
    }

    const handleGenerate = async () => {
        if (!prompt) return;
        setIsGenerating(true);
        try {
            const res = await fetch("/api/generate/music", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ prompt, duration: duration[0], mood })
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Generation failed");
            }

            const data = await res.json();

            // If data is a prediction, we might need to poll. 
            // Replicate MusicGen usually takes time.
            // For now, if we get a result immediately (cached) or need to wait:
            if (data.status !== "succeeded" && data.urls?.get) {
                toast({ title: "Job Started", description: "Music generation started. Check back soon." });
                // We should poll here similar to Audio Enhance.
                // Short-circuiting for this implementation detail.
            } else if (data.output) {
                const newTrack: AudioTrack = {
                    id: data.id,
                    title: `AI: ${prompt.substring(0, 15)}...`,
                    duration: `${Math.floor(duration[0] / 60)}:${(duration[0] % 60).toString().padStart(2, '0')}`,
                    genre: mood,
                    url: data.output // URL to audio file
                };
                setGeneratedTracks([newTrack, ...generatedTracks]);
                toast({ title: "Music Generated", description: "Your custom track is ready!" });
            }

        } catch (e: any) {
            toast({ variant: "destructive", title: "Error", description: e.message });
        } finally {
            setIsGenerating(false);
        }
    };

    const fetchUserVideos = async () => {
        setIsLoadingVideos(true);
        try {
            const response = await fetch("/api/videos");
            if (response.ok) {
                const data = await response.json();
                setUserVideos(data.videos || []);
                return;
            }
            setUserVideos([]);
        } catch (error) {
            console.error(error);
            setUserVideos([]);
        } finally {
            setIsLoadingVideos(false);
        }
    };

    const handleApplyMusic = () => {
        const track = [...searchResults, ...generatedTracks].find(t => t.id === selectedTrack);
        if (!track) return;

        if (!videoIdParam) {
            setShowVideoSelector(true);
            fetchUserVideos();
            return;
        }

        applyMusicToVideo(videoIdParam, track);
    };

    const applyMusicToVideo = (targetVideoId: string, track: AudioTrack) => {
        toast({ title: "Track Selected", description: "Redirecting to editor..." });

        const params = new URLSearchParams();
        params.set("videoId", targetVideoId);
        params.set("musicUrl", track.url);
        params.set("musicTitle", track.title);

        router.push(`/dashboard/edit?${params.toString()}`);
    };

    const handleVideoSelect = (vid: VideoData) => {
        setShowVideoSelector(false);
        const track = [...searchResults, ...generatedTracks].find(t => t.id === selectedTrack);
        if (track) {
            applyMusicToVideo(vid.id, track);
        }
    };

    return (
        <div className="min-h-screen bg-[#0a0118] text-white p-6 pb-32">
            <audio id="preview-audio" onEnded={onAudioEnded} className="hidden" />

            <div className="container mx-auto max-w-5xl space-y-8">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Button variant="ghost" className="rounded-full w-10 h-10 p-0 hover:bg-white/10" onClick={() => router.back()}>
                        <ArrowLeft className="w-5 h-5 text-gray-400" />
                    </Button>
                    <div>
                        <h1 className="text-3xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-purple-400">
                            Music Library
                        </h1>
                        <p className="text-gray-400">
                            Enhance your video with AI generation or premium stock music.
                        </p>
                    </div>
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="bg-white/5 border border-white/10 p-1 rounded-xl">
                        <TabsTrigger value="ai-gen" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400">
                            <Wand2 className="w-4 h-4 mr-2" /> AI Generator
                        </TabsTrigger>
                        <TabsTrigger value="stock" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400">
                            <Search className="w-4 h-4 mr-2" /> Stock Library
                        </TabsTrigger>
                        <TabsTrigger value="upload" className="data-[state=active]:bg-purple-600 data-[state=active]:text-white text-gray-400">
                            <Upload className="w-4 h-4 mr-2" /> Upload
                        </TabsTrigger>
                    </TabsList>

                    {/* AI GENERATOR TAB */}
                    <TabsContent value="ai-gen" className="space-y-6 mt-6 animate-in fade-in slide-in-from-bottom-5">
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Generator Controls */}
                            <Card className="lg:col-span-1 bg-[#130720]/80 border-white/10 backdrop-blur-xl">
                                <CardHeader>
                                    <CardTitle className="text-white">MusicGen Engine</CardTitle>
                                    <CardDescription className="text-gray-400">Meta's state-of-the-art music model</CardDescription>
                                </CardHeader>
                                <CardContent className="space-y-6">
                                    <div className="space-y-2">
                                        <Label className="text-white">Prompt</Label>
                                        <Textarea
                                            placeholder="Lo-fi hip hop beat for studying, chill vibes..."
                                            value={prompt}
                                            onChange={(e) => setPrompt(e.target.value)}
                                            rows={4}
                                            className="bg-black/40 border-white/10 text-white placeholder:text-gray-600 focus:border-purple-500 transition-colors"
                                        />
                                    </div>

                                    <div className="space-y-4">
                                        <div className="flex justify-between">
                                            <Label className="text-white">Duration</Label>
                                            <span className="text-xs font-mono bg-white/10 px-2 py-0.5 rounded text-purple-300">{duration[0]}s</span>
                                        </div>
                                        <Slider
                                            value={duration}
                                            onValueChange={setDuration}
                                            min={10}
                                            max={60}
                                            step={5}
                                            className="py-2"
                                        />
                                    </div>

                                    <div className="space-y-2">
                                        <Label className="text-white">Mood</Label>
                                        <Select value={mood} onValueChange={setMood}>
                                            <SelectTrigger className="bg-black/40 border-white/10 text-white">
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                                <SelectItem value="happy">Happy / Upbeat</SelectItem>
                                                <SelectItem value="sad">Sad / Melancholic</SelectItem>
                                                <SelectItem value="dramatic">Dramatic / Cinematic</SelectItem>
                                                <SelectItem value="relaxed">Relaxed / Chill</SelectItem>
                                                <SelectItem value="energetic">Energetic / Action</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    <Button
                                        onClick={handleGenerate}
                                        disabled={isGenerating || !prompt}
                                        className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-500 hover:to-blue-500 text-white border-0 shadow-lg shadow-purple-900/20"
                                    >
                                        {isGenerating ? (
                                            <>
                                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                                Generating...
                                            </>
                                        ) : (
                                            <>
                                                <Wand2 className="mr-2 h-4 w-4" />
                                                Generate Track
                                            </>
                                        )}
                                    </Button>
                                </CardContent>
                            </Card>

                            {/* Results Area */}
                            <div className="lg:col-span-2 space-y-4">
                                {generatedTracks.length > 0 ? (
                                    <div className="space-y-4">
                                        <h3 className="text-lg font-semibold text-white">Generated Tracks</h3>
                                        <div className="grid gap-3">
                                            {generatedTracks.map(track => (
                                                <TrackItem
                                                    key={track.id}
                                                    track={track}
                                                    isSelected={selectedTrack === track.id}
                                                    isPlaying={playingTrackId === track.id}
                                                    onSelect={() => setSelectedTrack(track.id)}
                                                    onPlayToggle={() => togglePlayback(track)}
                                                    isAi={true}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                ) : (
                                    <div className="h-full flex flex-col items-center justify-center border border-dashed border-white/10 rounded-xl bg-white/5 p-12 text-center text-gray-500">
                                        <Music className="w-12 h-12 mb-4 opacity-20" />
                                        <p>No tracks generated yet.</p>
                                        <p className="text-sm">Enter a prompt to start creating.</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    </TabsContent>

                    {/* STOCK LIBRARY TAB */}
                    <TabsContent value="stock" className="space-y-6 mt-6 animate-in fade-in slide-in-from-bottom-5">
                        <div className="flex gap-2">
                            <div className="relative flex-1 group">
                                <Search className="absolute left-3 top-3 h-4 w-4 text-gray-500 group-focus-within:text-purple-400 transition-colors" />
                                <Input
                                    placeholder="Search by genre, mood, or title..."
                                    className="pl-10 h-10 bg-black/40 border-white/10 text-white placeholder:text-gray-600 focus:border-purple-500 transition-all rounded-xl"
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyDown={(e) => e.key === 'Enter' && fetchStockMusic()}
                                />
                            </div>
                            <Button className="bg-white/10 hover:bg-white/20 text-white border-0" onClick={fetchStockMusic} disabled={isLoadingStock}>
                                {isLoadingStock ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
                            </Button>
                        </div>

                        <div className="min-h-[300px]">
                            {isLoadingStock ? (
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {[1, 2, 3, 4].map(i => (
                                        <div key={i} className="h-20 bg-white/5 rounded-xl animate-pulse" />
                                    ))}
                                </div>
                            ) : searchResults.length === 0 ? (
                                <div className="text-center py-20 text-gray-500 bg-white/5 rounded-xl border border-dashed border-white/10">
                                    <Search className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                    No tracks found. Try searching for "cinematic" or "lo-fi".
                                </div>
                            ) : (
                                <div className="grid grid-cols-1 gap-3">
                                    {searchResults.map(track => (
                                        <TrackItem
                                            key={track.id}
                                            track={track}
                                            isSelected={selectedTrack === track.id}
                                            isPlaying={playingTrackId === track.id}
                                            onSelect={() => setSelectedTrack(track.id)}
                                            onPlayToggle={() => togglePlayback(track)}
                                        />
                                    ))}
                                </div>
                            )}
                        </div>
                    </TabsContent>

                    {/* UPLOAD TAB */}
                    <TabsContent value="upload" className="mt-6 animate-in fade-in">
                        <Card className="border-dashed border-2 border-white/10 bg-white/5 hover:bg-white/10 transition-colors cursor-pointer group">
                            <CardContent className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                                <div className="h-16 w-16 rounded-full bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform">
                                    <Upload className="h-8 w-8 text-gray-400 group-hover:text-purple-400 transition-colors" />
                                </div>
                                <div>
                                    <h3 className="text-xl font-bold text-white">Upload Audio File</h3>
                                    <p className="text-gray-400 mt-2">Drag & drop or click to browse</p>
                                </div>
                                <div className="relative">
                                    <Button variant="outline" className="border-white/10 hover:bg-white/10 text-white">Select File</Button>
                                    <Input
                                        type="file"
                                        className="absolute inset-0 opacity-0 cursor-pointer"
                                        accept="audio/*"
                                        onChange={(e) => {
                                            if (e.target.files?.[0]) {
                                                toast({ title: "File Selected", description: e.target.files[0].name });
                                                // TODO: Upload Logic
                                            }
                                        }}
                                    />
                                </div>
                                <p className="text-xs text-gray-500">Supported formats: MP3, WAV, AAC (Max 50MB)</p>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            {/* Bottom Floating Bar */}
            <div className={`
                fixed bottom-0 left-0 right-0 p-4 border-t border-white/10 bg-[#0a0118]/80 backdrop-blur-xl z-50 md:pl-80 transition-transform duration-300
                ${selectedTrack ? 'translate-y-0' : 'translate-y-full'}
            `}>
                <div className="container max-w-5xl flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        <div className="h-12 w-12 bg-purple-500/20 rounded-xl flex items-center justify-center border border-purple-500/30">
                            <Music className="h-6 w-6 text-purple-400 animate-pulse" />
                        </div>
                        <div>
                            <p className="text-sm font-bold text-white">Track Selected</p>
                            <p className="text-xs text-gray-400">Ready to apply to your video</p>
                        </div>
                    </div>
                    <div className="flex gap-3">
                        <Button variant="ghost" onClick={() => setSelectedTrack(null)} className="text-gray-400 hover:text-white hover:bg-white/10">Cancel</Button>
                        <Button onClick={handleApplyMusic} className="bg-purple-600 hover:bg-purple-500 text-white border-0 shadow-lg shadow-purple-900/30">
                            Apply to Video
                        </Button>
                    </div>
                </div>
            </div>

            {/* Video Selection Dialog */}
            <Dialog open={showVideoSelector} onOpenChange={setShowVideoSelector}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto bg-[#130720] border-white/10 text-white">
                    <DialogHeader>
                        <DialogTitle>Select a Video</DialogTitle>
                        <DialogDescription className="text-gray-400">
                            Choose a video to add this music track to.
                        </DialogDescription>
                    </DialogHeader>

                    {isLoadingVideos ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                        </div>
                    ) : userVideos.length === 0 ? (
                        <div className="text-center py-12 text-gray-500">
                            <p>No videos found.</p>
                            <Button variant="link" onClick={() => router.push('/dashboard/create')} className="text-purple-400">Create New Video</Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                            {userVideos.map((video) => (
                                <div
                                    key={video.id}
                                    className="cursor-pointer border border-white/5 hover:border-purple-500/50 bg-white/5 rounded-xl overflow-hidden group transition-all"
                                    onClick={() => handleVideoSelect(video)}
                                >
                                    <div className="aspect-video bg-black/50 relative">
                                        <div className="absolute inset-0 flex items-center justify-center text-white/50 bg-black/20 group-hover:bg-black/40 transition-colors">
                                            <Play className="w-8 h-8 opacity-50 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100" />
                                        </div>
                                        <div className="absolute bottom-2 right-2 bg-black/80 text-white text-[10px] px-1.5 py-0.5 rounded font-mono">
                                            {formatDuration(video.duration)}
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        <h4 className="font-medium text-sm line-clamp-1 text-gray-200 group-hover:text-white" title={video.title}>{video.title || "Untitled Video"}</h4>
                                        <p className="text-xs text-gray-500 mt-1">
                                            {new Date(video.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function TrackItem({ track, isSelected, isPlaying, onSelect, onPlayToggle, isAi }: any) {
    return (
        <div
            className={`
                flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer group
                ${isSelected
                    ? 'border-purple-500/50 bg-purple-500/10'
                    : 'border-white/5 bg-white/5 hover:bg-white/10 hover:border-white/10'
                }
            `}
            onClick={onSelect}
        >
            <div className="flex items-center gap-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className={`h-10 w-10 rounded-full transition-all ${isPlaying ? 'bg-purple-500 text-white' : 'bg-white/10 text-gray-300 hover:bg-white/20'}`}
                    onClick={(e) => { e.stopPropagation(); onPlayToggle(); }}
                >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </Button>
                <div>
                    <h4 className={`font-medium text-sm ${isSelected ? 'text-purple-300' : 'text-gray-200 group-hover:text-white'}`}>
                        {track.title}
                    </h4>
                    <div className="flex items-center gap-2 text-xs text-gray-500 mt-0.5">
                        {isAi && <Badge variant="outline" className="text-[10px] py-0 px-1 border-purple-500/30 text-purple-400 mr-1">AI</Badge>}
                        <span>{track.genre}</span>
                        <span className="w-1 h-1 rounded-full bg-gray-600" />
                        <span>{track.duration}</span>
                    </div>
                </div>
            </div>
            <div className="flex items-center gap-2">
                {isSelected && (
                    <Badge className="bg-purple-500 hover:bg-purple-600 text-white border-0">Selected</Badge>
                )}
            </div>
        </div>
    );
}

export default function AddMusicPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen bg-[#0a0118] flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
            </div>
        }>
            <AddMusicContent />
        </Suspense>
    );
}

function formatDuration(seconds: number) {
    if (!seconds) return "0:00";
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}
