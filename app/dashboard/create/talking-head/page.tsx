"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { HiggsfieldService } from "@/lib/services/higgsfield";
import { Loader2, UploadCloud, User, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/badge";

export default function TalkingHeadPage() {
    const [step, setStep] = useState(1);
    const [images, setImages] = useState<File[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [soulId, setSoulId] = useState<string | null>(null);
    const [prompt, setPrompt] = useState("");
    const [resultUrl, setResultUrl] = useState<string | null>(null);

    const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            setImages(Array.from(e.target.files));
        }
    };

    const handleTrainSoul = async () => {
        setIsLoading(true);
        try {
            // Mock upload
            const dummyUrls = images.map(() => "dummy_url");
            const res = await HiggsfieldService.trainSoul(dummyUrls, "me");
            if (res.success) {
                setSoulId(res.soulId);
                setStep(2);
            }
        } catch (err) {
            console.error(err);
        } finally {
            setIsLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!soulId || !prompt) return;
        setIsLoading(true);
        try {
            const res = await HiggsfieldService.generateVideo(soulId, prompt);
            if (res.success) {
                // Poll for status (simplified for demo)
                setTimeout(async () => {
                    const status = await HiggsfieldService.checkStatus(res.jobId);
                    setResultUrl(status.videoUrl);
                    setIsLoading(false);
                }, 2000);
            }
        } catch (err) {
            console.error(err);
            setIsLoading(false);
        }
    };

    return (
        <div className="container mx-auto p-6 max-w-4xl space-y-8">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold">Talking Head Studio</h1>
                <p className="text-muted-foreground">Create a lifelike AI version of yourself.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">

                {/* Step 1: Train Soul */}
                <Card className={`transition-opacity ${step === 1 ? 'opacity-100' : 'opacity-50'}`}>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Badge variant="outline">1</Badge> Train Your AI Soul
                        </CardTitle>
                        <CardDescription>Upload 5-10 selfies to create your avatar.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="border-2 border-dashed rounded-lg p-8 text-center hover:bg-muted/50 transition-colors">
                            <UploadCloud className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                            <Input type="file" multiple accept="image/*" onChange={handleImageUpload} className="hidden" id="upload" />
                            <label htmlFor="upload" className="cursor-pointer text-sm font-medium text-primary hover:underline">
                                Upload Photos
                            </label>
                            <p className="text-xs text-muted-foreground mt-2">{images.length} photos selected</p>
                        </div>

                        <Button
                            className="w-full"
                            onClick={handleTrainSoul}
                            disabled={images.length === 0 || isLoading || step !== 1}
                        >
                            {isLoading && step === 1 ? <Loader2 className="animate-spin mr-2" /> : <User className="mr-2 w-4 h-4" />}
                            Train Model
                        </Button>
                    </CardContent>
                </Card>

                {/* Step 2: Generate */}
                <Card className={`transition-opacity ${step === 2 ? 'opacity-100' : 'opacity-50'}`}>
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <Badge variant="outline">2</Badge> Generate Video
                        </CardTitle>
                        <CardDescription>Type what you want your avatar to say/do.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <textarea
                            className="w-full min-h-[100px] p-3 rounded-md border text-sm"
                            placeholder="Ex: 'Standing in a futuristic city, saying hello to my followers...'"
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                            disabled={step !== 2}
                        />

                        <Button
                            className="w-full bg-purple-600 hover:bg-purple-700"
                            onClick={handleGenerate}
                            disabled={step !== 2 || !prompt || isLoading}
                        >
                            {isLoading && step === 2 ? <Loader2 className="animate-spin mr-2" /> : <Sparkles className="mr-2 w-4 h-4" />}
                            Generate Video
                        </Button>
                    </CardContent>
                </Card>

            </div>

            {/* Result */}
            {resultUrl && (
                <div className="bg-muted rounded-xl p-4 animate-in fade-in slide-in-from-bottom-4">
                    <h3 className="font-semibold mb-4">Generated Video</h3>
                    <video src={resultUrl} controls className="w-full rounded-lg aspect-video bg-black" />
                </div>
            )}

        </div>
    );
}
