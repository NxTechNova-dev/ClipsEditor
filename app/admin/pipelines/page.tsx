'use client';

import { useState, useEffect } from 'react';
import { getAiSettings } from "@/app/actions/admin/ai-settings";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Server, Globe, Cpu, Cog } from 'lucide-react';
import { Input } from '@/components/ui/input';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";

interface AiProvider {
    id: string;
    name: string;
    models: any[];
}

interface PipelineStep {
    id: string;
    name: string;
    description: string;
    source: 'BUILT_IN' | 'AWS_BACKEND' | 'EXTERNAL_API';
    config: {
        providerId?: string;
        modelId?: string;
        endpoint?: string;
        [key: string]: any;
    };
}

interface PipelineConfig {
    featureKey: string;
    type: 'AWS_BACKEND' | 'EXTERNAL_API' | 'HYBRID';
    config: {
        steps: PipelineStep[];
        endpoint?: string; // Fixed: Added endpoint to interface
        [key: string]: any;
    }
}

const DEFAULT_STEPS: PipelineStep[] = [
    {
        id: 'audio_extraction',
        name: 'Audio Extraction',
        description: 'Separate audio track from video file',
        source: 'BUILT_IN',
        config: {}
    },
    {
        id: 'transcription',
        name: 'Transcription (STT)',
        description: 'Convert audio to text with word-level timestamps',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'victor-upmeet/whisperx' }
    },
    {
        id: 'clip_selection',
        name: 'Clip Selection (LLM)',
        description: 'Analyze transcript for viral moments',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'SYSTEM_DEFAULT' }
    }
];

const DEFAULT_FACELESS_STEPS: PipelineStep[] = [
    {
        id: 'script_generation',
        name: 'Script Generation',
        description: 'Generate viral script from topic/prompt',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'SYSTEM_DEFAULT' }
    },
    {
        id: 'voiceover_generation',
        name: 'Voiceover (TTS)',
        description: 'Generate audio from script using XTTS-v2',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'lucataco/xtts-v2' }
    },
    {
        id: 'visual_generation',
        name: 'Visual Assets',
        description: 'Generate visuals using Flux 1.1 Pro',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'black-forest-labs/flux-1.1-pro' }
    },
    {
        id: 'rendering',
        name: 'Video Rendering',
        description: 'Stitch audio and visuals into final video',
        source: 'BUILT_IN',
        config: {}
    }
];

const DEFAULT_AI_TRAINING_STEPS: PipelineStep[] = [
    {
        id: 'face_enhancement',
        name: 'Face Enhancement',
        description: 'Enhance face photos using GFPGAN v1.4',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'tencentarc/gfpgan' }
    },
    {
        id: 'face_training',
        name: 'Face ID Training',
        description: 'Train face model using Flux LoRA',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'ostris/flux-dev-lora-trainer' }
    }
];

const DEFAULT_VIDEO_AD_STEPS: PipelineStep[] = [
    {
        id: 'script_generation',
        name: 'Script Generation',
        description: 'Generate ad script (uses System Default LLM)',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'SYSTEM_DEFAULT' }
    },
    {
        id: 'stock_search',
        name: 'Stock Media Search',
        description: 'Find relevant stock videos/images',
        source: 'BUILT_IN',
        config: {}
    },
    {
        id: 'voiceover_generation',
        name: 'Voiceover (TTS)',
        description: 'Generate audio narration using XTTS-v2',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'lucataco/xtts-v2' }
    },
    {
        id: 'rendering',
        name: 'Video Assembly',
        description: 'Assemble final video ad',
        source: 'BUILT_IN',
        config: {}
    }
];

const DEFAULT_UGC_AD_STEPS: PipelineStep[] = [
    {
        id: 'script_generation',
        name: 'UGC Script',
        description: 'Generate creator-style script (uses System Default LLM)',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'SYSTEM_DEFAULT' }
    },
    {
        id: 'avatar_generation',
        name: 'Avatar Video',
        description: 'Generate talking head using SadTalker',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'cjwbw/sadtalker' }
    },
    {
        id: 'rendering',
        name: 'Final Render',
        description: 'Render UGC-style video',
        source: 'BUILT_IN',
        config: {}
    }
];

const DEFAULT_TEXT_GENERATION_STEPS: PipelineStep[] = [
    {
        id: 'text_generation',
        name: 'Text/Script Generation',
        description: 'Generate text using System Default LLM (GPT-5)',
        source: 'EXTERNAL_API',
        config: { providerId: 'SYSTEM_DEFAULT', modelId: 'SYSTEM_DEFAULT' }
    }
];

