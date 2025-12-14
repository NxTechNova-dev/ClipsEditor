"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Edit2, Check, X } from "lucide-react";
import { Button } from "../../../../../components/ui/button";
import { Input } from "../../../../../components/ui/input";
import { Label } from "../../../../../components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../../../../../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../../../../../components/ui/table";
import { Badge } from "../../../../../components/ui/badge";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "../../../../../components/ui/dialog";
import { Switch } from "../../../../../components/ui/switch";
import { toast } from "../../../../../hooks/use-toast";
import Image from "next/image";
import { ImageCropper } from "../../../../../components/ui/image-cropper";

// We'll need server actions for these CRUD ops. 
// For now, I'll inline the fetch calls or stub them, but best practice is server actions.
import { getUGCTemplates, createUGCTemplate, deleteUGCTemplate, updateUGCTemplate } from "../../../../actions/admin/ugc-templates";

export default function UGCTemplatesPage() {
    const [templates, setTemplates] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    // Form State
    const [formData, setFormData] = useState({
        label: "",
        code: "",
        category: "UGC",
        order: 0,
        tempImage: null as File | null,
        imageUrl: ""
    });

    useEffect(() => {
        loadTemplates();
    }, []);

    async function loadTemplates() {
        setIsLoading(true);
        try {
            const data = await getUGCTemplates();
            setTemplates(data || []);
        } catch (e) {
            toast({ title: "Error", description: "Failed to load templates", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    }

    async function handleSubmit() {
        if (!formData.label || !formData.code) return;

        // Handle Image Upload if file exists (mocked or need separate upload action)
        // For simplicity, we assume imageUrl is passed directly or we upload first.
        // Let's assume we have an upload action or we just use value for now.
        // Ideally we upload to storage -> get URL.

        let finalImageUrl = formData.imageUrl;
        if (formData.tempImage) {
            const form = new FormData();
            form.append("file", formData.tempImage);
            const res = await fetch("/api/upload", { method: "POST", body: form }); // reuse existing upload
            const json = await res.json();
            if (json.url) finalImageUrl = json.url;
        }

        try {
            await createUGCTemplate({
                label: formData.label,
                code: formData.code,
                imageUrl: finalImageUrl,
                category: formData.category,
                order: Number(formData.order)
            });
            toast({ title: "Success", description: "Template created" });
            setIsDialogOpen(false);
            loadTemplates();
            setFormData({ label: "", code: "", category: "UGC", order: 0, tempImage: null, imageUrl: "" });
        } catch (e) {
            toast({ title: "Error", description: "Failed to create", variant: "destructive" });
        }
    }

    async function handleDelete(id: string) {
        if (!confirm("Are you sure?")) return;
        try {
            await deleteUGCTemplate(id);
            loadTemplates();
        } catch (e) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    }

    async function handleToggleActive(t: any) {
        try {
            await updateUGCTemplate(t.id, { isActive: !t.isActive });
            loadTemplates();
        } catch (e) { }
    }

    return (
        <div className="space-y-6 p-6">
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold tracking-tight">UGC Templates</h1>
                    <p className="text-gray-400">Manage the templates shown in the UGC Ad Wizard.</p>
                </div>
                <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                    <DialogTrigger asChild>
                        <Button><Plus className="w-4 h-4 mr-2" /> Add Template</Button>
                    </DialogTrigger>
                    <DialogContent className="bg-[#1f1035] border-white/10 text-white">
                        <DialogHeader>
                            <DialogTitle>Add New Template</DialogTitle>
                            <DialogDescription>Create a new style option for the wizard.</DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Label</Label>
                                <Input className="col-span-3 bg-white/5 border-white/10" value={formData.label} onChange={e => setFormData({ ...formData, label: e.target.value })} placeholder="e.g. SELFIE" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Code</Label>
                                <Input className="col-span-3 bg-white/5 border-white/10" value={formData.code} onChange={e => setFormData({ ...formData, code: e.target.value })} placeholder="e.g. pov" />
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Image</Label>
                                <div className="col-span-3">
                                    <Input type="file" className="bg-white/5 border-white/10" onChange={e => setFormData({ ...formData, tempImage: e.target.files?.[0] || null })} accept="image/*" />
                                    {/* Simple preview logic could go here */}
                                </div>
                            </div>
                            <div className="grid grid-cols-4 items-center gap-4">
                                <Label className="text-right">Order</Label>
                                <Input type="number" className="col-span-3 bg-white/5 border-white/10" value={formData.order} onChange={e => setFormData({ ...formData, order: Number(e.target.value) })} />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleSubmit}>Save Template</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>

            <Card className="bg-[#1f1035]/50 border-white/10">
                <CardContent className="p-0">
                    <Table>
                        <TableHeader>
                            <TableRow className="border-white/10 hover:bg-white/5">
                                <TableHead className="text-gray-400">Image</TableHead>
                                <TableHead className="text-gray-400">Label</TableHead>
                                <TableHead className="text-gray-400">Code</TableHead>
                                <TableHead className="text-gray-400">Order</TableHead>
                                <TableHead className="text-gray-400">Status</TableHead>
                                <TableHead className="text-right text-gray-400">Actions</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {templates.map((t) => (
                                <TableRow key={t.id} className="border-white/10 hover:bg-white/5">
                                    <TableCell>
                                        <div className="relative w-16 h-24 rounded overflow-hidden bg-gray-800">
                                            <Image src={t.imageUrl} alt={t.label} fill className="object-cover" />
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-medium text-white">{t.label}</TableCell>
                                    <TableCell className="text-gray-400">{t.code}</TableCell>
                                    <TableCell className="text-gray-400">{t.order}</TableCell>
                                    <TableCell>
                                        <Badge variant={t.isActive ? "default" : "secondary"} className={t.isActive ? "bg-green-500/20 text-green-400 hover:bg-green-500/30" : "bg-gray-500/20 text-gray-400"}>
                                            {t.isActive ? "Active" : "Inactive"}
                                        </Badge>
                                    </TableCell>
                                    <TableCell className="text-right">
                                        <div className="flex justify-end gap-2">
                                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 text-gray-400" onClick={() => handleToggleActive(t)}>
                                                {t.isActive ? <X className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                                            </Button>
                                            <Button size="icon" variant="ghost" className="h-8 w-8 hover:bg-white/10 text-red-400 hover:text-red-300" onClick={() => handleDelete(t.id)}>
                                                <Trash2 className="h-4 w-4" />
                                            </Button>
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ))}
                            {templates.length === 0 && !isLoading && (
                                <TableRow>
                                    <TableCell colSpan={6} className="text-center py-8 text-gray-500">
                                        No templates found.
                                    </TableCell>
                                </TableRow>
                            )}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
