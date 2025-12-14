"use client";

import { useState, useEffect, useMemo } from "react";
import { AiProvider } from "@prisma/client";
import { updateDefaultAiModels } from "@/app/actions/admin/ai-settings";
import { testAiConnections } from "@/app/actions/admin/test-connections";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle
} from "@/components/ui/card";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { toast } from "@/hooks/use-toast";
import { Loader2, Save, Wifi, CheckCircle2, XCircle, AlertCircle } from "lucide-react";
import { AppSettings } from "@prisma/client";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";



interface DefaultAiModelSelectorProps {
    providers: AiProvider[];
    settings: AppSettings | null;
}

// Sub-component for individual category selection
function CategorySelector({
    title,
    description,
    category,
    providers,
    currentModelId,
    onModelSelect
}: {
    title: string;
    description: string;
    category: string;
    providers: AiProvider[];
    currentModelId: string;
    onModelSelect: (id: string) => void;
}) {
    // Determine active providers that have models in this category
    const activeProviders = useMemo(() => {
        return providers.filter(p => p.isActive && ((p.models as unknown as any[]) || []).some((m: any) =>
            m.isActive && (m.category === category || (!m.category && category === "TEXT"))
        ));
    }, [providers, category]);

    // Find provider of current model
    const getProviderForModel = (modelId: string) => {
        if (!modelId) return "";
        return providers.find(p =>
            ((p.models as unknown as any[]) || []).some((m: any) => m.id === modelId)
        )?.id || "";
    };

    const [selectedProviderId, setSelectedProviderId] = useState(getProviderForModel(currentModelId));

    // Update local provider state if currentModelId changes externaly (e.g. initial load)
    useEffect(() => {
        if (currentModelId && !selectedProviderId) {
            setSelectedProviderId(getProviderForModel(currentModelId));
        }
    }, [currentModelId, providers]);


    const handleProviderChange = (providerId: string) => {
        setSelectedProviderId(providerId);

        // Actually, better UX might be to select the first available model
        const provider = providers.find(p => p.id === providerId);
        if (provider) {
            const firstModel = ((provider.models as unknown as any[]) || [])
                .find((m: any) => m.isActive && (m.category === category || (!m.category && category === "TEXT")));
            if (firstModel) {
                onModelSelect(firstModel.id);
            } else {
                onModelSelect("");
            }
        }
    };

    // Get models for selected provider
    const availableModels = useMemo(() => {
        if (!selectedProviderId) return [];
        const provider = providers.find(p => p.id === selectedProviderId);
        if (!provider) return [];
        return ((provider.models as unknown as any[]) || [])
            .filter((m: any) => m.isActive && (m.category === category || (!m.category && category === "TEXT")))
            .map((m: any) => ({ id: m.id, name: m.name }));
    }, [selectedProviderId, providers, category]);

    return (
        <Card>
            <CardHeader className="pb-3">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
                <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground">Provider</label>
                    <Select
                        value={selectedProviderId}
                        onValueChange={handleProviderChange}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder="Select Provider" />
                        </SelectTrigger>
                        <SelectContent>
                            {activeProviders.map(p => (
                                <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>

                <div className="space-y-2">
                    <label className="text-xs font-semibold text-muted-foreground">Model</label>
                    <Select
                        value={currentModelId}
                        onValueChange={onModelSelect}
                        disabled={!selectedProviderId || availableModels.length === 0}
                    >
                        <SelectTrigger>
                            <SelectValue placeholder={!selectedProviderId ? "Select Provider first" : "Select Model"} />
                        </SelectTrigger>
                        <SelectContent>
                            {availableModels.map((m: any) => (
                                <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
            </CardContent>
        </Card>
    );
}

export function DefaultAiModelSelector({ providers, settings }: DefaultAiModelSelectorProps) {
    const [isSaving, setIsSaving] = useState(false);
    const [isTesting, setIsTesting] = useState(false);
    const [testResults, setTestResults] = useState<any[] | null>(null);

    const [defaults, setDefaults] = useState({
        text: settings?.defaultTextModel || "",
        voice: settings?.defaultVoiceModel || "",
        image: settings?.defaultImageModel || "",
        video: settings?.defaultVideoModel || "",
    });

    const handleSave = async () => {
        setIsSaving(true);
        const res = await updateDefaultAiModels({
            defaultTextModel: defaults.text,
            defaultVoiceModel: defaults.voice,
            defaultImageModel: defaults.image,
            defaultVideoModel: defaults.video,
        });

        setIsSaving(false);
        if (res.success) {
            toast({ title: "Default models updated successfully" });
        } else {
            console.error("Save Error:", res.error);
            toast({
                title: "Error updating defaults",
                description: res.error || "Unknown server error",
                variant: "destructive"
            });
        }
    };

    const handleTest = async () => {
        setIsTesting(true);
        setTestResults(null);
        try {
            const results = await testAiConnections({
                text: defaults.text,
                voice: defaults.voice,
                image: defaults.image,
                video: defaults.video,
            });
            setTestResults(results);
            toast({ title: "Connection test completed" });
        } catch (e) {
            toast({ title: "Failed to run tests", variant: "destructive" });
        }
        setIsTesting(false);
    };

    return (
        <div className="space-y-6 mb-10">
            <h2 className="text-xl font-semibold tracking-tight">Default Models Configuration</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">

                <CategorySelector
                    title="Text Generation"
                    description="Default LLM for chat & scripts."
                    category="TEXT"
                    providers={providers}
                    currentModelId={defaults.text || ""}
                    onModelSelect={(id) => setDefaults(prev => ({ ...prev, text: id }))}
                />

                <CategorySelector
                    title="Voice Generation"
                    description="Default TTS model."
                    category="VOICE"
                    providers={providers}
                    currentModelId={defaults.voice || ""}
                    onModelSelect={(id) => setDefaults(prev => ({ ...prev, voice: id }))}
                />

                <CategorySelector
                    title="Image Generation"
                    description="Default model for thumbnails."
                    category="IMAGE"
                    providers={providers}
                    currentModelId={defaults.image || ""}
                    onModelSelect={(id) => setDefaults(prev => ({ ...prev, image: id }))}
                />

                <CategorySelector
                    title="Video Generation"
                    description="Default model for B-roll."
                    category="VIDEO"
                    providers={providers}
                    currentModelId={defaults.video || ""}
                    onModelSelect={(id) => setDefaults(prev => ({ ...prev, video: id }))}
                />

            </div>

            <div className="flex justify-end gap-3">
                <Button onClick={handleTest} disabled={isTesting} variant="outline" className="border-purple-200 hover:bg-purple-50 text-purple-700">
                    {isTesting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Wifi className="w-4 h-4 mr-2" />}
                    Test Connection
                </Button>
                <Button onClick={handleSave} disabled={isSaving} className="bg-purple-600 hover:bg-purple-700">
                    {isSaving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                    Save Defaults
                </Button>
            </div>

            {testResults && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 animate-in fade-in slide-in-from-top-4 duration-300">
                    {testResults.map((res, i) => (
                        <Alert key={i} variant={res.status === "error" ? "destructive" : "default"} className={res.status === "success" ? "border-green-200 bg-green-50 text-green-900" : (res.status === "skipped" ? "border-gray-200 bg-gray-50" : "")}>
                            {res.status === "success" && <CheckCircle2 className="h-4 w-4 text-green-600" />}
                            {res.status === "error" && <XCircle className="h-4 w-4" />}
                            {res.status === "skipped" && <AlertCircle className="h-4 w-4 text-gray-400" />}
                            <AlertTitle className="ml-2 font-semibold">
                                {res.category}
                            </AlertTitle>
                            <AlertDescription className="ml-6 text-xs mt-1">
                                <div className="font-medium">{res.providerName} - {res.modelName}</div>
                                <div className="opacity-90 mt-1">{res.message}</div>
                            </AlertDescription>
                        </Alert>
                    ))}
                </div>
            )}
        </div>
    );
}
