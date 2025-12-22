import * as React from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Minus, Plus } from "lucide-react"

interface CounterInputProps {
    value: number;
    onChange: (val: number) => void;
    min?: number;
    max?: number;
    step?: number;
    disabled?: boolean;
    suffix?: string;
    className?: string;
}

export function CounterInput({
    value,
    onChange,
    min = 0,
    max,
    step = 1,
    disabled,
    suffix,
    className
}: CounterInputProps) {

    const handleDecrement = (e: React.MouseEvent) => {
        e.preventDefault(); // Prevent form submission
        if (disabled) return;
        const newValue = value - step;
        if (min !== undefined && newValue < min) return;
        onChange(newValue);
    };

    const handleIncrement = (e: React.MouseEvent) => {
        e.preventDefault();
        if (disabled) return;
        const newValue = value + step;
        if (max !== undefined && newValue > max) return;
        onChange(newValue);
    };

    return (
        <div className={`flex items-center gap-2 ${className}`}>
            <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 border-white/20 bg-[#130720] hover:bg-white/10 hover:text-white text-gray-400"
                onClick={handleDecrement}
                disabled={disabled || (min !== undefined && value <= min)}
                type="button"
            >
                <Minus className="h-4 w-4" />
            </Button>
            <div className="relative flex-1">
                <Input
                    value={`${value}${suffix ? ' ' + suffix : ''}`}
                    readOnly
                    className="h-10 text-center bg-[#1f1035] border-white/20 text-white focus-visible:ring-0 cursor-default"
                />
            </div>
            <Button
                variant="outline"
                size="icon"
                className="h-10 w-10 border-white/20 bg-[#130720] hover:bg-white/10 hover:text-white text-gray-400"
                onClick={handleIncrement}
                disabled={disabled || (max !== undefined && value >= max)}
                type="button"
            >
                <Plus className="h-4 w-4" />
            </Button>
        </div>
    );
}
