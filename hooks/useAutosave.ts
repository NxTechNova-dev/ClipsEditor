"use client";

/**
 * useAutosave Hook
 * 
 * Provides automatic draft saving with debounce for generation wizards.
 * Saves to the new GeneratedVideo model via server actions.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { saveDraft, getGeneration, getDrafts } from '@/app/actions/generation';
import { GenerationType } from '@prisma/client';

interface ProductInfo {
    name: string;
    description?: string;
    benefits?: string[];
}

interface AutosaveConfig {
    type: GenerationType;
    title?: string;
    productInfo?: ProductInfo;
    script?: any;
    faceId?: string;
    voiceId?: string;
    personaId?: string;
    templateCode?: string;
    adType?: string;
    visualStyle?: string;
    voiceStyle?: string;
    musicStyle?: string;
    aspectRatio?: '9:16' | '16:9' | '1:1';
}

interface UseAutosaveOptions {
    /** Generation type (UGC_AD, VIDEO_AD, etc) */
    type: GenerationType;
    /** Debounce delay in ms (default: 2000) */
    debounceMs?: number;
    /** Existing draft ID to continue editing */
    draftId?: string;
    /** Callback when save occurs */
    onSave?: (draftId: string) => void;
    /** Callback when error occurs */
    onError?: (error: Error) => void;
}

interface UseAutosaveReturn {
    /** Current draft ID (null if not yet saved) */
    draftId: string | null;
    /** Whether currently saving */
    isSaving: boolean;
    /** Last saved timestamp */
    lastSaved: Date | null;
    /** Update config (triggers debounced save) */
    updateConfig: (config: Partial<AutosaveConfig>) => void;
    /** Force immediate save */
    saveNow: () => Promise<void>;
    /** Current config state */
    config: AutosaveConfig;
    /** Load an existing draft */
    loadDraft: (id: string) => Promise<void>;
}

export function useAutosave(options: UseAutosaveOptions): UseAutosaveReturn {
    const { type, debounceMs = 2000, draftId: initialDraftId, onSave, onError } = options;

    const [draftId, setDraftId] = useState<string | null>(initialDraftId || null);
    const [isSaving, setIsSaving] = useState(false);
    const [lastSaved, setLastSaved] = useState<Date | null>(null);
    const [config, setConfig] = useState<AutosaveConfig>({ type });

    const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);
    const pendingSaveRef = useRef<AutosaveConfig | null>(null);

    // Save function
    const performSave = useCallback(async (configToSave: AutosaveConfig) => {
        setIsSaving(true);
        try {
            const result = await saveDraft(
                {
                    type: configToSave.type,
                    title: configToSave.title,
                    productInfo: configToSave.productInfo,
                    script: configToSave.script,
                    faceId: configToSave.faceId,
                    voiceId: configToSave.voiceId,
                    personaId: configToSave.personaId,
                    templateCode: configToSave.templateCode,
                    adType: configToSave.adType,
                    visualStyle: configToSave.visualStyle,
                    voiceStyle: configToSave.voiceStyle,
                    musicStyle: configToSave.musicStyle,
                    aspectRatio: configToSave.aspectRatio,
                },
                draftId || undefined
            );

            setDraftId(result.id);
            setLastSaved(result.updatedAt);
            onSave?.(result.id);
        } catch (error) {
            console.error('[Autosave] Save failed:', error);
            onError?.(error as Error);
        } finally {
            setIsSaving(false);
        }
    }, [draftId, onSave, onError]);

    // Debounced save
    const debouncedSave = useCallback((newConfig: AutosaveConfig) => {
        pendingSaveRef.current = newConfig;

        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }

        debounceTimerRef.current = setTimeout(() => {
            if (pendingSaveRef.current) {
                performSave(pendingSaveRef.current);
                pendingSaveRef.current = null;
            }
        }, debounceMs);
    }, [performSave, debounceMs]);

    // Update config and trigger debounced save
    const updateConfig = useCallback((updates: Partial<AutosaveConfig>) => {
        setConfig(prev => {
            const newConfig = { ...prev, ...updates };
            debouncedSave(newConfig);
            return newConfig;
        });
    }, [debouncedSave]);

    // Force immediate save
    const saveNow = useCallback(async () => {
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }
        await performSave(config);
    }, [performSave, config]);

    // Load existing draft
    const loadDraft = useCallback(async (id: string) => {
        try {
            const draft = await getGeneration(id);
            if (draft) {
                setDraftId(draft.id);
                setConfig({
                    type: draft.type,
                    title: draft.title,
                    productInfo: draft.productInfo as any,
                    script: draft.script as any,
                    faceId: draft.faceId || undefined,
                    voiceId: draft.voiceId || undefined,
                    personaId: draft.personaId || undefined,
                    templateCode: draft.templateCode || undefined,
                    visualStyle: draft.visualStyle || undefined,
                    voiceStyle: draft.voiceStyle || undefined,
                    musicStyle: draft.musicStyle || undefined,
                    aspectRatio: (draft.aspectRatio as any) || '9:16',
                });
                setLastSaved(draft.updatedAt);
            }
        } catch (error) {
            console.error('[Autosave] Load draft failed:', error);
            onError?.(error as Error);
        }
    }, [onError]);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
            }
        };
    }, []);

    // Load initial draft if provided
    useEffect(() => {
        if (initialDraftId) {
            loadDraft(initialDraftId);
        }
    }, [initialDraftId, loadDraft]);

    return {
        draftId,
        isSaving,
        lastSaved,
        updateConfig,
        saveNow,
        config,
        loadDraft,
    };
}

/**
 * Hook to list available drafts
 */
export function useDrafts(type?: GenerationType) {
    const [drafts, setDrafts] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        const load = async () => {
            setIsLoading(true);
            try {
                const data = await getDrafts(type);
                setDrafts(data);
            } catch (error) {
                console.error('[useDrafts] Failed to load:', error);
            } finally {
                setIsLoading(false);
            }
        };
        load();
    }, [type]);

    const refresh = useCallback(async () => {
        const data = await getDrafts(type);
        setDrafts(data);
    }, [type]);

    return { drafts, isLoading, refresh };
}
