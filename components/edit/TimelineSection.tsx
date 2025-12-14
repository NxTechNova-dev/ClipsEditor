import React from 'react';
import { Button } from '@/components/ui/button';
import {
    Layers,
    Music,
    Scissors,
    Crop,
    MonitorSmartphone,
    Type,
    Wand2,
    Sliders
} from 'lucide-react';

export default function TimelineSection() {
    return (
        <div className="grid grid-cols-2 gap-2 p-2">
            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Scissors className="w-6 h-6" />
                <span>Trim / Split</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Layers className="w-6 h-6" />
                <span>Overlay</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Music className="w-6 h-6" />
                <span>Audio</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Type className="w-6 h-6" />
                <span>Text</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Crop className="w-6 h-6" />
                <span>Crop</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <MonitorSmartphone className="w-6 h-6" />
                <span>Aspect Ratio</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Wand2 className="w-6 h-6" />
                <span>Effects</span>
            </Button>

            <Button className="h-20 flex flex-col gap-2 bg-transparent text-white border border-white/10 hover:bg-white/10 shadow-none">
                <Sliders className="w-6 h-6" />
                <span>Adjust</span>
            </Button>
        </div>
    );
}
