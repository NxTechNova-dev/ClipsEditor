"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Loader2, Plus, Trash2, Edit2, Tag, Percent, DollarSign, Calendar, Globe, Layers, CreditCard } from "lucide-react";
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
    scope: "GLOBAL" | "SUBSCRIPTION" | "CREDITS";
    value: number;
    validFrom?: string;
    validUntil?: string;
    maxUses?: number;
    usedCount: number;
    planId?: string;
    planInterval?: "MONTHLY" | "YEARLY" | "LIFETIME";
    isPublic: boolean;
    isActive: boolean;
}

interface SubscriptionPlan {
    id: string;
    name: string;
}

export function DiscountList() {
    const [discounts, setDiscounts] = useState<Discount[]>([]);
    const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        code: "",
        type: "PERCENTAGE",
        scope: "GLOBAL",
        value: "",
        validFrom: "",
        validUntil: "",
        maxUses: "",
        planId: "ALL", // "ALL" means null in DB
        planInterval: "ALL", // "ALL" means null in DB
        isPublic: false,
        isActive: true
    });

    const fetchData = async () => {
        try {
            setIsLoading(true);
            const [discountsRes, plansRes] = await Promise.all([
                fetch("/api/admin/discounts"),
                fetch("/api/subscription-plans")
            ]);

            if (discountsRes.ok) {
                setDiscounts(await discountsRes.json());
            }
            if (plansRes.ok) {
                setPlans(await plansRes.json());
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load data", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    const resetForm = () => {
        setFormData({
            code: "",
            type: "PERCENTAGE",
            scope: "GLOBAL",
            value: "",
            validFrom: "",
            validUntil: "",
            maxUses: "",
            planId: "ALL",
            planInterval: "ALL",
            isPublic: false,
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: Discount) => {
        setFormData({
            code: item.code,
            type: item.type,
            scope: item.scope || "GLOBAL",
            value: item.value.toString(),
            validFrom: item.validFrom ? new Date(item.validFrom).toISOString().slice(0, 16) : "",
            validUntil: item.validUntil ? new Date(item.validUntil).toISOString().slice(0, 16) : "",
            maxUses: item.maxUses ? item.maxUses.toString() : "",
            planId: item.planId || "ALL",
            planInterval: item.planInterval || "ALL",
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
                fetchData();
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
                planId: formData.planId === "ALL" ? null : formData.planId,
                planInterval: formData.planInterval === "ALL" ? null : formData.planInterval,
                id: editingId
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
                fetchData();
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
                    <DialogContent className="sm:max-w-[600px] overflow-y-auto max-h-[90vh]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit Discount" : "Add New Discount"}</DialogTitle>
                            <DialogDescription>
                                Create a coupon code or a public sale configuration.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">

                            {/* Scope Selection */}
                            <div className="space-y-3 p-4 bg-muted/30 rounded-lg border">
                                <Label className="text-base">Discount Scope</Label>
                                <RadioGroup
                                    value={formData.scope}
                                    onValueChange={(val) => setFormData({ ...formData, scope: val as any })}
                                    className="grid grid-cols-3 gap-4"
                                >
                                    <div>
                                        <RadioGroupItem value="GLOBAL" id="scope-global" className="peer sr-only" />
                                        <Label
                                            htmlFor="scope-global"
                                            className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                                        >
                                            <Globe className="mb-2 h-5 w-5" />
                                            Global
                                        </Label>
                                    </div>
                                    <div>
                                        <RadioGroupItem value="SUBSCRIPTION" id="scope-sub" className="peer sr-only" />
                                        <Label
                                            htmlFor="scope-sub"
                                            className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 hover:bg-accent hover:text-accent-foreground peer-data-[state=checked]:border-primary [&:has([data-state=checked])]:border-primary"
                                        >
                                            <Layers className="mb-2 h-5 w-5" />
                                            Plans
                                        </Label>
                                    </div>
                                    <div>
                                        <RadioGroupItem disabled value="CREDITS" id="scope-credits" className="peer sr-only" />
                                        <Label
                                            htmlFor="scope-credits"
                                            className="flex flex-col items-center justify-between rounded-md border-2 border-muted bg-popover p-4 opacity-50 cursor-not-allowed"
                                        >
                                            <CreditCard className="mb-2 h-5 w-5" />
                                            Credits
                                        </Label>
                                    </div>
                                </RadioGroup>
                            </div>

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

                            {/* Plan Specific Options - Only if Scope is Subscription */}
                            {formData.scope === "SUBSCRIPTION" && (
                                <div className="grid grid-cols-2 gap-4 p-4 bg-purple-50 rounded-lg border border-purple-100">
                                    <div className="space-y-2">
                                        <Label>Target Plan</Label>
                                        <Select value={formData.planId} onValueChange={(val) => setFormData({ ...formData, planId: val })}>
                                            <SelectTrigger className="bg-white">
                                                <SelectValue placeholder="All Plans" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ALL">All Plans</SelectItem>
                                                {plans.map(p => (
                                                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Billing Cycle</Label>
                                        <Select value={formData.planInterval} onValueChange={(val) => setFormData({ ...formData, planInterval: val })}>
                                            <SelectTrigger className="bg-white">
                                                <SelectValue placeholder="Any Cycle" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ALL">Any Cycle</SelectItem>
                                                <SelectItem value="MONTHLY">Monthly</SelectItem>
                                                <SelectItem value="YEARLY">Yearly</SelectItem>
                                                <SelectItem value="LIFETIME">Lifetime</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                            )}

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
                                <div className="absolute top-0 right-0 bg-blue-500 text-white text-[10px] px-2 py-1 rounded-bl-lg font-bold z-10">
                                    PUBLIC SALE
                                </div>
                            )}
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2 rounded-lg ${item.scope === 'GLOBAL' ? 'bg-purple-100 text-purple-600' : 'bg-blue-100 text-blue-600'}`}>
                                            {item.scope === 'GLOBAL' ? <Globe className="w-5 h-5" /> : <Layers className="w-5 h-5" />}
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-2">
                                                <CardTitle className="text-base font-mono tracking-wider">{item.code}</CardTitle>
                                                <Badge variant="secondary" className="text-[10px] tracking-tight">
                                                    {item.scope}
                                                </Badge>
                                            </div>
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
                                {item.scope === 'SUBSCRIPTION' && (
                                    <div className="flex gap-2 flex-wrap pb-2 border-b mb-2">
                                        {item.planId && (
                                            <Badge variant="outline" className="bg-slate-50">
                                                Item ID: {item.planId.slice(0, 8)}...
                                            </Badge>
                                        )}
                                        {item.planInterval && (
                                            <Badge variant="outline" className="bg-orange-50 text-orange-700 border-orange-200">
                                                {item.planInterval} Only
                                            </Badge>
                                        )}
                                        {!item.planId && !item.planInterval && (
                                            <Badge variant="outline">All Plans & Cycles</Badge>
                                        )}
                                    </div>
                                )}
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
