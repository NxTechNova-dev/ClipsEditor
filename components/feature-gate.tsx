'use client';

import { useState, useEffect, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Lock, Crown, HelpCircle } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import Link from 'next/link';

interface FeatureGateProps {
    featureKey: string;
    children: ReactNode;
    fallback?: ReactNode;
    showUpgradePrompt?: boolean;
    tooltip?: string;
    creditsRequired?: number;
}

interface UserFeatureAccess {
    enabled: boolean;
    quota?: number;
    used?: number;
    creditCost?: number;
}

export function FeatureGate({
    featureKey,
    children,
    fallback,
    showUpgradePrompt = true,
    tooltip,
    creditsRequired = 0
}: FeatureGateProps) {
    const [access, setAccess] = useState<UserFeatureAccess | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        checkFeatureAccess();
    }, [featureKey]);

    const checkFeatureAccess = async () => {
        try {
            const res = await fetch('/api/features/user');
            if (!res.ok) {
                setAccess({ enabled: true }); // Default to enabled on error
                return;
            }

            const data = await res.json();
            const feature = data.features?.find((f: any) => f.key === featureKey);

            if (feature) {
                setAccess({
                    enabled: feature.enabled,
                    quota: feature.quota,
                    used: feature.used,
                    creditCost: feature.creditCost
                });
            } else {
                // Feature not in list means not configured for plan - default disabled
                setAccess({ enabled: false });
            }
        } catch (error) {
            console.error('Error checking feature access:', error);
            setAccess({ enabled: true }); // Fail open
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return <div className="animate-pulse bg-white/5 rounded-lg h-20" />;
    }

    // Feature is enabled - show content
    if (access?.enabled) {
        return <>{children}</>;
    }

    // Feature is disabled - show fallback or upgrade prompt
    if (fallback) {
        return <>{fallback}</>;
    }

    if (!showUpgradePrompt) {
        return null;
    }

    // Default upgrade prompt
    return (
        <UpgradePrompt
            featureKey={featureKey}
            tooltip={tooltip}
            creditsRequired={creditsRequired}
        />
    );
}

// Upgrade Prompt Component
interface UpgradePromptProps {
    featureKey: string;
    tooltip?: string;
    creditsRequired?: number;
    variant?: 'inline' | 'card';
}

export function UpgradePrompt({
    featureKey,
    tooltip,
    creditsRequired = 0,
    variant = 'inline'
}: UpgradePromptProps) {
    if (variant === 'card') {
        return (
            <div className="border border-purple-500/30 bg-purple-500/10 rounded-lg p-4 text-center">
                <Crown className="h-8 w-8 mx-auto text-purple-400 mb-2" />
                <h4 className="text-white font-medium mb-1">Upgrade Required</h4>
                <p className="text-gray-400 text-sm mb-3">
                    This feature is available on higher plans.
                    {tooltip && <span className="block mt-1 text-gray-500">{tooltip}</span>}
                </p>
                <Link href="/dashboard/billing">
                    <Button size="sm" className="bg-purple-600 hover:bg-purple-700">
                        Upgrade Plan
                    </Button>
                </Link>
            </div>
        );
    }

    return (
        <div className="flex items-center justify-between p-3 bg-yellow-500/10 border border-yellow-500/30 rounded-lg">
            <div className="flex items-center gap-2">
                <Lock className="h-4 w-4 text-yellow-500" />
                <span className="text-sm text-gray-300">Upgrade to unlock this feature</span>
                {tooltip && (
                    <TooltipProvider>
                        <Tooltip>
                            <TooltipTrigger>
                                <HelpCircle className="h-3 w-3 text-gray-500" />
                            </TooltipTrigger>
                            <TooltipContent>
                                <p className="max-w-xs">{tooltip}</p>
                            </TooltipContent>
                        </Tooltip>
                    </TooltipProvider>
                )}
            </div>
            <Link href="/dashboard/billing">
                <Button size="sm" variant="outline" className="border-yellow-500/50 text-yellow-500 hover:bg-yellow-500/10">
                    Upgrade
                </Button>
            </Link>
        </div>
    );
}

// Quota Exceeded Prompt
interface QuotaExceededProps {
    featureKey: string;
    used: number;
    limit: number;
    onBuyCredits?: () => void;
}

export function QuotaExceededPrompt({ featureKey, used, limit, onBuyCredits }: QuotaExceededProps) {
    return (
        <div className="border border-red-500/30 bg-red-500/10 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
                <Lock className="h-5 w-5 text-red-400" />
                <h4 className="text-white font-medium">Quota Exceeded</h4>
            </div>
            <p className="text-gray-400 text-sm mb-3">
                You've used {used} of {limit} allowed for this feature.
            </p>
            <div className="flex gap-2">
                <Link href="/dashboard/billing">
                    <Button size="sm" className="bg-purple-600 hover:bg-purple-700">
                        Upgrade Plan
                    </Button>
                </Link>
                {onBuyCredits && (
                    <Button size="sm" variant="outline" onClick={onBuyCredits}>
                        Buy Credits
                    </Button>
                )}
            </div>
        </div>
    );
}

// Feature Tooltip helper
interface FeatureTooltipProps {
    text: string;
    imageUrl?: string;
    children?: ReactNode;
}

export function FeatureTooltip({ text, imageUrl, children }: FeatureTooltipProps) {
    return (
        <TooltipProvider>
            <Tooltip delayDuration={300}>
                <TooltipTrigger className="cursor-help" onClick={(e) => e.preventDefault()}>
                    {children || <HelpCircle className="h-4 w-4 text-gray-500 hover:text-gray-400" />}
                </TooltipTrigger>
                <TooltipContent className="bg-gray-900 border-gray-800 p-0 overflow-hidden shadow-xl" sideOffset={5}>
                    {imageUrl && (
                        <div className="w-64 h-36 relative bg-black/50 overflow-hidden border-b border-white/10">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                                src={imageUrl}
                                alt={text}
                                className="w-full h-full object-cover"
                            />
                        </div>
                    )}
                    <div className="p-3">
                        <p className="max-w-xs text-sm text-gray-200">{text}</p>
                    </div>
                </TooltipContent>
            </Tooltip>
        </TooltipProvider>
    );
}

// Talk to Sales component for enterprise features
export function TalkToSales() {
    return (
        <div className="border border-purple-500/20 bg-gradient-to-br from-purple-500/10 to-blue-500/10 rounded-lg p-6 text-center">
            <Crown className="h-10 w-10 mx-auto text-purple-400 mb-3" />
            <h3 className="text-lg font-semibold text-white mb-2">Enterprise Feature</h3>
            <p className="text-gray-400 text-sm mb-4 max-w-sm mx-auto">
                This premium feature is available for enterprise customers with dedicated support and custom limits.
            </p>
            <Link href="/contact-sales">
                <Button className="bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700">
                    Talk to Sales
                </Button>
            </Link>
        </div>
    );
}
