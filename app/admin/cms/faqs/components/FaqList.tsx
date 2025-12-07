"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Edit2, HelpCircle } from "lucide-react";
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

interface FAQ {
    id: string;
    question: string;
    answer: string;
    category: string;
    isActive: boolean;
}

export function FaqList() {
    const [faqs, setFaqs] = useState<FAQ[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        question: "",
        answer: "",
        category: "General",
        isActive: true
    });

    const fetchFaqs = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/faqs");
            if (res.ok) {
                const data = await res.json();
                setFaqs(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load FAQs", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchFaqs();
    }, []);

    const resetForm = () => {
        setFormData({
            question: "",
            answer: "",
            category: "General",
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: FAQ) => {
        setFormData({
            question: item.question,
            answer: item.answer,
            category: item.category,
            isActive: item.isActive
        });
        setEditingId(item.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this FAQ?")) return;
        try {
            const res = await fetch(`/api/admin/faqs?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "FAQ deleted successfully" });
                fetchFaqs();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            const payload = {
                ...formData,
                id: editingId // Include ID if editing
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/faqs", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `FAQ ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchFaqs();
            } else {
                toast({ title: "Error", description: "Failed to save FAQ", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">Frequently Asked Questions</h3>
                    <p className="text-sm text-muted-foreground">Manage FAQs displayed on the landing page.</p>
                </div>
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button><Plus className="mr-2 h-4 w-4" /> Add FAQ</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit FAQ" : "Add New FAQ"}</DialogTitle>
                            <DialogDescription>
                                Add a new question and answer pair.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="space-y-2">
                                <Label>Question</Label>
                                <Input value={formData.question} onChange={(e) => setFormData({ ...formData, question: e.target.value })} placeholder="What is Editur?" />
                            </div>
                            <div className="space-y-2">
                                <Label>Answer</Label>
                                <Textarea value={formData.answer} onChange={(e) => setFormData({ ...formData, answer: e.target.value })} placeholder="Editur is..." />
                            </div>
                            <div className="space-y-2">
                                <Label>Category</Label>
                                <Input value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} placeholder="General" />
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
                ) : faqs.length === 0 ? (
                    <div className="text-center p-8 border border-dashed rounded-lg text-muted-foreground">No FAQs created.</div>
                ) : (
                    faqs.map((item) => (
                        <Card key={item.id} className="relative group">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-start gap-2 max-w-[80%]">
                                        <HelpCircle className="w-5 h-5 text-purple-500 mt-1 shrink-0" />
                                        <div>
                                            <CardTitle className="text-base">{item.question}</CardTitle>
                                            <Badge variant="secondary" className="mt-1 text-xs">{item.category}</Badge>
                                        </div>
                                    </div>
                                    {item.isActive ? <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                            </CardHeader>
                            <CardContent className="text-sm text-muted-foreground">
                                {item.answer}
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
