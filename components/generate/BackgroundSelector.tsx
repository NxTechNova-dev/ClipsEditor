"use client";

import { useState } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { UploadCloud, Wand2, Palette, Image as ImageIcon, Check } from "lucide-react";
import { cn } from "@/lib/utils";

import { toast } from "@/hooks/use-toast";

interface BackgroundSelectorProps {
    value: string;
    onChange: (value: string) => void;
}

const SOLID_COLORS = [
    "#000000", "#FFFFFF", "#FF0000", "#00FF00", "#0000FF", "#FFFF00", "#FF00FF", "#00FFFF",
    "#1a1a1a", "#333333", "#4d4d4d", "#666666", "#808080", "#999999", "#b3b3b3", "#cccccc"
];

const GRADIENTS = [
    "linear-gradient(to right, #ff7e5f, #feb47b)",
    "linear-gradient(to right, #4facfe, #00f2fe)",
    "linear-gradient(to right, #43e97b, #38f9d7)",
    "linear-gradient(to right, #fa709a, #fee140)",
    "linear-gradient(to right, #667eea, #764ba2)",
    "linear-gradient(to right, #89f7fe, #66a6ff)"
];

const STOCK_CATEGORIES = [
    { id: "office", name: "Office", images: ["/assets/bg/office1.jpg", "/assets/bg/office2.jpg"] },
    { id: "studio", name: "Studio", images: ["/assets/bg/studio1.jpg", "/assets/bg/studio2.jpg"] },
    { id: "living", name: "Living Room", images: ["/assets/bg/living1.jpg", "/assets/bg/living2.jpg"] },
    { id: "nature", name: "Nature", images: ["/assets/bg/nature1.jpg", "/assets/bg/nature2.jpg"] },
];

