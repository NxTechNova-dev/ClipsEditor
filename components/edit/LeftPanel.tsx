'use client';

import { useState } from 'react';
import {
    Scissors,
    Layers,
    Volume2,
    Type,
    Crop,
    Ratio,
    Sparkles,
    SlidersHorizontal,
    ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface LeftPanelProps {
    selectedTool: string;
    onToolSelect: (tool: string) => void;
}

const TOOLS = [
    { id: 'trim', label: 'Trim / Split', icon: Scissors },
    { id: 'overlay', label: 'Overlay', icon: Layers },
    { id: 'audio', label: 'Audio', icon: Volume2 },
    { id: 'text', label: 'Text', icon: Type },
    { id: 'crop', label: 'Crop', icon: Crop },
    { id: 'aspect-ratio', label: 'Aspect Ratio', icon: Ratio },
    { id: 'effects', label: 'Effects', icon: Sparkles },
    { id: 'adjust', label: 'Adjust', icon: SlidersHorizontal },
];

export default function LeftPanel({ selectedTool, onToolSelect }: LeftPanelProps) {
    const [isExpanded, setIsExpanded] = useState(true);

    return (
        <div
            className={cn(
                "bg-[#0a0118] border-r border-white/10 transition-all duration-300 flex flex-col",
                isExpanded ? "w-64" : "w-16"
            )}
        >
            {/* Header */}
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
                {isExpanded && <h2 className="text-white font-semibold text-sm">Editor Tools</h2>}
                <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8 text-gray-400 hover:text-white hover:bg-white/10"
                    onClick={() => setIsExpanded(!isExpanded)}
                >
                    <ChevronRight className={cn(
                        "h-4 w-4 transition-transform",
                        isExpanded && "rotate-180"
                    )} />
                </Button>
            </div>

            {/* Tools List */}
            <div className="flex-1 overflow-y-auto py-2">
                {TOOLS.map((tool) => {
                    const Icon = tool.icon;
                    const isActive = selectedTool === tool.id;

                    return (
                        <button
                            key={tool.id}
                            onClick={() => onToolSelect(tool.id)}
                            className={cn(
                                "w-full flex items-center gap-3 px-4 py-3 transition-all",
                                "hover:bg-white/5",
                                isActive && "bg-purple-600/20 border-l-2 border-purple-500",
                                !isActive && "border-l-2 border-transparent"
                            )}
                        >
                            <Icon className={cn(
                                "h-5 w-5 flex-shrink-0",
                                isActive ? "text-purple-400" : "text-gray-400"
                            )} />
                            {isExpanded && (
                                <span className={cn(
                                    "text-sm font-medium truncate",
                                    isActive ? "text-white" : "text-gray-300"
                                )}>
                                    {tool.label}
                                </span>
                            )}
                        </button>
                    );
                })}
            </div>

            {/* Footer - Help/Settings */}
            <div className="p-2 border-t border-white/10">
                {isExpanded && (
                    <p className="text-xs text-gray-500 text-center px-2">
                        Select a tool to edit your video
                    </p>
                )}
            </div>
        </div>
    );
}
