"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Loader2, Plus, Trash2, Edit2, Star, User } from "lucide-react";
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

interface Testimonial {
    id: string;
    name: string;
    role: string;
    company: string;
    quote: string;
    avatarUrl?: string;
    rating: number;
    isActive: boolean;
}

export function TestimonialList() {
    const [testimonials, setTestimonials] = useState<Testimonial[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [isOpen, setIsOpen] = useState(false);
    const [editingId, setEditingId] = useState<string | null>(null);

    // Form State
    const [formData, setFormData] = useState({
        name: "",
        role: "",
        company: "",
        quote: "",
        avatarUrl: "",
        rating: 5,
        isActive: true
    });

    const fetchTestimonials = async () => {
        try {
            setIsLoading(true);
            const res = await fetch("/api/admin/testimonials");
            if (res.ok) {
                const data = await res.json();
                setTestimonials(data);
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to load testimonials", variant: "destructive" });
        } finally {
            setIsLoading(false);
        }
    };

    useEffect(() => {
        fetchTestimonials();
    }, []);

    const resetForm = () => {
        setFormData({
            name: "",
            role: "",
            company: "",
            quote: "",
            avatarUrl: "",
            rating: 5,
            isActive: true
        });
        setEditingId(null);
    };

    const handleEdit = (item: Testimonial) => {
        setFormData({
            name: item.name,
            role: item.role,
            company: item.company,
            quote: item.quote,
            avatarUrl: item.avatarUrl || "",
            rating: item.rating,
            isActive: item.isActive
        });
        setEditingId(item.id);
        setIsOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this testimonial?")) return;
        try {
            const res = await fetch(`/api/admin/testimonials?id=${id}`, { method: "DELETE" });
            if (res.ok) {
                toast({ title: "Deleted", description: "Testimonial deleted successfully" });
                fetchTestimonials();
            }
        } catch (error) {
            toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
        }
    };

    const handleSubmit = async () => {
        try {
            const payload = {
                ...formData,
                rating: parseInt(formData.rating.toString()),
                id: editingId // Include ID if editing
            };

            const method = editingId ? "PUT" : "POST";
            const res = await fetch("/api/admin/testimonials", {
                method,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                toast({ title: "Success", description: `Testimonial ${editingId ? "updated" : "created"}` });
                setIsOpen(false);
                resetForm();
                fetchTestimonials();
            } else {
                toast({ title: "Error", description: "Failed to save testimonial", variant: "destructive" });
            }
        } catch (error) {
            console.error(error);
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex justify-between items-center">
                <div>
                    <h3 className="text-lg font-medium">Testimonials</h3>
                    <p className="text-sm text-muted-foreground">Manage customer testimonials displayed on the landing page.</p>
                </div>
                <Dialog open={isOpen} onOpenChange={(open) => { setIsOpen(open); if (!open) resetForm(); }}>
                    <DialogTrigger asChild>
                        <Button><Plus className="mr-2 h-4 w-4" /> Add Testimonial</Button>
                    </DialogTrigger>
                    <DialogContent className="sm:max-w-[600px]">
                        <DialogHeader>
                            <DialogTitle>{editingId ? "Edit Testimonial" : "Add New Testimonial"}</DialogTitle>
                            <DialogDescription>
                                Add a new customer review.
                            </DialogDescription>
                        </DialogHeader>
                        <div className="grid gap-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Name</Label>
                                    <Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} placeholder="John Doe" />
                                </div>
                                <div className="space-y-2">
                                    <Label>Role</Label>
                                    <Input value={formData.role} onChange={(e) => setFormData({ ...formData, role: e.target.value })} placeholder="CEO" />
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Company</Label>
                                <Input value={formData.company} onChange={(e) => setFormData({ ...formData, company: e.target.value })} placeholder="Acme Corp" />
                            </div>
                            <div className="space-y-2">
                                <Label>Quote</Label>
                                <Textarea value={formData.quote} onChange={(e) => setFormData({ ...formData, quote: e.target.value })} placeholder="Great product!" />
                            </div>
                            <div className="space-y-2">
                                <Label>Avatar URL</Label>
                                <Input value={formData.avatarUrl} onChange={(e) => setFormData({ ...formData, avatarUrl: e.target.value })} placeholder="https://..." />
                            </div>
                            <div className="space-y-2">
                                <Label>Rating (1-5)</Label>
                                <Input type="number" min="1" max="5" value={formData.rating} onChange={(e) => setFormData({ ...formData, rating: parseInt(e.target.value) })} />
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

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {isLoading ? (
                    <div className="col-span-full flex justify-center p-8"><Loader2 className="animate-spin" /></div>
                ) : testimonials.length === 0 ? (
                    <div className="col-span-full text-center p-8 border border-dashed rounded-lg text-muted-foreground">No testimonials created.</div>
                ) : (
                    testimonials.map((item) => (
                        <Card key={item.id} className="relative group">
                            <CardHeader className="pb-3">
                                <div className="flex justify-between items-start">
                                    <div className="flex items-center gap-2">
                                        {item.avatarUrl ? (
                                            <img src={item.avatarUrl} alt={item.name} className="w-8 h-8 rounded-full object-cover" />
                                        ) : (
                                            <div className="w-8 h-8 rounded-full bg-secondary flex items-center justify-center">
                                                <User className="w-4 h-4 text-muted-foreground" />
                                            </div>
                                        )}
                                        <div>
                                            <CardTitle className="text-base">{item.name}</CardTitle>
                                            <CardDescription className="text-xs">{item.role} @ {item.company}</CardDescription>
                                        </div>
                                    </div>
                                    {item.isActive ? <Badge variant="outline" className="bg-green-50 text-green-700 border-green-200">Active</Badge> : <Badge variant="secondary">Inactive</Badge>}
                                </div>
                            </CardHeader>
                            <CardContent className="text-sm text-muted-foreground">
                                <div className="flex mb-2 text-yellow-500">
                                    {[...Array(5)].map((_, i) => (
                                        <Star key={i} className={`w-3 h-3 ${i < item.rating ? "fill-current" : "text-gray-300 fill-none"}`} />
                                    ))}
                                </div>
                                <p className="line-clamp-3">"{item.quote}"</p>
                            </CardContent>
                            <CardFooter className="flex justify-end gap-2 pt-2">
                                <Button variant="ghost" size="sm" onClick={() => handleEdit(item)}><Edit2 className="h-4 w-4" /></Button>
                                <Button variant="ghost" size="sm" className="text-destructive hover:bg-destructive/10" onClick={() => handleDelete(item.id)}><Trash2 className="h-4 w-4" /></Button>
                            </CardFooter>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
