'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { RefreshCcw, Save, Cpu, Zap, HelpCircle } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface Feature {
    id: string;
    key: string;
    name: string;
    description: string | null;
    category: string | null;
    isExperimental: boolean;
    baseCreditCost: number;
    creditMultiplier: number;
    isGpuIntensive: boolean;
    tooltip: string | null;
}

export default function FeaturesPage() {
    const [features, setFeatures] = useState<Feature[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isSaving, setIsSaving] = useState(false);
    const [isSyncing, setIsSyncing] = useState(false);
    const [editedFeatures, setEditedFeatures] = useState<Record<string, Partial<Feature>>>({});

    useEffect(() => {
        fetchFeatures();
    }, []);

    const fetchFeatures = async () => {
        try {
            setIsLoading(true);
            const response = await fetch('/api/admin/features');
            if (response.ok) {
                const data = await response.json();
                setFeatures(data.features || []);
                setEditedFeatures({});
            }
        } catch (error) {
            console.error('Error fetching features:', error);
            toast({ variant: "destructive", title: "Error", description: "Failed to load features" });
        } finally {
            setIsLoading(false);
        }
    };

    const syncFeatures = async () => {
        try {
            setIsSyncing(true);
            const response = await fetch('/api/admin/features/sync', { method: 'POST' });
            if (response.ok) {
                toast({ title: "Success", description: "Features synced from registry" });
                fetchFeatures();
            } else {
                toast({ variant: "destructive", title: "Error", description: "Failed to sync features" });
            }
        } catch (error) {
            toast({ variant: "destructive", title: "Error", description: "Network error" });
        } finally {
            setIsSyncing(false);
        }
    };

    const handleFieldChange = (featureId: string, field: keyof Feature, value: any) => {
        setEditedFeatures(prev => ({
            ...prev,
            [featureId]: {
                ...prev[featureId],
                id: featureId,
                [field]: value
            }
        }));
    };

    const getFeatureValue = (feature: Feature, field: keyof Feature) => {
        if (editedFeatures[feature.id]?.[field] !== undefined) {
            return editedFeatures[feature.id][field];
        }
        return feature[field];
    };

    const saveChanges = async () => {
        const edits = Object.values(editedFeatures);
        if (edits.length === 0) {
            toast({ title: "No changes", description: "No changes to save" });
            return;
        }

        try {
            setIsSaving(true);
            const response = await fetch('/api/admin/features', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ features: edits })
            });

            if (response.ok) {
                toast({ title: "Success", description: `Updated ${edits.length} feature(s)` });
                fetchFeatures();
            } else {
                toast({ variant: "destructive", title: "Error", description: "Failed to save changes" });
            }
        } catch (error) {
            toast({ variant: "destructive", title: "Error", description: "Network error" });
        } finally {
            setIsSaving(false);
        }
    };

    const hasChanges = Object.keys(editedFeatures).length > 0;

    // Group features by category
    const groupedFeatures = features.reduce((acc, feature) => {
        const category = feature.category || 'Other';
        if (!acc[category]) acc[category] = [];
        acc[category].push(feature);
        return acc;
    }, {} as Record<string, Feature[]>);

    return (
        <TooltipProvider>
            <div className="container py-10">
                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h1 className="text-3xl font-medium text-gray-800">Feature Management</h1>
                        <p className="text-gray-600 mt-2">Configure credit costs, GPU usage, and enable/disable features</p>
                    </div>
                    <div className="flex gap-2">
                        <Button variant="outline" onClick={syncFeatures} disabled={isSyncing}>
                            <RefreshCcw className={`mr-2 h-4 w-4 ${isSyncing ? 'animate-spin' : ''}`} />
                            Sync Registry
                        </Button>
                        <Button
                            onClick={saveChanges}
                            disabled={!hasChanges || isSaving}
                            className="bg-purple-600 hover:bg-purple-700"
                        >
                            <Save className="mr-2 h-4 w-4" />
                            Save Changes {hasChanges && `(${Object.keys(editedFeatures).length})`}
                        </Button>
                    </div>
                </div>

                {isLoading ? (
                    <div className="flex justify-center items-center h-64">
                        <div className="text-gray-500">Loading features...</div>
                    </div>
                ) : features.length === 0 ? (
                    <Card>
                        <CardContent className="py-12 text-center">
                            <p className="text-gray-500 mb-4">No features found. Click "Sync Registry" to import features.</p>
                            <Button onClick={syncFeatures} disabled={isSyncing}>Sync Registry</Button>
                        </CardContent>
                    </Card>
                ) : (
                    Object.entries(groupedFeatures).map(([category, categoryFeatures]) => (
                        <Card key={category} className="mb-6">
                            <CardHeader className="pb-3">
                                <CardTitle className="text-lg">{category}</CardTitle>
                                <CardDescription>{categoryFeatures.length} features</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead className="w-[250px]">Feature</TableHead>
                                            <TableHead className="w-[100px]">
                                                <div className="flex items-center gap-1">
                                                    <Zap className="h-3 w-3" />
                                                    Credits
                                                </div>
                                            </TableHead>
                                            <TableHead className="w-[100px]">Multiplier</TableHead>
                                            <TableHead className="w-[100px]">
                                                <div className="flex items-center gap-1">
                                                    <Cpu className="h-3 w-3" />
                                                    GPU
                                                </div>
                                            </TableHead>
                                            <TableHead>Tooltip</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {categoryFeatures.map(feature => (
                                            <TableRow key={feature.id} className={editedFeatures[feature.id] ? 'bg-yellow-50' : ''}>
                                                <TableCell>
                                                    <div className="font-medium">{feature.name}</div>
                                                    <div className="text-xs text-gray-500">{feature.key}</div>
                                                    {feature.isExperimental && (
                                                        <Badge variant="secondary" className="mt-1">Experimental</Badge>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Input
                                                        type="number"
                                                        min="0"
                                                        className="w-20 h-8"
                                                        value={getFeatureValue(feature, 'baseCreditCost') as number}
                                                        onChange={(e) => handleFieldChange(feature.id, 'baseCreditCost', parseInt(e.target.value) || 0)}
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <Input
                                                        type="number"
                                                        min="0.1"
                                                        step="0.1"
                                                        className="w-20 h-8"
                                                        value={getFeatureValue(feature, 'creditMultiplier') as number}
                                                        onChange={(e) => handleFieldChange(feature.id, 'creditMultiplier', parseFloat(e.target.value) || 1)}
                                                    />
                                                </TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-2">
                                                        <Switch
                                                            checked={getFeatureValue(feature, 'isGpuIntensive') as boolean}
                                                            onCheckedChange={(checked) => handleFieldChange(feature.id, 'isGpuIntensive', checked)}
                                                        />
                                                        {getFeatureValue(feature, 'isGpuIntensive') && (
                                                            <Cpu className="h-4 w-4 text-orange-500" />
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell>
                                                    <Input
                                                        type="text"
                                                        className="h-8 text-sm"
                                                        placeholder="Help tooltip..."
                                                        value={(getFeatureValue(feature, 'tooltip') as string) || ''}
                                                        onChange={(e) => handleFieldChange(feature.id, 'tooltip', e.target.value)}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    ))
                )}

                {/* Info Card */}
                <Card className="bg-blue-50 border-blue-200">
                    <CardContent className="py-4">
                        <div className="flex items-start gap-3">
                            <HelpCircle className="h-5 w-5 text-blue-600 mt-0.5" />
                            <div className="text-sm text-blue-800">
                                <p className="font-medium mb-1">Credit Cost Calculation</p>
                                <p>Total = Base Credits × (GPU Multiplier if GPU-intensive)</p>
                                <p className="mt-1 opacity-70">GPU-intensive features (like Smart Cropping in Dynamic mode) will use the multiplier.</p>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </TooltipProvider>
    );
}
