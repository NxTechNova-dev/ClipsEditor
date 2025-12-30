"use client";

/**
 * Generation History Page
 * 
 * Shows all past generations with filtering by type and status.
 * Allows viewing, re-generating, and deleting past jobs.
 */

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
    History,
    Video,
    Megaphone,
    Smartphone,
    Wand2,
    User,
    CheckCircle2,
    XCircle,
    Clock,
    Loader2,
    Play,
    Trash2,
    RefreshCw,
    Filter,
    ChevronDown
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { getGenerationHistory, deleteGeneration, retryGeneration } from "@/app/actions/generation";
import { toast } from "@/hooks/use-toast";

const TYPE_CONFIG: Record<string, { icon: any; label: string; color: string }> = {
    UGC_AD: { icon: Smartphone, label: 'UGC Ad', color: 'text-orange-400 bg-orange-500/20' },
    VIDEO_AD: { icon: Megaphone, label: 'Video Ad', color: 'text-pink-400 bg-pink-500/20' },
    FACELESS: { icon: Wand2, label: 'Faceless', color: 'text-purple-400 bg-purple-500/20' },
    TALKING_HEAD: { icon: User, label: 'Talking Head', color: 'text-blue-400 bg-blue-500/20' },
    CUSTOM: { icon: Video, label: 'Custom', color: 'text-gray-400 bg-gray-500/20' }
};

const STATUS_CONFIG: Record<string, { icon: any; label: string; color: string }> = {
    DRAFT: { icon: Clock, label: 'Draft', color: 'text-gray-400' },
    QUEUED: { icon: Clock, label: 'Queued', color: 'text-yellow-400' },
    PROCESSING: { icon: Loader2, label: 'Processing', color: 'text-blue-400' },
    COMPLETED: { icon: CheckCircle2, label: 'Completed', color: 'text-green-400' },
    FAILED: { icon: XCircle, label: 'Failed', color: 'text-red-400' },
    CANCELLED: { icon: XCircle, label: 'Cancelled', color: 'text-gray-400' }
};

interface Generation {
    id: string;
    type: string;
    status: string;
    title: string;
    progress: number;
    currentStep: string | null;
    outputUrl: string | null;
    thumbnailUrl: string | null;
    creditsUsed: number;
    error: string | null;
    createdAt: string;
    completedAt: string | null;
}

