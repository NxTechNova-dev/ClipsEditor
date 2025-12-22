'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Type, Plus } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

interface TextOverlay {
    id: string;
    text: string;
    position: 'top' | 'center' | 'bottom';
    fontSize: number;
    color: string;
}

interface TextOverlayPanelProps {
    onAddText?: (overlay: TextOverlay) => void;
}

export default function TextOverlayPanel({ onAddText }: TextOverlayPanelProps) {
    const [text, setText] = useState('');
    const [position, setPosition] = useState<'top' | 'center' | 'bottom'>('center');
    const [fontSize, setFontSize] = useState(32);
    const [color, setColor] = useState('#FFFFFF');

    const handleAdd = () => {
        if (!text.trim()) return;

        const overlay: TextOverlay = {
            id: Date.now().toString(),
            text,
            position,
            fontSize,
            color,
        };

        if (onAddText) {
            onAddText(overlay);
        }

        // Reset form
        setText('');
    };

    return (
        <div className="space-y-6 p-4">
            <div>
                <h3 className="text-white font-semibold mb-2 flex items-center gap-2">
                    <Type className="h-4 w-4" />
                    Add Text
                </h3>
                <p className="text-xs text-gray-400 mb-4">
                    Overlay custom text on your video
                </p>
            </div>

            {/* Text Input */}
            <div className="space-y-2">
                <Label className="text-gray-200 text-sm">Text Content</Label>
                <Textarea
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Enter your text..."
                    className="bg-black/20 border-white/20 text-white resize-none"
                    rows={3}
                />
            </div>

            {/* Position */}
            <div className="space-y-2">
                <Label className="text-gray-200 text-sm">Position</Label>
                <Select value={position} onValueChange={(v: any) => setPosition(v)}>
                    <SelectTrigger className="bg-black/20 border-white/20 text-white">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-[#1a1a1a] border-white/10">
                        <SelectItem value="top" className="text-white hover:bg-white/5">Top</SelectItem>
                        <SelectItem value="center" className="text-white hover:bg-white/5">Center</SelectItem>
                        <SelectItem value="bottom" className="text-white hover:bg-white/5">Bottom</SelectItem>
                    </SelectContent>
                </Select>
            </div>

            {/* Font Size */}
            <div className="space-y-2">
                <div className="flex justify-between items-center">
                    <Label className="text-gray-200 text-sm">Font Size</Label>
                    <span className="text-xs text-gray-400">{fontSize}px</span>
                </div>
                <Input
                    type="range"
                    value={fontSize}
                    onChange={(e) => setFontSize(parseInt(e.target.value))}
                    min={12}
                    max={72}
                    step={1}
                    className="w-full"
                />
            </div>

            {/* Color */}
            <div className="space-y-2">
                <Label className="text-gray-200 text-sm">Text Color</Label>
                <div className="flex items-center gap-2">
                    <Input
                        type="color"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="w-12 h-10 p-1 bg-black/20 border-white/20"
                    />
                    <Input
                        type="text"
                        value={color}
                        onChange={(e) => setColor(e.target.value)}
                        className="flex-1 bg-black/20 border-white/20 text-white text-sm"
                        placeholder="#FFFFFF"
                    />
                </div>
            </div>

            {/* Add Button */}
            <Button
                onClick={handleAdd}
                disabled={!text.trim()}
                className="w-full bg-purple-600 hover:bg-purple-700 text-white disabled:opacity-50"
                size="sm"
            >
                <Plus className="h-3.5 w-3.5 mr-1" />
                Add Text Overlay
            </Button>

            <div className="pt-2 border-t border-white/10">
                <p className="text-xs text-gray-500">
                    💡 Added text will appear on the video preview
                </p>
            </div>
        </div>
    );
}
