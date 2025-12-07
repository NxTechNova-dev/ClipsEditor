"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2, Edit2, Tag, Percent, DollarSign, Calendar } from "lucide-react";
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

interface Discount {
    id: string;
    code: string;
    type: "PERCENTAGE" | "FIXED_AMOUNT";
    value: number;
    validFrom?: string;
    validUntil?: string;
    maxUses?: number;
    usedCount: number;
    planId?: string;
    isPublic: boolean;
    isActive: boolean;
}

export function DiscountList() {
    const [discounts, setDiscounts] = useState<Discount[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        code: "",
        type: "PERCENTAGE",
        value: "",
        validFrom: "",
        validUntil: "",
        maxUses: "",
        planId: "", // Optional
        isPublic: false,
        isActive: true
    });

    const fetchDiscounts = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/discounts");
            if (res.ok) {
                const data = await res.json();
                setDiscounts(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load discounts", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchDiscounts();
    }, []);

    const resetForm = () => {
        setFormData({
            code: "",
            type: "PERCENTAGE",
            value: "",
            validFrom: "",
            validUntil: "",
            maxUses: "",
            planId: "",
            isPublic: false,
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: Discount) => {
        setFormData({
            code: item.code,
            type: item.type,
            value: item.value.toString(),
            validFrom: item.validFrom ? new Date(item.validFrom).toISOString().slice(0, 16) : "",
            validUntil: item.validUntil ? new Date(item.validUntil).toISOString().slice(0, 16) : "",
            maxUses: item.maxUses ? item.maxUses.toString() : "",
            planId: item.planId || "",
            isPublic: item.isPublic,
            isActive: item.isActive
        });
        setEditingId(item.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this discount?")) return;
        try {
            const res = await fetch(`/api/admin/discounts?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "Discount deleted successfully" });
                fetchDiscounts();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            const payload = {
                ...formData,
                value: parseFloat(formData.value),
                maxUses: formData.maxUses ? parseInt(formData.maxUses) : null,
                validFrom: formData.validFrom ? new Date(formData.validFrom).toISOString() : null,
                validUntil: formData.validUntil ? new Date(formData.validUntil).toISOString() : null,
                id: editingId // Include ID if editing
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/discounts", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `Discount ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchDiscounts();
            } else {
                const err = await res.text();
                toast({ title: "Error", description: err || "Failed to save discount", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">Discount Codes</h3>
                    <p className="text-sm text-muted-foreground">Manage coupons and public sales.</p>
                </div>
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button><Plus className="mr-2 h-4 w-4" /> Add Discount</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit Discount" : "Add New Discount"}</DialogTitle>
                            <DialogDescription>
                                Create a coupon code or a public sale configuration.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Code</Label>
                                    <Input value={formData.code} onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })} placeholder="SUMMER25" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Type</Label>
                                    <Select value={formData.type} onValueChange={(val) => setFormData({ ...formData, type: val as any })}>
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="PERCENTAGE">Percentage (%)</SelectItem>
                                            <SelectItem value="FIXED_AMOUNT">Fixed Amount ($)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Value</Label>
                                <Input type="number" value={formData.value} onChange={(e) => setFormData({ ...formData, value: e.target.value })} placeholder="20" />
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Valid From (Optional)</Label>
                                    <Input type="datetime-local" value={formData.validFrom} onChange={(e) => setFormData({ ...formData, validFrom: e.target.value })} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Valid Until (Optional)</Label>
                                    <Input type="datetime-local" value={formData.validUntil} onChange={(e) => setFormData({ ...formData, validUntil: e.target.value })} />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Max Uses (Optional)</Label>
                                <Input type="number" value={formData.maxUses} onChange={(e) => setFormData({ ...formData, maxUses: e.target.value })} placeholder="100" />
                            </div>
                            <div className="flex flex-col gap-4 mt-2">
                                <div className="flex items-center gap-2">
                                    <Switch checked={formData.isPublic} onCheckedChange={(c) => setFormData({ ...formData, isPublic: c })} />
                                    <div className="flex flex-col">
                                        <Label>Public (Show on Pricing Page)</Label>
                                        <span className="text-xs text-muted-foreground">If enabled, this discount will be automatically applied and shown as strikethrough price.</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <Switch checked={formData.isActive} onCheckedChange={(c) => setFormData({ ...formData, isActive: c })} />
                                    <Label>Active</Label>
                                </div>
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
                ) : discounts.length === 0 ? (
                    <div className="text-center p-8 border border-dashed rounded-lg text-muted-foreground">No discounts created.</div>
                ) : (
                    discounts.map((item) => (
                        <Card key={item.id} className="relative group overflow-hidden">
                            {item.isPublic && (
                                <div className="absolute top-0 right-0 bg-blue-500 text-white text-[10px] px-2 py-1 rounded-bl-lg font-bold">
                                    PUBLIC SALE
                                </div>
                            )}
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-2">
                                        <Tag className="w-5 h-5 text-purple-500" />
                                        <div>
                                            <CardTitle className="text-base font-mono tracking-wider">{item.code}</CardTitle>
                                            <CardDescription className="flex items-center gap-1">
                                                {item.type === "PERCENTAGE" ? <Percent className="w-3 h-3" /> : <DollarSign className="w-3 h-3" />}
                                                {item.value}{item.type === "PERCENTAGE" ? "% Off" : " Off"}
                                            </CardDescription>
                                        </div>
                                    </div>
                                    {item.isActive ? <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                            </CardHeader>
                            <CardContent className="text-sm text-muted-foreground space-y-2">
                                <div className="flex items-center justify-between text-xs">
                                    <span>Used: {item.usedCount} {item.maxUses ? `/ ${item.maxUses}` : ""}</span>
                                </div>
                                <div className="flex gap-4 text-xs">
                                    {item.validFrom && (
                                        <div className="flex items-center gap-1">
                                            <Calendar className="w-3 h-3" /> From: {new Date(item.validFrom).toLocaleDateString()}
                                        </div>
                                    )}
                                    {item.validUntil && (
                                        <div className="flex items-center gap-1 text-amber-600">
                                            <Calendar className="w-3 h-3" /> Until: {new Date(item.validUntil).toLocaleDateString()}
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
