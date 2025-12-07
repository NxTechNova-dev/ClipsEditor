"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { VeoService } from "@/lib/services/veo";
import { Loader2, Clapperboard, Text, ListVideo } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function AdMakerPage() {
    const [offer, setOffer] = useState("");
    const [angle, setAngle] = useState("");
    const [isLoading, setIsLoading] = useState(false);
    const [script, setScript] = useState<string | null>(null);

    const handleGenerateScript = async () => {
        if (!offer) return;
        setIsLoading(true);
        // Mock script gen
        setTimeout(() => {
            setScript(`Scene 1: Hook\n(Fast paced music)\n"Stop scrolling if you want to fix ${offer}!"\n\nScene 2: Problem\nShow person struggling with typical issue.\n\nScene 3: Solution\nIntroduce ${offer}. Show benefits.\n\nScene 4: Call to Action\n"Click below to get started!"`);
            setIsLoading(false);
        }, 1500);
    };

    return (
        <div className="container mx-auto p-6 max-w-4xl space-y-8">
            <div className="text-center space-y-2">
                <h1 className="text-3xl font-bold">Ad Maker</h1>
                <p className="text-muted-foreground">Turn an offer into a high-converting video ad in minutes.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div className="space-y-6">
                    <Card>
                        <CardHeader>
                            <CardTitle>Details</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>What are you selling?</Label>
                                <Input
                                    placeholder="e.g. AI Video Editor"
                                    value={offer}
                                    onChange={(e) => setOffer(e.target.value)}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Marketing Angle / Hook</Label>
                                <Input
                                    placeholder="e.g. Save time, Be more creative"
                                    value={angle}
                                    onChange={(e) => setAngle(e.target.value)}
                                />
                            </div>
                            <Button
                                className="w-full"
                                onClick={handleGenerateScript}
                                disabled={!offer || isLoading}
                            >
                                {isLoading ? <Loader2 className="animate-spin mr-2" /> : <Text className="mr-2 w-4 h-4" />}
                                Generate Script
                            </Button>
                        </CardContent>
                    </Card>
                </div>

                <div className="space-y-6">
                    <Card className="h-full">
                        <CardHeader>
                            <CardTitle>Generated Script</CardTitle>
                        </CardHeader>
                        <CardContent>
                            {script ? (
                                <div className="space-y-4">
                                    <div className="bg-muted p-4 rounded-md whitespace-pre-wrap text-sm font-mono">
                                        {script}
                                    </div>
                                    <Button className="w-full bg-purple-600 hover:bg-purple-700">
                                        <ListVideo className="mr-2 w-4 h-4" /> Generate Scenes (Veo)
                                    </Button>
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center h-40 text-muted-foreground">
                                    <Clapperboard className="w-8 h-8 mb-2 opacity-50" />
                                    <p>Enter details to generate script</p>
                                </div>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </div>
    );
}
