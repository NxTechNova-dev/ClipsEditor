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
import { PlusIcon, Pencil1Icon, TrashIcon, DotFilledIcon } from "@radix-ui/react-icons";
import { CreditCard, Package, Settings, Users, Video, Clock, Zap } from "lucide-react";
import { convertCreditsToLimits, formatCreditConversion } from "@/lib/credit-utils";

// Types for subscription plan data
interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  features: string[];
  
  // Legacy fields
  minutesAllowed: number;
  
  // New credit system
  creditsAllowed: number;
  
  // Feature gating
  maxSocialAccounts: number;
  autoCaptions: boolean;
  premiumTemplates: boolean;
  noWatermark: boolean;
  
  maxFileSize: number;
  storageLimit: number; // Changed from storageDuration
  maxConcurrentRequests: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

// Form for creating/editing subscription plans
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
  const [formData, setFormData] = useState<any>({
    name: plan?.name || "",
    description: plan?.description || "",
    monthlyPrice: plan?.monthlyPrice || 0,
    yearlyPrice: plan?.yearlyPrice || 0,
    features: plan?.features?.join("\n") || "",
    
    // New credit system
    creditsAllowed: plan?.creditsAllowed || 1000,
    
    // Feature gating
    maxSocialAccounts: plan?.maxSocialAccounts || 1,
    autoCaptions: plan?.autoCaptions || false,
    premiumTemplates: plan?.premiumTemplates || false,
    noWatermark: plan?.noWatermark || false,
    
    // Legacy fields (for backwards compatibility)
    minutesAllowed: plan?.minutesAllowed || 60,
    
    maxFileSize: plan?.maxFileSize || 100,
    storageLimit: plan?.storageLimit || 1,
    maxConcurrentRequests: plan?.maxConcurrentRequests || 2,
    isActive: plan?.isActive !== undefined ? plan.isActive : true
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const totalSteps = 3;
  
  // Calculate credit conversion for display
  const creditConversion = convertCreditsToLimits(
    parseInt(formData.creditsAllowed) || 0,
    {
      autoCaptions: formData.autoCaptions,
      noWatermark: formData.noWatermark
    }
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData({ ...formData, [name]: value });
  };

  const handleSwitchChange = (checked: boolean, field: string) => {
    setFormData({ ...formData, [field]: checked });
  };

  const handleNext = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    console.log('Navigating to next step:', currentStep + 1);
    if (currentStep < totalSteps) {
      setCurrentStep(currentStep + 1);
    }
  };

  const handlePrevious = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    console.log('Form submit triggered - Current step:', currentStep);
    setIsSubmitting(true);

    // Prepare data for submission
    const featuresArray = formData.features.split("\n").filter((f: string) => f.trim() !== "");
    
    // Add default features if none provided
    const finalFeatures = featuresArray.length > 0 ? featuresArray : [
      "Access to video processing",
      "Cloud storage",
      "Customer support"
    ];
    
    const submitData = {
      ...formData,
      features: finalFeatures,
      monthlyPrice: parseFloat(formData.monthlyPrice),
      yearlyPrice: parseFloat(formData.yearlyPrice),
      maxFileSize: parseInt(formData.maxFileSize),
      maxConcurrentRequests: parseInt(formData.maxConcurrentRequests),
      storageLimit: parseInt(formData.storageLimit),
      creditsAllowed: parseInt(formData.creditsAllowed),
      maxSocialAccounts: parseInt(formData.maxSocialAccounts),
      // Keep legacy field for migration purposes
      minutesAllowed: parseInt(formData.minutesAllowed) || 60
    };

    try {
      await onSubmit(submitData);
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateStep = (step: number) => {
    switch (step) {
      case 1:
        return formData.name.trim() !== "" && formData.description.trim() !== "";
      case 2:
        return formData.creditsAllowed > 0 && formData.monthlyPrice >= 0 && formData.yearlyPrice >= 0;
      case 3:
        return true; // All fields in step 3 have defaults
      default:
        return true;
    }
  };

  const renderStepIndicator = () => {
    return (
      <div className="flex items-center justify-center mb-8">
        {[1, 2, 3].map((step) => {
          const isActive = currentStep === step;
          const isCompleted = currentStep > step;
          const stepTitles = ["Basic Info", "Credits & Pricing", "Features & Settings"];
          
          return (
            <div key={step} className="flex items-center">
              <div className={`flex flex-col items-center`}>
                <div className={`w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium border-2 ${
                  isCompleted 
                    ? 'bg-purple-600 text-white border-purple-600' 
                    : isActive 
                    ? 'border-purple-600 text-purple-600 bg-white' 
                    : 'border-gray-300 text-gray-400 bg-white'
                }`}>
                  {isCompleted ? '✓' : step}
                </div>
                <div className={`mt-2 text-xs font-medium ${
                  isActive ? 'text-purple-600' : 'text-gray-500'
                }`}>
                  {stepTitles[step - 1]}
                </div>
              </div>
              {step < 3 && (
                <div className={`w-16 h-0.5 mx-4 ${
                  currentStep > step ? 'bg-purple-600' : 'bg-gray-300'
                }`} />
              )}
            </div>
          );
        })}
      </div>
    );
  };

  const renderStep1 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Basic Information</h3>
        <p className="text-gray-600">Enter the basic details for your subscription plan</p>
      </div>
      
      <div className="space-y-4">
        <div>
          <Label htmlFor="name">Plan Name *</Label>
          <Input
            id="name"
            name="name"
            value={formData.name}
            onChange={handleChange}
            required
            placeholder="e.g. Pro Plan"
            className="mt-1"
          />
        </div>
        
        <div>
          <Label htmlFor="description">Description *</Label>
          <Textarea
            id="description"
            name="description"
            value={formData.description}
            onChange={handleChange}
            required
            placeholder="Brief description of this plan"
            rows={4}
            className="mt-1"
          />
        </div>
      </div>
    </div>
  );

  const renderStep2 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Credits & Pricing</h3>
        <p className="text-gray-600">Set up the credit allocation and pricing structure</p>
      </div>
      
      <div className="space-y-4">
        <div>
          <Label htmlFor="creditsAllowed">Credits Included *</Label>
          <Input
            id="creditsAllowed"
            name="creditsAllowed"
            type="number"
            min="1"
            value={formData.creditsAllowed}
            onChange={handleChange}
            required
            placeholder="1000"
            className="mt-1"
          />
          <div className="text-sm text-gray-500 mt-1">
            {formatCreditConversion(creditConversion)}
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="monthlyPrice">Monthly Price ($) *</Label>
            <Input
              id="monthlyPrice"
              name="monthlyPrice"
              type="number"
              min="0"
              step="0.01"
              value={formData.monthlyPrice}
              onChange={handleChange}
              required
              className="mt-1"
            />
          </div>
          
          <div>
            <Label htmlFor="yearlyPrice">Yearly Price ($) *</Label>
            <Input
              id="yearlyPrice"
              name="yearlyPrice"
              type="number"
              min="0"
              step="0.01"
              value={formData.yearlyPrice}
              onChange={handleChange}
              required
              className="mt-1"
            />
          </div>
        </div>
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <Label htmlFor="maxSocialAccounts">Social Platforms Limit *</Label>
            <Input
              id="maxSocialAccounts"
              name="maxSocialAccounts"
              type="number"
              min="1"
              value={formData.maxSocialAccounts}
              onChange={handleChange}
              required
              placeholder="3"
              className="mt-1"
            />
            <div className="text-sm text-gray-500 mt-1">
              Number of social accounts user can connect
            </div>
          </div>
          
          <div>
            <Label htmlFor="maxFileSize">Max File Size (MB) *</Label>
            <Input
              id="maxFileSize"
              name="maxFileSize"
              type="number"
              min="1"
              value={formData.maxFileSize}
              onChange={handleChange}
              required
              className="mt-1"
            />
          </div>
        </div>
      </div>
    </div>
  );

  const renderStep3 = () => (
    <div className="space-y-6">
      <div className="text-center">
        <h3 className="text-2xl font-bold text-gray-900 mb-2">Features & Settings</h3>
        <p className="text-gray-600">Configure advanced features and plan settings</p>
      </div>
      
      <div className="space-y-6">
        <div>
          <h4 className="text-lg font-medium mb-4">Feature Toggles</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <Label htmlFor="autoCaptions" className="text-base font-medium">Auto Captions</Label>
                <p className="text-sm text-gray-500">Generate captions automatically</p>
              </div>
              <Switch
                id="autoCaptions"
                checked={formData.autoCaptions}
                onCheckedChange={(checked) => handleSwitchChange(checked, 'autoCaptions')}
              />
            </div>
            
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <Label htmlFor="premiumTemplates" className="text-base font-medium">Premium Templates</Label>
                <p className="text-sm text-gray-500">Access to premium templates</p>
              </div>
              <Switch
                id="premiumTemplates"
                checked={formData.premiumTemplates}
                onCheckedChange={(checked) => handleSwitchChange(checked, 'premiumTemplates')}
              />
            </div>
            
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <Label htmlFor="noWatermark" className="text-base font-medium">No Watermark</Label>
                <p className="text-sm text-gray-500">Remove watermarks (3x credits)</p>
              </div>
              <Switch
                id="noWatermark"
                checked={formData.noWatermark}
                onCheckedChange={(checked) => handleSwitchChange(checked, 'noWatermark')}
              />
            </div>
            
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div>
                <Label htmlFor="isActive" className="text-base font-medium">Plan Active</Label>
                <p className="text-sm text-gray-500">Enable this plan</p>
              </div>
              <Switch
                id="isActive"
                checked={formData.isActive}
                onCheckedChange={(checked) => handleSwitchChange(checked, 'isActive')}
              />
            </div>
          </div>
        </div>
        
        <div>
          <h4 className="text-lg font-medium mb-4">Storage & Processing</h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="storageLimit">Storage Limit (GB) *</Label>
              <Input
                id="storageLimit"
                name="storageLimit"
                type="number"
                min="1"
                value={formData.storageLimit}
                onChange={handleChange}
                required
                placeholder="10"
                className="mt-1"
              />
            </div>
            
            <div>
              <Label htmlFor="maxConcurrentRequests">Concurrent Processing *</Label>
              <Input
                id="maxConcurrentRequests"
                name="maxConcurrentRequests"
                type="number"
                min="1"
                value={formData.maxConcurrentRequests}
                onChange={handleChange}
                required
                className="mt-1"
              />
            </div>
          </div>
        </div>
        
        <div>
          <Label htmlFor="features">Additional Features (Optional)</Label>
          <Textarea
            id="features"
            name="features"
            value={formData.features}
            onChange={handleChange}
            placeholder="List additional features, one per line\n\nLeave empty to use defaults:\n• Access to video processing\n• Cloud storage\n• Customer support"
            rows={4}
            className="mt-1"
          />
          <div className="text-sm text-gray-500 mt-1">
            These will be displayed as bullet points in the plan details. Default features will be added if none provided.
          </div>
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
              <Button 
                type="button" 
                onClick={handleNext}
                disabled={!validateStep(currentStep)}
                className="bg-purple-600 hover:bg-purple-700"
              >
                Next
              </Button>
            ) : (
              <Button 
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  handleSubmit(e as any);
                }}
                disabled={isSubmitting}
                className="bg-purple-600 hover:bg-purple-700"
              >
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

  // Fetch subscription plans
  const fetchSubscriptionPlans = async () => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/admin/subscription-plans');
      
      if (!response.ok) {
        throw new Error("Failed to fetch subscription plans");
      }
      
      const data = await response.json();
      setSubscriptionPlans(data.subscriptionPlans);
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
  
  // Load subscription plans on initial render
  useEffect(() => {
    fetchSubscriptionPlans();
  }, []);
  
  // Handle creating a new subscription plan
  const handleCreatePlan = async (data: any) => {
    try {
      // Use the specific create endpoint for better error handling
      const response = await fetch('/api/admin/subscription-plans/create', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || result.details || "Failed to create subscription plan");
      }
      
      toast({
        title: "Success",
        description: "Subscription plan created successfully"
      });
      
      setIsDialogOpen(false);
      fetchSubscriptionPlans();
    } catch (error: any) {
      console.error("Error details:", error);
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to create subscription plan"
      });
    }
  };
  
  // Handle updating a subscription plan
  const handleUpdatePlan = async (data: any) => {
    if (!selectedPlan) return;
    
    try {
      const response = await fetch(`/api/admin/subscription-plans/${selectedPlan.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to update subscription plan");
      }
      
      toast({
        title: "Success",
        description: "Subscription plan updated successfully"
      });
      
      setIsDialogOpen(false);
      setSelectedPlan(undefined);
      fetchSubscriptionPlans();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to update subscription plan"
      });
    }
  };
  
  // Handle deleting a subscription plan
  const handleDeletePlan = async () => {
    if (!planToDelete) return;
    
    try {
      const response = await fetch(`/api/admin/subscription-plans/${planToDelete}`, {
        method: 'DELETE',
      });
      
      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "Failed to delete subscription plan");
      }
      
      toast({
        title: "Success",
        description: "Subscription plan deleted successfully"
      });
      
      setDeleteDialogOpen(false);
      setPlanToDelete(null);
      fetchSubscriptionPlans();
    } catch (error: any) {
      toast({
        variant: "destructive",
        title: "Error",
        description: error.message || "Failed to delete subscription plan"
      });
    }
  };
  
  // Handle form submission (create or update)
  const handleSubmit = (data: any) => {
    if (selectedPlan) {
      handleUpdatePlan(data);
    } else {
      handleCreatePlan(data);
    }
  };
  
  // Open dialog for creating a new plan
  const handleOpenCreateDialog = () => {
    setSelectedPlan(undefined);
    setIsDialogOpen(true);
  };
  
  // Open dialog for editing an existing plan
  const handleOpenEditDialog = (plan: SubscriptionPlan) => {
    setSelectedPlan(plan);
    setIsDialogOpen(true);
  };
  
  // Format currency
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      minimumFractionDigits: 2
    }).format(amount);
  };
  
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
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <Settings className="h-5 w-5 mr-2 text-purple-600" />
                  Active Plans
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600">
                  {subscriptionPlans.filter(plan => plan.isActive).length}
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <CreditCard className="h-5 w-5 mr-2 text-purple-600" />
                  Lowest Price
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600">
                  {subscriptionPlans.length > 0 
                    ? formatCurrency(Math.min(...subscriptionPlans.map(p => p.monthlyPrice)))
                    : '$0.00'
                  }
                </div>
                <div className="text-sm text-gray-500">Monthly</div>
              </CardContent>
            </Card>
            
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-lg flex items-center">
                  <Users className="h-5 w-5 mr-2 text-purple-600" />
                  Highest Price
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="text-3xl font-bold text-purple-600">
                  {subscriptionPlans.length > 0 
                    ? formatCurrency(Math.max(...subscriptionPlans.map(p => p.monthlyPrice)))
                    : '$0.00'
                  }
                </div>
                <div className="text-sm text-gray-500">Monthly</div>
              </CardContent>
            </Card>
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
                  <Button onClick={handleOpenCreateDialog}>
                    Create Your First Plan
                  </Button>
                </div>
              ) : (
                <div className="rounded-md border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Status</TableHead>
                        <TableHead>Name</TableHead>
                        <TableHead>Description</TableHead>
                        <TableHead>Monthly Price</TableHead>
                        <TableHead>Yearly Price</TableHead>
                        <TableHead>Credits</TableHead>
                        <TableHead>Social Accounts</TableHead>
                        <TableHead>Features</TableHead>
                        <TableHead>Storage</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {subscriptionPlans.map((plan) => {
                        const planConversion = convertCreditsToLimits(
                          plan.creditsAllowed || 0,
                          {
                            autoCaptions: plan.autoCaptions,
                            noWatermark: plan.noWatermark
                          }
                        );
                        
                        return (
                        <TableRow key={plan.id}>
                          <TableCell>
                            {plan.isActive ? (
                              <Badge className="bg-green-100 text-green-800 hover:bg-green-100 border-green-800">
                                Active
                              </Badge>
                            ) : (
                              <Badge variant="outline" className="text-gray-500">
                                Inactive
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell className="font-medium">{plan.name}</TableCell>
                          <TableCell className="max-w-xs truncate">{plan.description}</TableCell>
                          <TableCell>{formatCurrency(plan.monthlyPrice)}</TableCell>
                          <TableCell>{formatCurrency(plan.yearlyPrice)}</TableCell>
                          <TableCell>
                            <div className="font-medium">{plan.creditsAllowed || 0} credits</div>
                            <div className="text-sm text-gray-500">
                              ≈ {planConversion.inputMinutes}min • {planConversion.reels} reels
                            </div>
                          </TableCell>
                          <TableCell>{plan.maxSocialAccounts || 1}</TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {plan.autoCaptions && (
                                <Badge variant="secondary" className="text-xs">Captions</Badge>
                              )}
                              {plan.premiumTemplates && (
                                <Badge variant="secondary" className="text-xs">Templates</Badge>
                              )}
                              {plan.noWatermark && (
                                <Badge variant="secondary" className="text-xs">No Watermark</Badge>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{plan.storageLimit || 1} GB</TableCell>
                          <TableCell className="text-right">
                            <Button 
                              variant="ghost" 
                              size="icon"
                              onClick={() => handleOpenEditDialog(plan)}
                              className="h-8 w-8"
                            >
                              <Pencil1Icon className="h-4 w-4" />
                            </Button>
                            <AlertDialog open={deleteDialogOpen && planToDelete === plan.id} onOpenChange={(open) => {
                              if (!open) setPlanToDelete(null);
                              setDeleteDialogOpen(open);
                            }}>
                              <AlertDialogTrigger asChild>
                                <Button 
                                  variant="ghost" 
                                  size="icon"
                                  className="h-8 w-8 text-gray-500 hover:text-red-500"
                                  onClick={() => {
                                    setPlanToDelete(plan.id);
                                    setDeleteDialogOpen(true);
                                  }}
                                >
                                  <TrashIcon className="h-4 w-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Delete Subscription Plan</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    Are you sure you want to delete the {plan.name} plan? This action cannot be undone.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction 
                                    onClick={handleDeletePlan}
                                    className="bg-red-500 hover:bg-red-600"
                                  >
                                    Delete
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
          
          {/* Create/Edit Dialog */}
          <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <DialogContent className="sm:max-w-[700px]">
              <DialogHeader>
                <DialogTitle>{selectedPlan ? "Edit Subscription Plan" : "Create New Subscription Plan"}</DialogTitle>
                <DialogDescription>
                  {selectedPlan 
                    ? "Update the details of this subscription plan" 
                    : "Set up a new subscription plan for your users"}
                </DialogDescription>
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