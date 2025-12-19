import React from 'react';
import * as SliderPrimitive from "@radix-ui/react-slider";
import { cn } from "@/lib/utils";
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Volume2, Music, Mic, Layers, Trash2, Scissors, Clock } from 'lucide-react';
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";

interface AudioSectionProps {
    videoVolume: number;
    setVideoVolume: (vol: number) => void;
    musicVolume: number;
    setMusicVolume: (vol: number) => void;
    onAddMusic: () => void;
    musicTrack?: { url: string; title: string } | null;
    onRemoveMusic: () => void;
    musicTrim: [number, number]; // [start, end] in percentages (0-1) or seconds
    setMusicTrim: (range: [number, number]) => void;
    musicOffset: number; // Seconds to delay start
    setMusicOffset: (offset: number) => void;
    videoDuration: number;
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
        {props.defaultValue && props.defaultValue.length > 1 && (
            <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full border-2 border-white bg-white ring-offset-background transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" />
        )}
    </SliderPrimitive.Root>
))
WhiteSlider.displayName = SliderPrimitive.Root.displayName

export default function AudioSection({
    videoVolume,
    setVideoVolume,
    musicVolume,
    setMusicVolume,
    onAddMusic,
    musicTrack,
    onRemoveMusic,
    musicTrim,
    setMusicTrim,
    musicOffset,
    setMusicOffset,
    videoDuration
}: AudioSectionProps) {
    return (
        <div className="px-4 py-3 rounded-lg border border-white/10 w-full space-y-6">
            <div className="flex items-center justify-between">
                <h3 className="text-xl font-bold">Audio Settings</h3>
            </div>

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

            {/* Music Section */}
            <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                    <Label className="text-gray-200 flex items-center gap-2">
                        <Music className="w-4 h-4" /> Background Music
                    </Label>
                    {musicTrack && (
                        <Button variant="ghost" size="icon" className="h-6 w-6 text-red-400 hover:text-red-300 hover:bg-red-500/20" onClick={onRemoveMusic}>
                            <Trash2 className="w-3 h-3" />
                        </Button>
                    )}
                </div>

                {musicTrack ? (
                    <div className="space-y-4 bg-white/5 p-3 rounded-lg border border-white/10">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="h-8 w-8 bg-purple-500/20 rounded flex items-center justify-center border border-purple-500/30">
                                <Music className="h-4 w-4 text-purple-400" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-white truncate" title={musicTrack.title}>{musicTrack.title}</p>
                                <p className="text-xs text-muted-foreground">Custom Track</p>
                            </div>
                        </div>

                        {/* Volume */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-gray-400">
                                <span>Volume</span>
                                <span>{Math.round(musicVolume * 100)}%</span>
                            </div>
                            <WhiteSlider
                                value={[musicVolume]}
                                min={0}
                                max={1}
                                step={0.01}
                                onValueChange={(val) => setMusicVolume(val[0])}
                            />
                        </div>

                        {/* Trim */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-gray-400">
                                <span className="flex items-center gap-1"><Scissors className="w-3 h-3" /> Trim Track</span>
                                <span>{Math.round(musicTrim[0])}% - {Math.round(musicTrim[1])}%</span>
                            </div>
                            <WhiteSlider
                                value={[musicTrim[0], musicTrim[1]]}
                                min={0}
                                max={100}
                                step={1}
                                minStepsBetweenThumbs={10}
                                onValueChange={(val) => setMusicTrim([val[0], val[1]])}
                            />
                        </div>

                        {/* Offset */}
                        <div className="space-y-2">
                            <div className="flex justify-between text-xs text-gray-400">
                                <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> Start Time</span>
                                <span>{musicOffset.toFixed(1)}s</span>
                            </div>
                            <WhiteSlider
                                value={[musicOffset]}
                                min={0}
                                max={videoDuration || 60} // Limit offset to video duration
                                step={0.5}
                                onValueChange={(val) => setMusicOffset(val[0])}
                            />
                        </div>
                    </div>
                ) : (
                    <Button
                        onClick={onAddMusic}
                        className="w-full gap-2 bg-white text-black hover:bg-gray-200 border-none"
                    >
                        <Music className="w-4 h-4" /> Select Music Track
                    </Button>
                )}
            </div>

            {/* Ducking / Upscaling */}
            <div className="space-y-4 pt-4 border-t border-white/10">
                <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                        <Label className="text-base text-gray-200 flex items-center gap-2">
                            <Mic className="w-4 h-4" /> Audio Ducking
                        </Label>
                        <p className="text-xs text-muted-foreground">
                            Lower music when speaking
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
                            Enhance resolution using AI
                        </p>
                    </div>
                    <Button size="sm" variant="outline" className="text-xs border-white/20">
                        Upscale
                    </Button>
                </div>
            </div>
        </div>
    );
}

