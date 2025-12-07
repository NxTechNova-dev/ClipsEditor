"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Plus, Trash2, Edit2, Zap, Play } from "lucide-react";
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

interface AutomationRule {
    id: string;
    name: string;
    triggerType: string;
    actionType: string;
    config: any;
    isActive: boolean;
}

export function AutomationRuleList() {
    const [rules, setRules] = useState<AutomationRule[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isRunning, setIsRunning] = useState(false); // For manual run button
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        triggerType: "ABANDON_CART",
        actionType: "SEND_EMAIL",
        delayMinutes: "60",
        templateId: "default",
        isActive: true
    });

    const fetchRules = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/automations");
            if (res.ok) {
                const data = await res.json();
                setRules(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load rules", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchRules();
    }, []);

    const runAutomations = async () => {
        try {
            setIsRunning(true);
            const res = await fetch("/api/admin/automations/run", { method: "POST" });
            const data = await res.json();
            toast({ title: "Automations Processed", description: `Processed: ${data.processed}, Emails Sent: ${data.emailsSent}` });
        } catch (error) {
            toast({ title: "Error", description: "Failed to run automations", variant: "destructive" });
        } finally {
            setIsRunning(false);
        }
    }

    const resetForm = () => {
        setFormData({
            name: "",
            triggerType: "ABANDON_CART",
            actionType: "SEND_EMAIL",
            delayMinutes: "60",
            templateId: "default",
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: AutomationRule) => {
        setFormData({
            name: item.name,
            triggerType: item.triggerType,
            actionType: item.actionType,
            delayMinutes: item.config?.delayMinutes || "60",
            templateId: item.config?.templateId || "default",
            isActive: item.isActive
        });
        setEditingId(item.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this rule?")) return;
        try {
            const res = await fetch(`/api/admin/automations?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "Rule deleted successfully" });
                fetchRules();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            const config = {
                delayMinutes: parseInt(formData.delayMinutes),
                templateId: formData.templateId
            };

            const payload = {
                id: editingId,
                name: formData.name,
                triggerType: formData.triggerType,
                actionType: formData.actionType,
                config,
                isActive: formData.isActive
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/automations", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `Rule ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchRules();
            } else {
                toast({ title: "Error", description: "Failed to save rule", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">Automation Rules</h3>
                    <p className="text-sm text-muted-foreground">Configure triggers for abandoned carts and more.</p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline" onClick={runAutomations} disabled={isRunning}>
                        {isRunning ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Play className="w-4 h-4 mr-2" />}
                        Run Now
                    </Button>
                    <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                        <DialogTrigger asChild>
                            <Button><Plus className="mr-2 h-4 w-4" /> Add Rule</Button>
                        </DialogTrigger>
                        <DialogContent className="sm:max-w-[600px]">
                            <DialogHeader>
                                <DialogTitle>{editingId ? "Edit Rule" : "Add New Rule"}</DialogTitle>
                                <DialogDescription>
                                    Define trigger conditions and actions.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="space-y-2">
                                    <Label>Rule Name</Label>
                                    <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="Abandon Cart Recovery" />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Trigger</Label>
                                        <Select value={formData.triggerType} onValueChange={(val) => setFormData({ ...formData, triggerType: val })}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="ABANDON_CART">Abandon Cart (Start Checkout)</SelectItem>
                                                <SelectItem value="VISIT_PRICING">Visit Pricing</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Action</Label>
                                        <Select value={formData.actionType} onValueChange={(val) => setFormData({ ...formData, actionType: val })}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="SEND_EMAIL">Send Email</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Delay (Minutes)</Label>
                                        <Input type="number" value={formData.delayMinutes} onChange={(e) => setFormData({ ...formData, delayMinutes: e.target.value })} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Email Template ID</Label>
                                        <Input value={formData.templateId} onChange={(e) => setFormData({ ...formData, templateId: e.target.value })} placeholder="default" />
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
            </div>

            <div className="grid gap-4">
                {isLoading ? (
                    <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>
                ) : rules.length === 0 ? (
                    <div className="text-center p-8 border border-dashed rounded-lg text-muted-foreground">No rules created.</div>
                ) : (
                    rules.map((item) => (
                        <Card key={item.id} className="relative group">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-2">
                                        <Zap className="w-5 h-5 text-yellow-500" />
                                        <div>
                                            <CardTitle className="text-base">{item.name}</CardTitle>
                                            <CardDescription>
                                                If {item.triggerType} then {item.actionType} (after {item.config?.delayMinutes}m)
                                            </CardDescription>
                                        </div>
                                    </div>
                                    {item.isActive ? <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                            </CardHeader>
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