export default function GenerationHistoryPage() {
    const router = useRouter();
    const [generations, setGenerations] = useState<Generation[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [statusFilter, setStatusFilter] = useState<string>('all');

    useEffect(() => {
        loadGenerations();
    }, []);

    const loadGenerations = async () => {
        setIsLoading(true);
        try {
            const data = await getGenerationHistory({ limit: 50 });
            // Map data to expected interface
            const mapped: Generation[] = data.map((item: any) => ({
                id: item.id,
                type: item.type,
                status: item.status,
                title: item.title,
                progress: item.progress || 0,
                currentStep: item.currentStep || null,
                outputUrl: item.outputUrl || null,
                thumbnailUrl: item.thumbnailUrl || null,
                creditsUsed: item.creditsUsed || 0,
                error: item.error || null,
                createdAt: item.createdAt?.toISOString?.() || String(item.createdAt),
                completedAt: item.completedAt?.toISOString?.() || item.completedAt || null
            }));
            setGenerations(mapped);
        } catch (e) {
            console.error('Failed to load history:', e);
            toast({ title: 'Error', description: 'Failed to load generation history', variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this generation?')) return;

        try {
            await deleteGeneration(id);
            setGenerations(prev => prev.filter(g => g.id !== id));
            toast({ title: 'Deleted', description: 'Generation removed' });
        } catch (e) {
            toast({ title: 'Error', description: 'Failed to delete', variant: 'destructive' });
        }
    };

    const handleRetry = async (id: string) => {
        try {
            await retryGeneration(id);
            toast({ title: 'Retrying', description: 'Generation requeued' });
            loadGenerations();
        } catch (e) {
            toast({ title: 'Error', description: 'Failed to retry', variant: 'destructive' });
        }
    };

    // Apply filters
    const filteredGenerations = generations.filter(g => {
        if (typeFilter !== 'all' && g.type !== typeFilter) return false;
        if (statusFilter !== 'all' && g.status !== statusFilter) return false;
        return true;
    });

    // Stats
    const completed = generations.filter(g => g.status === 'COMPLETED').length;
    const totalCredits = generations.reduce((sum, g) => sum + g.creditsUsed, 0);

    return (
        <div className="min-h-screen bg-[#0a0118] text-white p-6">
            {/* Header */}
            <div className="max-w-6xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-blue-500 rounded-xl flex items-center justify-center">
                            <History className="w-6 h-6 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold">Generation History</h1>
                            <p className="text-gray-400 text-sm">
                                {completed} completed • {totalCredits} credits used
                            </p>
                        </div>
                    </div>
                    <Button onClick={loadGenerations} variant="ghost" size="sm">
                        <RefreshCw className="w-4 h-4 mr-2" />
                        Refresh
                    </Button>
                </div>

                {/* Filters */}
                <div className="flex gap-4 mb-6">
                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                        <SelectTrigger className="w-[180px] bg-[#1a0a2e] border-white/10">
                            <Filter className="w-4 h-4 mr-2" />
                            <SelectValue placeholder="All Types" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1a0a2e] border-white/10">
                            <SelectItem value="all">All Types</SelectItem>
                            <SelectItem value="UGC_AD">UGC Ad</SelectItem>
                            <SelectItem value="VIDEO_AD">Video Ad</SelectItem>
                            <SelectItem value="FACELESS">Faceless</SelectItem>
                            <SelectItem value="TALKING_HEAD">Talking Head</SelectItem>
                        </SelectContent>
                    </Select>

                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                        <SelectTrigger className="w-[180px] bg-[#1a0a2e] border-white/10">
                            <Filter className="w-4 h-4 mr-2" />
                            <SelectValue placeholder="All Status" />
                        </SelectTrigger>
                        <SelectContent className="bg-[#1a0a2e] border-white/10">
                            <SelectItem value="all">All Status</SelectItem>
                            <SelectItem value="COMPLETED">Completed</SelectItem>
                            <SelectItem value="PROCESSING">Processing</SelectItem>
                            <SelectItem value="FAILED">Failed</SelectItem>
                            <SelectItem value="DRAFT">Draft</SelectItem>
                        </SelectContent>
                    </Select>
                </div>

                {/* Loading */}
                {isLoading && (
                    <div className="flex items-center justify-center py-20">
                        <Loader2 className="w-8 h-8 animate-spin text-purple-400" />
                    </div>
                )}

                {/* Empty State */}
                {!isLoading && filteredGenerations.length === 0 && (
                    <div className="text-center py-20">
                        <History className="w-16 h-16 mx-auto text-gray-600 mb-4" />
                        <h3 className="text-xl font-semibold mb-2">No generations found</h3>
                        <p className="text-gray-400 mb-6">Start creating videos to see them here</p>
                        <Button asChild>
                            <Link href="/dashboard/generate">Create New Video</Link>
                        </Button>
                    </div>
                )}

                {/* Generation List */}
                {!isLoading && filteredGenerations.length > 0 && (
                    <div className="space-y-4">
                        {filteredGenerations.map((gen) => {
                            const typeConfig = TYPE_CONFIG[gen.type] || TYPE_CONFIG.CUSTOM;
                            const statusConfig = STATUS_CONFIG[gen.status] || STATUS_CONFIG.DRAFT;
                            const TypeIcon = typeConfig.icon;
                            const StatusIcon = statusConfig.icon;

                            return (
                                <div
                                    key={gen.id}
                                    className="bg-[#1a0a2e]/60 border border-white/10 rounded-xl p-4 hover:border-purple-500/30 transition-all"
                                >
                                    <div className="flex items-center gap-4">
                                        {/* Thumbnail */}
                                        <div className="w-20 h-20 rounded-lg bg-[#0a0118] flex items-center justify-center overflow-hidden flex-shrink-0">
                                            {gen.thumbnailUrl ? (
                                                <img
                                                    src={gen.thumbnailUrl}
                                                    alt={gen.title}
                                                    className="w-full h-full object-cover"
                                                />
                                            ) : (
                                                <TypeIcon className={`w-8 h-8 ${typeConfig.color.split(' ')[0]}`} />
                                            )}
                                        </div>

                                        {/* Info */}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1">
                                                <span className={`text-xs px-2 py-0.5 rounded-full ${typeConfig.color}`}>
                                                    {typeConfig.label}
                                                </span>
                                                <span className={`text-xs flex items-center gap-1 ${statusConfig.color}`}>
                                                    <StatusIcon className={`w-3 h-3 ${gen.status === 'PROCESSING' ? 'animate-spin' : ''}`} />
                                                    {statusConfig.label}
                                                </span>
                                            </div>
                                            <h3 className="font-medium text-white truncate">{gen.title}</h3>
                                            <p className="text-xs text-gray-500">
                                                {new Date(gen.createdAt).toLocaleDateString()} at {new Date(gen.createdAt).toLocaleTimeString()}
                                                {gen.creditsUsed > 0 && ` • ${gen.creditsUsed} credits`}
                                            </p>
                                            {gen.status === 'PROCESSING' && gen.currentStep && (
                                                <p className="text-xs text-blue-400 mt-1">{gen.currentStep} ({gen.progress}%)</p>
                                            )}
                                            {gen.status === 'FAILED' && gen.error && (
                                                <p className="text-xs text-red-400 mt-1 truncate">{gen.error}</p>
                                            )}
                                        </div>

                                        {/* Actions */}
                                        <div className="flex items-center gap-2">
                                            {gen.status === 'COMPLETED' && gen.outputUrl && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-green-400 hover:text-green-300"
                                                    asChild
                                                >
                                                    <Link href={`/dashboard/edit?videoUrl=${encodeURIComponent(gen.outputUrl)}&videoName=${encodeURIComponent(gen.title)}`}>
                                                        <Play className="w-4 h-4 mr-1" />
                                                        View
                                                    </Link>
                                                </Button>
                                            )}
                                            {gen.status === 'FAILED' && (
                                                <Button
                                                    size="sm"
                                                    variant="ghost"
                                                    className="text-yellow-400 hover:text-yellow-300"
                                                    onClick={() => handleRetry(gen.id)}
                                                >
                                                    <RefreshCw className="w-4 h-4 mr-1" />
                                                    Retry
                                                </Button>
                                            )}
                                            <Button
                                                size="sm"
                                                variant="ghost"
                                                className="text-red-400 hover:text-red-300"
                                                onClick={() => handleDelete(gen.id)}
                                            >
                                                <Trash2 className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}
            </div>
        </div>
    );
}
