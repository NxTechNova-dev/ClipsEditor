
"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Card } from "@/components/ui/card";
import { Check } from "lucide-react";

export interface Template {
    id: string;
    name: string;
    preview: string; // URL or color
    style: any; // CSS/Config
}

const TEMPLATES: Template[] = [
    {
        id: "hormozi",
        name: "Bold Yellow",
        preview: "bg-yellow-400 text-black font-black",
        style: { color: "#FACC15", fontWeight: "900", textTransform: "uppercase" }
    },
    {
        id: "karaoke",
        name: "Karaoke",
        preview: "bg-purple-600 text-white font-bold",
        style: { color: "#ffffff", fontWeight: "700", highlight: "#A855F7" }
    },
    {
        id: "minimal",
        name: "Minimal White",
        preview: "bg-black text-white font-medium border border-white/20",
        style: { color: "#ffffff", fontWeight: "500" }
    },
    {
        id: "neon",
        name: "Neon Green",
        preview: "bg-black text-green-400 font-bold border border-green-500/50",
        style: { color: "#4ade80", fontWeight: "700", textShadow: "0 0 10px #4ade80" }
    }
];

interface TemplatesListProps {
    selectedId?: string;
    onSelect: (id: string) => void;
    className?: string;
}

export function TemplatesList({ selectedId, onSelect, className }: TemplatesListProps) {
    return (
        <div className={cn("w-full space-y-3", className)}>
            <div className="flex items-center justify-between">
                <label className="text-sm font-medium text-gray-200">Caption Style</label>
                <span className="text-xs text-gray-400">Select a template for your captions</span>
            </div>

            <ScrollArea className="w-full whitespace-nowrap rounded-md border border-white/10 bg-black/20 p-4">
                <div className="flex w-max space-x-4 p-1">
                    {TEMPLATES.map((template) => (
                        <button
                            key={template.id}
                            onClick={() => onSelect(template.id)}
                            className={cn(
                                "group relative flex flex-col items-center gap-2 rounded-lg p-2 transition-all hover:bg-white/5",
                                selectedId === template.id ? "ring-2 ring-purple-500 ring-offset-2 ring-offset-black" : "opacity-70 hover:opacity-100"
                            )}
                        >
                            <div
                                className={cn(
                                    "flex h-24 w-24 items-center justify-center rounded-md text-center text-sm shadow-sm transition-transform group-hover:scale-105",
                                    template.preview
                                )}
                            >
                                Captions
                            </div>
                            <span className="text-xs font-medium text-gray-300">{template.name}</span>
                            {selectedId === template.id && (
                                <div className="absolute -right-1 -top-1 rounded-full bg-purple-500 p-0.5 text-white shadow-lg">
                                    <Check className="h-3 w-3" />
                                </div>
                            )}
                        </button>
                    ))}
                </div>
            </ScrollArea>
        </div>
    );
}
