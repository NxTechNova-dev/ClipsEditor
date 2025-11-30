'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/hooks/use-toast';
import { PlusIcon, Pencil1Icon, TrashIcon, ShoppingCartIcon } from '@radix-ui/react-icons';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useRouter } from 'next/navigation';
import { useRouter } from 'next/navigation';

// Feature pricing options with predefined units
interface FeaturePricingOption {
  key: string;
  name: string;
  description: string;
  unit: string;
  category: string;
}

const FEATURE_PRICING_OPTIONS: FeaturePricingOption[] = [
  {
    key: 'storage_upgrade',
    name: 'Additional Storage',
    description: 'Purchase additional cloud storage capacity beyond your plan limits',
    unit: 'GB',
    category: 'Storage'
  },
  {
    key: 'video_credits',
    name: 'Video Processing Credits',
    description: 'Purchase additional credits for video editing, clip generation, and processing',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'ai_clip_credits',
    name: 'AI Clip Generation Credits',
    description: 'Credits specifically for AI-powered video clip generation from long-form content',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'faceless_credits',
    name: 'Faceless Video Credits',
    description: 'Credits for generating faceless videos with AI avatars and voice synthesis',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'publishing_credits',
    name: 'Social Publishing Credits',
    description: 'Credits for publishing videos directly to social media platforms',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'scheduling_credits',
    name: 'Advanced Scheduling Credits',
    description: 'Credits for scheduling posts and automated publishing',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'analytics_premium',
    name: 'Premium Analytics',
    description: 'Extended analytics data retention and advanced reporting features',
    unit: 'month',
    category: 'Analytics'
  },
  {
    key: 'templates_premium',
    name: 'Premium Templates Access',
    description: 'Access to premium video templates and customization options',
    unit: 'month',
    category: 'Templates'
  },
  {
    key: 'api_rate_upgrade',
    name: 'API Rate Limit Upgrade',
    description: 'Increase your API request limits and processing capacity',
    unit: 'requests',
    category: 'API'
  },
  {
    key: 'priority_support',
    name: 'Priority Support Plan',
    description: 'Premium support with faster response times and dedicated assistance',
    unit: 'month',
    category: 'Support'
  },
  {
    key: 'concurrent_slots',
    name: 'Concurrent Processing Slots',
    description: 'Increase the number of videos you can process simultaneously',
    unit: 'slots',
    category: 'Processing'
  },
  {
    key: 'extended_processing',
    name: 'Extended Video Processing',
    description: 'Support for processing longer videos beyond standard limits',
    unit: 'minutes',
    category: 'Processing'
  }
];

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
  const [isPurchaseDialogOpen, setIsPurchaseDialogOpen] = useState(false);
  const [purchaseData, setPurchaseData] = useState({
    featureKey: '',
    quantity: 1
  });
  const router = useRouter();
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

    if (!formData.featureKey.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Please select a feature"
      });
      return;
    }

    if (!formData.name.trim()) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Display name is required"
      });
      return;
    }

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

  const handlePurchaseClick = (pricing: FeaturePricing) => {
    setPurchaseData({
      featureKey: pricing.featureKey,
      quantity: 1
    });
    setIsPurchaseDialogOpen(true);
  };

  const handlePurchase = async () => {
    try {
      const response = await fetch('/api/admin/feature-pricing/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(purchaseData),
      });

      if (response.ok) {
        const data = await response.json();
        // Redirect to Stripe checkout
        window.location.href = data.checkoutUrl;
      } else {
        const error = await response.json();
        toast({
          variant: "destructive",
          title: "Error",
          description: error.error || "Failed to create checkout"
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

  const handleEdit = (pricing: FeaturePricing) => {
    // For editing, we need to find the corresponding option or use the saved data
    const selectedOption = FEATURE_PRICING_OPTIONS.find(option => option.key === pricing.featureKey);

    setSelectedPricing(pricing);
    setFormData({
      featureKey: pricing.featureKey,
      name: selectedOption?.name || pricing.name,
      description: selectedOption?.description || pricing.description || '',
      price: pricing.price,
      unit: selectedOption?.unit || pricing.unit,
      isActive: pricing.isActive
    });
    setIsDialogOpen(true);
  };

  const handleFeatureKeyChange = (featureKey: string) => {
    const selectedOption = FEATURE_PRICING_OPTIONS.find(option => option.key === featureKey);
    if (selectedOption) {
      setFormData({
        ...formData,
        featureKey: selectedOption.key,
        name: selectedOption.name,
        description: selectedOption.description,
        unit: selectedOption.unit
      });
    } else {
      setFormData({
        ...formData,
        featureKey: '',
        name: '',
        description: '',
        unit: 'GB'
      });
    }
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
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handlePurchaseClick(pricing)}
                              title="Test Purchase"
                            >
                              <ShoppingCartIcon className="h-4 w-4" />
                            </Button>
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
              <Label htmlFor="featureKey">Feature *</Label>
              <Select
                value={formData.featureKey}
                onValueChange={handleFeatureKeyChange}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select a feature to price" />
                </SelectTrigger>
                <SelectContent>
                  {FEATURE_PRICING_OPTIONS.map((option) => (
                    <SelectItem key={option.key} value={option.key}>
                      <div className="flex flex-col">
                        <span className="font-medium">{option.name}</span>
                        <span className="text-xs text-gray-500">{option.category} • {option.unit}</span>
                      </div>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label htmlFor="name">Display Name *</Label>
              <Input
                id="name"
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="Display name will auto-populate when feature is selected"
                required
                disabled={!!formData.featureKey} // Disable when auto-populated
              />
            </div>

            <div>
              <Label htmlFor="description">Description</Label>
              <Input
                id="description"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                placeholder="Description will auto-populate when feature is selected"
                disabled={!!formData.featureKey} // Disable when auto-populated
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
                <Label htmlFor="unit">Unit *</Label>
                <Select
                  value={formData.unit}
                  onValueChange={(value) => setFormData({ ...formData, unit: value })}
                  disabled={!!formData.featureKey} // Disable when auto-populated
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select unit" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="GB">GB (Storage)</SelectItem>
                    <SelectItem value="credits">Credits</SelectItem>
                    <SelectItem value="accounts">Accounts</SelectItem>
                    <SelectItem value="videos">Videos</SelectItem>
                    <SelectItem value="clips">Clips</SelectItem>
                    <SelectItem value="posts">Posts</SelectItem>
                    <SelectItem value="requests">Requests</SelectItem>
                    <SelectItem value="month">Per Month</SelectItem>
                    <SelectItem value="months">Months</SelectItem>
                    <SelectItem value="minutes">Minutes</SelectItem>
                    <SelectItem value="slots">Slots</SelectItem>
                  </SelectContent>
                </Select>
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

      {/* Purchase Dialog */}
      <Dialog open={isPurchaseDialogOpen} onOpenChange={setIsPurchaseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Test Feature Purchase</DialogTitle>
            <DialogDescription>
              This allows you to test the purchase flow for feature add-ons. Credits will be added to your admin account.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={purchaseData.quantity}
                onChange={(e) => setPurchaseData({
                  ...purchaseData,
                  quantity: parseInt(e.target.value) || 1
                })}
              />
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600">
                <div>Feature: <strong>{FEATURE_PRICING_OPTIONS.find(f => f.key === purchaseData.featureKey)?.name}</strong></div>
                <div>Unit: <strong>{FEATURE_PRICING_OPTIONS.find(f => f.key === purchaseData.featureKey)?.unit}</strong></div>
                <div>Price per unit: <strong>${FEATURE_PRICING_OPTIONS.find(f => f.key === purchaseData.featureKey)?.price || 0}</strong></div>
                <div className="mt-2 pt-2 border-t">
                  Total: <strong>${(FEATURE_PRICING_OPTIONS.find(f => f.key === purchaseData.featureKey)?.price || 0) * purchaseData.quantity}</strong>
                </div>
              </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-sm text-blue-800">
                <strong>Note:</strong> This will redirect to Stripe checkout. After successful payment,
                credits will be automatically added to your account.
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPurchaseDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePurchase}>
              <ShoppingCartIcon className="h-4 w-4 mr-2" />
              Proceed to Checkout
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
