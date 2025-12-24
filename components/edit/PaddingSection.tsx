"use client";

import { useState } from "react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Palette, Type, Bold, Italic, AlignCenter, ChevronDown } from "lucide-react";

interface TextOverlay {
    content: string;
    fontFamily: string;
    fontSize: number;
    fontColor: string;
    bold: boolean;
    italic: boolean;
}

interface PaddingConfig {
    topColor: string;
    bottomColor: string;
    topText: TextOverlay;
    bottomText: TextOverlay;
}

interface PaddingSectionProps {
    paddingConfig: PaddingConfig;
    onConfigChange: (config: PaddingConfig) => void;
}

const FONT_FAMILIES = [
    { label: "Inter", value: "Inter, sans-serif" },
    { label: "Roboto", value: "Roboto, sans-serif" },
    { label: "Montserrat", value: "Montserrat, sans-serif" },
    { label: "Playfair Display", value: "'Playfair Display', serif" },
    { label: "Bebas Neue", value: "'Bebas Neue', sans-serif" },
];

export default function PaddingSection({ paddingConfig, onConfigChange }: PaddingSectionProps) {
    const [selectedArea, setSelectedArea] = useState<"top" | "bottom" | null>(null);
    const [showFontDropdown, setShowFontDropdown] = useState(false);

    const updateTopColor = (color: string) => {
        onConfigChange({ ...paddingConfig, topColor: color });
    };

    const updateBottomColor = (color: string) => {
        onConfigChange({ ...paddingConfig, bottomColor: color });
    };

    const updateTopText = (updates: Partial<TextOverlay>) => {
        onConfigChange({
            ...paddingConfig,
            topText: { ...paddingConfig.topText, ...updates }
        });
    };

    const updateBottomText = (updates: Partial<TextOverlay>) => {
        onConfigChange({
            ...paddingConfig,
            bottomText: { ...paddingConfig.bottomText, ...updates }
        });
    };

    const currentText = selectedArea === "top" ? paddingConfig.topText : paddingConfig.bottomText;
    const updateCurrentText = selectedArea === "top" ? updateTopText : updateBottomText;

    return (
        <div className="p-4 space-y-6">
            <div>
                <h3 className="text-lg font-semibold text-white mb-1">Padding Editor</h3>
                <p className="text-xs text-gray-400">Click on a padding area below to edit it</p>
            </div>

            {/* Visual Preview Selection */}
            <div className="space-y-2">
                <Label className="text-xs text-gray-400">Select Area</Label>
                <div className="border border-white/10 rounded-lg overflow-hidden">
                    {/* Top Padding Area */}
                    <div
                        onClick={() => setSelectedArea("top")}
                        className={`p-4 cursor-pointer transition-all ${selectedArea === "top"
                                ? "ring-2 ring-purple-500 bg-purple-500/10"
                                : "hover:bg-white/5"
                            }`}
                        style={{ backgroundColor: selectedArea !== "top" ? paddingConfig.topColor : undefined }}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-300">Top Padding</span>
                            <input
                                type="color"
                                value={paddingConfig.topColor}
                                onChange={(e) => updateTopColor(e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer"
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                        {paddingConfig.topText.content && (
                            <p className="text-sm text-white mt-2 truncate">{paddingConfig.topText.content}</p>
                        )}
                    </div>

                    {/* Video Placeholder */}
                    <div className="aspect-video bg-black/50 flex items-center justify-center border-y border-white/10">
                        <span className="text-gray-500 text-xs">Video Preview Area</span>
                    </div>

                    {/* Bottom Padding Area */}
                    <div
                        onClick={() => setSelectedArea("bottom")}
                        className={`p-4 cursor-pointer transition-all ${selectedArea === "bottom"
                                ? "ring-2 ring-purple-500 bg-purple-500/10"
                                : "hover:bg-white/5"
                            }`}
                        style={{ backgroundColor: selectedArea !== "bottom" ? paddingConfig.bottomColor : undefined }}
                    >
                        <div className="flex items-center justify-between">
                            <span className="text-xs text-gray-300">Bottom Padding</span>
                            <input
                                type="color"
                                value={paddingConfig.bottomColor}
                                onChange={(e) => updateBottomColor(e.target.value)}
                                className="w-6 h-6 rounded cursor-pointer"
                                onClick={(e) => e.stopPropagation()}
                            />
                        </div>
                        {paddingConfig.bottomText.content && (
                            <p className="text-sm text-white mt-2 truncate">{paddingConfig.bottomText.content}</p>
                        )}
                    </div>
                </div>
            </div>

            {/* Text Editor Panel - Shows when an area is selected */}
            {selectedArea && (
                <div className="space-y-4 p-4 bg-[#1a0a2e] rounded-lg border border-white/10 animate-in fade-in">
                    <div className="flex items-center justify-between">
                        <Label className="text-sm text-white font-medium">
                            {selectedArea === "top" ? "Top" : "Bottom"} Text Overlay
                        </Label>
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setSelectedArea(null)}
                            className="text-gray-400 hover:text-white h-6 px-2"
                        >
                            ✕
                        </Button>
                    </div>

                    {/* Text Content */}
                    <div className="space-y-2">
                        <Label className="text-xs text-gray-400">Text Content</Label>
                        <textarea
                            value={currentText.content}
                            onChange={(e) => updateCurrentText({ content: e.target.value })}
                            placeholder="Enter text or use {{title}}, {{hook}}, {{highlights}}"
                            className="w-full px-3 py-2 text-sm rounded border border-white/20 bg-[#0a0412] text-white placeholder:text-gray-600 resize-none"
                            rows={2}
                        />
                        <div className="flex flex-wrap gap-1">
                            <span className="text-[10px] text-gray-500">Insert:</span>
                            {["title", "hook", "highlights"].map((v) => (
                                <button
                                    key={v}
                                    onClick={() => updateCurrentText({ content: currentText.content + `{{${v}}}` })}
                                    className="px-2 py-0.5 text-[10px] rounded bg-purple-600/20 text-purple-300 hover:bg-purple-600/40 transition-colors capitalize"
                                >
                                    {v}
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* Font Family */}
                    <div className="space-y-2 relative">
                        <Label className="text-xs text-gray-400">Font Family</Label>
                        <button
                            onClick={() => setShowFontDropdown(!showFontDropdown)}
                            className="w-full px-3 py-2 text-sm rounded border border-white/20 bg-[#0a0412] text-white flex items-center justify-between"
                        >
                            <span style={{ fontFamily: currentText.fontFamily }}>
                                {FONT_FAMILIES.find(f => f.value === currentText.fontFamily)?.label || "Inter"}
                            </span>
                            <ChevronDown size={16} />
                        </button>
                        {showFontDropdown && (
                            <div className="absolute z-10 w-full mt-1 bg-[#1a0a2e] border border-white/20 rounded-lg shadow-xl max-h-48 overflow-y-auto">
                                {FONT_FAMILIES.map((font) => (
                                    <button
                                        key={font.value}
                                        onClick={() => {
                                            updateCurrentText({ fontFamily: font.value });
                                            setShowFontDropdown(false);
                                        }}
                                        className="w-full px-3 py-2 text-sm text-left text-white hover:bg-white/10"
                                        style={{ fontFamily: font.value }}
                                    >
                                        {font.label}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Font Size */}
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <Label className="text-xs text-gray-400">Font Size</Label>
                            <span className="text-xs text-gray-500">{currentText.fontSize}px</span>
                        </div>
                        <input
                            type="range"
                            min={12}
                            max={72}
                            value={currentText.fontSize}
                            onChange={(e) => updateCurrentText({ fontSize: parseInt(e.target.value) })}
                            className="w-full accent-purple-500"
                        />
                    </div>

                    {/* Font Color */}
                    <div className="space-y-2">
                        <Label className="text-xs text-gray-400">Font Color</Label>
                        <div className="flex items-center gap-2">
                            <input
                                type="color"
                                value={currentText.fontColor}
                                onChange={(e) => updateCurrentText({ fontColor: e.target.value })}
                                className="w-8 h-8 rounded cursor-pointer"
                            />
                            <span className="text-xs text-gray-400">{currentText.fontColor}</span>
                        </div>
                    </div>

                    {/* Style Toggles */}
                    <div className="space-y-2">
                        <Label className="text-xs text-gray-400">Text Style</Label>
                        <div className="flex gap-2">
                            <Button
                                variant={currentText.bold ? "default" : "outline"}
                                size="sm"
                                onClick={() => updateCurrentText({ bold: !currentText.bold })}
                                className={currentText.bold ? "bg-purple-600" : "border-white/20 text-gray-400"}
                            >
                                <Bold size={16} />
                            </Button>
                            <Button
                                variant={currentText.italic ? "default" : "outline"}
                                size="sm"
                                onClick={() => updateCurrentText({ italic: !currentText.italic })}
                                className={currentText.italic ? "bg-purple-600" : "border-white/20 text-gray-400"}
                            >
                                <Italic size={16} />
                            </Button>
                        </div>
                    </div>
                </div>
            )}

            {/* Quick Tips */}
            <div className="text-xs text-gray-500 italic">
                💡 Click on top or bottom area to edit. Changes are reflected in the preview.
            </div>
        </div>
    );
}
