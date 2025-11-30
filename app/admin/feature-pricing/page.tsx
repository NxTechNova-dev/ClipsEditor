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
import { PlusIcon, Pencil1Icon, TrashIcon } from '@radix-ui/react-icons';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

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
    key: 'storage_management',
    name: 'Additional Storage',
    description: 'Increase your storage capacity beyond plan limits',
    unit: 'GB',
    category: 'Storage'
  },
  {
    key: 'ai_clip_generation',
    name: 'AI Clip Generation',
    description: 'Generate additional video clips beyond plan limits',
    unit: 'clips',
    category: 'Video Processing'
  },
  {
    key: 'short_to_short',
    name: 'Short-to-Short Editing',
    description: 'Additional short video editing sessions',
    unit: 'videos',
    category: 'Video Processing'
  },
  {
    key: 'faceless_video',
    name: 'Faceless Video Generation',
    description: 'Generate additional faceless videos',
    unit: 'videos',
    category: 'Video Processing'
  },
  {
    key: 'auto_broll',
    name: 'Auto B-roll Suggestions',
    description: 'Additional B-roll suggestions for videos',
    unit: 'videos',
    category: 'Enhancement'
  },
  {
    key: 'direct_publishing',
    name: 'Direct Publishing',
    description: 'Additional direct publishing actions',
    unit: 'posts',
    category: 'Publishing'
  },
  {
    key: 'social_accounts',
    name: 'Additional Social Accounts',
    description: 'Connect additional social media accounts',
    unit: 'accounts',
    category: 'Publishing'
  },
  {
    key: 'schedule_publishing',
    name: 'Advanced Scheduling',
    description: 'Schedule additional posts beyond plan limits',
    unit: 'posts',
    category: 'Publishing'
  },
  {
    key: 'analytics_dashboard',
    name: 'Advanced Analytics',
    description: 'Extended analytics data retention',
    unit: 'months',
    category: 'Analytics'
  },
  {
    key: 'templates_library',
    name: 'Premium Templates',
    description: 'Access to premium template library',
    unit: 'month',
    category: 'Templates'
  },
  {
    key: 'api_access',
    name: 'API Access Upgrade',
    description: 'Increase API rate limits and quotas',
    unit: 'requests',
    category: 'API'
  },
  {
    key: 'priority_support',
    name: 'Priority Support',
    description: 'Get faster response times and priority support',
    unit: 'month',
    category: 'Support'
  },
  {
    key: 'credits',
    name: 'Additional Video Credits',
    description: 'Purchase additional credits for video processing',
    unit: 'credits',
    category: 'Credits'
  },
  {
    key: 'concurrent_processing',
    name: 'Concurrent Processing',
    description: 'Process multiple videos simultaneously',
    unit: 'slots',
    category: 'Processing'
  },
  {
    key: 'video_length',
    name: 'Extended Video Length',
    description: 'Support for longer video processing',
    unit: 'minutes',
    category: 'Video Processing'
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
    </div>
  );
}
