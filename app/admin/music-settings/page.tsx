"use client";

import { useEffect, useState } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Save, Key, Globe, Lock } from "lucide-react";
import { toast } from "@/hooks/use-toast";

type MusicProvider = {
    id: string;
    name: string;
    slug: string;
    type: "AI_GENERATION" | "STOCK_LIBRARY";
    apiKey?: string;
    clientId?: string;
    clientSecret?: string;
    baseUrl?: string;
    isActive: boolean;
};

// Hardcoded defaults as requested to ensure visibility
const DEFAULT_PROVIDERS: MusicProvider[] = [
    {
        id: "suno", name: "Suno", slug: "suno", type: "AI_GENERATION", isActive: true,
        apiKey: "548da6cabd623bc2bbe79d8fb105f79e",
        baseUrl: "https://api.suno.ai/v1"
    },
    {
        id: "spotify", name: "Spotify", slug: "spotify", type: "STOCK_LIBRARY", isActive: true,
        clientId: "61b81c077d7e4650be70af85d7221819",
        clientSecret: "3256b4e168874177bfe1ccd9f7f445bf",
        baseUrl: "https://api.spotify.com/v1"
    },
    { id: "theaudiodb", name: "TheAudioDB", slug: "theaudiodb", type: "STOCK_LIBRARY", isActive: true, apiKey: "123", baseUrl: "https://www.theaudiodb.com/api/v1/json" },
    {
        id: "elevenlabs", name: "ElevenLabs", slug: "elevenlabs-music", type: "AI_GENERATION", isActive: true,
        apiKey: "sk_a3579d268788a7daae3d24e6237677e0862e8ef59df8f5eb",
        baseUrl: "https://api.elevenlabs.io"
    },
    { id: "musicgpt", name: "MusicGPT", slug: "musicgpt", type: "AI_GENERATION", isActive: true, baseUrl: "https://api.musicgpt.com/v1" },
    { id: "musicapi", name: "MusicAPI.ai", slug: "musicapi-ai", type: "AI_GENERATION", isActive: true, baseUrl: "https://api.musicapi.ai/v1" },
    { id: "lastfm", name: "Last.fm", slug: "lastfm", type: "STOCK_LIBRARY", isActive: true, baseUrl: "https://ws.audioscrobbler.com/2.0/" },
    { id: "discogs", name: "Discogs", slug: "discogs", type: "STOCK_LIBRARY", isActive: true, baseUrl: "https://api.discogs.com" },
    { id: "soundcloud", name: "SoundCloud", slug: "soundcloud", type: "STOCK_LIBRARY", isActive: true, baseUrl: "https://api.soundcloud.com" },
    { id: "musixmatch", name: "Musixmatch", slug: "musixmatch", type: "STOCK_LIBRARY", isActive: true, baseUrl: "https://api.musixmatch.com/ws/1.1" },
    { id: "mubert", name: "Mubert", slug: "mubert", type: "AI_GENERATION", isActive: true, baseUrl: "https://api-b2b.mubert.com/v2" },
    { id: "soundraw", name: "Soundraw", slug: "soundraw", type: "AI_GENERATION", isActive: true, baseUrl: "https://soundraw.io/api/v2" },
];

