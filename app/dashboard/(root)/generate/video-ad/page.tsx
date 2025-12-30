"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Megaphone, ShoppingBag, Layers, Video, Sparkles, UploadCloud, Plus, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { WizardLayout } from "@/components/generate/WizardLayout";
import { CharacterPicker } from "@/components/generate/CharacterPicker";
import { CreditEstimate } from "@/components/generate/CreditEstimate";
import { toast } from "@/hooks/use-toast";
import { useAutosave } from "@/hooks/useAutosave";

export default function VideoAdWizard() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const draftIdParam = searchParams.get('draft');

    const [step, setStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [progress, setProgress] = useState(0);
    const [progressStage, setProgressStage] = useState("");

    const [formData, setFormData] = useState({
        goal: "conversion",
        platform: "tiktok",
        length: "30",
        productName: "",
        promise: "",
        painPoint: "",
        scenes: [
            { type: "Hook", script: "Stop scrolling if you want to save money." },
            { type: "Problem", script: "Tired of wasting hours on..." },
            { type: "Solution", script: "Introducing the ultimate solution." },
            { type: "CTA", script: "Click the link to get yours now." }
        ],
        adType: "mixed", // talking_head, faceless, mixed
        characterId: "",
        bgStyle: "studio",
        logoFile: null as File | null,
        productShotFile: null as File | null
    });

    // Autosave integration
    const { draftId, isSaving, lastSaved, updateConfig } = useAutosave({
        type: 'VIDEO_AD',
        draftId: draftIdParam || undefined,
        debounceMs: 2000,
        onSave: (id) => {
            if (!draftIdParam && id) {
                window.history.replaceState({}, '', `?draft=${id}`);
            }
        }
    });

    // Sync form data with autosave when form changes
    useEffect(() => {
        if (formData.productName || formData.characterId) {
            updateConfig({
                type: 'VIDEO_AD',
                title: formData.productName ? `Ad: ${formData.productName}` : undefined,
                productInfo: {
                    name: formData.productName,
                    description: formData.promise,
                    benefits: formData.painPoint ? [formData.painPoint] : []
                },
                script: formData.scenes.map((s, i) => ({
                    index: i,
                    type: s.type.toLowerCase() as any,
                    text: s.script
                })),
                faceId: formData.characterId || undefined,
                adType: formData.adType,
                visualStyle: formData.bgStyle,
            });
        }
    }, [formData.productName, formData.promise, formData.painPoint, formData.scenes, formData.characterId, formData.adType, formData.bgStyle, updateConfig]);

    const handleNext = () => setStep(s => Math.min(5, s + 1));
    const handleBack = () => setStep(s => Math.max(1, s - 1));

    const handleAutoGenerateScript = async () => {
        if (!formData.productName) return;

        try {
            toast({ title: "Wrting Script...", description: "AI is crafting your high-converting ad..." });

            const systemPrompt = `You are a world-class copywriter. Write a 4-part video ad script (Hook, Problem, Solution, CTA) for a product.
            Product: ${formData.productName}. Promise: ${formData.promise}. Pain Point: ${formData.painPoint}.
            Format: Returns strictly a JSON array of objects: [{"type":"Hook","script":"..."}, {"type":"Problem","script":"..."}, {"type":"Solution","script":"..."}, {"type":"CTA","script":"..."}]`;

            const res = await fetch("/api/ai/text", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    prompt: `Write a script for ${formData.productName}.`,
                    systemPrompt: systemPrompt
                })
            });

            if (!res.ok) throw new Error("Failed to generate");

            const data = await res.json();
            let text = data.text;
            try {
                text = text.replace(/```json/g, '').replace(/```/g, '').trim();
                const scenes = JSON.parse(text);
                if (Array.isArray(scenes)) {
                    setFormData(prev => ({ ...prev, scenes }));
                    toast({ title: "Scripts Generated", description: "Review each scene below." });
                }
            } catch (e) {
                console.warn("Script JSON Parse failed", e);
                // Fallback
                toast({ title: "Error", description: "Failed to parse script format." });
            }

        } catch (e) {
            toast({ title: "Error", description: "Failed to generate script.", variant: "destructive" });
        }
    };

    const updateSceneScript = (index: number, val: string) => {
        const newScenes = [...formData.scenes];
        newScenes[index].script = val;
        setFormData(prev => ({ ...prev, scenes: newScenes }));
    };

    const handleGenerate = async () => {
        setIsGenerating(true);

        try {
            // Build FormData
            const payload = new FormData();
            payload.append('productName', formData.productName);
            payload.append('adType', formData.adType);
            payload.append('scenes', JSON.stringify(formData.scenes));
            payload.append('characterId', formData.characterId || '');

            if (formData.logoFile) payload.append('logoFile', formData.logoFile);
            if (formData.productShotFile) payload.append('productShotFile', formData.productShotFile);

            const res = await fetch("/api/v1/generate/video-ad", {
                method: "POST",
                body: payload
            });

            if (!res.ok) throw new Error("Failed to start generation");

            const data = await res.json();
            const jobId = data.jobId;

            // Poll for status with progress
            let attempts = 0;
            const poll = setInterval(async () => {
                attempts++;
                if (attempts > 180) { // 6 minutes max (180 * 2 seconds)
                    clearInterval(poll);
                    setIsGenerating(false);
                    toast({ title: "Timeout", description: "Processing took too long. Please try again.", variant: "destructive" });
                    return;
                }

                try {
                    const statusRes = await fetch(`/api/v1/videos/${jobId}/status`);
                    if (statusRes.ok) {
                        const sData = await statusRes.json();

                        // Parse progress from description
                        if (sData.video?.description) {
                            try {
                                const progressData = JSON.parse(sData.video.description);
                                if (progressData.progress) setProgress(progressData.progress);
                                if (progressData.stage) setProgressStage(progressData.stage);
                            } catch (e) { }
                        }

                        if (sData.video?.status === 'COMPLETED') {
                            clearInterval(poll);
                            setProgress(100);
                            setProgressStage('Complete!');
                            toast({ title: "Ad Created!", description: "Redirecting to editor..." });
                            setTimeout(() => {
                                router.push(`/dashboard/edit?videoUrl=${encodeURIComponent(sData.video.originalUrl)}&videoName=${encodeURIComponent(formData.productName)}`);
                            }, 1000);
                        } else if (sData.video?.status === 'FAILED') {
                            clearInterval(poll);
                            setIsGenerating(false);
                            setProgress(0);
                            const errorMsg = sData.video?.error || 'Generation failed';
                            toast({ title: "Failed", description: errorMsg, variant: "destructive" });
                        }
                    }
                } catch (e) { }
            }, 2000);

        } catch (e) {
            console.error(e);
            setIsGenerating(false);
            toast({ title: "Error", description: "Could not start generation", variant: "destructive" });
        }
    };

    return (
        <WizardLayout
            title="Video Ad Creator"
            description="High-converting video ads made simple."
            currentStep={step}
            totalSteps={5}
            steps={["Basics", "Product", "Structure", "Cast & Style", "Generate"]}
            onNext={step === 5 ? handleGenerate : handleNext}
            onBack={handleBack}
            isNextDisabled={(step === 2 && !formData.productName)}
            isNextLoading={isGenerating}
            nextLabel={step === 5 ? "Generate Ad" : "Next Step"}
        >
            {/* Autosave Indicator */}
            {(draftId || isSaving) && (
                <div className="flex items-center gap-2 text-xs text-gray-500 mb-4">
                    {isSaving ? (
                        <>
                            <Loader2 className="w-3 h-3 animate-spin" />
                            <span>Saving draft...</span>
                        </>
                    ) : lastSaved ? (
                        <>
                            <Save className="w-3 h-3 text-green-500" />
                            <span>Draft saved {new Date(lastSaved).toLocaleTimeString()}</span>
                        </>
                    ) : null}
                </div>
            )}
            {/* Step 1: Basics */}
            {step === 1 && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label>Campaign Objective</Label>
                            <Select value={formData.goal} onValueChange={(v) => setFormData(prev => ({ ...prev, goal: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="conversion" className="focus:bg-white/10 focus:text-white cursor-pointer">Sales / Conversions</SelectItem>
                                    <SelectItem value="traffic" className="focus:bg-white/10 focus:text-white cursor-pointer">Traffic / Clicks</SelectItem>
                                    <SelectItem value="awareness" className="focus:bg-white/10 focus:text-white cursor-pointer">Brand Awareness</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Video Length</Label>
                            <Select value={formData.length} onValueChange={(v) => setFormData(prev => ({ ...prev, length: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="15" className="focus:bg-white/10 focus:text-white cursor-pointer">15 Seconds (Short)</SelectItem>
                                    <SelectItem value="30" className="focus:bg-white/10 focus:text-white cursor-pointer">30 Seconds (Standard)</SelectItem>
                                    <SelectItem value="60" className="focus:bg-white/10 focus:text-white cursor-pointer">60 Seconds (Long)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="space-y-4">
                        <Label>Platform</Label>
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                            {['TikTok', 'Reels', 'Shorts', 'LinkedIn'].map((p) => (
                                <div
                                    key={p}
                                    onClick={() => setFormData(prev => ({ ...prev, platform: p.toLowerCase() }))}
                                    className={`p-3 rounded-lg border text-center cursor-pointer transition-all ${formData.platform === p.toLowerCase() ? 'border-pink-500 bg-pink-500/20 text-white' : 'border-white/10 text-gray-400 hover:bg-white/5'}`}
                                >
                                    {p}
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Product */}
            {step === 2 && (
                <div className="space-y-6">
                    <div className="space-y-4">
                        <Label>Product / Service Name</Label>
                        <Input
                            value={formData.productName}
                            onChange={(e) => setFormData(prev => ({ ...prev, productName: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 h-12 text-white placeholder:text-gray-500 focus:ring-purple-500/50"
                            placeholder="e.g. AI Video Editor"
                        />
                    </div>
                    <div className="space-y-4">
                        <Label>Marketing Angle / Hook</Label>
                        <Input
                            value={formData.promise}
                            onChange={(e) => setFormData(prev => ({ ...prev, promise: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 text-white placeholder:text-gray-500 focus:ring-purple-500/50"
                            placeholder="e.g. Save time, Be more creative"
                        />
                    </div>
                    <div className="space-y-4">
                        <Label>Main Pain Point</Label>
                        <Input
                            value={formData.painPoint}
                            onChange={(e) => setFormData(prev => ({ ...prev, painPoint: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                            placeholder="e.g. Dry, flaky skin that hurts."
                        />
                    </div>

                    <div className="pt-4 border-t border-white/5 space-y-4">
                        <Label className="mb-2 block">Assets (Optional)</Label>
                        <div className="flex gap-4">
                            <div className="w-1/2">
                                <Label className="text-xs text-gray-400 mb-1 block">Logo (PNG)</Label>
                                <div className="flex items-center justify-center w-full">
                                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-white/5 border-white/20 transition-colors">
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-gray-400">
                                            <UploadCloud className="w-6 h-6 mb-1" />
                                            <p className="text-xs">{formData.logoFile ? formData.logoFile.name : 'Upload Logo'}</p>
                                        </div>
                                        <input type="file" className="hidden" accept="image/png,image/jpeg" onChange={(e) => {
                                            if (e.target.files?.[0]) setFormData(prev => ({ ...prev, logoFile: e.target.files![0] }))
                                        }} />
                                    </label>
                                </div>
                            </div>
                            <div className="w-1/2">
                                <Label className="text-xs text-gray-400 mb-1 block">Product Shot (Image/Video)</Label>
                                <div className="flex items-center justify-center w-full">
                                    <label className="flex flex-col items-center justify-center w-full h-24 border-2 border-dashed rounded-lg cursor-pointer hover:bg-white/5 border-white/20 transition-colors">
                                        <div className="flex flex-col items-center justify-center pt-5 pb-6 text-gray-400">
                                            <UploadCloud className="w-6 h-6 mb-1" />
                                            <p className="text-xs">{formData.productShotFile ? formData.productShotFile.name : 'Upload Media'}</p>
                                        </div>
                                        <input type="file" className="hidden" accept="image/*,video/*" onChange={(e) => {
                                            if (e.target.files?.[0]) setFormData(prev => ({ ...prev, productShotFile: e.target.files![0] }))
                                        }} />
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Step 3: Structure */}
            {step === 3 && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <h3 className="text-lg font-medium">Ad Structure & Script</h3>
                        <Button variant="ghost" size="sm" className="text-pink-400" onClick={handleAutoGenerateScript}>
                            <Sparkles className="w-3 h-3 mr-1" /> Generate Script
                        </Button>
                    </div>

                    <div className="space-y-4">
                        {formData.scenes.map((scene, idx) => (
                            <div key={idx} className="bg-[#1f1035] border border-white/5 rounded-xl p-4 space-y-2">
                                <div className="flex items-center gap-2 text-xs font-bold text-pink-400 uppercase tracking-wider">
                                    <div className="w-2 h-2 rounded-full bg-pink-500" />
                                    {scene.type}
                                </div>
                                <Textarea
                                    value={scene.script}
                                    onChange={(e) => updateSceneScript(idx, e.target.value)}
                                    className="bg-transparent border-none p-0 text-white resize-none focus-visible:ring-0 min-h-[40px]"
                                />
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Step 4: Cast & Style */}
            {step === 4 && (
                <div className="space-y-8">
                    <div className="space-y-4">
                        <Label>Ad Format</Label>
                        <RadioGroup value={formData.adType} onValueChange={(v) => setFormData(prev => ({ ...prev, adType: v }))} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                { id: 'talking_head', label: 'Talking Head', desc: 'Avatar speaks directly' },
                                { id: 'ugc_ad', label: 'UGC Ad', desc: 'Casual, authentic style' },
                                { id: 'faceless', label: 'Faceless', desc: 'Voiceover + Visuals' }
                            ].map((type) => (
                                <div key={type.id} onClick={() => setFormData(prev => ({ ...prev, adType: type.id }))} className={`border rounded-xl p-4 cursor-pointer transition-all ${formData.adType === type.id ? 'border-pink-500 bg-pink-500/10' : 'border-white/10 hover:bg-white/5'}`}>
                                    <div className="flex items-center gap-3">
                                        <RadioGroupItem value={type.id} id={type.id} />
                                        <Label htmlFor={type.id} className="cursor-pointer font-semibold">{type.label}</Label>
                                    </div>
                                    <div className="text-xs text-gray-400 mt-1 ml-7">{type.desc}</div>
                                </div>
                            ))}
                        </RadioGroup>
                    </div>

                    {(formData.adType === 'talking_head' || formData.adType === 'mixed') && (
                        <div className="space-y-4 animate-in fade-in slide-in-from-top-4">
                            <Label>Who presents?</Label>
                            <CharacterPicker
                                selectedId={formData.characterId}
                                onSelect={(c) => setFormData(prev => ({ ...prev, characterId: c.id }))}
                            />
                        </div>
                    )}
                </div>
            )}

            {/* Step 5: Generate */}
            {step === 5 && (
                <div className="flex flex-col items-center justify-center space-y-6 py-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-pink-500 to-orange-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(236,72,153,0.4)]">
                        <Sparkles className={`w-10 h-10 text-white ${isGenerating ? 'animate-spin' : 'animate-pulse'}`} />
                    </div>
                    <div className="text-center space-y-2">
                        <h2 className="text-2xl font-bold">
                            {isGenerating ? 'Creating Your Ad...' : 'Ready to Launch'}
                        </h2>
                        <p className="text-gray-400 max-w-md">
                            {isGenerating
                                ? progressStage || 'Starting AI processing...'
                                : `We'll assemble your ${formData.length}s ad with ${formData.scenes.length} scenes.`
                            }
                        </p>
                    </div>

                    {/* Progress Bar */}
                    {isGenerating && (
                        <div className="w-full max-w-md space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Progress</span>
                                <span className="text-pink-400 font-medium">{progress}%</span>
                            </div>
                            <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-500 ease-out"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <p className="text-xs text-gray-500 text-center">
                                AI video generation typically takes 2-3 minutes
                            </p>
                        </div>
                    )}

                    {!isGenerating && (
                        <div className="w-full max-w-md space-y-4">
                            {/* Credit Estimate */}
                            <CreditEstimate
                                type="VIDEO_AD"
                                hasScript={formData.scenes.some((s: any) => s.script)}
                                scriptSections={formData.scenes.length}
                                hasFaceId={!!formData.characterId && !formData.characterId.startsWith('stock_')}
                                hasMusic={false}
                            />

                            {/* Summary */}
                            <div className="bg-[#1f1035] border border-white/10 rounded-lg p-6 space-y-4 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Goal</span>
                                    <span className="text-white capitalize">{formData.goal}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Platform</span>
                                    <span className="text-white capitalize">{formData.platform}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Format</span>
                                    <span className="text-white capitalize">{formData.adType.replace('_', ' ')}</span>
                                </div>
                                {formData.characterId && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Character</span>
                                        <span className="text-pink-400">Face ID Selected</span>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </WizardLayout>
    );
}
