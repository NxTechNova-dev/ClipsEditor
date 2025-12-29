"use client";

import { useState, useEffect, useRef } from "react";
import { Mic, Play, Pause, Plus, Upload, Trash2, Loader2, Sparkles, Volume2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "@/hooks/use-toast";
import { cn } from "@/lib/utils";
import { uploadFile } from "@/app/actions/upload";
import { getVoiceClones, createVoiceClone, deleteVoiceClone } from "@/app/actions/ai-training";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export function VoiceCloneList() {
    const [voices, setVoices] = useState<any[]>([]);
    const [playingId, setPlayingId] = useState<string | null>(null);
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isUploading, setIsUploading] = useState(false);

    // Delete State
    const [voiceToDelete, setVoiceToDelete] = useState<string | null>(null);

    // New Voice Form
    const [newVoiceName, setNewVoiceName] = useState("");
    const [file, setFile] = useState<File | null>(null);

    const refreshVoices = async () => {
        try {
            const data = await getVoiceClones();
            setVoices(data);
        } catch (error) {
            console.error(error);
        }
    }

    useEffect(() => {
        refreshVoices();
    }, []);

    // Audio ref for playback
    const audioRef = useRef<HTMLAudioElement | null>(null);

    const handlePlay = (id: string, url?: string) => {
        if (playingId === id) {
            // Stop playing
            if (audioRef.current) {
                audioRef.current.pause();
                audioRef.current = null;
            }
            setPlayingId(null);
        } else {
            // Stop any existing audio
            if (audioRef.current) {
                audioRef.current.pause();
            }

            if (url) {
                setPlayingId(id);
                audioRef.current = new Audio(url);
                audioRef.current.play().catch(e => {
                    console.error('Audio play failed:', e);
                    setPlayingId(null);
                });
                audioRef.current.onended = () => setPlayingId(null);
            } else {
                toast({
                    title: "No Audio",
                    description: "No audio sample available for this voice.",
                    variant: "destructive"
                });
            }
        }
    };

    const confirmDelete = async () => {
        if (!voiceToDelete) return;
        try {
            await deleteVoiceClone(voiceToDelete);
            setVoices(prev => prev.filter(v => v.id !== voiceToDelete));
            toast({ title: "Voice Deleted", description: "The voice clone has been removed." });
        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        } finally {
            setVoiceToDelete(null);
        }
    };

    const handleClone = async () => {
        if (!newVoiceName || !file) return;

        setIsUploading(true);
        try {
            // 1. Upload
            const formData = new FormData();
            formData.append("file", file);
            const uploadRes = await uploadFile(formData);

            if (!uploadRes.success || !uploadRes.url) {
                throw new Error(uploadRes.error || "Upload failed");
            }

            // 2. Create Record
            await createVoiceClone(newVoiceName, uploadRes.url);

            toast({
                title: "Voice Cloning Started",
                description: "Voice model created successfully."
            });

            setIsDialogOpen(false);
            setNewVoiceName("");
            setFile(null);
            refreshVoices();

        } catch (error: any) {
            toast({ title: "Error", description: error.message, variant: "destructive" });
        } finally {
            setIsUploading(false);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-lg font-medium text-white">Your Voice Clones</h3>
                    <p className="text-sm text-gray-400">Manage your AI voice clones</p>
                </div>

                <Dialog open={isDialogOpen} onOpenChange={(open) => {
                    if (!open) {
                        setNewVoiceName("");
                        setFile(null);
                    }
                    setIsDialogOpen(open);
                }}>
                    <DialogTrigger asChild>
                        <Button className="bg-purple-600 hover:bg-purple-700 text-white shadow-lg shadow-purple-900/20">
                            <Plus className="w-4 h-4 mr-2" /> New Voice Clone
                        </Button>
                    </DialogTrigger>
                    <DialogContent className="bg-[#1f1035] border-white/10 text-white sm:max-w-md">
                        <DialogHeader>
                            <DialogTitle>Clone Your Voice</DialogTitle>
                            <DialogDescription className="text-gray-400">
                                Upload a clear recording of your voice (min 1 min) to create a lifelike AI clone.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="space-y-4 py-4">
                            <div className="space-y-2">
                                <Label>Voice Name</Label>
                                <Input
                                    placeholder="e.g. My Podcast Voice"
                                    className="bg-black/20 border-white/10 text-white placeholder:text-gray-500"
                                    value={newVoiceName}
                                    onChange={(e) => setNewVoiceName(e.target.value)}
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Audio Sample</Label>
                                <div className="border-2 border-dashed border-white/10 rounded-lg p-6 flex flex-col items-center justify-center text-center hover:bg-white/5 transition-colors cursor-pointer relative group">
                                    <Input
                                        type="file"
                                        accept="audio/*"
                                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                                        onChange={(e) => setFile(e.target.files?.[0] || null)}
                                    />
                                    {file ? (
                                        <div className="flex items-center text-purple-400 font-medium z-0">
                                            <Mic className="w-5 h-5 mr-2" />
                                            {file.name}
                                        </div>
                                    ) : (
                                        <>
                                            <div className="w-10 h-10 rounded-full bg-purple-500/20 flex items-center justify-center mb-3 group-hover:bg-purple-500/30 transition-colors">
                                                <Upload className="w-5 h-5 text-purple-400" />
                                            </div>
                                            <p className="text-sm font-medium text-gray-300">Click to upload audio</p>
                                            <p className="text-xs text-gray-500 mt-1">MP3, WAV, M4A up to 10MB</p>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button variant="ghost" onClick={() => setIsDialogOpen(false)} className="hover:bg-white/10">Cancel</Button>
                            <Button
                                onClick={handleClone}
                                disabled={!newVoiceName || !file || isUploading}
                                className="bg-purple-600 hover:bg-purple-700 text-white"
                            >
                                {isUploading ? (
                                    <>
                                        <Loader2 className="w-4 h-4 mr-2 animate-spin" /> Uploading & Creating...
                                    </>
                                ) : (
                                    <>
                                        <Sparkles className="w-4 h-4 mr-2" /> Start Cloning
                                    </>
                                )}
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {voices.map((voice) => (
                    <Card key={voice.id} className="bg-[#130720] border-white/5 hover:border-purple-500/30 transition-all group">
                        <CardContent className="p-5">
                            <div className="flex justify-between items-start mb-4">
                                <div className="flex items-center gap-3">
                                    <div className={cn(
                                        "w-10 h-10 rounded-full flex items-center justify-center",
                                        voice.status === 'ready' ? "bg-purple-500/20 text-purple-400" : "bg-yellow-500/20 text-yellow-500"
                                    )}>
                                        {voice.status === 'ready' ? <Mic className="w-5 h-5" /> : <Loader2 className="w-5 h-5 animate-spin" />}
                                    </div>
                                    <div>
                                        <h4 className="font-medium text-white truncate max-w-[120px]">{voice.name}</h4>
                                        <div className="flex items-center gap-2">
                                            <p className="text-xs text-gray-500">
                                                {voice.createdAt ? new Date(voice.createdAt).toLocaleDateString() : 'Just now'}
                                            </p>
                                            {voice.usageCount > 0 && (
                                                <span className="text-[10px] text-purple-400 flex items-center gap-0.5">
                                                    <Sparkles className="w-2.5 h-2.5" />
                                                    {voice.usageCount}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <div className="flex flex-col items-end gap-1">
                                    <Badge variant={voice.status === 'ready' ? "default" : "outline"} className={cn(
                                        "text-[10px] uppercase tracking-wider",
                                        voice.status === 'ready' ? "bg-green-500/10 text-green-400 border-green-500/20 hover:bg-green-500/20" : "border-yellow-500/30 text-yellow-500"
                                    )}>
                                        {voice.status}
                                    </Badge>
                                    {/* Provider Badge */}
                                    <span className={cn(
                                        "text-[9px] px-1.5 py-0.5 rounded font-medium",
                                        voice.provider === 'elevenlabs'
                                            ? "bg-blue-500/20 text-blue-400"
                                            : "bg-gray-500/20 text-gray-400"
                                    )}>
                                        {voice.provider === 'elevenlabs' ? 'ElevenLabs' : 'Local'}
                                    </span>
                                </div>
                            </div>

                            <div className="flex items-center gap-3 mt-4">
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="flex-1 border-white/10 hover:bg-white/5 hover:text-white"
                                    disabled={voice.status !== 'ready'}
                                    onClick={() => handlePlay(voice.id, voice.sampleUrl)}
                                >
                                    {playingId === voice.id ? (
                                        <Pause className="w-4 h-4 mr-2 fill-current" />
                                    ) : (
                                        <Play className="w-4 h-4 mr-2 fill-current" />
                                    )}
                                    {playingId === voice.id ? "Playing..." : "Preview"}
                                </Button>
                                <Button
                                    size="icon"
                                    variant="ghost"
                                    className="text-gray-500 hover:text-red-400 hover:bg-red-500/10"
                                    onClick={() => setVoiceToDelete(voice.id)}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>

                            {/* Visualizer Lines (Mock) */}
                            {playingId === voice.id && (
                                <div className="flex items-end justify-center gap-1 h-6 mt-3">
                                    {[...Array(12)].map((_, i) => (
                                        <div
                                            key={i}
                                            className="w-1 bg-purple-500 rounded-full animate-pulse"
                                            style={{
                                                height: `${Math.random() * 100}%`,
                                                animationDelay: `${i * 0.1}s`
                                            }}
                                        />
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>
                ))}
            </div>

            <AlertDialog open={!!voiceToDelete} onOpenChange={(open) => !open && setVoiceToDelete(null)}>
                <AlertDialogContent className="bg-[#1f1035] border-white/10 text-white">
                    <AlertDialogHeader>
                        <AlertDialogTitle>Are you absolutely sure?</AlertDialogTitle>
                        <AlertDialogDescription className="text-gray-400">
                            This action cannot be undone. This will permanently delete your voice model and any associated files.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="bg-transparent border-white/10 text-white hover:bg-white/5">Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700 text-white border-none">
                            Delete Voice
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
