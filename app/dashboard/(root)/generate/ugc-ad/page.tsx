"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Smartphone, Sparkles, UserCheck, Loader2, Save, Clock } from "lucide-react";
import { Button } from "../../../../../components/ui/button";
import { Label } from "../../../../../components/ui/label";
import { Input } from "../../../../../components/ui/input";
import { Textarea } from "../../../../../components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../../../../components/ui/select";
import { WizardLayout } from "../../../../../components/generate/WizardLayout";
import { CharacterPicker } from "../../../../../components/generate/CharacterPicker";
import { CreditEstimate } from "../../../../../components/generate/CreditEstimate";
import { toast } from "../../../../../hooks/use-toast";
import { AnimatedVideoCard } from "../../../../../components/ui/AnimatedVideoCard";
import { getActiveUGCTemplates } from "../../../../actions/admin/ugc-templates";
import { generateUGCScript } from "../../../../actions/generate/script";
import { useAutosave } from "../../../../../hooks/useAutosave";

export default function UGCAdWizard() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const draftIdParam = searchParams.get('draft');

    const [step, setStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);
    const [progress, setProgress] = useState(0);
    const [progressStage, setProgressStage] = useState("");

    const [templates, setTemplates] = useState<any[]>([]);

    const [formData, setFormData] = useState({
        pattern: "review",
        product: "",
        benefit: "",
        script: "",
        characterId: "",
        background: "bedroom",
        cameraAngle: "selfie"
    });

    const [isScriptLoading, setIsScriptLoading] = useState(false);

    // Autosave integration
    const { draftId, isSaving, lastSaved, updateConfig, loadDraft, config } = useAutosave({
        type: 'UGC_AD',
        draftId: draftIdParam || undefined,
        debounceMs: 2000,
        onSave: (id) => {
            // Update URL with draft ID if not already there
            if (!draftIdParam && id) {
                window.history.replaceState({}, '', `?draft=${id}`);
            }
        }
    });

    // Fetch templates on mount (seed/update images if needed)
    useEffect(() => {
        const loadTemplates = async () => {
            // Always call seed to ensure templates have correct image URLs
            try {
                const { seedUGCTemplates } = await import("../../../../actions/admin/seed-ugc-templates");
                await seedUGCTemplates();
            } catch (e) {
                console.error("[UGC] Failed to seed/update templates:", e);
            }

            const res = await getActiveUGCTemplates();
            setTemplates(res);
            if (!formData.pattern && res.length > 0) {
                setFormData(prev => ({ ...prev, pattern: res[0].code }));
            }
        };
        loadTemplates();
    }, []);

    // Sync form data with autosave when form changes
    useEffect(() => {
        if (formData.product || formData.script || formData.characterId) {
            updateConfig({
                type: 'UGC_AD',
                title: formData.product ? `UGC: ${formData.product}` : undefined,
                productInfo: {
                    name: formData.product,
                    benefits: formData.benefit ? [formData.benefit] : []
                },
                script: formData.script ? [{ index: 0, type: 'scene' as const, text: formData.script }] : undefined,
                faceId: formData.characterId || undefined,
                templateCode: formData.pattern,
            });
        }
    }, [formData.product, formData.benefit, formData.script, formData.characterId, formData.pattern, updateConfig]);

    const handleNext = () => setStep(s => Math.min(4, s + 1));
    const handleBack = () => setStep(s => Math.max(1, s - 1));

    const handleAutoGenerateScript = async () => {
        if (!formData.product) return;

        setIsScriptLoading(true);
        try {
            const res = await generateUGCScript(formData.product, formData.benefit, formData.pattern);

            if (res.success && res.script) {
                setFormData(prev => ({ ...prev, script: res.script }));
                toast({ title: "Script Generated", description: "AI has written your script!" });
            } else {
                toast({ title: "Error", description: res.error || "Failed", variant: "destructive" });
            }
        } catch (error) {
            toast({ title: "Error", description: "Script generation failed", variant: "destructive" });
        } finally {
            setIsScriptLoading(false);
        }
    };

    const handleGenerate = async () => {
        setIsGenerating(true);

        try {
            // Build FormData for API call
            const payload = new FormData();
            payload.append('pattern', formData.pattern);
            payload.append('product', formData.product);
            payload.append('benefit', formData.benefit);
            payload.append('script', formData.script);
            payload.append('characterId', formData.characterId);
            payload.append('background', formData.background);
            payload.append('cameraAngle', formData.cameraAngle);

            const res = await fetch("/api/v1/generate/ugc-ad", {
                method: "POST",
                body: payload
            });

            if (!res.ok) {
                const err = await res.json();
                throw new Error(err.error || "Failed to start generation");
            }

            const data = await res.json();
            const jobId = data.jobId;

            // Poll for status with progress
            let attempts = 0;
            const poll = setInterval(async () => {
                attempts++;
                if (attempts > 180) { // 6 minutes max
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
                            toast({ title: "UGC Video Created!", description: "Redirecting to editor..." });
                            setTimeout(() => {
                                router.push(`/dashboard/edit?videoUrl=${encodeURIComponent(sData.video.originalUrl)}&videoName=${encodeURIComponent(formData.product)}`);
                            }, 1000);
                        } else if (sData.video?.status === 'FAILED') {
                            clearInterval(poll);
                            setIsGenerating(false);
                            setProgress(0);
                            toast({ title: "Failed", description: sData.video.error || "Generation failed.", variant: "destructive" });
                        }
                    }
                } catch (e) { }
            }, 2000);

        } catch (e: any) {
            console.error(e);
            setIsGenerating(false);
            toast({ title: "Error", description: e.message || "Could not start generation", variant: "destructive" });
        }
    };

    return (
        <WizardLayout
            title="UGC Ad Creator"
            description="Create authentic creator-style videos."
            currentStep={step}
            totalSteps={4}
            steps={["Pattern", "Product", "Creator", "Generate"]}
            onNext={step === 4 ? handleGenerate : handleNext}
            onBack={handleBack}
            isNextDisabled={(step === 2 && !formData.product)}
            isNextLoading={isGenerating}
            nextLabel={step === 4 ? "Generate UGC" : "Next Step"}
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

            {/* Step 1: Pattern */}
            {step === 1 && (
                <div className="space-y-6">
                    <Label className="text-lg">Select template</Label>
                    <p className="text-sm text-gray-400 -mt-4">Choose how your character moves and how the camera follows</p>

                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                        {templates.map((type) => (
                            <AnimatedVideoCard
                                key={type.id}
                                title={type.label}
                                imageSrc={type.imageUrl}
                                videoSrc={''}
                                isSelected={formData.pattern === type.code}
                                onClick={() => setFormData(prev => ({ ...prev, pattern: type.code }))}
                                aspectRatio="portrait"
                                className="h-full border border-white/5"
                            />
                        ))}
                    </div>
                </div>
            )}

            {/* Step 2: Product & Script */}
            {step === 2 && (
                <div className="space-y-6">
                    <div className="space-y-4">
                        <Label>Product Name</Label>
                        <Input
                            value={formData.product}
                            onChange={(e) => setFormData(prev => ({ ...prev, product: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 h-12 text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                            placeholder="e.g. FitTrack Watch"
                        />
                    </div>
                    <div className="space-y-4">
                        <Label>Key Benefit</Label>
                        <Input
                            value={formData.benefit}
                            onChange={(e) => setFormData(prev => ({ ...prev, benefit: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 h-12 text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                            placeholder="e.g. tracking sleep accurately"
                        />
                    </div>

                    <Button variant="secondary" onClick={handleAutoGenerateScript} disabled={!formData.product || !formData.benefit || isScriptLoading} className="w-full bg-white/10 text-white hover:bg-white/20 border border-white/10">
                        {isScriptLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                        {isScriptLoading ? "Writing Script..." : "Generate Script"}
                    </Button>

                    <div className="space-y-2 pt-4">
                        <Label>Script</Label>
                        <Textarea
                            value={formData.script}
                            onChange={(e) => setFormData(prev => ({ ...prev, script: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 min-h-[120px] text-lg p-4 text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                            placeholder="Your script will appear here..."
                        />
                    </div>
                </div>
            )}

            {/* Step 3: Creator */}
            {step === 3 && (
                <div className="space-y-8">
                    <div className="space-y-4">
                        <Label>Select Creator</Label>
                        <CharacterPicker
                            selectedId={formData.characterId}
                            onSelect={(c) => setFormData(prev => ({ ...prev, characterId: c.id }))}
                        />
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                            <Label>Environment</Label>
                            <Select value={formData.background} onValueChange={(v) => setFormData(prev => ({ ...prev, background: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="bedroom" className="focus:bg-white/10 focus:text-white cursor-pointer">Bedroom</SelectItem>
                                    <SelectItem value="car" className="focus:bg-white/10 focus:text-white cursor-pointer">Car Interior</SelectItem>
                                    <SelectItem value="gym" className="focus:bg-white/10 focus:text-white cursor-pointer">Gym / Workout</SelectItem>
                                    <SelectItem value="office" className="focus:bg-white/10 focus:text-white cursor-pointer">Home Office</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Camera Style</Label>
                            <Select value={formData.cameraAngle} onValueChange={(v) => setFormData(prev => ({ ...prev, cameraAngle: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="selfie" className="focus:bg-white/10 focus:text-white cursor-pointer">Handheld Selfie</SelectItem>
                                    <SelectItem value="tripod" className="focus:bg-white/10 focus:text-white cursor-pointer">Tripod / Desk</SelectItem>
                                    <SelectItem value="mirror" className="focus:bg-white/10 focus:text-white cursor-pointer">Mirror Shot</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>
                </div>
            )}

            {/* Step 4: Generate */}
            {step === 4 && (
                <div className="flex flex-col items-center justify-center space-y-6 py-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-red-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(249,115,22,0.4)]">
                        <Smartphone className={`w-10 h-10 text-white ${isGenerating ? 'animate-spin' : 'animate-pulse'}`} />
                    </div>
                    <div className="text-center space-y-2">
                        <h2 className="text-2xl font-bold">
                            {isGenerating ? 'Creating UGC Video...' : 'Ready to Record'}
                        </h2>
                        <p className="text-gray-400 max-w-md">
                            {isGenerating
                                ? progressStage || 'Starting AI processing...'
                                : 'Generating authentic UGC video with selected creator.'
                            }
                        </p>
                    </div>

                    {/* Progress Bar */}
                    {isGenerating && (
                        <div className="w-full max-w-md space-y-2">
                            <div className="flex justify-between text-sm">
                                <span className="text-gray-400">Progress</span>
                                <span className="text-orange-400 font-medium">{progress}%</span>
                            </div>
                            <div className="h-3 bg-white/10 rounded-full overflow-hidden">
                                <div
                                    className="h-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-500 ease-out"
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
                                type="UGC_AD"
                                hasScript={!!formData.script}
                                hasFaceId={!!formData.characterId && !formData.characterId.startsWith('stock_')}
                                hasMusic={false}
                            />

                            {/* Summary */}
                            <div className="bg-[#1f1035] border border-white/10 rounded-lg p-6 space-y-4 text-sm">
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Pattern</span>
                                    <span className="text-white capitalize">{formData.pattern}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Setting</span>
                                    <span className="text-white capitalize">{formData.background}</span>
                                </div>
                                <div className="flex justify-between">
                                    <span className="text-gray-400">Est. Duration</span>
                                    <span className="text-white">~30s</span>
                                </div>
                                {formData.characterId && (
                                    <div className="flex justify-between">
                                        <span className="text-gray-400">Creator</span>
                                        <span className="text-orange-400">Face ID Selected</span>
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
