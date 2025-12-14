"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Megaphone, ShoppingBag, Layers, Video, Sparkles, UploadCloud, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { WizardLayout } from "@/components/generate/WizardLayout";
import { CharacterPicker } from "@/components/generate/CharacterPicker";
import { toast } from "@/hooks/use-toast";

export default function VideoAdWizard() {
    const router = useRouter();
    const [step, setStep] = useState(1);
    const [isGenerating, setIsGenerating] = useState(false);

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
        bgStyle: "studio"
    });

    const handleNext = () => setStep(s => Math.min(5, s + 1));
    const handleBack = () => setStep(s => Math.max(1, s - 1));

    const handleAutoGenerateScript = () => {
        if (!formData.productName) return;
        setFormData(prev => ({
            ...prev,
            scenes: [
                { type: "Hook", script: `You need to try ${prev.productName}!` },
                { type: "Problem", script: prev.painPoint || "Struggling with the old way?" },
                { type: "Solution", script: prev.promise || "This changes everything." },
                { type: "CTA", script: "Get 50% off today!" }
            ]
        }));
        toast({ title: "Scripts Generated", description: "Review each scene below." });
    };

    const updateSceneScript = (index: number, val: string) => {
        const newScenes = [...formData.scenes];
        newScenes[index].script = val;
        setFormData(prev => ({ ...prev, scenes: newScenes }));
    };

    const handleGenerate = () => {
        setIsGenerating(true);
        setTimeout(() => {
            router.push("/dashboard/edit?projectId=new-ad-" + Date.now());
        }, 2000);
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

                    <div className="pt-4 border-t border-white/5">
                        <Label className="mb-2 block">Assets (Optional)</Label>
                        <div className="flex gap-4">
                            <Button variant="outline" className="border-dashed border-white/20 hover:bg-white/5 text-gray-400">
                                <UploadCloud className="w-4 h-4 mr-2" /> Upload Logo
                            </Button>
                            <Button variant="outline" className="border-dashed border-white/20 hover:bg-white/5 text-gray-400">
                                <UploadCloud className="w-4 h-4 mr-2" /> Product Shot
                            </Button>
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
                                { id: 'faceless', label: 'Faceless', desc: 'Voiceover + Visuals' },
                                { id: 'mixed', label: 'Mixed', desc: 'Avatar + B-roll' }
                            ].map((type) => (
                                <div key={type.id} className={`border rounded-xl p-4 cursor-pointer transition-all ${formData.adType === type.id ? 'border-pink-500 bg-pink-500/10' : 'border-white/10 hover:bg-white/5'}`}>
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
                        <Sparkles className="w-10 h-10 text-white animate-pulse" />
                    </div>
                    <div className="text-center space-y-2">
                        <h2 className="text-2xl font-bold">Ready to Launch</h2>
                        <p className="text-gray-400 max-w-md">
                            We'll assemble your {formData.length}s ad with {formData.scenes.length} scenes.
                        </p>
                    </div>

                    <div className="bg-[#1f1035] border border-white/10 rounded-lg p-6 w-full max-w-md space-y-4 text-sm">
                        <div className="flex justify-between">
                            <span className="text-gray-400">Goal</span>
                            <span className="text-white capitalize">{formData.goal}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-400">Platform</span>
                            <span className="text-white capitalize">{formData.platform}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-gray-400">Formatting</span>
                            <span className="text-white capitalize">{formData.adType.replace('_', ' ')}</span>
                        </div>
                    </div>
                </div>
            )}
        </WizardLayout>
    );
}
