"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Loader2, Plus, Play, Video, Film } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import Image from "next/image";

interface Asset {
    id: string;
    type: 'video' | 'clip';
    url: string;
    thumbnail: string | null;
    title: string;
    duration: number;
    createdAt: string;
}

interface LibrarySectionProps {
    onSelectVideo: (url: string, id: string) => void;
}

export default function LibrarySection({ onSelectVideo }: LibrarySectionProps) {
    const [assets, setAssets] = useState<Asset[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState("all");

    useEffect(() => {
        fetchAssets();
    }, []);

    const fetchAssets = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/user/assets");
            if (res.ok) {
                const data = await res.json();
                setAssets(data.assets || []);
            }
        } catch (error) {
            console.error("Error fetching assets:", error);
            toast({
                title: "Error",
                description: "Failed to load library assets",
                variant: "destructive",
            });
        } finally {
            setIsLoading(false);
        }
    };

    const formatDuration = (seconds: number) => {
        if (!seconds) return "--:--";
        const m = Math.floor(seconds / 60);
        const s = Math.round(seconds % 60);
        return `${m}:${s.toString().padStart(2, '0')}`;
    };

    return (
        <div className="flex flex-col h-full bg-[#130720] border-r border-white/10 w-full">
            <div className="p-4 border-b border-white/10">
                <h3 className="text-xl font-bold mb-4 text-white">Media Library</h3>
                <Tabs defaultValue="all" value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <TabsList className="grid w-full grid-cols-2 bg-white/5">
                        <TabsTrigger value="all">All</TabsTrigger>
                        <TabsTrigger value="uploads">Uploads</TabsTrigger>
                    </TabsList>
                </Tabs>
            </div>

            <ScrollArea className="flex-1 p-4">
                {isLoading ? (
                    <div className="flex justify-center py-10">
                        <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    </div>
                ) : assets.length === 0 ? (
                    <div className="text-center py-10 text-gray-500">
                        <Film className="w-12 h-12 mx-auto mb-3 opacity-30" />
                        <p className="text-sm">No assets found</p>
                    </div>
                ) : (
                    <div className="grid grid-cols-1 gap-3">
                        {assets.map((asset) => (
                            <Card
                                key={asset.id}
                                className="bg-black/20 border-white/10 hover:border-purple-500/50 transition-all cursor-pointer group overflow-hidden"
                                onClick={() => onSelectVideo(asset.url, asset.id)}
                            >
                                <div className="relative aspect-video bg-black/40">
                                    {asset.thumbnail ? (
                                        <Image
                                            src={asset.thumbnail}
                                            alt={asset.title}
                                            fill
                                            className="object-cover opacity-60 group-hover:opacity-80 transition-opacity"
                                        />
                                    ) : (
                                        <div className="flex items-center justify-center h-full text-indigo-400">
                                            <Video size={24} />
                                        </div>
                                    )}
                                    <div className="absolute bottom-1 right-1 bg-black/80 px-1.5 py-0.5 rounded text-[10px] text-white font-mono">
                                        {formatDuration(asset.duration)}
                                    </div>
                                    <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                                        <Plus className="w-8 h-8 text-white drop-shadow-lg" />
                                    </div>
                                </div>
                                <div className="p-2">
                                    <p className="text-xs font-medium text-gray-200 truncate" title={asset.title}>
                                        {asset.title}
                                    </p>
                                    <p className="text-[10px] text-gray-500 mt-0.5">
                                        {new Date(asset.createdAt).toLocaleDateString()}
                                    </p>
                                </div>
                            </Card>
                        ))}
                    </div>
                )}
            </ScrollArea>
        </div>
    );
}
