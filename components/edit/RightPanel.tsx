import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
    Scissors,
    Zap,
    Palette,
    RefreshCw,
    Type,
    Music,
    Volume2,
    Wand2
} from "lucide-react";

interface RightPanelProps {
    selectedType: 'video' | 'caption' | 'audio' | null;
}

export default function RightPanel({ selectedType = 'video' }: RightPanelProps) {
    if (!selectedType) {
        return (
            <div className="h-full flex items-center justify-center text-gray-500 text-sm">
                Select an item to edit properties
            </div>
        );
    }

    return (
        <div className="h-full bg-background border-l p-4 overflow-y-auto">
            {selectedType === 'video' && (
                <div className="space-y-6">
                    <div className="flex items-center gap-2 font-semibold text-lg border-b pb-2">
                        <Scissors className="w-5 h-5" /> Video Properties
                    </div>

                    {/* AI Enhance */}
                    <div className="space-y-2">
                        <Label>AI Enhancement</Label>
                        <Button className="w-full bg-purple-600 hover:bg-purple-700">
                            <Wand2 className="w-4 h-4 mr-2" /> Auto-Enhance
                        </Button>
                    </div>

                    {/* Speed */}
                    <div className="space-y-4">
                        <Label>Speed</Label>
                        <div className="flex items-center gap-2">
                            <Slider defaultValue={[1]} max={4} step={0.1} className="flex-1" />
                            <span className="text-sm font-mono">1.0x</span>
                        </div>
                    </div>

                    {/* Quick Tools */}
                    <div className="grid grid-cols-2 gap-2">
                        <Button variant="outline" size="sm"><Palette className="mr-2 w-4 h-4" /> Color</Button>
                        <Button variant="outline" size="sm"><Zap className="mr-2 w-4 h-4" /> Stabilize</Button>
                    </div>

                    <div className="pt-4 border-t">
                        <Button variant="ghost" className="w-full text-blue-400 hover:text-blue-300">
                            <RefreshCw className="mr-2 w-4 h-4" /> Replace Scene (Veo)
                        </Button>
                    </div>
                </div>
            )}

            {selectedType === 'caption' && (
                <div className="space-y-6">
                    <div className="flex items-center gap-2 font-semibold text-lg border-b pb-2">
                        <Type className="w-5 h-5" /> Caption Style
                    </div>

                    <div className="space-y-2">
                        <Label>Font</Label>
                        <select className="w-full bg-background border rounded px-3 py-2 text-sm">
                            <option>Inter</option>
                            <option>Roboto</option>
                            <option>The Bold Font</option>
                        </select>
                    </div>

                    <div className="space-y-2">
                        <Label>Animation</Label>
                        <div className="grid grid-cols-2 gap-2">
                            <Button variant="secondary" size="sm">Fade</Button>
                            <Button variant="outline" size="sm">Pop</Button>
                            <Button variant="outline" size="sm">Typewriter</Button>
                            <Button variant="outline" size="sm">Karaoke</Button>
                        </div>
                    </div>

                    <div className="space-y-2">
                        <Label>Color</Label>
                        <div className="flex gap-2">
                            {['#ffffff', '#ffff00', '#ff0000', '#00ff00'].map(c => (
                                <div key={c} className="w-8 h-8 rounded-full border cursor-pointer" style={{ backgroundColor: c }} />
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {selectedType === 'audio' && (
                <div className="space-y-6">
                    <div className="flex items-center gap-2 font-semibold text-lg border-b pb-2">
                        <Music className="w-5 h-5" /> Audio
                    </div>

                    <div className="space-y-4">
                        <Label className="flex items-center gap-2"><Volume2 className="w-4 h-4" /> Volume</Label>
                        <Slider defaultValue={[100]} max={200} step={1} />
                    </div>

                    <div className="space-y-2">
                        <Label>Effects</Label>
                        <Button className="w-full" variant="secondary">
                            <Wand2 className="w-4 h-4 mr-2" /> AI Noise Cleanup
                        </Button>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Fade In</Label>
                            <Slider defaultValue={[0]} max={5} step={0.1} />
                        </div>
                        <div className="space-y-2">
                            <Label>Fade Out</Label>
                            <Slider defaultValue={[0]} max={5} step={0.1} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
