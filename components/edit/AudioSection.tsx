import React from 'react';
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Volume2, Music, Mic, Layers } from 'lucide-react';
import { Switch } from "@/components/ui/switch";

interface AudioSectionProps {
    videoVolume: number;
    setVideoVolume: (vol: number) => void;
    musicVolume: number;
    setMusicVolume: (vol: number) => void;
    onAddMusic: () => void;
}

const WhiteSlider = React.forwardRef<
    React.ElementRef<typeof SliderPrimitive.Root>,
    React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root>
>(({ className, ...props }, ref) => (
    <SliderPrimitive.Root
        ref={ref}
        className={cn(
            "relative flex w-full touch-none select-none items-center",
            className
        )}
        {...props}
    >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-white/10">
            <SliderPrimitive.Range className="absolute h-full bg-white" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full border-2 border-white bg-white ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" />
    </SliderPrimitive.Root>
))
WhiteSlider.displayName = SliderPrimitive.Root.displayName

export default function AudioSection({
    videoVolume,
    setVideoVolume,
    musicVolume,
    setMusicVolume,
    onAddMusic
}: AudioSectionProps) {
    return (
        <div className="px-4 py-3 rounded-lg border border-white/10 w-full space-y-6">
            <h3 className="text-xl font-bold mb-4">Audio Settings</h3>

            {/* Video Volume */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <Label className="text-gray-200 flex items-center gap-2">
                        <Volume2 className="w-4 h-4" /> Original Audio
                    </Label>
                    <span className="text-xs text-muted-foreground">{Math.round(videoVolume * 100)}%</span>
                </div>
                <WhiteSlider
                    value={[videoVolume]}
                    min={0}
                    max={1}
                    step={0.01}
                    onValueChange={(val) => setVideoVolume(val[0])}
                />
            </div>

            {/* Music Volume */}
            <div className="space-y-4">
                <div className="flex items-center justify-between">
                    <Label className="text-gray-200 flex items-center gap-2">
                        <Music className="w-4 h-4" /> Background Music
                    </Label>
                    <span className="text-xs text-muted-foreground">{Math.round(musicVolume * 100)}%</span>
                </div>
                <WhiteSlider
                    value={[musicVolume]}
                    min={0}
                    max={1}
                    step={0.01}
                    onValueChange={(val) => setMusicVolume(val[0])}
                />

                <Button
                    onClick={onAddMusic}
                    className="w-full gap-2 bg-white text-black hover:bg-gray-200 border-none"
                >
                    <Music className="w-4 h-4" /> Select Music Track
                </Button>
            </div>

            {/* Ducking / Upscaling */}
            <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <Label className="text-base text-gray-200 flex items-center gap-2">
                            <Mic className="w-4 h-4" /> Audio Ducking
                        </Label>
                        <p className="text-xs text-muted-foreground">
                            Automatically lower background music when speaking
                        </p>
                    </div>
                    <Switch />
                </div>

                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <Label className="text-base text-gray-200 flex items-center gap-2">
                            <Layers className="w-4 h-4" /> Video Upscaling (Fal.ai)
                        </Label>
                        <p className="text-xs text-muted-foreground">
                            Enhance video resolution using AI
                        </p>
                    </div>
                    {/* Placeholder for upscaling trigger */}
                    <Button size="sm" variant="outline" className="text-xs border-white/20">
                        Upscale
                    </Button>
                </div>
            </div>
        </div>
    );
}

