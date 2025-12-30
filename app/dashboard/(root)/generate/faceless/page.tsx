"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Wand2, Type, Palette, Sparkles, Plus, Trash2, Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { WizardLayout } from "@/components/generate/WizardLayout";
import { CreditEstimate } from "@/components/generate/CreditEstimate";
import { toast } from "@/hooks/use-toast";
import { useAutosave } from "@/hooks/useAutosave";

export default function FacelessWizard() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const draftIdParam = searchParams.get('draft');

    const [step, setStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);

    const [formData, setFormData] = useState({
        topic: "",
        format: "listicle",
        beats: [
            "Intro: Hook the audience instantly.",
            "Point 1: First major fact or tip.",
            "Point 2: Second interesting detail.",
            "Conclusion: Call to action."
        ],
        visualStyle: "stock",
        mood: "cinematic",
        assetSource: "ai" // 'ai' | 'stock' | 'hybrid'
    });

    // Autosave integration
    const { draftId, isSaving, lastSaved, updateConfig } = useAutosave({
        type: 'FACELESS',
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
        if (formData.topic || formData.beats.length > 0) {
            updateConfig({
                type: 'FACELESS',
                title: formData.topic ? `Faceless: ${formData.topic}` : undefined,
                script: formData.beats.map((beat, i) => ({
                    index: i,
                    type: 'beat' as const,
                    text: beat
                })),
                visualStyle: formData.visualStyle,
            });
        }
    }, [formData.topic, formData.beats, formData.visualStyle, updateConfig]);

    const handleNext = () => setStep(s => Math.min(4, s + 1));
    const handleBack = () => setStep(s => Math.max(1, s - 1));

    const handleAutoGenerate = async () => {
        if (!formData.topic) return;

        try {
            toast({ title: "Reasoning...", description: "AI is brainstorming ideas..." });

            const systemPrompt = `You are a viral content strategist. Generate 5 short, punchy script beats for a video about the user's topic. 
            Format: Returns strictly a JSON array of strings. Example: ["Hook: ...", "Fact 1: ...", "Fact 2: ...", "Fact 3: ...", "Conclusion: ..."]`;

            const res = await fetch("/api/ai/text", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    prompt: `Topic: ${formData.topic}. Format: ${formData.format}`,
                    systemPrompt: systemPrompt
                })
            });

            if (!res.ok) throw new Error("Failed to generate");

            const data = await res.json();
            let text = data.text;

            // Attempt to parse JSON
            try {
                // Heuristic to clean markdown code blocks if Llama adds them
                text = text.replace(/```json/g, '').replace(/```/g, '').trim();
                const beats = JSON.parse(text);
                if (Array.isArray(beats)) {
                    setFormData(prev => ({ ...prev, beats }));
                    toast({ title: "Ideas Generated", description: "Review the beats below." });
                    return;
                }
            } catch (e) {
                console.warn("JSON Parse failed, falling back to line split", e);
            }

            // Fallback: Split by newlines
            const lines = text.split('\n').filter((l: string) => l.trim().length > 0).slice(0, 5);
            setFormData(prev => ({ ...prev, beats: lines }));
            toast({ title: "Ideas Generated", description: "Review the beats below." });

        } catch (error) {
            console.error(error);
            toast({ title: "Error", description: "Failed to generate ideas.", variant: "destructive" });
        }
    };

    const updateBeat = (index: number, val: string) => {
        const newBeats = [...formData.beats];
        newBeats[index] = val;
        setFormData(prev => ({ ...prev, beats: newBeats }));
    };

    const handleGenerate = async () => {
        setIsGenerating(true);

        // Client-side check for Veo config (if AI only)
        if (formData.assetSource === 'ai') {
            try {
                const res = await fetch("/api/admin/ai-providers");
                if (res.ok) {
                    const providers = await res.json();
                    const veoProvider = providers.find((p: any) => p.slug === 'veo' && p.isActive);
                    if (!veoProvider) {
                        toast({
                            title: "Configuration Error",
                            description: "Veo3 provider is not configured. Please contact admin.",
                            variant: "destructive"
                        });
                        setIsGenerating(false);
                        return;
                    }
                }
            } catch (e) {
                console.error("Provider check failed", e);
            }
        }

        try {
            // Call Generation API
            const res = await fetch("/api/v1/generate/faceless", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(formData)
            });

            if (!res.ok) throw new Error("Generation failed");

            const data = await res.json();
            const jobId = data.jobId;

            // Poll for status
            let attempts = 0;
            const maxAttempts = 60; // 60 seconds

            const poll = setInterval(async () => {
                attempts++;
                if (attempts > maxAttempts) {
                    clearInterval(poll);
                    setIsGenerating(false);
                    toast({ title: "Timeout", description: "Generation is taking longer than expected. Check 'My Videos'.", variant: "destructive" });
                    return;
                }

                try {
                    // Check video status (assuming this endpoint exists and returns video object)
                    const statusRes = await fetch(`/api/v1/videos/${jobId}/status`);
                    if (statusRes.ok) {
                        const sData = await statusRes.json();
                        const status = sData.video?.status;

                        if (status === 'COMPLETED') {
                            clearInterval(poll);
                            toast({ title: "Success", description: "Video generated!" });
                            // Redirect to editor
                            router.push(`/dashboard/edit?videoUrl=${encodeURIComponent(sData.video.originalUrl)}&videoName=${encodeURIComponent(formData.topic)}`);
                        } else if (status === 'FAILED') {
                            clearInterval(poll);
                            setIsGenerating(false);
                            toast({ title: "Generation Failed", description: sData.video?.error || "Unknown error", variant: "destructive" });
                        }
                    }
                } catch (e) {
                    console.error("Polling error", e);
                }
            }, 2000);

        } catch (e) {
            console.error(e);
            toast({ title: "Error", description: "Failed to start generation.", variant: "destructive" });
            setIsGenerating(false);
        }
    };

    return (
        <WizardLayout
            title="AI Documentaries & B-Roll"
            description="Create complete documentaries, stories, and B-roll sequences created with AI."
            currentStep={step}
            totalSteps={5}
            steps={["Topic", "Asset Source", "Script Beats", "Style", "Generate"]}
            onNext={step === 5 ? handleGenerate : handleNext}
            onBack={handleBack}
            isNextDisabled={step === 1 && !formData.topic}
            isNextLoading={isGenerating}
            nextLabel={step === 5 ? "Generate Video" : "Next Step"}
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
            {/* Step 1: Topic */}
            {step === 1 && (
                <div className="space-y-8">
                    <div className="space-y-4">
                        <Label className="text-lg">What is this video about?</Label>
                        <Input
                            value={formData.topic}
                            onChange={(e) => setFormData(prev => ({ ...prev, topic: e.target.value }))}
                            className="bg-[#1f1035] border-white/10 h-14 text-lg text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                            placeholder="e.g. 5 Productivity Hacks, History of Coffee..."
                        />
                        <Button variant="ghost" className="text-purple-400 hover:text-white hover:bg-white/5" onClick={handleAutoGenerate} disabled={!formData.topic}>
                            <Sparkles className="w-4 h-4 mr-2" /> Auto-generate ideas
                        </Button>
                    </div>

                    <div className="space-y-4">
                        <Label>Format</Label>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                { id: 'listicle', label: 'Listicle', desc: 'Top 5, 3 Tips...' },
                                { id: 'story', label: 'Story', desc: 'Narrative arc' },
                                { id: 'news', label: 'News / Update', desc: 'Recent events' },
                            ].map((fmt) => (
                                <div
                                    key={fmt.id}
                                    onClick={() => setFormData(prev => ({ ...prev, format: fmt.id }))}
                                    className={`p-4 rounded-xl border cursor-pointer transition-all ${formData.format === fmt.id ? 'border-purple-500 bg-purple-500/20 text-white' : 'border-white/10 text-gray-400 hover:bg-white/5'}`}
                                >
                                    <div className="font-semibold">{fmt.label}</div>
                                    <div className="text-sm text-gray-400">{fmt.desc}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Step 2: Asset Source (New) */}
            {step === 2 && (
                <div className="space-y-8">
                    <div className="space-y-4">
                        <Label className="text-lg">Asset Source</Label>
                        <p className="text-sm text-gray-400">Choose where the visuals come from.</p>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {[
                                { id: 'ai', label: 'AI Generated', desc: 'Veo3 Generative Video', icon: Wand2 },
                                { id: 'stock', label: 'Stock Assets', desc: 'Pexels / Unsplash', icon: Palette },
                                { id: 'hybrid', label: 'Hybrid', desc: 'Mix of AI & Stock', icon: Sparkles },
                            ].map((source) => (
                                <div
                                    key={source.id}
                                    onClick={() => setFormData(prev => ({ ...prev, assetSource: source.id }))}
                                    className={`p-4 rounded-xl border cursor-pointer transition-all ${formData.assetSource === source.id ? 'border-purple-500 bg-purple-500/20 text-white' : 'border-white/10 text-gray-400 hover:bg-white/5'}`}
                                >
                                    <source.icon className={`w-8 h-8 mb-3 ${formData.assetSource === source.id ? 'text-purple-400' : 'text-gray-500'}`} />
                                    <div className="font-semibold">{source.label}</div>
                                    <div className="text-sm text-gray-400">{source.desc}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* Step 3: Script Beats */}
            {step === 3 && (
                <div className="space-y-6">
                    <div className="flex justify-between items-center">
                        <Label className="text-lg">Script Beats</Label>
                        <span className="text-xs text-gray-400">Each beat becomes a scene</span>
                    </div>
                    <div className="space-y-3">
                        {formData.beats.map((beat, idx) => (
                            <div key={idx} className="flex gap-4 items-start animate-in fade-in slide-in-from-bottom-2" style={{ animationDelay: `${idx * 50}ms` }}>
                                <div className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center text-sm font-bold text-gray-400 mt-1">
                                    {idx + 1}
                                </div>
                                <div className="flex-1">
                                    <Input
                                        value={beat}
                                        onChange={(e) => updateBeat(idx, e.target.value)}
                                        className="bg-[#1f1035] border-white/10 text-white placeholder:text-gray-400 focus:ring-purple-500/50"
                                    />
                                </div>
                            </div>
                        ))}
                        <Button variant="ghost" className="w-full border border-dashed border-white/10 hover:bg-white/5 text-gray-400">
                            <Plus className="w-4 h-4 mr-2" /> Add Beat
                        </Button>
                    </div>
                </div>
            )}

            {/* Step 4: Style */}
            {step === 4 && (
                <div className="space-y-8">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                        <div className="space-y-4">
                            <Label>Visual Style</Label>
                            <Select value={formData.visualStyle} onValueChange={(v) => setFormData(prev => ({ ...prev, visualStyle: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 h-12 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="stock" className="focus:bg-white/10 focus:text-white cursor-pointer">Cinematic Stock</SelectItem>
                                    <SelectItem value="art" className="focus:bg-white/10 focus:text-white cursor-pointer">Digital Art / Animation</SelectItem>
                                    <SelectItem value="history" className="focus:bg-white/10 focus:text-white cursor-pointer">Historical / Archival</SelectItem>
                                    <SelectItem value="tech" className="focus:bg-white/10 focus:text-white cursor-pointer">Modern Tech / Glitch</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-4">
                            <Label>Mood & Grading</Label>
                            <Select value={formData.mood} onValueChange={(v) => setFormData(prev => ({ ...prev, mood: v }))}>
                                <SelectTrigger className="bg-[#1f1035] border-white/10 h-12 text-white"><SelectValue /></SelectTrigger>
                                <SelectContent className="bg-[#1f1035] border-white/10 text-white">
                                    <SelectItem value="cinematic" className="focus:bg-white/10 focus:text-white cursor-pointer">Cinematic (Teal/Orange)</SelectItem>
                                    <SelectItem value="dark" className="focus:bg-white/10 focus:text-white cursor-pointer">Dark & Moody</SelectItem>
                                    <SelectItem value="bright" className="focus:bg-white/10 focus:text-white cursor-pointer">Bright & Airy</SelectItem>
                                    <SelectItem value="bw" className="focus:bg-white/10 focus:text-white cursor-pointer">Black & White</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    <div className="p-4 rounded-lg bg-blue-500/10 border border-blue-500/20 text-blue-200 text-sm">
                        <h4 className="font-semibold mb-1 flex items-center gap-2"><Sparkles className="w-4 h-4" /> AI Magic</h4>
                        {formData.assetSource === 'stock'
                            ? "We will search Pexels/Unsplash for the perfect match."
                            : formData.assetSource === 'hybrid'
                                ? "We will mix AI generation with stock footage for the best results."
                                : "Veo will automatically search and generate B-roll that matches each beat of your script."}
                    </div>
                </div>
            )}

            {/* Step 5: Generate */}
            {step === 5 && (
                <div className="flex flex-col items-center justify-center space-y-6 py-10">
                    <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-blue-500 rounded-full flex items-center justify-center shadow-[0_0_30px_rgba(168,85,247,0.4)]">
                        <Wand2 className="w-10 h-10 text-white animate-spin-slow" />
                    </div>
                    <div className="text-center space-y-2">
                        <h2 className="text-2xl font-bold">Ready to Create</h2>
                        <p className="text-gray-400 max-w-md">
                            We'll generate {formData.beats.length} unique scenes based on your script beats using <strong>{formData.assetSource === 'ai' ? 'Generative AI' : formData.assetSource === 'stock' ? 'Stock Footage' : 'Hybrid AI & Stock'}</strong>.
                        </p>
                    </div>

                    {/* Credit Estimate */}
                    <div className="w-full max-w-md">
                        <CreditEstimate
                            type="FACELESS"
                            hasScript={formData.beats.length > 0}
                            scriptSections={formData.beats.length}
                            hasFaceId={false}
                            hasMusic={false}
                        />
                    </div>
                </div>
            )}
        </WizardLayout>
    );
}
