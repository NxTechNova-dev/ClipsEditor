"use client";

import { useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import { Video, Download, Edit, Loader2, Trash2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { useToast } from "@/hooks/use-toast";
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

interface Clip {
    id: string;
    title: string;
    url: string;
    duration: number;
    startTime: number;
    endTime: number;
    previewText?: string;
    createdAt: string;
    video: {
        title: string;
    };
    wordTimestampUrl?: string;
    subtitleUrl?: string;
}

export function ClipsList() {
    const { toast } = useToast();
    const [clips, setClips] = useState<Clip[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [deletingClipId, setDeletingClipId] = useState<string | null>(null);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [clipToDelete, setClipToDelete] = useState<{ id: string; title: string } | null>(null);

    const fetchClips = async () => {
        try {
            const response = await fetch("/api/clips?limit=20");
            if (!response.ok) {
                throw new Error("Failed to fetch clips");
            }
            const data = await response.json();
            console.log("[ClipsList] Fetched clips:", data.clips?.length || 0);
            // Debug: Log caption URLs for each clip
            data.clips?.forEach((clip: any, i: number) => {
                console.log(`[ClipsList] Clip ${i}: ${clip.title?.slice(0, 30)}... | wordTimestampUrl: ${clip.wordTimestampUrl || 'NULL'} | subtitleUrl: ${clip.subtitleUrl || 'NULL'}`);
            });
            setClips(data.clips || []);
        } catch (err) {
            console.error("Error fetching clips:", err);
            setError("Failed to load your clips.");
        } finally {
            setIsLoading(false);
        }
    };

    const handleDeleteClick = (clipId: string, clipTitle: string) => {
        setClipToDelete({ id: clipId, title: clipTitle });
        setDeleteDialogOpen(true);
    };

    const confirmDelete = async () => {
        if (!clipToDelete) return;

        setDeletingClipId(clipToDelete.id);
        setDeleteDialogOpen(false);

        try {
            const response = await fetch(`/api/clips/${clipToDelete.id}`, {
                method: 'DELETE',
            });

            if (!response.ok) {
                throw new Error('Failed to delete clip');
            }

            // Remove clip from UI
            setClips(prevClips => prevClips.filter(clip => clip.id !== clipToDelete.id));
            toast({
                title: "Clip Deleted",
                description: `"${clipToDelete.title}" has been deleted successfully.`
            });
        } catch (err) {
            console.error('Error deleting clip:', err);
            toast({
                title: "Delete Failed",
                description: "Could not delete clip. Please try again.",
                variant: "destructive"
            });
        } finally {
            setDeletingClipId(null);
            setClipToDelete(null);
        }
    };

    useEffect(() => {
        fetchClips();
    }, []);

    if (isLoading) {
        return (
            <div className="flex justify-center py-10">
                <Loader2 className="h-8 w-8 animate-spin text-purple-500" />
            </div>
        );
    }

    if (error) {
        return (
            <div className="text-center py-10 bg-[#1f1035] rounded-xl border border-red-900/50 text-red-300">
                {error}
            </div>
        );
    }

    if (clips.length === 0) {
        return (
            <div className="text-center py-16 bg-gradient-to-b from-[#1f1035] to-[#130720] rounded-xl border border-white/5">
                <div className="w-16 h-16 bg-purple-500/10 rounded-full flex items-center justify-center mx-auto mb-4">
                    <Video className="w-8 h-8 text-purple-400" />
                </div>
                <h3 className="text-lg font-medium text-white mb-2">No clips yet</h3>
                <p className="text-gray-400 text-sm max-w-sm mx-auto">
                    Upload a video above and our AI will automatically identify the most viral-worthy moments.
                </p>
            </div>
        );
    }

    // Helper for relative time with granular units
    const getRelativeTime = (dateString: string) => {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return "Recently";

        const now = new Date();
        const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

        if (diffInSeconds < 60) {
            return `${Math.max(1, diffInSeconds)}s ago`;
        }

        const minutes = Math.floor(diffInSeconds / 60);
        if (minutes < 60) return `${minutes}m ago`;

        const hours = Math.floor(minutes / 60);
        if (hours < 24) return `${hours}h ago`;

        const days = Math.floor(hours / 24);
        if (days < 30) return `${days}d ago`;

        const months = Math.floor(days / 30);
        if (months < 12) return `${months}mo ago`;

        const years = Math.floor(months / 12);
        return `${years}y ago`;
    };

    return (
        <div className="space-y-4">
            <h2 className="text-lg font-semibold text-white flex items-center gap-2">
                <Video className="w-5 h-5 text-purple-400" />
                Your Clips
                <Badge variant="secondary" className="ml-1 bg-white/10 text-xs">{clips.length}</Badge>
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3">
                {clips.map((clip) => (
                    <Card key={clip.id} className="bg-[#1f1035] border-white/5 hover:border-purple-500/50 transition-all group overflow-hidden flex flex-col">
                        {/* Video Preview - Vertical 9:16 */}
                        <div className="aspect-[9/16] bg-black relative flex-shrink-0 group-hover:opacity-90 transition-opacity">
                            {/* Delete Button - Top Right */}
                            <button
                                onClick={() => handleDeleteClick(clip.id, clip.title || `Clip ${clip.id}`)}
                                disabled={deletingClipId === clip.id}
                                className="absolute top-2 right-2 z-10 p-1.5 rounded-lg bg-black/70 hover:bg-red-600 text-white/70 hover:text-white transition-all opacity-0 group-hover:opacity-100 disabled:opacity-50"
                                title="Delete clip"
                            >
                                {deletingClipId === clip.id ? (
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                    <Trash2 className="w-4 h-4" />
                                )}
                            </button>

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
                        </div>

                        <CardContent className="p-3 flex-1 flex flex-col gap-2">
                            <div className="flex flex-col gap-1">
                                <h3 className="font-medium text-white text-sm line-clamp-2" title={clip.title || `Clip ${clip.id}`}>
                                    {clip.title || `Clip ${clip.id}`}
                                </h3>
                                <div className="flex items-center gap-2 text-[10px] text-gray-400">
                                    <Badge variant="outline" className="bg-white/5 text-[10px] border-white/10 shrink-0 font-normal text-gray-400 px-1.5 py-0 h-5">
                                        {getRelativeTime(clip.createdAt)}
                                    </Badge>
                                </div>
                            </div>

                            {clip.previewText && (
                                <p className="text-gray-400 text-xs line-clamp-2 bg-black/20 p-1.5 rounded border border-white/5">
                                    "{clip.previewText}"
                                </p>
                            )}

                            <p className="text-gray-500 text-[10px] mt-1 flex items-center gap-1">
                                <span>{Math.round(clip.duration)}s</span>
                                <span>•</span>
                                <span className="truncate max-w-[100px]">{clip.video.title}</span>
                            </p>

                            {/* Action Buttons - Edit & Download */}
                            <div className="grid grid-cols-2 gap-2 mt-auto pt-2">
                                <Button
                                    asChild
                                    size="sm"
                                    variant="outline"
                                    className="h-8 text-xs border-white/10 text-gray-300 hover:text-white hover:bg-white/10"
                                >
                                    <a href={clip.url} download>
                                        <Download className="w-3.5 h-3.5 mr-1.5" />
                                        Save
                                    </a>
                                </Button>
                                <Button
                                    asChild
                                    size="sm"
                                    className="h-8 text-xs bg-purple-600 hover:bg-purple-500 text-white border-0"
                                >
                                    <Link href={`/dashboard/edit?clipId=${clip.id}&videoUrl=${encodeURIComponent(clip.url)}&wordTimestampsUrl=${encodeURIComponent(clip.wordTimestampUrl || clip.subtitleUrl || '')}&clipStartTime=${clip.startTime}&clipEndTime=${clip.endTime}`}>
                                        <Edit className="w-3.5 h-3.5 mr-1.5" />
                                        Edit
                                    </Link>
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent className="bg-[#1a1a1a] border-white/10">
                    <AlertDialogHeader>
                        <AlertDialogTitle className="text-white">Delete Clip?</AlertDialogTitle>
                        <AlertDialogDescription className="text-gray-400">
                            Are you sure you want to delete &quot;{clipToDelete?.title}&quot;? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className="bg-transparent border-white/10 text-gray-300 hover:bg-white/5">
                            Cancel
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDelete}
                            className="bg-red-600 hover:bg-red-700 text-white"
                        >
                            Delete
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