export function BackgroundSelector({ value, onChange }: BackgroundSelectorProps) {
    const [activeTab, setActiveTab] = useState("color");
    const [customColor, setCustomColor] = useState("#000000");
    const [aiPrompt, setAiPrompt] = useState("");
    const [isGeneratingAi, setIsGeneratingAi] = useState(false);
    const [generatedImage, setGeneratedImage] = useState<string | null>(null);

    const handleColorChange = (c: string) => {
        setCustomColor(c);
        onChange(`color:${c}`);
    };

    const handleAiGenerate = () => {
        if (!aiPrompt) return;
        setIsGeneratingAi(true);
        setGeneratedImage(null);
        toast({ title: "Generating Background", description: "AI is creating your background..." });

        // Simulate AI generation
        setTimeout(() => {
            setIsGeneratingAi(false);
            const mockImage = "https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?q=80&w=1974&auto=format&fit=crop"; // Placeholder abstract image
            setGeneratedImage(mockImage);
            onChange(`ai:${aiPrompt}`);
            toast({ title: "Background Generated", description: "Your custom background is ready." });
        }, 2000);
    };

    return (
        <div className="space-y-4">
            <Tabs defaultValue="color" onValueChange={setActiveTab} className="w-full">
                <TabsList className="bg-[#130720] border border-white/10 w-full grid grid-cols-4 p-1">
                    <TabsTrigger value="color" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                        <Palette className="w-4 h-4 mr-2" /> Color
                    </TabsTrigger>
                    <TabsTrigger value="image" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                        <ImageIcon className="w-4 h-4 mr-2" /> Stock
                    </TabsTrigger>
                    <TabsTrigger value="upload" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                        <UploadCloud className="w-4 h-4 mr-2" /> Upload
                    </TabsTrigger>
                    <TabsTrigger value="ai" className="data-[state=active]:bg-purple-500/20 data-[state=active]:text-purple-300">
                        <Wand2 className="w-4 h-4 mr-2" /> AI Gen
                    </TabsTrigger>
                </TabsList>

                <div className="mt-4 p-4 bg-[#1f1035] border border-white/5 rounded-xl min-h-[160px]">
                    {/* COLOR TAB */}
                    <TabsContent value="color" className="mt-0 space-y-6">
                        <div className="space-y-3">
                            <Label className="text-white">Solid Colors</Label>
                            <div className="grid grid-cols-8 gap-2">
                                {SOLID_COLORS.map((c) => (
                                    <button
                                        key={c}
                                        onClick={() => onChange(`color:${c}`)}
                                        className={cn(
                                            "w-8 h-8 rounded-full border border-white/10 hover:scale-110 transition-transform focus:outline-none focus:ring-2 focus:ring-purple-500",
                                            value === `color:${c}` && "ring-2 ring-purple-500 ring-offset-2 ring-offset-[#1f1035]"
                                        )}
                                        style={{ backgroundColor: c }}
                                    />
                                ))}
                                <div className="relative w-8 h-8 rounded-full overflow-hidden border border-white/10 cursor-pointer">
                                    <input
                                        type="color"
                                        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                                        value={customColor}
                                        onChange={(e) => handleColorChange(e.target.value)}
                                    />
                                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-white to-black">
                                        <Palette className="w-4 h-4 text-black" />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-3">
                            <Label className="text-white">Gradients</Label>
                            <div className="grid grid-cols-3 gap-3">
                                {GRADIENTS.map((g, i) => (
                                    <button
                                        key={i}
                                        onClick={() => onChange(`gradient:${i}`)}
                                        className={cn(
                                            "h-12 rounded-lg border border-white/10 hover:opacity-90 transition-opacity",
                                            value === `gradient:${i}` && "ring-2 ring-purple-500 ring-offset-2 ring-offset-[#1f1035]"
                                        )}
                                        style={{ background: g }}
                                    />
                                ))}
                            </div>
                        </div>
                    </TabsContent>

                    {/* STOCK IMAGES TAB */}
                    <TabsContent value="image" className="mt-0 space-y-4">
                        <ScrollArea className="h-[250px] pr-4">
                            {STOCK_CATEGORIES.map((cat) => (
                                <div key={cat.id} className="mb-6 last:mb-0">
                                    <Label className="text-gray-400 mb-2 block">{cat.name}</Label>
                                    <div className="grid grid-cols-2 gap-3">
                                        {cat.images.map((img, idx) => (
                                            <div
                                                key={idx}
                                                className="aspect-video bg-white/5 rounded-lg border border-white/5 flex items-center justify-center text-xs text-gray-500"
                                            >
                                                {/* Placeholder for real images */}
                                                <span>Image {idx + 1}</span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </ScrollArea>
                    </TabsContent>

                    {/* UPLOAD TAB */}
                    <TabsContent value="upload" className="mt-0">
                        <div className="border-2 border-dashed border-white/10 rounded-xl p-8 flex flex-col items-center justify-center text-center hover:bg-white/5 transition-colors cursor-pointer group">
                            <div className="w-12 h-12 rounded-full bg-white/5 flex items-center justify-center mb-4 group-hover:bg-purple-500/20 group-hover:text-purple-300 transition-colors">
                                <UploadCloud className="w-6 h-6 text-gray-400 group-hover:text-purple-300" />
                            </div>
                            <h4 className="text-white font-medium mb-1">Click to upload image</h4>
                            <p className="text-sm text-gray-500">JPG, PNG up to 5MB</p>
                        </div>
                    </TabsContent>

                    {/* AI GENERATION TAB */}
                    <TabsContent value="ai" className="mt-0 space-y-4">
                        <div className="space-y-4">
                            <Label className="text-white">Describe your background</Label>
                            <div className="flex gap-2">
                                <Input
                                    value={aiPrompt}
                                    onChange={(e) => setAiPrompt(e.target.value)}
                                    placeholder="e.g. A futuristic neon city..."
                                    className="bg-[#130720] border-white/10 text-white placeholder:text-gray-500"
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter" && !isGeneratingAi) handleAiGenerate();
                                    }}
                                />
                                <Button
                                    onClick={handleAiGenerate}
                                    disabled={!aiPrompt || isGeneratingAi}
                                    className="bg-purple-600 hover:bg-purple-700 text-white"
                                >
                                    {isGeneratingAi ? <Wand2 className="w-4 h-4 animate-spin" /> : <Wand2 className="w-4 h-4" />}
                                </Button>
                            </div>
                        </div>

                        {/* AI Results Placeholder */}
                        <div className="h-[120px] w-full bg-[#130720] rounded-lg border border-white/10 flex items-center justify-center overflow-hidden relative">
                            {isGeneratingAi ? (
                                <span className="text-xs text-purple-400 animate-pulse flex items-center gap-2">
                                    <Wand2 className="w-3 h-3" /> Generating...
                                </span>
                            ) : generatedImage ? (
                                <img src={generatedImage} alt="Generated background" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-xs text-gray-600">AI generated background will appear here</span>
                            )}
                        </div>
                    </TabsContent>
                </div>
            </Tabs>
        </div>
    );
}
