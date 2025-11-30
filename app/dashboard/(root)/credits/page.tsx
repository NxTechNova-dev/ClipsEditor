'use client';

import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from '@/hooks/use-toast';
import { useSession } from 'next-auth/react';
import {
  CreditCard,
  ShoppingCart,
  Zap,
  Video,
  Image,
  Globe,
  BarChart3,
  Sparkles,
  Headphones,
  AlertTriangle,
  CheckCircle,
  DollarSign,
  TrendingUp
} from 'lucide-react';

interface FeaturePricing {
  id: string;
  featureKey: string;
  name: string;
  description: string;
  price: number;
  unit: string;
  isActive: boolean;
}

interface UserCredits {
  credits: number;
  storageLimit: number;
  maxConcurrentRequests: number;
}

export default function CreditsPage() {
  const { data: session } = useSession();
  const [pricings, setPricings] = useState<FeaturePricing[]>([]);
  const [userCredits, setUserCredits] = useState<UserCredits | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedPricing, setSelectedPricing] = useState<FeaturePricing | null>(null);
  const [purchaseQuantity, setPurchaseQuantity] = useState(1);
  const [isPurchaseDialogOpen, setIsPurchaseDialogOpen] = useState(false);
  const [isPurchasing, setIsPurchasing] = useState(false);

  useEffect(() => {
    fetchPricings();
    fetchUserCredits();
  }, []);

  const fetchPricings = async () => {
    try {
      const response = await fetch('/api/admin/feature-pricing');
      if (response.ok) {
        const data = await response.json();
        setPricings(data.pricings.filter((p: FeaturePricing) => p.isActive));
      }
    } catch (error) {
      console.error('Error fetching pricings:', error);
    }
  };

  const fetchUserCredits = async () => {
    try {
      const response = await fetch('/api/user/credits');
      if (response.ok) {
        const data = await response.json();
        setUserCredits(data);
      }
    } catch (error) {
      console.error('Error fetching user credits:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurchaseClick = (pricing: FeaturePricing) => {
    setSelectedPricing(pricing);
    setPurchaseQuantity(1);
    setIsPurchaseDialogOpen(true);
  };

  const handlePurchase = async () => {
    if (!selectedPricing) return;

    setIsPurchasing(true);
    try {
      const response = await fetch('/api/admin/feature-pricing/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          featureKey: selectedPricing.featureKey,
          quantity: purchaseQuantity,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        // Redirect to Stripe checkout
        window.location.href = data.checkoutUrl;
      } else {
        const error = await response.json();
        toast({
          variant: "destructive",
          title: "Purchase Failed",
          description: error.error || "Failed to initiate purchase"
        });
      }
    } catch (error) {
      toast({
        variant: "destructive",
        title: "Error",
        description: "Network error occurred"
      });
    } finally {
      setIsPurchasing(false);
    }
  };

  const getPricingIcon = (featureKey: string) => {
    switch (featureKey) {
      case 'video_credits': return <Zap className="h-6 w-6" />;
      case 'ai_clip_credits': return <Video className="h-6 w-6" />;
      case 'faceless_credits': return <Image className="h-6 w-6" />;
      case 'publishing_credits': return <Globe className="h-6 w-6" />;
      case 'scheduling_credits': return <BarChart3 className="h-6 w-6" />;
      case 'storage_upgrade': return <TrendingUp className="h-6 w-6" />;
      case 'analytics_premium': return <BarChart3 className="h-6 w-6" />;
      case 'templates_premium': return <Sparkles className="h-6 w-6" />;
      case 'priority_support': return <Headphones className="h-6 w-6" />;
      default: return <CreditCard className="h-6 w-6" />;
    }
  };

  const getPricingColor = (featureKey: string) => {
    switch (featureKey) {
      case 'video_credits': return 'border-blue-200 bg-blue-50';
      case 'ai_clip_credits': return 'border-purple-200 bg-purple-50';
      case 'faceless_credits': return 'border-indigo-200 bg-indigo-50';
      case 'publishing_credits': return 'border-green-200 bg-green-50';
      case 'storage_upgrade': return 'border-orange-200 bg-orange-50';
      default: return 'border-gray-200 bg-gray-50';
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-4">Purchase Credits & Add-ons</h1>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Boost your creativity with additional credits and premium features.
          All purchases are processed securely through Stripe.
        </p>
      </div>

      {/* Current Credits Status */}
      {userCredits && (
        <Card className="mb-8 border-green-200 bg-green-50">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Zap className="h-5 w-5 text-green-600" />
              Your Current Credits
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">{userCredits.credits.toLocaleString()}</div>
                <div className="text-sm text-green-700">Available Credits</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">{(userCredits.storageLimit / (1024 * 1024 * 1024)).toFixed(1)}GB</div>
                <div className="text-sm text-blue-700">Storage Limit</div>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">{userCredits.maxConcurrentRequests}</div>
                <div className="text-sm text-purple-700">Concurrent Requests</div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Pricing Cards */}
      <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
        {pricings.map((pricing) => (
          <Card key={pricing.id} className={`hover:shadow-lg transition-all duration-200 ${getPricingColor(pricing.featureKey)}`}>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center ${getPricingColor(pricing.featureKey).includes('blue') ? 'bg-blue-100' : getPricingColor(pricing.featureKey).includes('purple') ? 'bg-purple-100' : getPricingColor(pricing.featureKey).includes('indigo') ? 'bg-indigo-100' : getPricingColor(pricing.featureKey).includes('green') ? 'bg-green-100' : 'bg-orange-100'}`}>
                  {getPricingIcon(pricing.featureKey)}
                </div>
                <Badge variant="secondary">${pricing.price}/{pricing.unit}</Badge>
              </div>
              <CardTitle className="text-xl">{pricing.name}</CardTitle>
              <CardDescription>{pricing.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between">
                <div className="text-2xl font-bold text-gray-900">
                  ${pricing.price}
                  <span className="text-sm text-gray-500 ml-1">per {pricing.unit}</span>
                </div>
                <Button
                  onClick={() => handlePurchaseClick(pricing)}
                  className="flex items-center gap-2"
                >
                  <ShoppingCart className="h-4 w-4" />
                  Buy Now
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Credit Usage Guide */}
      <Card className="mb-8">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-500" />
            How Credits Are Used
          </CardTitle>
          <CardDescription>
            Understanding credit consumption helps you plan your usage
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid md:grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold mb-3">Video Processing Costs</h4>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between">
                  <span>AI Clip Generation:</span>
                  <Badge variant="outline">2 credits per clip</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Faceless Video:</span>
                  <Badge variant="outline">5 credits per video</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Video Editing:</span>
                  <Badge variant="outline">1 credit per minute</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Social Publishing:</span>
                  <Badge variant="outline">1 credit per post</Badge>
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold mb-3">Premium Features</h4>
              <ul className="space-y-2 text-sm">
                <li className="flex justify-between">
                  <span>Priority Support:</span>
                  <Badge variant="outline">$49/month</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Advanced Analytics:</span>
                  <Badge variant="outline">$29/month</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Premium Templates:</span>
                  <Badge variant="outline">$19/month</Badge>
                </li>
                <li className="flex justify-between">
                  <span>Storage Upgrade:</span>
                  <Badge variant="outline">$2/GB</Badge>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Purchase Dialog */}
      <Dialog open={isPurchaseDialogOpen} onOpenChange={setIsPurchaseDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Purchase {selectedPricing?.name}</DialogTitle>
            <DialogDescription>
              {selectedPricing?.description}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            <div>
              <Label htmlFor="quantity">Quantity</Label>
              <Input
                id="quantity"
                type="number"
                min="1"
                value={purchaseQuantity}
                onChange={(e) => setPurchaseQuantity(parseInt(e.target.value) || 1)}
              />
            </div>

            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="text-sm text-gray-600 space-y-1">
                <div>Price per unit: <strong>${selectedPricing?.price}</strong></div>
                <div>Quantity: <strong>{purchaseQuantity}</strong></div>
                <div className="border-t pt-2 mt-2">
                  <div className="text-lg font-bold">
                    Total: ${selectedPricing ? (selectedPricing.price * purchaseQuantity).toFixed(2) : '0.00'}
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-blue-50 p-4 rounded-lg">
              <div className="text-sm text-blue-800">
                <strong>Secure Payment:</strong> All transactions are processed securely through Stripe.
                You will be redirected to complete your payment.
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsPurchaseDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handlePurchase} disabled={isPurchasing}>
              {isPurchasing ? (
                <>
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                  Processing...
                </>
              ) : (
                <>
                  <CreditCard className="h-4 w-4 mr-2" />
                  Proceed to Payment
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
