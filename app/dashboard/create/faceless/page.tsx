"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { VeoService } from "@/lib/services/veo";
import { Loader2, Film, Sparkles, Image as ImageIcon } from "lucide-react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export default function FacelessVideoPage() {
    const [prompt, setPrompt] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [resultUrl, setResultUrl] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState("text-to-video");

    const handleGenerate = async () => {
        if (!prompt) return;
        setIsLoading(true);
        setResultUrl(null);

        try {
            let res;
            if (activeTab === "text-to-video") {
                res = await VeoService.textToVideo(prompt, "cinematic");
            } else {
                // Image to video mock
                res = await VeoService.imageToVideo("mock_image_url", prompt);
            }

            if (res.success) {
                setTimeout(async () => {
                    const status = await VeoService.checkStatus(res.jobId);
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
                <h1 className="text-3xl font-bold">Shot Factory</h1>
                <p className="text-muted-foreground">Generate commercial-grade B-Roll and scenes with Veo AI.</p>
            </div>

            <Tabs defaultValue="text-to-video" onValueChange={setActiveTab} className="w-full">
                <TabsList className="grid w-full grid-cols-2 mb-8">
                    <TabsTrigger value="text-to-video">Text to Video</TabsTrigger>
                    <TabsTrigger value="image-to-video">Image to Video</TabsTrigger>
                </TabsList>

                <Card>
                    <CardHeader>
                        <CardTitle>Describe your Scene</CardTitle>
                        <CardDescription>Be descriptive. Include lighting, camera movement, and subject details.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <textarea
                            className="w-full min-h-[120px] p-4 rounded-lg border bg-background resize-none focus:ring-2 ring-purple-500/20 outline-none"
                            placeholder="Ex: Cinematic drone shot of a futuristic city at sunset, cyberpunk aesthetic, volumetric lighting..."
                            value={prompt}
                            onChange={(e) => setPrompt(e.target.value)}
                        />

                        <div className="flex justify-end">
                            <Button
                                size="lg"
                                className="bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700"
                                onClick={handleGenerate}
                                disabled={!prompt || isLoading}
                            >
                                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Film className="mr-2 w-5 h-5" />}
                                Generate Shot
                            </Button>
                        </div>
                    </CardContent>
                </Card>
            </Tabs>

            {resultUrl && (
                <div className="bg-black/5 rounded-xl p-6 border border-black/5 animate-in fade-in slide-in-from-bottom-4">
                    <h3 className="font-semibold mb-4 flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-purple-500" /> Generated Scene
                    </h3>
                    <div className="aspect-video bg-black rounded-lg overflow-hidden relative group">
                        <video src={resultUrl} controls autoPlay loop className="w-full h-full object-cover" />
                    </div>
                    <div className="mt-4 flex justify-end gap-2">
                        <Button variant="outline" size="sm">Add using Editor</Button>
                        <Button size="sm">Download</Button>
                    </div>
                </div>
            )}
        </div>
    );
}
