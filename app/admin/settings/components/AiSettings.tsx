"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Edit2, Save, X } from "lucide-react";
import { toast } from "@/hooks/use-toast";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog"


interface AiProvider {
    id: string;
    name: string;
    slug: string;
    apiKey: string;
    baseUrl?: string;
    models: any; // JSON
    isActive: boolean;
}

export function AiSettings() {
    const [providers, setProviders] = useState<AiProvider[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        slug: "",
        apiKey: "",
        baseUrl: "",
        models: "[]", // Stringified JSON for simple editing
        isActive: true
    });

    const fetchProviders = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/ai-providers");
            if (res.ok) {
                const data = await res.json();
                setProviders(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load providers", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchProviders();
    }, []);

    const resetForm = () => {
        setFormData({
            name: "",
            slug: "",
            apiKey: "",
            baseUrl: "",
            models: "[]",
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (provider: AiProvider) => {
        setFormData({
            name: provider.name,
            slug: provider.slug,
            apiKey: provider.apiKey,
            baseUrl: provider.baseUrl || "",
            models: JSON.stringify(provider.models, null, 2),
            isActive: provider.isActive
        });
        setEditingId(provider.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this provider?")) return;
        try {
            const res = await fetch(`/api/admin/ai-providers?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "Provider deleted successfully" });
                fetchProviders();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            let parsedModels;
            try {
                parsedModels = JSON.parse(formData.models);
            } catch (e) {
                toast({ title: "Invalid JSON", description: "Models field must be valid JSON", variant: "destructive" });
                return;
            }

            const payload = {
                ...formData,
                models: parsedModels,
                id: editingId // Include ID if editing
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/ai-providers", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `Provider ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchProviders();
            } else {
                toast({ title: "Error", description: "Failed to save provider", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">AI Providers</h3>
                    <p className="text-sm text-muted-foreground">Manage connections to external AI services.</p>
                </div>
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button><Plus className="mr-2 h-4 w-4" /> Add Provider</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit Provider" : "Add New Provider"}</DialogTitle>
                            <DialogDescription>
                                Configure the API connection details.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Provider Name</Label>
                                    <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="OpenAI" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Slug (Internal ID)</Label>
                                    <Input value={formData.slug} onChange={(e) => setFormData({ ...formData, slug: e.target.value })} placeholder="openai" />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>API Key</Label>
                                <Input type="password" value={formData.apiKey} onChange={(e) => setFormData({ ...formData, apiKey: e.target.value })} placeholder="sk-..." />
                            </div>
                            <div className="space-y-2">
                                <Label>Base URL (Optional)</Label>
                                <Input value={formData.baseUrl} onChange={(e) => setFormData({ ...formData, baseUrl: e.target.value })} placeholder="https://api.openai.com/v1" />
                            </div>
                            <div className="space-y-2">
                                <Label>Models (JSON)</Label>
                                <Input value={formData.models} onChange={(e) => setFormData({ ...formData, models: e.target.value })} placeholder='["gpt-4", "gpt-3.5-turbo"]' />
                                <p className="text-xs text-muted-foreground">Enter models as a JSON array e.g. ["gpt-4"]</p>
                            </div>
                            <div className="flex items-center gap-2">
                                <Switch checked={formData.isActive} onCheckedChange={(c) => setFormData({ ...formData, isActive: c })} />
                                <Label>Active</Label>
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleSubmit}>Save Changes</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <div className="grid gap-4">
                {isLoading ? (
                    <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
                ) : providers.length === 0 ? (
                    <div className="text-center p-8 border border-dashed rounded-lg text-muted-foreground">No providers configured.</div>
                ) : (
                    providers.map((p) => (
                        <Card key={p.id} className="flex flex-row items-center justify-between p-6">
                            <div className="flex flex-col gap-1">
                                <div className="flex items-center gap-2">
                                    <span className="font-semibold text-lg">{p.name}</span>
                                    {p.isActive ? <Badge variant="default">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                                <code className="text-xs bg-muted px-2 py-1 rounded w-fit">{p.slug}</code>
                                <p className="text-sm text-muted-foreground mt-1">Models: {Array.isArray(p.models) ? p.models.length : 0} configured</p>
                            </div>
                            <div className="flex gap-2">
                                <Button variant="outline" size="sm" onClick={() => handleEdit(p)}><Edit2 className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(p.id)}><Trash2 className="h-4 w-4" /></Button>
                            </div>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
