'use client';

import { useState } from 'react';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Button } from '@/components/ui/button';
import { SlidersHorizontal, RotateCcw } from 'lucide-react';

interface AdjustPanelProps {
    onAdjust?: (adjustments: VideoAdjustments) => void;
}

export interface VideoAdjustments {
    brightness: number;
    contrast: number;
    saturation: number;
    hue: number;
    exposure: number;
}

export default function AdjustPanel({ onAdjust }: AdjustPanelProps) {
    const [adjustments, setAdjustments] = useState<VideoAdjustments>({
        brightness: 100,
        contrast: 100,
        saturation: 100,
        hue: 0,
        exposure: 0,
    });

    const handleChange = (key: keyof VideoAdjustments, value: number) => {
        const updated = { ...adjustments, [key]: value };
        setAdjustments(updated);
        if (onAdjust) {
            onAdjust(updated);
        }
    };

    const resetAll = () => {
        const defaults = {
            brightness: 100,
            contrast: 100,
            saturation: 100,
            hue: 0,
            exposure: 0,
        };
        setAdjustments(defaults);
        if (onAdjust) {
            onAdjust(defaults);
        }
    };

    return (
        <div className="space-y-6 p-4">
            <div>
                <h3 className="text-white font-semibold mb-2 flex items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4" />
                    Adjust Colors
                </h3>
                <p className="text-xs text-gray-400 mb-4">
                    Fine-tune your video's appearance
                </p>
            </div>

            {/* Brightness */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Brightness</Label>
                    <span className="text-xs text-gray-400">{adjustments.brightness}%</span>
                </div>
                <Slider
                    value={[adjustments.brightness]}
                    onValueChange={(value) => handleChange('brightness', value[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Contrast */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Contrast</Label>
                    <span className="text-xs text-gray-400">{adjustments.contrast}%</span>
                </div>
                <Slider
                    value={[adjustments.contrast]}
                    onValueChange={(value) => handleChange('contrast', value[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Saturation */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Saturation</Label>
                    <span className="text-xs text-gray-400">{adjustments.saturation}%</span>
                </div>
                <Slider
                    value={[adjustments.saturation]}
                    onValueChange={(value) => handleChange('saturation', value[0])}
                    min={0}
                    max={200}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Hue */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Hue</Label>
                    <span className="text-xs text-gray-400">{adjustments.hue}°</span>
                </div>
                <Slider
                    value={[adjustments.hue]}
                    onValueChange={(value) => handleChange('hue', value[0])}
                    min={-180}
                    max={180}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Exposure */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Exposure</Label>
                    <span className="text-xs text-gray-400">{adjustments.exposure > 0 ? '+' : ''}{adjustments.exposure}</span>
                </div>
                <Slider
                    value={[adjustments.exposure]}
                    onValueChange={(value) => handleChange('exposure', value[0])}
                    min={-100}
                    max={100}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Reset Button */}
            <Button
                onClick={resetAll}
                variant="outline"
                className="w-full bg-transparent border-white/20 text-gray-300 hover:bg-white/5"
                size="sm"
            >
                <RotateCcw className="h-3.5 w-3.5 mr-2" />
                Reset All
            </Button>

            <div className="pt-2 border-t border-white/10">
                <p className="text-xs text-gray-500">
                    💡 Changes apply in real-time to the preview
                </p>
            </div>
        </div>
    );
}
