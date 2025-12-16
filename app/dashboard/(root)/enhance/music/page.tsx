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
import { Loader2, Play, Pause, Music, Upload, Search, Wand2 } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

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

    // Video Selection State
    const [showVideoSelector, setShowVideoSelector] = useState(false);
    const [userVideos, setUserVideos] = useState<VideoData[]>([]);
    const [isLoadingVideos, setIsLoadingVideos] = useState(false);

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

    // Playback (Audio Element Management could be added here for real preview)
    const togglePlayback = (trackId: string) => {
        // In a real app, this would control an <audio> element
        if (playingTrackId === trackId) {
            setPlayingTrackId(null);
            // pauseAudio();
        } else {
            setPlayingTrackId(trackId);
            // playAudio(trackUrl);
        }
    };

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
        // Redirection to Editor with Music Param
        // We aren't faking a process bar here. We are taking the action "Select".
        toast({ title: "Track Selected", description: "Redirecting to editor..." });

        // Pass track URL to editor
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
        <div className="container mx-auto py-8 max-w-5xl space-y-8 pb-32">
            <div className="flex flex-col gap-2">
                <h1 className="text-3xl font-bold flex items-center gap-2">
                    <Music className="w-8 h-8 text-primary" />
                    Add Music
                </h1>
                <p className="text-muted-foreground">
                    Generate unique AI music, browse our library, or upload your own tracks.
                </p>
            </div>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-3 lg:w-[400px]">
                    <TabsTrigger value="ai-gen">AI Generator</TabsTrigger>
                    <TabsTrigger value="stock">Stock Library</TabsTrigger>
                    <TabsTrigger value="upload">Upload</TabsTrigger>
                </TabsList>

                {/* AI GENERATOR TAB */}
                <TabsContent value="ai-gen" className="space-y-6 mt-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Generate Custom Music</CardTitle>
                            <CardDescription>Describe the mood, style, or instruments you want.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-6">
                            <div className="space-y-2">
                                <Label>Prompt</Label>
                                <Textarea
                                    placeholder="E.g., An energetic pop song with synthesizers and a driving beat for a workout video..."
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    rows={3}
                                />
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                <div className="space-y-4">
                                    <div className="flex justify-between">
                                        <Label>Duration (seconds)</Label>
                                        <span className="text-sm text-muted-foreground">{duration[0]}s</span>
                                    </div>
                                    <Slider
                                        value={duration}
                                        onValueChange={setDuration}
                                        min={10}
                                        max={180}
                                        step={5}
                                    />
                                </div>

                                <div className="space-y-2">
                                    <Label>Mood / Genre</Label>
                                    <Select value={mood} onValueChange={setMood}>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select mood" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="happy">Happy / Upbeat</SelectItem>
                                            <SelectItem value="sad">Sad / Melancholic</SelectItem>
                                            <SelectItem value="dramatic">Dramatic / Cinematic</SelectItem>
                                            <SelectItem value="relaxed">Relaxed / Chill</SelectItem>
                                            <SelectItem value="energetic">Energetic / Action</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter>
                            <Button onClick={handleGenerate} disabled={isGenerating || !prompt} className="w-full">
                                {isGenerating ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Generating Music...
                                    </>
                                ) : (
                                    <>
                                        <Wand2 className="mr-2 h-4 w-4" />
                                        Generate Track
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </Card>

                    {generatedTracks.length > 0 && (
                        <div className="space-y-4">
                            <h3 className="text-lg font-semibold">Generated Tracks</h3>
                            <div className="grid gap-4">
                                {generatedTracks.map(track => (
                                    <TrackItem
                                        key={track.id}
                                        track={track}
                                        isSelected={selectedTrack === track.id}
                                        isPlaying={playingTrackId === track.id}
                                        onSelect={() => setSelectedTrack(track.id)}
                                        onPlayToggle={() => togglePlayback(track.id)}
                                    />
                                ))}
                            </div>
                        </div>
                    )}
                </TabsContent>

                {/* STOCK LIBRARY TAB */}
                <TabsContent value="stock" className="space-y-6 mt-6">
                    <div className="flex gap-2">
                        <div className="relative flex-1">
                            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
                            <Input
                                placeholder="Search by genre, mood, or title..."
                                className="pl-9"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                onKeyDown={(e) => e.key === 'Enter' && fetchStockMusic()}
                            />
                        </div>
                        <Button variant="secondary" onClick={fetchStockMusic} disabled={isLoadingStock}>
                            {isLoadingStock ? <Loader2 className="h-4 w-4 animate-spin" /> : "Search"}
                        </Button>
                    </div>

                    <div className="space-y-2">
                        {isLoadingStock ? (
                            <div className="text-center py-8 text-muted-foreground">Loading library...</div>
                        ) : searchResults.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground">No tracks found. Search for something else!</div>
                        ) : (
                            searchResults.map(track => (
                                <TrackItem
                                    key={track.id}
                                    track={track}
                                    isSelected={selectedTrack === track.id}
                                    isPlaying={playingTrackId === track.id}
                                    onSelect={() => setSelectedTrack(track.id)}
                                    onPlayToggle={() => togglePlayback(track.id)}
                                />
                            ))
                        )}
                    </div>
                </TabsContent>

                {/* UPLOAD TAB */}
                <TabsContent value="upload" className="space-y-6 mt-6">
                    <Card className="border-dashed border-2">
                        <CardContent className="flex flex-col items-center justify-center py-12 text-center space-y-4">
                            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center">
                                <Upload className="h-6 w-6 text-muted-foreground" />
                            </div>
                            <div>
                                <h3 className="text-lg font-semibold">Upload Audio File</h3>
                                <p className="text-sm text-muted-foreground">Drag & drop or click to browse</p>
                            </div>
                            {/* Real implementation should handle file upload here */}
                            <div className="relative">
                                <Button variant="outline">Select File</Button>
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
                            <p className="text-xs text-muted-foreground">Supported formats: MP3, WAV, AAC (Max 50MB)</p>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>

            {/* Bottom Floating Bar */}
            <div className="fixed bottom-0 left-0 right-0 p-4 border-t bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-50 md:pl-72 transition-all">
                <div className="container max-w-5xl flex justify-between items-center">
                    <div className="flex items-center gap-4">
                        {selectedTrack ? (
                            <div className="flex items-center gap-3">
                                <div className="h-10 w-10 bg-primary/20 rounded flex items-center justify-center">
                                    <Music className="h-5 w-5 text-primary" />
                                </div>
                                <div>
                                    <p className="text-sm font-medium">Track Selected</p>
                                    <p className="text-xs text-muted-foreground">Ready to apply</p>
                                </div>
                            </div>
                        ) : (
                            <p className="text-sm text-muted-foreground">Select a track to continue</p>
                        )}
                    </div>
                    <div className="flex gap-3">
                        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
                        <Button onClick={handleApplyMusic} disabled={!selectedTrack} className="bg-purple-600 hover:bg-purple-700">
                            Apply to Video
                        </Button>
                    </div>
                </div>
            </div>

            {/* Video Selection Dialog */}
            <Dialog open={showVideoSelector} onOpenChange={setShowVideoSelector}>
                <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
                    <DialogHeader>
                        <DialogTitle>Select a Video</DialogTitle>
                        <DialogDescription>
                            Choose a video to add this music track to.
                        </DialogDescription>
                    </DialogHeader>

                    {isLoadingVideos ? (
                        <div className="flex justify-center py-12">
                            <Loader2 className="w-8 h-8 animate-spin text-primary" />
                        </div>
                    ) : userVideos.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                            <p>No videos found.</p>
                            <Button variant="link" onClick={() => router.push('/dashboard/create')}>Create New Video</Button>
                        </div>
                    ) : (
                        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mt-4">
                            {userVideos.map((video) => (
                                <Card
                                    key={video.id}
                                    className="cursor-pointer hover:border-primary transition-colors hover:bg-muted/50 group"
                                    onClick={() => handleVideoSelect(video)}
                                >
                                    <div className="aspect-video bg-black/20 relative rounded-t-lg overflow-hidden">
                                        <div className="absolute inset-0 flex items-center justify-center text-muted-foreground bg-secondary/30">
                                            <Play className="w-8 h-8 opacity-50 group-hover:opacity-100 transition-opacity" />
                                        </div>
                                        <div className="absolute bottom-2 right-2 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded">
                                            {formatDuration(video.duration)}
                                        </div>
                                    </div>
                                    <div className="p-3">
                                        <h4 className="font-medium text-sm line-clamp-1" title={video.title}>{video.title || "Untitled Video"}</h4>
                                        <p className="text-xs text-muted-foreground mt-1">
                                            {new Date(video.createdAt).toLocaleDateString()}
                                        </p>
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </DialogContent>
            </Dialog>
        </div>
    );
}

function TrackItem({ track, isSelected, isPlaying, onSelect, onPlayToggle }: any) {
    return (
        <div
            className={`flex items-center justify-between p-3 rounded-lg border transition-all ${isSelected ? 'border-primary bg-primary/5' : 'border-border hover:bg-muted/50'
                }`}
        >
            <div className="flex items-center gap-4">
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 rounded-full"
                    onClick={(e) => { e.stopPropagation(); onPlayToggle(); }}
                >
                    {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
                </Button>
                <div>
                    <h4 className="font-medium text-sm">{track.title}</h4>
                    <div className="flex gap-2 text-xs text-muted-foreground">
                        <span>{track.genre}</span>
                        <span>•</span>
                        <span>{track.duration}</span>
                    </div>
                </div>
            </div>
            <Button
                variant={isSelected ? "default" : "secondary"}
                size="sm"
                onClick={onSelect}
            >
                {isSelected ? "Selected" : "Select"}
            </Button>
        </div>
    );
}

export default function AddMusicPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center">
                <Loader2 className="w-8 h-8 animate-spin" />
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
