"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Edit2, AlertTriangle, Calendar } from "lucide-react";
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

interface UrgencyBanner {
    id: string;
    title: string;
    text: string;
    link?: string;
    btnText?: string;
    isActive: boolean;
    startDate?: string;
    endDate?: string;
}

export function UrgencyBannerList() {
    const [banners, setBanners] = useState<UrgencyBanner[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        title: "",
        text: "",
        link: "",
        btnText: "🚀 Claim Now",
        startDate: "",
        endDate: "",
        isActive: true
    });

    const fetchBanners = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/urgency-banners");
            if (res.ok) {
                const data = await res.json();
                setBanners(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load banners", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchBanners();
    }, []);

    const resetForm = () => {
        setFormData({
            title: "",
            text: "",
            link: "",
            btnText: "🚀 Claim Now",
            startDate: "",
            endDate: "",
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: UrgencyBanner) => {
        setFormData({
            title: item.title,
            text: item.text,
            link: item.link || "",
            btnText: item.btnText || "🚀 Claim Now",
            startDate: item.startDate ? new Date(item.startDate).toISOString().slice(0, 16) : "",
            endDate: item.endDate ? new Date(item.endDate).toISOString().slice(0, 16) : "",
            isActive: item.isActive
        });
        setEditingId(item.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this banner?")) return;
        try {
            const res = await fetch(`/api/admin/urgency-banners?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "Banner deleted successfully" });
                fetchBanners();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            const payload = {
                ...formData,
                startDate: formData.startDate ? new Date(formData.startDate).toISOString() : null,
                endDate: formData.endDate ? new Date(formData.endDate).toISOString() : null,
                id: editingId // Include ID if editing
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/urgency-banners", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `Banner ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchBanners();
            } else {
                toast({ title: "Error", description: "Failed to save banner", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">Urgency Banners</h3>
                    <p className="text-sm text-muted-foreground">Manage top-bar announcements and urgency timers.</p>
                </div>
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button><Plus className="mr-2 h-4 w-4" /> Add Banner</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit Banner" : "Add New Banner"}</DialogTitle>
                            <DialogDescription>
                                Configure the banner text and schedule.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="space-y-2">
                                <Label>Internal Title (Admin Only)</Label>
                                <Input value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} placeholder="Black Friday Sale" />
                            </div>
                            <div className="space-y-2">
                                <Label>Banner Text</Label>
                                <Input value={formData.text} onChange={(e) => setFormData({ ...formData, text: e.target.value })} placeholder="Flash Sale: 50% Off Limited Time!" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Link URL (Optional)</Label>
                                    <Input value={formData.link} onChange={(e) => setFormData({ ...formData, link: e.target.value })} placeholder="/pricing" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Button Text</Label>
                                    <Input value={formData.btnText} onChange={(e) => setFormData({ ...formData, btnText: e.target.value })} placeholder="🚀 Claim Now" />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Start Date (Optional)</Label>
                                    <Input type="datetime-local" value={formData.startDate} onChange={(e) => setFormData({ ...formData, startDate: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label>End Date (Optional)</Label>
                                    <Input type="datetime-local" value={formData.endDate} onChange={(e) => setFormData({ ...formData, endDate: e.target.value })} />
                                </div>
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
                ) : banners.length === 0 ? (
                    <div className="text-center p-8 border border-dashed rounded-lg text-muted-foreground">No banners created.</div>
                ) : (
                    banners.map((item) => (
                        <Card key={item.id} className="relative group">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle className="w-5 h-5 text-amber-500" />
                                        <div>
                                            <CardTitle className="text-base truncate max-w-[300px]">{item.title}</CardTitle>
                                            <CardDescription className="truncate max-w-[300px]">{item.text}</CardDescription>
                                        </div>
                                    </div>
                                    {item.isActive ? <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                            </CardHeader>
                            <CardContent className="text-sm text-muted-foreground space-y-2">
                                {item.link && <div>Link: <span className="text-blue-500">{item.link}</span> ({item.btnText})</div>}
                                <div className="flex gap-4 text-xs">
                                    {item.startDate && (
                                        <div className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3" /> Start: {new Date(item.startDate).toLocaleDateString()}
                                        </div>
                                    )}
                                    {item.endDate && (
                                        <div className="flex items-center gap-1 text-amber-600">
                                            <Calendar className="w-3 h-3" /> Ends: {new Date(item.endDate).toLocaleDateString()}
                                        </div>
                                    )}
                                </div>
                            </CardContent>
                            <CardFooter className="flex justify-end gap-2 pt-2 border-t bg-muted/20">
                                <Button variant="ghost" size="sm" onClick={() => handleEdit(item)}><Edit2 className="h-4 w-4" /> Edit</Button>
                                <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(item.id)}><Trash2 className="h-4 w-4" /> Delete</Button>
                            </CardFooter>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
