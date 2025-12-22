'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Scissors, Plus } from 'lucide-react';

interface TrimSplitPanelProps {
    videoDuration: number;
    onTrim?: (start: number, end: number) => void;
    onSplit?: (time: number) => void;
}

export default function TrimSplitPanel({
    videoDuration = 0,
    onTrim,
    onSplit
}: TrimSplitPanelProps) {
    const [trimStart, setTrimStart] = useState(0);
    const [trimEnd, setTrimEnd] = useState(videoDuration);
    const [splitTime, setSplitTime] = useState(0);

    const handleTrim = () => {
        if (onTrim) {
            onTrim(trimStart, trimEnd);
        }
    };

    const handleSplit = () => {
        if (onSplit) {
            onSplit(splitTime);
        }
    };

    const formatTime = (seconds: number) => {
        const mins = Math.floor(seconds / 60);
        const secs = Math.floor(seconds % 60);
        return `${mins}:${secs.toString().padStart(2, '0')}`;
    };

    return (
        <div className="space-y-6 p-4">
            <div>
                <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                    <Scissors className="h-4 w-4" />
                    Trim & Split
                </h3>
                <p className="text-xs text-gray-400 mb-4">
                    Cut unwanted parts or split your video into segments
                </p>
            </div>

            {/* Trim Section */}
            <div className="space-y-3">
                <Label className="text-gray-200 text-sm font-medium">Trim Video</Label>

                <div className="space-y-2">
                    <div className="flex items-center gap-2">
                        <Label className="text-xs text-gray-400 w-12">Start</Label>
                        <Input
                            type="number"
                            value={trimStart}
                            onChange={(e) => setTrimStart(parseFloat(e.target.value) || 0)}
                            min={0}
                            max={videoDuration}
                            step={0.1}
                            className="bg-black/20 border-white/20 text-white text-sm"
                        />
                        <span className="text-xs text-gray-500">{formatTime(trimStart)}</span>
                    </div>

                    <div className="flex items-center gap-2">
                        <Label className="text-xs text-gray-400 w-12">End</Label>
                        <Input
                            type="number"
                            value={trimEnd}
                            onChange={(e) => setTrimEnd(parseFloat(e.target.value) || videoDuration)}
                            min={0}
                            max={videoDuration}
                            step={0.1}
                            className="bg-black/20 border-white/20 text-white text-sm"
                        />
                        <span className="text-xs text-gray-500">{formatTime(trimEnd)}</span>
                    </div>
                </div>

                <Button
                    onClick={handleTrim}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                    size="sm"
                >
                    Apply Trim
                </Button>
            </div>

            {/* Split Section */}
            <div className="space-y-3 pt-4 border-t border-white/10">
                <Label className="text-gray-200 text-sm font-medium">Split Video</Label>

                <div className="flex items-center gap-2">
                    <Label className="text-xs text-gray-400 w-12">Time</Label>
                    <Input
                        type="number"
                        value={splitTime}
                        onChange={(e) => setSplitTime(parseFloat(e.target.value) || 0)}
                        min={0}
                        max={videoDuration}
                        step={0.1}
                        className="bg-black/20 border-white/20 text-white text-sm"
                    />
                    <span className="text-xs text-gray-500">{formatTime(splitTime)}</span>
                </div>

                <Button
                    onClick={handleSplit}
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                    size="sm"
                >
                    <Plus className="h-3.5 w-3.5 mr-1" />
                    Split at Time
                </Button>
            </div>

            <div className="pt-4 border-t border-white/10">
                <p className="text-xs text-gray-500">
                    💡 Tip: Use the timeline below to visually select trim points
                </p>
            </div>
        </div>
    );
}
