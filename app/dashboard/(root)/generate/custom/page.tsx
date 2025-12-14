"use client";

import { useState, useEffect, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Loader2, Play, Sparkles } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "@/hooks/use-toast";

function CustomGenerateContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const [isLoading, setIsLoading] = useState(false);

    const [formData, setFormData] = useState({
        prompt: "",
        duration: "30",
        aspectRatio: "9:16",
        style: "cinematic"
    });

    useEffect(() => {
        const initialPrompt = searchParams.get("prompt");
        if (initialPrompt) {
            setFormData(prev => ({ ...prev, prompt: initialPrompt }));
        }
    }, [searchParams]);

    const handleGenerate = async () => {
        if (!formData.prompt.trim()) {
            toast({ title: "Prompt required", description: "Please describe your video.", variant: "destructive" });
            return;
        }

        setIsLoading(true);

        // Mock AI Generation Delay
        setTimeout(() => {
            setIsLoading(false);
            toast({ title: "Video Generating", description: "Redirecting to editor..." });
            // Redirect to editor with a "new" project ID (mock)
            router.push(`/dashboard/edit?projectId=new-custom-${Date.now()}`);
        }, 2000);
    };

    return (
        <div className="min-h-screen bg-[#0a0118] text-white font-sans p-6 md:p-8">
            <div className="max-w-3xl mx-auto space-y-8">
                {/* Header */}
                <div className="flex items-center gap-4">
                    <Link href="/dashboard/generate">
                        <Button variant="ghost" size="icon" className="hover:bg-white/10">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                    </Link>
                    <h1 className="text-2xl font-bold">Custom Video Generation</h1>
                </div>

                <div className="grid gap-8">
                    {/* Prompt Section */}
                    <Card className="bg-[#130720] border-white/5">
                        <CardContent className="p-6 space-y-4">
                            <div className="space-y-2">
                                <Label className="text-lg text-white">What do you want to create?</Label>
                                <Textarea
                                    value={formData.prompt}
                                    onChange={(e) => setFormData(prev => ({ ...prev, prompt: e.target.value }))}
                                    placeholder="Describe scenes, mood, and style..."
                                    className="bg-[#1f1035] border-white/10 min-h-[150px] text-lg resize-none focus:ring-purple-500/50"
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Settings Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <div className="space-y-2">
                            <Label>Duration</Label>
                            <Select value={formData.duration} onValueChange={(val) => setFormData(prev => ({ ...prev, duration: val }))}>
                                <SelectTrigger className="bg-[#130720] border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="15">15 Seconds</SelectItem>
                                    <SelectItem value="30">30 Seconds</SelectItem>
                                    <SelectItem value="60">60 Seconds</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Aspect Ratio</Label>
                            <Select value={formData.aspectRatio} onValueChange={(val) => setFormData(prev => ({ ...prev, aspectRatio: val }))}>
                                <SelectTrigger className="bg-[#130720] border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="9:16">9:16 (Vertical)</SelectItem>
                                    <SelectItem value="16:9">16:9 (Landscape)</SelectItem>
                                    <SelectItem value="1:1">1:1 (Square)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <Label>Style Preset</Label>
                            <Select value={formData.style} onValueChange={(val) => setFormData(prev => ({ ...prev, style: val }))}>
                                <SelectTrigger className="bg-[#130720] border-white/10">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="cinematic">Cinematic</SelectItem>
                                    <SelectItem value="advertising">Advertising</SelectItem>
                                    <SelectItem value="documentary">Documentary</SelectItem>
                                    <SelectItem value="animation">3D Animation</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                    </div>

                    {/* Action */}
                    <Button
                        onClick={handleGenerate}
                        disabled={isLoading || !formData.prompt.trim()}
                        className="w-full h-14 text-lg bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-500 hover:to-pink-500 shadow-lg shadow-purple-900/20"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Generating...
                            </>
                        ) : (
                            <>
                                <Sparkles className="mr-2 h-5 w-5" /> Generate with Veo
                            </>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

export default function CustomGeneratePage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#0a0118] text-white">
                <Loader2 className="w-8 h-8 animate-spin" />
            </div>
        }>
            <CustomGenerateContent />
        </Suspense>
    );
}
