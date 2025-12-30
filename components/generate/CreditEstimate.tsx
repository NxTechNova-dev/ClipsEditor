"use client";

/**
 * CreditEstimate Component
 * 
 * Shows estimated credit cost before generation.
 * Displays breakdown of costs per step.
 */

import { useMemo } from 'react';
import { Coins, Clock, Zap } from 'lucide-react';

interface CostBreakdown {
    step: string;
    credits: number;
}

interface CreditEstimateProps {
    type: 'UGC_AD' | 'VIDEO_AD' | 'FACELESS' | 'TALKING_HEAD' | 'CUSTOM';
    hasScript?: boolean;
    scriptSections?: number;
    hasMusic?: boolean;
    hasFaceId?: boolean;
}

export function CreditEstimate({
    type,
    hasScript = false,
    scriptSections = 4,
    hasMusic = false,
    hasFaceId = false
}: CreditEstimateProps) {
    const { totalCredits, breakdown, estimatedDuration } = useMemo(() => {
        const breakdown: CostBreakdown[] = [];

        // Script generation (if not provided)
        if (!hasScript) {
            breakdown.push({ step: 'AI Script Writing', credits: 1 });
        }

        // TTS Audio Generation
        breakdown.push({ step: 'Voice Generation (TTS)', credits: 2 });

        // Visual/Video generation based on type
        if (type === 'FACELESS') {
            const sceneCount = scriptSections || 5;
            breakdown.push({ step: `Scene Images (×${sceneCount})`, credits: sceneCount });
        } else if (type === 'UGC_AD' || type === 'VIDEO_AD' || type === 'TALKING_HEAD') {
            if (hasFaceId) {
                breakdown.push({ step: 'Talking Head Video', credits: 5 });
            } else {
                breakdown.push({ step: 'Stock Avatar Video', credits: 3 });
            }
        }

        // Background Music
        if (hasMusic) {
            breakdown.push({ step: 'Background Music', credits: 1 });
        }

        // Video Composition
        breakdown.push({ step: 'Final Video Render', credits: 1 });

        const totalCredits = breakdown.reduce((sum, b) => sum + b.credits, 0);
        const durationMin = Math.ceil(totalCredits * 0.5); // ~30s per credit

        return {
            totalCredits,
            breakdown,
            estimatedDuration: `${durationMin}-${durationMin + 2} min`
        };
    }, [type, hasScript, scriptSections, hasMusic, hasFaceId]);

    return (
        <div className="bg-[#1f1035]/60 border border-purple-500/30 rounded-xl p-4 space-y-3">
            {/* Header */}
            <div className="flex items-center justify-between">
                <h4 className="text-sm font-medium text-white flex items-center gap-2">
                    <Coins className="w-4 h-4 text-purple-400" />
                    Estimated Cost
                </h4>
                <span className="text-xl font-bold text-purple-400">
                    {totalCredits} credits
                </span>
            </div>

            {/* Duration */}
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Clock className="w-3 h-3" />
                ~{estimatedDuration} generation time
            </div>

            {/* Breakdown */}
            <div className="border-t border-white/10 pt-3 space-y-2">
                {breakdown.map((item, i) => (
                    <div key={i} className="flex justify-between text-xs">
                        <span className="text-gray-400">{item.step}</span>
                        <span className="text-gray-300">{item.credits} cr</span>
                    </div>
                ))}
            </div>

            {/* Note */}
            <p className="text-[10px] text-gray-500 pt-2 border-t border-white/5">
                <Zap className="w-3 h-3 inline mr-1 text-yellow-500" />
                Credits are deducted after successful generation
            </p>
        </div>
    );
}
