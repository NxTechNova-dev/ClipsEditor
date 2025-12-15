"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "@/hooks/use-toast";
import { PlusIcon, Pencil1Icon, TrashIcon } from "@radix-ui/react-icons";
import { CreditCard, Package, Settings, Users, CheckCircle } from "lucide-react";
import { convertCreditsToLimits, formatCreditConversion } from "@/lib/credit-utils";
import { FEATURE_DEFINITIONS, type FeatureDefinition } from "@/data/featureRegistry";

interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  features: string[];
  minutesAllowed: number;
  creditsAllowed: number;
  maxSocialAccounts: number;
  autoCaptions: boolean;
  premiumTemplates: boolean;
  noWatermark: boolean;
  maxFileSize: number;
  storageLimit: number;
  maxConcurrentRequests: number;
  maxScheduledPosts: number;
  isActive: boolean;
  isPopular?: boolean;
  isLifetime: boolean;
  lifetimePrice: number | null;
  isFree?: boolean;
  createdAt: string;
  updatedAt: string;
  planFeatures?: Array<{
    feature: FeatureDefinition;
    enabled: boolean;
    config?: Record<string, any>;
  }>;
}

function SubscriptionPlanForm({
  plan,
  onSubmit,
  onClose,
  isNew = false
}: {
  plan?: SubscriptionPlan;
  onSubmit: (data: any) => void;
  onClose: () => void;
  isNew?: boolean;
}) {
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState({
    name: plan?.name || "",
    description: plan?.description || "",
    monthlyPrice: plan?.monthlyPrice || 0,
    yearlyPrice: plan?.yearlyPrice || 0,
    lifetimePrice: plan?.lifetimePrice || 0,
    isLifetime: plan?.isLifetime || false,
    isFree: plan?.isFree || false,
    creditsAllowed: plan?.creditsAllowed || 1000,
    maxSocialAccounts: plan?.maxSocialAccounts || 1,
    minutesAllowed: plan?.minutesAllowed || 60,
    maxFileSize: plan?.maxFileSize || 100,
    storageLimit: plan?.storageLimit || 1,
    maxConcurrentRequests: plan?.maxConcurrentRequests || 2,
    maxScheduledPosts: plan?.maxScheduledPosts || 5,
    autoCaptions: plan?.autoCaptions || false,
    premiumTemplates: plan?.premiumTemplates || false,
    noWatermark: plan?.noWatermark || false,
    isActive: plan?.isActive !== undefined ? plan.isActive : true,
    isPopular: plan?.isPopular || false
  });
  const [registryFeatures, setRegistryFeatures] = useState<FeatureDefinition[]>(FEATURE_DEFINITIONS);
  const [planFeatures, setPlanFeatures] = useState<Record<string, { enabled: boolean; limit?: number; config?: any }>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const totalSteps = 3;

  useEffect(() => {
    const loadFeatures = async () => {
      try {
        const response = await fetch('/api/features');
        if (!response.ok) throw new Error('Failed to load feature registry');
        const data = await response.json();
        const mappedFeatures: FeatureDefinition[] = data.features?.map((feature: any) => ({
          key: feature.key,
          name: feature.name,
          description: feature.description || '',
          category: feature.category || 'Uncategorized',
          isExperimental: feature.isExperimental,
        })) ?? FEATURE_DEFINITIONS;
        setRegistryFeatures(mappedFeatures);
      } catch (error) {
        setRegistryFeatures(FEATURE_DEFINITIONS);
      }
    };

    loadFeatures();
  }, []);

  useEffect(() => {
    const featuresState: Record<string, { enabled: boolean; config: string }> = {};
    registryFeatures.forEach((feature) => {
      featuresState[feature.key] = { enabled: false, config: '' };
    });

    if (plan?.planFeatures) {
      plan.planFeatures.forEach(({ feature, enabled, config }) => {
        featuresState[feature.key] = {
          enabled,
          config: config ? JSON.stringify(config, null, 2) : '',
        };
      });
    }

    setPlanFeatures(featuresState);
  }, [plan, registryFeatures]);

  const creditConversion = convertCreditsToLimits(
    parseInt(formData.creditsAllowed.toString()) || 0,
    {
      autoCaptions: formData.autoCaptions || false,
      noWatermark: formData.noWatermark || false
    }
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSwitchChange = (checked: boolean, field: string) => {
    setFormData({ ...formData, [field]: checked });
  };

  const handleNext = () => {
    if (currentStep < totalSteps) setCurrentStep(currentStep + 1);
  };

  const handlePrevious = () => {
    if (currentStep > 1) setCurrentStep(currentStep - 1);
  };

  const handleFeatureToggle = (key: string) => {
    setPlanFeatures((prev) => ({
      ...prev,
      [key]: {
        enabled: !prev[key]?.enabled,
        config: prev[key]?.config || '',
      }
    }));
  };

  const handleFeatureLimitChange = (key: string, limit: number) => {
    setPlanFeatures((prev) => ({
      ...prev,
      [key]: {
        enabled: prev[key]?.enabled ?? false,
        limit: limit || undefined,
      }
    }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);

    const selectedPlanFeatures = Object.entries(planFeatures)
      .filter(([_, { enabled }]) => enabled)
      .map(([key, { limit }]) => {
        // Create config object based on feature type and limit
        let config: any = undefined;
        if (limit !== undefined) {
          switch (key) {
            case 'social_accounts':
              config = { maxAccounts: limit };
              break;
            case 'storage_management':
              config = { storageLimitGB: parseInt(formData.storageLimit.toString()) };
              break;
            case 'api_access':
              config = { rateLimit: limit };
              break;
            case 'ai_clip_generation':
              config = { maxClipsPerVideo: limit };
              break;
            case 'short_to_short':
              config = { maxEditsPerVideo: limit };
              break;
            case 'faceless_video':
              config = { videosPerMonth: limit };
              break;
            case 'auto_broll':
              config = { suggestionsPerVideo: limit };
              break;
            case 'direct_publishing':
              config = { postsPerDay: limit };
              break;
            case 'schedule_publishing':
              config = { scheduledPostsPerMonth: limit };
              break;
            case 'analytics_dashboard':
              config = { dataRetentionDays: limit };
              break;
            default:
              config = { limit: limit };
          }
        }

        return { key, enabled: true, config };
      });

    if (selectedPlanFeatures.length === 0) {
      toast({
        variant: "destructive",
        title: "Select at least one feature",
        description: "Please enable at least one feature from the registry to create a plan."
      });
      setIsSubmitting(false);
      return;
    }

    const selectedFeatureNames = selectedPlanFeatures.map(({ key }) => {
      const def = registryFeatures.find((feature) => feature.key === key);
      return def?.name || key;
    });

    const submitData = {
      ...formData,
      features: selectedFeatureNames,
      monthlyPrice: formData.isFree ? 0 : parseFloat(formData.monthlyPrice.toString()),
      yearlyPrice: formData.isFree ? 0 : parseFloat(formData.yearlyPrice.toString()),
      lifetimePrice: formData.isLifetime ? parseFloat(formData.lifetimePrice.toString()) : null,
      isLifetime: formData.isLifetime,
      isFree: formData.isFree,
      maxFileSize: parseInt(formData.maxFileSize.toString()),
      maxConcurrentRequests: parseInt(formData.maxConcurrentRequests.toString()),
      storageLimit: parseInt(formData.storageLimit.toString()),
      creditsAllowed: parseInt(formData.creditsAllowed.toString()),
      maxSocialAccounts: parseInt(formData.maxSocialAccounts.toString()),
      maxScheduledPosts: parseInt(formData.maxScheduledPosts.toString()),
      minutesAllowed: parseInt(formData.minutesAllowed.toString()) || 60,
      planFeatures: [
        ...selectedPlanFeatures,
        // Automatically include social_accounts feature with limit based on maxSocialAccounts
        {
          key: 'social_accounts',
          enabled: true,
          config: { maxSocialAccounts: parseInt(formData.maxSocialAccounts.toString()) }
        }
      ]
    };

    try {
      await onSubmit(submitData);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getCategories = () => {
    const categories = registryFeatures.reduce((acc: string[], f) => {
      const cat = f.category || 'Uncategorized';
      if (!acc.includes(cat)) acc.push(cat);
      return acc;
    }, []);
    return categories;
  };

  const renderStepIndicator = () => (
    <div className="flex items-center justify-center mb-8">
      {[1, 2, 3].map((step) => {
        const isActive = currentStep === step;
        const isCompleted = currentStep > step;
        const stepTitles = ["Basic Info", "Credits & Pricing", "Features & Settings"];
        return (
          <div key={step} className="flex items-center">
            <div className="flex flex-col items-center">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium border-2 ${isCompleted
                ? 'bg-purple-600 text-white border-purple-600'
                : isActive
                  ? 'border-purple-600 text-purple-600 bg-white'
                  : 'border-gray-300 text-gray-400 bg-white'
                }`}>
                {isCompleted ? '✓' : step}
              </div>
              <div className={`mt-2 text-xs font-medium ${isActive ? 'text-purple-600' : 'text-gray-500'
                }`}>
                {stepTitles[step - 1]}
              </div>
            </div>
            {step < 3 && (
              <div className={`w-16 h-0.5 mx-4 ${currentStep > step ? 'bg-purple-600' : 'bg-gray-300'
                }`} />
            )}
          </div>
        );
      })}
    </div>
  );

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Basic Information</h3>
        <p className="text-gray-500">Enter the basic details for your subscription plan</p>
      </div>
      <div className="space-y-4">
        <div>
          <Label htmlFor="name">Plan Name *</Label>
          <Input id="name" name="name" value={formData.name} onChange={handleChange} required placeholder="e.g. Pro Plan" className="mt-1" />
        </div>
        <div>
          <Label htmlFor="description">Description *</Label>
          <Textarea id="description" name="description" value={formData.description} onChange={handleChange} required placeholder="Brief description of this plan" rows={4} className="mt-1" />
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Credits & Pricing</h3>
        <p className="text-gray-500">Set up the credit allocation and pricing structure</p>
      </div>
      <div className="space-y-4">
        <div>
          <Label htmlFor="creditsAllowed">Credits Included *</Label>
          <Input id="creditsAllowed" name="creditsAllowed" type="number" min="1" value={formData.creditsAllowed} onChange={handleChange} required placeholder="1000" className="mt-1" />
          <div className="text-sm text-gray-500 mt-1">{formatCreditConversion(creditConversion)}</div>
        </div>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div>
            <Label className="text-base font-medium">Free Plan</Label>
            <p className="text-sm text-gray-500">No payment required, users get this automatically</p>
          </div>
          <Switch
            checked={formData.isFree}
            onCheckedChange={(checked) => handleSwitchChange(checked, 'isFree')}
          />
        </div>

        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div>
            <Label className="text-base font-medium">Lifetime Plan</Label>
            <p className="text-sm text-gray-500">One-time payment, never expires</p>
          </div>
          <Switch
            checked={formData.isLifetime}
            onCheckedChange={(checked) => handleSwitchChange(checked, 'isLifetime')}
            disabled={formData.isFree} // Can't be both free and lifetime
          />
        </div>

        {formData.isFree ? (
          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
            <div className="flex items-center gap-2 text-green-700 font-medium">
              <CheckCircle className="h-5 w-5" />
              Free Plan - No Payment Required
            </div>
            <p className="text-sm text-green-600 mt-1">
              Users will get this plan automatically without going through checkout
            </p>
          </div>
        ) : formData.isLifetime ? (
          <div>
            <Label htmlFor="lifetimePrice">Lifetime Price ($) *</Label>
            <Input id="lifetimePrice" name="lifetimePrice" type="number" min="0" step="0.01" value={formData.lifetimePrice} onChange={handleChange} required placeholder="299" className="mt-1" />
            <div className="text-sm text-gray-500 mt-1">One-time payment for lifetime access</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="monthlyPrice">Monthly Price ($) *</Label>
              <Input id="monthlyPrice" name="monthlyPrice" type="number" min="0" step="0.01" value={formData.monthlyPrice} onChange={handleChange} required className="mt-1" />
            </div>
            <div>
              <Label htmlFor="yearlyPrice">Yearly Price ($) *</Label>
              <Input id="yearlyPrice" name="yearlyPrice" type="number" min="0" step="0.01" value={formData.yearlyPrice} onChange={handleChange} required className="mt-1" />
            </div>
          </div>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="maxSocialAccounts">Social Accounts Limit *</Label>
            <Input id="maxSocialAccounts" name="maxSocialAccounts" type="number" min="1" value={formData.maxSocialAccounts} onChange={handleChange} required placeholder="3" className="mt-1" />
            <div className="text-sm text-gray-500 mt-1">Maximum social accounts for connections and publishing</div>
          </div>
          <div>
            <Label htmlFor="maxFileSize">Max File Size (MB) *</Label>
            <Input id="maxFileSize" name="maxFileSize" type="number" min="1" value={formData.maxFileSize} onChange={handleChange} required className="mt-1" />
          </div>
          <div>
            <Label htmlFor="maxScheduledPosts">Max Scheduled Posts *</Label>
            <Input id="maxScheduledPosts" name="maxScheduledPosts" type="number" min="0" value={formData.maxScheduledPosts} onChange={handleChange} required className="mt-1" />
            <div className="text-sm text-gray-500 mt-1">Total posts that can be scheduled at once</div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Features & Settings</h3>
        <p className="text-gray-500">Configure advanced features and plan settings</p>
      </div>
      <div className="space-y-6">
        <div>
          <h4 className="text-lg font-medium mb-4">Feature Toggles</h4>
          {getCategories().map((category) => (
            <div key={category} className="mb-6">
              <h5 className="font-semibold mb-3 text-gray-800">{category}</h5>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {registryFeatures.filter((f) => f.category === category && f.key !== 'social_accounts').map((f) => {
                  const hasLimit = [
                    'api_access',
                    'ai_clip_generation', 'short_to_short', 'faceless_video',
                    'auto_broll', 'direct_publishing', 'schedule_publishing',
                    'analytics_dashboard'
                  ].includes(f.key);

                  const getLimitLabel = (key: string) => {
                    switch (key) {
                      case 'storage_management': return 'Storage Limit (GB)';
                      case 'api_access': return 'API Rate Limit (requests/minute)';
                      case 'ai_clip_generation': return 'Max Clips per Video';
                      case 'short_to_short': return 'Max Edits per Video';
                      case 'faceless_video': return 'Videos per Month';
                      case 'auto_broll': return 'B-roll Suggestions per Video';
                      case 'direct_publishing': return 'Posts per Day';
                      case 'schedule_publishing': return 'Scheduled Posts per Month';
                      case 'analytics_dashboard': return 'Data Retention (days)';
                      default: return 'Limit';
                    }
                  };

                  const getLimitPlaceholder = (key: string) => {
                    switch (key) {
                      case 'storage_management': return '10';
                      case 'api_access': return '100';
                      case 'ai_clip_generation': return '10';
                      case 'short_to_short': return '5';
                      case 'faceless_video': return '50';
                      case 'auto_broll': return '20';
                      case 'direct_publishing': return '25';
                      case 'schedule_publishing': return '100';
                      case 'analytics_dashboard': return '90';
                      default: return '10';
                    }
                  };

                  return (
                    <div key={f.key} className="space-y-3 p-4 border rounded-lg">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <Label className="text-base font-medium">{f.name}</Label>
                          <p className="text-sm text-gray-500">{f.description}</p>
                        </div>
                        <Switch
                          checked={planFeatures[f.key]?.enabled || false}
                          onCheckedChange={() => handleFeatureToggle(f.key)}
                        />
                      </div>
                      {hasLimit && planFeatures[f.key]?.enabled && (
                        <div>
                          <Label htmlFor={`${f.key}-limit`} className="text-sm text-gray-600">
                            {getLimitLabel(f.key)}
                          </Label>
                          <Input
                            id={`${f.key}-limit`}
                            type="number"
                            min="1"
                            placeholder={getLimitPlaceholder(f.key)}
                            value={planFeatures[f.key]?.limit || ''}
                            onChange={(e) => handleFeatureLimitChange(f.key, parseInt(e.target.value) || 0)}
                            className="mt-1"
                          />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        <div>
          <h4 className="text-lg font-medium mb-4">Storage & Processing</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="storageLimit">Storage Limit (GB) *</Label>
              <Input id="storageLimit" name="storageLimit" type="number" min="1" value={formData.storageLimit} onChange={handleChange} required placeholder="10" className="mt-1" />
            </div>
            <div>
              <Label htmlFor="maxConcurrentRequests">Concurrent Processing *</Label>
              <Input id="maxConcurrentRequests" name="maxConcurrentRequests" type="number" min="1" value={formData.maxConcurrentRequests} onChange={handleChange} required className="mt-1" />
            </div>
          </div>
        </div>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div>
            <Label className="text-base font-medium">Plan Active</Label>
            <p className="text-sm text-gray-500">Enable this plan</p>
          </div>
          <Switch checked={formData.isActive} onCheckedChange={(checked) => handleSwitchChange(checked, 'isActive')} />
        </div>
        <div className="flex items-center justify-between p-4 border rounded-lg">
          <div>
            <Label className="text-base font-medium">Popular Plan</Label>
            <p className="text-sm text-gray-500">Highlight this plan as "Popular"</p>
          </div>
          <Switch checked={formData.isPopular} onCheckedChange={(checked) => handleSwitchChange(checked, 'isPopular')} />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {renderStepIndicator()}
      <div className="space-y-6">
        {currentStep === 1 && renderStep1()}
        {currentStep === 2 && renderStep2()}
        {currentStep === 3 && renderStep3()}
        <DialogFooter className="flex justify-between">
          <div className="flex gap-2">
            {currentStep > 1 && (
              <Button variant="outline" type="button" onClick={handlePrevious}>
                Previous
              </Button>
            )}
            <Button variant="outline" type="button" onClick={onClose}>
              Cancel
            </Button>
          </div>
          <div className="flex gap-2">
            {currentStep < totalSteps ? (
              <Button type="button" onClick={handleNext} className="bg-purple-600 hover:bg-purple-700">
                Next
              </Button>
            ) : (
              <Button type="button" onClick={handleSubmit} disabled={isSubmitting} className="bg-purple-600 hover:bg-purple-700">
                {isSubmitting ? "Saving..." : isNew ? "Create Plan" : "Update Plan"}
              </Button>
            )}
          </div>
        </DialogFooter>
      </div>
    </div>
  );
}

export default function SubscriptionPlansPage() {
  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<SubscriptionPlan | undefined>(undefined);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [planToDelete, setPlanToDelete] = useState<string | null>(null);
  const router = useRouter();

  const fetchSubscriptionPlans = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/subscription-plans');
      if (!response.ok) {
        throw new Error("Failed to fetch subscription plans");
      }
      const data = await response.json();
      setSubscriptionPlans(data.subscriptionPlans || []);
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to load subscription plans"
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchSubscriptionPlans();
  }, []);

  const handleCreatePlan = async (data: any) => {
    try {
      const response = await fetch('/api/admin/subscription-plans/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Failed to create subscription plan");
      }
      toast({ title: "Success", description: "Subscription plan created successfully" });
      setIsDialogOpen(false);
      fetchSubscriptionPlans();
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const handleUpdatePlan = async (data: any) => {
    if (!selectedPlan) return;
    try {
      const response = await fetch(`/api/admin/subscription-plans/${selectedPlan.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update subscription plan");
      }
      toast({ title: "Success", description: "Subscription plan updated successfully" });
      setIsDialogOpen(false);
      setSelectedPlan(undefined);
      fetchSubscriptionPlans();
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const handleDeletePlan = async () => {
    if (!planToDelete) return;
    try {
      const response = await fetch(`/api/admin/subscription-plans/${planToDelete}`, { method: 'DELETE' });
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete subscription plan");
      }
      toast({ title: "Success", description: "Subscription plan deleted successfully" });
      setDeleteDialogOpen(false);
      setPlanToDelete(null);
      fetchSubscriptionPlans();
    } catch (error: any) {
      toast({ variant: "destructive", title: "Error", description: error.message });
    }
  };

  const handleSubmit = (data: any) => {
    if (selectedPlan) {
      handleUpdatePlan(data);
    } else {
      handleCreatePlan(data);
    }
  };

  const handleOpenCreateDialog = () => {
    setSelectedPlan(undefined);
    setIsDialogOpen(true);
  };

  const handleOpenEditDialog = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setIsDialogOpen(true);
  };

  const formatCurrency = (amount: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(amount);

  return (
    <div className="container py-10">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-medium text-gray-800">Subscription Plans</h1>
        <Button className="bg-purple-600 hover:bg-purple-700" onClick={handleOpenCreateDialog}>
          <PlusIcon className="mr-2 h-4 w-4" />
          Create New Plan
        </Button>
      </div>
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="text-gray-500">Loading subscription plans...</div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <Package className="h-5 w-5 mr-2 text-purple-600" />
                  Total Plans
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600">{subscriptionPlans.length}</div>
              </CardContent>
            </Card>
            {/* Other cards... */}
          </div>
          <Card>
            <CardHeader>
              <CardTitle>Subscription Plans</CardTitle>
              <CardDescription>Manage your subscription plans and pricing</CardDescription>
            </CardHeader>
            <CardContent>
              {subscriptionPlans.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center">
                  <Package className="h-12 w-12 text-gray-300 mb-4" />
                  <h3 className="text-lg font-medium text-gray-900 mb-1">No Subscription Plans</h3>
                  <p className="text-gray-500 mb-4">You haven't created any subscription plans yet.</p>
                  <Button onClick={handleOpenCreateDialog}>Create Your First Plan</Button>
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Features</TableHead>
                        <TableHead>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {subscriptionPlans.map((plan) => (
                        <TableRow key={plan.id}>
                          <TableCell>{plan.isActive ? <Badge>Active</Badge> : <Badge variant="outline">Inactive</Badge>}</TableCell>
                          <TableCell className="font-medium">{plan.name}</TableCell>
                          <TableCell>{plan.creditsAllowed} credits</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {plan.planFeatures?.filter(pf => pf.enabled).slice(0, 3).map(pf => (
                                <Badge key={pf.feature.key} variant="secondary">{pf.feature.name}</Badge>
                              )) || (plan.autoCaptions && <Badge>Captions</Badge>)}
                            </div>
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="icon" onClick={() => handleOpenEditDialog(plan)}>
                              <Pencil1Icon className="h-4 w-4" />
                            </Button>
                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button variant="ghost" size="icon">
                                  <TrashIcon className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Plan?</AlertDialogTitle>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction onClick={() => handleDeletePlan()}>Delete</AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
              <DialogHeader>
                <DialogTitle>{!selectedPlan ? "Create New Plan" : "Edit Plan"}</DialogTitle>
              </DialogHeader>
              <SubscriptionPlanForm
                plan={selectedPlan}
                onSubmit={handleSubmit}
                onClose={() => setIsDialogOpen(false)}
                isNew={!selectedPlan}
              />
            </DialogContent>
          </Dialog>
        </>
      )}
    </div>
  );
}