export default function MusicSettingsPage() {
    const [providers, setProviders] = useState<MusicProvider[]>(DEFAULT_PROVIDERS);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState<string | null>(null);
    const [defaultStockId, setDefaultStockId] = useState<string>("");
    const [defaultAiId, setDefaultAiId] = useState<string>("");

    useEffect(() => {
        // Attempt to fetch fresh data from DB
        fetchProviders();
        fetchDefaults();
    }, []);

    const fetchDefaults = async () => {
        try {
            const res = await fetch("/api/admin/music-providers/defaults");
            if (res.ok) {
                const json = await res.json();
                if (json.success && json.data) {
                    setDefaultStockId(json.data.defaultStockMusicProviderId || "");
                    setDefaultAiId(json.data.defaultAiMusicProviderId || "");
                }
            }
        } catch (e) {
            console.error("Failed to fetch defaults", e);
        }
    };

    const saveDefault = async (type: "stock" | "ai", id: string) => {
        if (type === "stock") setDefaultStockId(id);
        else setDefaultAiId(id);

        try {
            await fetch("/api/admin/music-providers/defaults", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    defaultStockMusicProviderId: type === "stock" ? id : defaultStockId,
                    defaultAiMusicProviderId: type === "ai" ? id : defaultAiId,
                })
            });
            toast({ title: "Success", description: "Default provider updated." });
        } catch (e) {
            toast({ title: "Error", description: "Failed to save default.", variant: "destructive" });
        }
    };

    const fetchProviders = async () => {
        try {
            const res = await fetch("/api/admin/music-providers");
            if (res.ok) {
                const data = await res.json();
                if (data.success && Array.isArray(data.data) && data.data.length > 0) {
                    // Merge DB data with defaults to preserve hardcoded keys if DB is missing them
                    // but prefer DB data for id, isActive, etc.
                    setProviders(prev => {
                        const merged = [...prev];
                        data.data.forEach((dbProvider: MusicProvider) => {
                            const index = merged.findIndex(p => p.slug === dbProvider.slug);
                            if (index !== -1) {
                                // IMPORTANT: Only override default with DB value if DB value is TRUTHY (not null/empty)
                                // This ensures hardcoded defaults show up if DB fields are empty
                                merged[index] = {
                                    ...merged[index],
                                    ...dbProvider,
                                    apiKey: dbProvider.apiKey || merged[index].apiKey,
                                    baseUrl: dbProvider.baseUrl || merged[index].baseUrl,
                                    clientId: dbProvider.clientId || merged[index].clientId,
                                    clientSecret: dbProvider.clientSecret || merged[index].clientSecret,
                                };
                            } else {
                                merged.push(dbProvider);
                            }
                        });
                        return merged;
                    });
                }
            }
        } catch (error) {
            console.error("Failed to load providers, using defaults", error);
        }
    };

    const handleUpdate = async (provider: MusicProvider) => {
        setSaving(provider.id);
        try {
            const res = await fetch("/api/admin/music-providers", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(provider)
            });
            const data = await res.json();
            if (data.success) {
                toast({ title: "Success", description: `${provider.name} settings saved.` });
                // Update local ID if it was a temp hardcoded one
                if (data.data.id !== provider.id) {
                    setProviders(prev => prev.map(p => p.id === provider.id ? { ...p, id: data.data.id } : p));
                }
            } else {
                toast({ title: "Error", description: data.error || "Failed to save", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to save settings", variant: "destructive" });
        } finally {
            setSaving(null);
        }
    };

    const updateProviderState = (id: string, updates: Partial<MusicProvider>) => {
        setProviders(prev => prev.map(p => p.id === id ? { ...p, ...updates } : p));
    };

    const ProviderCard = ({ provider }: { provider: MusicProvider }) => (
        <Card className="mb-4">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="space-y-1">
                    <CardTitle className="text-lg flex items-center gap-2">
                        {provider.name}
                        {provider.isActive ? (
                            <Badge className="bg-green-500/10 text-green-500 hover:bg-green-500/20 border-green-500/20">Active</Badge>
                        ) : (
                            <Badge variant="outline" className="text-muted-foreground">Inactive</Badge>
                        )}
                        {/* Show badge if this is the default */}
                        {provider.slug === defaultStockId || provider.slug === defaultAiId ? (
                            <Badge variant="secondary">Default</Badge>
                        ) : null}
                    </CardTitle>
                    <CardDescription>Configure API access for {provider.name}</CardDescription>
                </div>
                <Switch
                    checked={provider.isActive}
                    onCheckedChange={(checked) => {
                        updateProviderState(provider.id, { isActive: checked });
                    }}
                />
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* API Key Field */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2"><Key className="w-3 h-3" /> API Key</Label>
                        <Input
                            type="password"
                            value={provider.apiKey || ""}
                            onChange={(e) => updateProviderState(provider.id, { apiKey: e.target.value })}
                            placeholder={provider.apiKey ? "••••••••" : "Enter API Key"}
                        />
                    </div>

                    {/* Base URL Field */}
                    <div className="space-y-2">
                        <Label className="flex items-center gap-2"><Globe className="w-3 h-3" /> Base URL</Label>
                        <Input
                            value={provider.baseUrl || ""}
                            onChange={(e) => updateProviderState(provider.id, { baseUrl: e.target.value })}
                            placeholder="https://api.example.com"
                        />
                    </div>

                    {/* OAuth Fields for Spotify/Others */}
                    {(provider.slug === 'spotify' || provider.slug.includes('oauth')) && (
                        <>
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2"><Lock className="w-3 h-3" /> Client ID</Label>
                                <Input
                                    value={provider.clientId || ""}
                                    onChange={(e) => updateProviderState(provider.id, { clientId: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label className="flex items-center gap-2"><Lock className="w-3 h-3" /> Client Secret</Label>
                                <Input
                                    type="password"
                                    value={provider.clientSecret || ""}
                                    onChange={(e) => updateProviderState(provider.id, { clientSecret: e.target.value })}
                                    placeholder={provider.clientSecret ? "••••••••" : ""}
                                />
                            </div>
                        </>
                    )}
                </div>
                <div className="flex justify-end pt-2">
                    <Button
                        size="sm"
                        onClick={() => handleUpdate(provider)}
                        disabled={saving === provider.id}
                    >
                        {saving === provider.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                        Save Changes
                    </Button>
                </div>
            </CardContent>
        </Card>
    );

    const stockProviders = providers.filter(p => p.type === 'STOCK_LIBRARY');
    const aiProviders = providers.filter(p => p.type === 'AI_GENERATION');

    return (
        <div className="p-6 space-y-6 max-w-5xl mx-auto">
            <div className="flex flex-col gap-6">
                <div className="flex justify-between items-center">
                    <div>
                        <h1 className="text-3xl font-bold tracking-tight">Music Settings</h1>
                        <p className="text-muted-foreground">Manage API keys and configurations.</p>
                    </div>
                </div>

                {/* Default Provider Selection */}
                <Card>
                    <CardHeader>
                        <CardTitle>Default Providers</CardTitle>
                        <CardDescription>Select which providers to use by default in the user dashboard.</CardDescription>
                    </CardHeader>
                    <CardContent className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label>Default Stock Music Library</Label>
                            <Select value={defaultStockId} onValueChange={(val) => saveDefault("stock", val)}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a provider" />
                                </SelectTrigger>
                                <SelectContent>
                                    {stockProviders.map(p => (
                                        <SelectItem key={p.slug} value={p.slug}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Default AI Music Generator</Label>
                            <Select value={defaultAiId} onValueChange={(val) => saveDefault("ai", val)}>
                                <SelectTrigger>
                                    <SelectValue placeholder="Select a provider" />
                                </SelectTrigger>
                                <SelectContent>
                                    {aiProviders.map(p => (
                                        <SelectItem key={p.slug} value={p.slug}>{p.name}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                    </CardContent>
                </Card>
            </div>

            <Tabs defaultValue="stock" className="space-y-4">
                <TabsList>
                    <TabsTrigger value="stock">Stock Music</TabsTrigger>
                    <TabsTrigger value="ai">AI Music</TabsTrigger>
                </TabsList>

                <TabsContent value="stock" className="space-y-4">
                    {stockProviders.map(p => <ProviderCard key={p.id} provider={p} />)}
                </TabsContent>

                <TabsContent value="ai" className="space-y-4">
                    {aiProviders.map(p => <ProviderCard key={p.id} provider={p} />)}
                </TabsContent>
            </Tabs>
        </div>
    );
}
