'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { toast } from '@/hooks/use-toast';
import { PlusIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

interface FeaturePricing {
  id: string;
  featureKey: string;
  name: string;
  description?: string;
  price: number;
  unit: string;
  isActive: boolean;
}

export default function FeaturePricingPage() {
  const [featurePricings, setFeaturePricings] = useState<FeaturePricing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedPricing, setSelectedPricing] = useState<FeaturePricing | null>(null);
  const [formData, setFormData] = useState({
    featureKey: '',
    name: '',
    description: '',
    price: 0,
    unit: 'GB',
    isActive: true
  });

  useEffect(() => {
    fetchFeaturePricings();
  }, []);

  const fetchFeaturePricings = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/admin/feature-pricing');
      if (response.ok) {
        const data = await response.json();
        setFeaturePricings(data.pricings || []);
      }
    } catch (error) {
      console.error('Error fetching feature pricings:', error);
      toast({
        variant: "destructive",
        title: "Error",
        description: "Failed to load feature pricing data"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const url = selectedPricing
        ? `/api/admin/feature-pricing/${selectedPricing.id}`
        : '/api/admin/feature-pricing';

      const method = selectedPricing ? 'PUT' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: selectedPricing ? "Feature pricing updated" : "Feature pricing created"
        });
        setIsDialogOpen(false);
        setSelectedPricing(null);
        resetForm();
        fetchFeaturePricings();
      } else {
        const error = await response.json();
        toast({
          variant: "destructive",
          title: "Error",
          description: error.message || "Failed to save feature pricing"
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Network error occurred"
      });
    }
  };

  const handleEdit = (pricing: FeaturePricing) => {
    setSelectedPricing(pricing);
    setFormData({
      featureKey: pricing.featureKey,
      name: pricing.name,
      description: pricing.description || '',
      price: pricing.price,
      unit: pricing.unit,
      isActive: pricing.isActive
    });
    setIsDialogOpen(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this feature pricing?')) return;

    try {
      const response = await fetch(`/api/admin/feature-pricing/${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast({
          title: "Success",
          description: "Feature pricing deleted"
        });
        fetchFeaturePricings();
      } else {
        toast({
          variant: "destructive",
          title: "Error",
          description: "Failed to delete feature pricing"
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Network error occurred"
      });
    }
  };

  const resetForm = () => {
    setFormData({
      featureKey: '',
      name: '',
      description: '',
      price: 0,
      unit: 'GB',
      isActive: true
    });
  };

  const handleOpenCreateDialog = () => {
    setSelectedPricing(null);
    resetForm();
    setIsDialogOpen(true);
  };

  return (
    <div className="container py-10">
      <div className="flex justify-between items-center mb-8">
        <div>
          <h1 className="text-3xl font-medium text-gray-800">Feature Pricing</h1>
          <p className="text-gray-600 mt-2">Manage pricing for individual features and add-ons</p>
        </div>
        <Button className="bg-purple-600 hover:bg-purple-700" onClick={handleOpenCreateDialog}>
          <PlusIcon className="mr-2 h-4 w-4" />
          Add Feature Pricing
        </Button>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="text-gray-500">Loading feature pricing...</div>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Feature Pricing Management</CardTitle>
            <CardDescription>Set prices for individual features that users can purchase as add-ons</CardDescription>
          </CardHeader>
          <CardContent>
            {featurePricings.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <div className="text-gray-400 mb-4">
                  <PlusIcon className="h-12 w-12 mx-auto" />
                </div>
                <h3 className="text-lg font-medium text-gray-900 mb-1">No Feature Pricing</h3>
                <p className="text-gray-500 mb-4">You haven't set up any feature pricing yet.</p>
                <Button onClick={handleOpenCreateDialog}>Create Your First Feature Pricing</Button>
              </div>
            ) : (
              <div className="rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Feature</TableHead>
                      <TableHead>Price</TableHead>
                      <TableHead>Unit</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {featurePricings.map((pricing) => (
                      <TableRow key={pricing.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{pricing.name}</div>
                            <div className="text-sm text-gray-500">{pricing.description}</div>
                            <Badge variant="outline" className="mt-1 text-xs">
                              {pricing.featureKey}
                            </Badge>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="font-semibold">${pricing.price}</span>
                        </TableCell>
                        <TableCell>{pricing.unit}</TableCell>
                        <TableCell>
                          <Badge variant={pricing.isActive ? "default" : "secondary"}>
                            {pricing.isActive ? "Active" : "Inactive"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-2">
                            <Button variant="ghost" size="icon" onClick={() => handleEdit(pricing)}>
                              <Pencil1Icon className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" onClick={() => handleDelete(pricing.id)}>
                              <TrashIcon className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle>
              {selectedPricing ? "Edit Feature Pricing" : "Create Feature Pricing"}
            </DialogTitle>
            <DialogDescription>
              Set pricing for individual features that users can purchase as add-ons
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label htmlFor="featureKey">Feature Key *</Label>
              <Input
                id="featureKey"
                value={formData.featureKey}
                onChange={(e) => setFormData({ ...formData, featureKey: e.target.value })}
                placeholder="e.g., storage_management"
                required
              />
            </div>

            <div>
              <Label htmlFor="name">Display Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g., Additional Storage"
                required
              />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Brief description of the feature"
              />
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="price">Price ($)</Label>
                <Input
                  id="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={formData.price}
                  onChange={(e) => setFormData({ ...formData, price: parseFloat(e.target.value) || 0 })}
                  placeholder="9.99"
                />
              </div>

              <div>
                <Label htmlFor="unit">Unit</Label>
                <select
                  id="unit"
                  className="w-full px-3 py-2 border border-gray-300 rounded-md"
                  value={formData.unit}
                  onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                >
                  <option value="GB">GB (Storage)</option>
                  <option value="credits">Credits</option>
                  <option value="accounts">Accounts</option>
                  <option value="videos">Videos</option>
                  <option value="month">Per Month</option>
                </select>
              </div>
            </div>

            <div className="flex items-center space-x-2">
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => setFormData({ ...formData, isActive: checked })}
              />
              <Label htmlFor="isActive">Active</Label>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" className="bg-purple-600 hover:bg-purple-700">
                {selectedPricing ? "Update" : "Create"} Feature Pricing
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