export default function AdminPipelinesPage() {
    const { toast } = useToast();
    const [loading, setLoading] = useState(true);
    const [providers, setProviders] = useState<AiProvider[]>([]);

    // State for the currently active tab
    const [activeTab, setActiveTab] = useState("LONG_TO_SHORT");

    const [pipeline, setPipeline] = useState<PipelineConfig>({
        featureKey: 'LONG_TO_SHORT',
        type: 'HYBRID',
        config: {
            steps: DEFAULT_STEPS,
            endpoint: ''
        }
    });

    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [addingToProviderId, setAddingToProviderId] = useState<string | null>(null);
    const [newModelData, setNewModelData] = useState({ id: '', name: '' });
    const [editingStepId, setEditingStepId] = useState<string | null>(null);

    // Load data when Tab changes or Component Mounts
    useEffect(() => {
        fetchPipelineData(activeTab);
    }, [activeTab]);

    // Initial load for providers and settings
    useEffect(() => {
        const loadInitialData = async () => {
            try {
                // Fetch Providers
                const provRes = await fetch('/api/admin/ai-providers');
                const provData = await provRes.json();
                if (provData.success) {
                    setProviders(provData.data);
                }

                // Fetch App Settings
                const settings = await getAiSettings();
                if (settings) {
                    setAppSettings(settings);
                }
            } catch (e) {
                console.error("Failed to fetch initial data", e);
            }
        };
        loadInitialData();
    }, []);

    // Helper to get Category for Step
    const getCategoryForStep = (stepId: string) => {
        if (!stepId) return null;
        const lower = stepId.toLowerCase();
        if (lower.includes('script') || lower.includes('text') || lower.includes('clip') || lower.includes('gpt')) return 'TEXT';
        if (lower.includes('voice') || lower.includes('audio') || lower.includes('tts')) return 'VOICE';
        if (lower.includes('visual') || lower.includes('image') || lower.includes('dall-e')) return 'IMAGE';
        if (lower.includes('render') || lower.includes('video')) return 'VIDEO';
        return null;
    };

    const getProviderOptions = (stepId: string) => {
        const category = getCategoryForStep(stepId);
        let options = [];

        // Add System Default Option if category matches
        if (category && appSettings) {
            let defaultModelId = null;
            if (category === 'TEXT') defaultModelId = appSettings.defaultTextModel;
            if (category === 'VOICE') defaultModelId = appSettings.defaultVoiceModel;
            if (category === 'IMAGE') defaultModelId = appSettings.defaultImageModel;
            if (category === 'VIDEO') defaultModelId = appSettings.defaultVideoModel;

            if (defaultModelId) {
                // Find the model name for better UI
                const provider = providers.find(p => p.models && p.models.some((m: any) => m.id === defaultModelId));
                const model = provider?.models.find((m: any) => m.id === defaultModelId);
                const modelName = model?.name || defaultModelId;

                options.push({
                    id: 'SYSTEM_DEFAULT',
                    name: `System Default (${modelName})`
                });
            }
        }

        // Add regular providers
        const activeProviders = providers.filter(p => !('isActive' in p) || p.isActive !== false);
        options.push(...activeProviders);

        return options;
    };

    const getModelsForProvider = (providerId?: string) => {
        if (!providerId || providerId === 'SYSTEM_DEFAULT') return [];
        const provider = providers.find(p => p.id === providerId);
        if (Array.isArray(provider?.models)) {
            return provider.models.map(m => typeof m === 'string' ? { id: m, name: m } : m);
        }
        return [];
    };

    const [appSettings, setAppSettings] = useState<any>(null);

    // Load data when Tab changes or Component Mounts
    useEffect(() => {
        fetchPipelineData(activeTab);
    }, [activeTab]);

    // Initial load for providers and settings
    useEffect(() => {
        const loadInitialData = async () => {
            try {
                // Fetch Providers
                const provRes = await fetch('/api/admin/ai-providers');
                const provData = await provRes.json();
                if (provData.success) {
                    setProviders(provData.data);
                }

                // Fetch App Settings for Defaults using Server Action pattern or API if available
                // Since this is a client component, let's use the server action if we can import it, 
                // but cleaner to keep it detached if possible. 
                // However, we don't have an API route for settings explicitly shown in context, 
                // relying on the previously seen action 'getAiSettings'.
                // To avoid import issues with server actions in standard fetch blocks, we'll try a direct server action call if Next.js allows,
                // otherwise we assume we might need to create a wrapper or just use a new API route.
                // For now, let's use a robust fallback or create an API route. 
                // Actually, let's create a quick API for settings or just assumes we can use the action.
                // Assuming we can't easily import the server action here directly without 'use server' issues potentially.
                // Let's create a tiny utility function in the component or use an API route. 
                // Wait, I see `getAiSettings` usage in `app/admin/ai-providers/page.tsx`, so I can use it if I import it?
                // `import { getAiSettings } from "@/app/actions/admin/ai-settings";`
                // But this file `app/admin/pipelines/page.tsx` starts with 'use client'.
                // Importing server action in client component is allowed.

                // For safety against build errors, let's use a separate useEffect/function to call the action.
            } catch (e) {
                console.error("Failed to fetch initial data", e);
            }
        };
        loadInitialData();
    }, []);

    // Better way: wrap the server action in a prop or fetch it.
    // Let's assume we can import it.

    // ...




    const fetchPipelineData = async (featureKey: string) => {
        setLoading(true);
        try {
            const pRes = await fetch(`/api/admin/pipelines?featureKey=${featureKey}`);
            const pData = await pRes.json();

            const defaults =
                featureKey === 'FACELESS_VIDEO' ? DEFAULT_FACELESS_STEPS :
                    featureKey === 'AI_TRAINING' ? DEFAULT_AI_TRAINING_STEPS :
                        featureKey === 'VIDEO_AD' ? DEFAULT_VIDEO_AD_STEPS :
                            featureKey === 'UGC_AD' ? DEFAULT_UGC_AD_STEPS :
                                featureKey === 'TEXT_GENERATION' ? DEFAULT_TEXT_GENERATION_STEPS :
                                    DEFAULT_STEPS;

            if (pData.success && pData.data) {
                const savedSteps = pData.data.config?.steps || [];
                // Merge to ensure new default steps appear
                const mergedSteps = defaults.map(defStep => {
                    const saved = savedSteps.find((s: PipelineStep) => s.id === defStep.id);
                    return saved || defStep;
                });

                setPipeline({
                    featureKey: pData.data.featureKey,
                    type: pData.data.type,
                    config: {
                        ...pData.data.config,
                        steps: mergedSteps
                    }
                });
            } else {
                // Not found, reset to defaults
                setPipeline({
                    featureKey: featureKey,
                    type: 'HYBRID',
                    config: {
                        steps: defaults
                    }
                });
            }
        } catch (error) {
            console.error("Failed to fetch pipeline data:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleSave = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/admin/pipelines', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(pipeline)
            });
            const data = await res.json();

            if (data.success) {
                toast({ title: 'Success', description: 'Pipeline configuration saved.' });
            } else {
                toast({ title: 'Error', description: data.error, variant: 'destructive' });
            }
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to save configuration', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleCreateModel = async () => {
        if (!addingToProviderId || !newModelData.id) return;

        try {
            const res = await fetch('/api/admin/ai-providers/add-model', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    providerId: addingToProviderId,
                    modelId: newModelData.id,
                    modelName: newModelData.name
                })
            });

            const data = await res.json();
            if (data.success) {
                toast({ title: 'Success', description: 'Model added successfully' });
                const provRes = await fetch('/api/admin/ai-providers');
                const provData = await provRes.json();
                if (provData.success) setProviders(provData.data);

                if (editingStepId) {
                    updateStepConfig(editingStepId, 'modelId', newModelData.id);
                }

                setIsDialogOpen(false);
                setNewModelData({ id: '', name: '' });
            } else {
                toast({ title: 'Error', description: data.error, variant: 'destructive' });
            }
        } catch (error) {
            toast({ title: 'Error', description: 'Failed to create model', variant: 'destructive' });
        }
    };

    const updateStep = (stepId: string, updates: Partial<PipelineStep>) => {
        setPipeline(prev => ({
            ...prev,
            config: {
                ...prev.config,
                steps: prev.config.steps.map(step =>
                    step.id === stepId ? { ...step, ...updates } : step
                )
            }
        }));
    };

    const updateStepConfig = (stepId: string, key: string, value: any) => {
        setPipeline(prev => ({
            ...prev,
            config: {
                ...prev.config,
                steps: prev.config.steps.map(step =>
                    step.id === stepId ? {
                        ...step,
                        config: { ...step.config, [key]: value }
                    } : step
                )
            }
        }));
    };


    const renderPipelineEditor = () => (
        <div className="space-y-8 animate-in fade-in duration-300">
            {/* Top Level Mode Selection */}
            <div className="space-y-4">
                <Label className="text-base">Orchestration Mode</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card
                        className={`cursor-pointer transition-all border-2 ${pipeline.type === 'AWS_BACKEND' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                        onClick={() => setPipeline(prev => ({ ...prev, type: 'AWS_BACKEND' }))}
                    >
                        <CardHeader className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
                                    <Server className="w-6 h-6" />
                                </div>
                                <div>
                                    <CardTitle className="text-base">AWS Backend (Remote)</CardTitle>
                                    <CardDescription className="text-xs">Offload entire process to a dedicated API.</CardDescription>
                                </div>
                                {pipeline.type === 'AWS_BACKEND' && <div className="ml-auto w-4 h-4 rounded-full bg-primary" />}
                            </div>
                        </CardHeader>
                    </Card>

                    <Card
                        className={`cursor-pointer transition-all border-2 ${pipeline.type === 'HYBRID' ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50'}`}
                        onClick={() => setPipeline(prev => ({ ...prev, type: 'HYBRID' }))}
                    >
                        <CardHeader className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500/10 rounded-lg text-purple-500">
                                    <Cpu className="w-6 h-6" />
                                </div>
                                <div>
                                    <CardTitle className="text-base">Built-in Orchestration</CardTitle>
                                    <CardDescription className="text-xs">Manage steps locally (Script, Search, Render).</CardDescription>
                                </div>
                                {pipeline.type === 'HYBRID' && <div className="ml-auto w-4 h-4 rounded-full bg-primary" />}
                            </div>
                        </CardHeader>
                    </Card>
                </div>
            </div>

            {/* MODE A: AWS BACKEND */}
            {pipeline.type === 'AWS_BACKEND' && (
                <Card className="animate-in fade-in zoom-in-95 duration-200">
                    <CardHeader>
                        <CardTitle>Remote Endpoint Configuration</CardTitle>
                        <CardDescription>All processing will be forwarded to this endpoint.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>API Endpoint URL</Label>
                            <Input
                                placeholder="https://api.editur.ai/v1/process"
                                value={pipeline.config.endpoint || ''}
                                onChange={(e) => setPipeline(prev => ({
                                    ...prev,
                                    config: { ...prev.config, endpoint: e.target.value }
                                }))}
                            />
                            <p className="text-xs text-muted-foreground">The request payload will be forwarded as-is.</p>
                        </div>
                    </CardContent>
                </Card>
            )}

            {/* MODE B: BUILT-IN ORCHESTRATION */}
            {pipeline.type === 'HYBRID' && (
                <Card className="animate-in fade-in zoom-in-95 duration-200">
                    <CardHeader>
                        <CardTitle>Processing Chain</CardTitle>
                        <CardDescription>Configure the individual step for {activeTab === 'FACELESS_VIDEO' ? 'Faceless Video' : 'Video Clipping'}.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead className="w-[250px]">Process Step</TableHead>
                                    <TableHead className="w-[200px]">Pipeline Source</TableHead>
                                    <TableHead>Configuration</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {pipeline.config.steps.map((step) => (
                                    <TableRow key={step.id}>
                                        <TableCell>
                                            <div className="font-medium">{step.name}</div>
                                            <div className="text-xs text-muted-foreground">{step.description}</div>
                                        </TableCell>
                                        <TableCell>
                                            <Select
                                                value={step.source}
                                                onValueChange={(val: any) => updateStep(step.id, {
                                                    source: val,
                                                    config: {}
                                                })}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="EXTERNAL_API">AI Model / Provider</SelectItem>
                                                    <SelectItem value="AWS_BACKEND">Custom Endpoint</SelectItem>
                                                    <SelectItem value="BUILT_IN">Native Function</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </TableCell>
                                        <TableCell>
                                            <div className="space-y-2">
                                                {step.source === 'BUILT_IN' && (
                                                    <Badge variant="outline" className="text-muted-foreground font-normal">
                                                        Using Internal Logic
                                                    </Badge>
                                                )}

                                                {step.source === 'AWS_BACKEND' && (
                                                    <Input
                                                        className="h-8 text-sm"
                                                        placeholder="https://my-api.com/hook"
                                                        value={step.config.endpoint || ''}
                                                        onChange={(e) => updateStepConfig(step.id, 'endpoint', e.target.value)}
                                                    />
                                                )}

                                                {step.source === 'EXTERNAL_API' && (
                                                    <div className="grid grid-cols-2 gap-2">
                                                        <Select
                                                            value={step.config.providerId || ''}
                                                            onValueChange={(val) => {
                                                                // If switching to SYSTEM_DEFAULT, clear modelId or set to 'default'
                                                                if (val === 'SYSTEM_DEFAULT') {
                                                                    updateStepConfig(step.id, 'providerId', val);
                                                                    updateStepConfig(step.id, 'modelId', 'default');
                                                                } else {
                                                                    updateStepConfig(step.id, 'providerId', val);
                                                                    updateStepConfig(step.id, 'modelId', ''); // Reset model when provider changes
                                                                }
                                                            }}
                                                        >
                                                            <SelectTrigger className="h-8 text-sm w-full"><SelectValue placeholder="Select Provider" /></SelectTrigger>
                                                            <SelectContent>
                                                                {getProviderOptions(step.id).map(p => (
                                                                    <SelectItem key={p.id} value={p.id} className={p.id === 'SYSTEM_DEFAULT' ? 'font-medium text-primary border-b pb-2 mb-2' : ''}>
                                                                        {p.name}
                                                                    </SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>

                                                        <Select
                                                            value={step.config.modelId || ''}
                                                            onValueChange={(val) => {
                                                                if (val === 'CREATE_NEW') {
                                                                    setAddingToProviderId(step.config.providerId || null);
                                                                    setEditingStepId(step.id);
                                                                    setIsDialogOpen(true);
                                                                } else {
                                                                    updateStepConfig(step.id, 'modelId', val);
                                                                }
                                                            }}
                                                            disabled={!step.config.providerId || step.config.providerId === 'SYSTEM_DEFAULT'}
                                                        >
                                                            <SelectTrigger className="h-8 text-sm w-full"><SelectValue placeholder={step.config.providerId === 'SYSTEM_DEFAULT' ? "Default Model" : "Select Model"} /></SelectTrigger>
                                                            <SelectContent>
                                                                {getModelsForProvider(step.config.providerId).map((m: any) => (
                                                                    <SelectItem key={m.id} value={m.id}>{m.name || m.id}</SelectItem>
                                                                ))}
                                                                <div className="h-px bg-border my-1" />
                                                                <SelectItem value="CREATE_NEW" className="text-primary font-medium focus:text-primary focus:bg-primary/10">
                                                                    + Create New Model
                                                                </SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                )}
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </CardContent>
                </Card>
            )}

            <div className="flex justify-end pt-4">
                <Button size="lg" onClick={handleSave} disabled={loading}>
                    {loading ? 'Saving...' : 'Save Pipeline Configuration'}
                </Button>
            </div>
        </div>
    );

    if (loading && providers.length === 0 && !pipeline.featureKey) return <div className="p-8">Loading...</div>;

    return (
        <div className="container mx-auto py-8 max-w-6xl">
            <h1 className="text-3xl font-bold mb-6">Pipeline Control</h1>
            <p className="text-muted-foreground mb-8">
                Define the execution flow for features. You can mix and match built-in processing, dedicated AWS clusters, and external APIs.
            </p>

            <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Model</DialogTitle>
                        <DialogDescription>
                            Register a new model ID for this provider. This will be available for selection globally.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <Label>Model ID (API Key)</Label>
                            <Input
                                placeholder="e.g. gpt-4o-2024-05-13"
                                value={newModelData.id}
                                onChange={(e) => setNewModelData({ ...newModelData, id: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Friendly Name (Optional)</Label>
                            <Input
                                placeholder="e.g. GPT-4o May Update"
                                value={newModelData.name}
                                onChange={(e) => setNewModelData({ ...newModelData, name: e.target.value })}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreateModel} disabled={!newModelData.id}>Save Model</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                <TabsList className="flex-wrap h-auto gap-2">
                    <TabsTrigger value="LONG_TO_SHORT">Long → Short</TabsTrigger>
                    <TabsTrigger value="FACELESS_VIDEO">Faceless Video</TabsTrigger>
                    <TabsTrigger value="AI_TRAINING">AI Training</TabsTrigger>
                    <TabsTrigger value="VIDEO_AD">Video Ad</TabsTrigger>
                    <TabsTrigger value="UGC_AD">UGC Ad</TabsTrigger>
                    <TabsTrigger value="TEXT_GENERATION">Text Generation</TabsTrigger>
                </TabsList>

                <TabsContent value="LONG_TO_SHORT">
                    {renderPipelineEditor()}
                </TabsContent>
                <TabsContent value="FACELESS_VIDEO">
                    {renderPipelineEditor()}
                </TabsContent>
                <TabsContent value="AI_TRAINING">
                    {renderPipelineEditor()}
                </TabsContent>
                <TabsContent value="VIDEO_AD">
                    {renderPipelineEditor()}
                </TabsContent>
                <TabsContent value="UGC_AD">
                    {renderPipelineEditor()}
                </TabsContent>
                <TabsContent value="TEXT_GENERATION">
                    {renderPipelineEditor()}
                </TabsContent>
            </Tabs>
        </div>
    );
}
