'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Star, Zap, Shield, Clock, Users } from 'lucide-react';
import HomeHeader from '@/components/HomeHeader';

interface LifetimePlan {
  id: string;
  name: string;
  description: string;
  lifetimePrice: number;
  features: string[];
  creditsAllowed: number;
  storageLimit: number;
  maxSocialAccounts: number;
}

export default function LifetimePage() {
  const [lifetimePlans, setLifetimePlans] = useState<LifetimePlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchLifetimePlans();
  }, []);

  const fetchLifetimePlans = async () => {
    try {
      const response = await fetch('/api/subscription-plans?lifetime=true');
      if (response.ok) {
        const data = await response.json();
        setLifetimePlans(data.plans || []);
      }
    } catch (error) {
      console.error('Error fetching lifetime plans:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePurchase = (planId: string) => {
    // Redirect to Stripe checkout for lifetime plan
    router.push(`/checkout/lifetime/${planId}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-50 via-white to-blue-50">
      <HomeHeader />

      {/* Hero Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white px-4 py-2 rounded-full text-sm font-medium mb-6">
            <Star className="h-4 w-4" />
            LIMITED TIME OFFER
          </div>

          <h1 className="text-5xl md:text-7xl font-bold bg-gradient-to-r from-purple-600 via-blue-600 to-purple-800 bg-clip-text text-transparent mb-6">
            Lifetime Access
          </h1>

          <p className="text-xl md:text-2xl text-gray-600 mb-8 max-w-3xl mx-auto">
            Pay once, use forever. Unlock unlimited potential with our lifetime deal.
            No monthly fees, no recurring charges - just endless creativity.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mb-12">
            <div className="flex items-center gap-2 text-lg font-semibold text-green-600">
              <CheckCircle className="h-6 w-6" />
              Never Expires
            </div>
            <div className="flex items-center gap-2 text-lg font-semibold text-blue-600">
              <Zap className="h-6 w-6" />
              All Features Included
            </div>
            <div className="flex items-center gap-2 text-lg font-semibold text-purple-600">
              <Shield className="h-6 w-6" />
              30-Day Money Back
            </div>
          </div>
        </div>
      </section>

      {/* Benefits Section */}
      <section className="py-16 px-4 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-12">
            Why Choose Lifetime Access?
          </h2>

          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="h-8 w-8 text-green-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Pay Once, Use Forever</h3>
              <p className="text-gray-600">
                No monthly subscriptions. No recurring payments. Your investment lasts a lifetime.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Zap className="h-8 w-8 text-blue-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">All Features Unlocked</h3>
              <p className="text-gray-600">
                Access every feature, every tool, every capability. No feature gating, no limitations.
              </p>
            </div>

            <div className="text-center">
              <div className="w-16 h-16 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Users className="h-8 w-8 text-purple-600" />
              </div>
              <h3 className="text-xl font-semibold mb-2">Future-Proof</h3>
              <p className="text-gray-600">
                Get lifetime access to all future features and updates. Your plan grows with us.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="py-20 px-4">
        <div className="max-w-6xl mx-auto">
          <h2 className="text-3xl md:text-4xl font-bold text-center mb-12">
            Choose Your Lifetime Plan
          </h2>

          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
            </div>
          ) : lifetimePlans.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-600">No lifetime plans available at the moment.</p>
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
              {lifetimePlans.map((plan) => (
                <Card key={plan.id} className="relative overflow-hidden border-2 hover:border-purple-300 transition-all duration-300">
                  <div className="absolute top-0 right-0 bg-gradient-to-l from-purple-600 to-blue-600 text-white px-3 py-1 text-xs font-bold rounded-bl-lg">
                    LIFETIME
                  </div>

                  <CardHeader className="text-center pb-4">
                    <CardTitle className="text-2xl">{plan.name}</CardTitle>
                    <CardDescription className="text-base">{plan.description}</CardDescription>
                    <div className="mt-4">
                      <span className="text-4xl font-bold text-purple-600">${plan.lifetimePrice}</span>
                      <span className="text-gray-500 ml-1">one-time</span>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <span>Credits Included:</span>
                        <span className="font-semibold">{plan.creditsAllowed.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Storage Limit:</span>
                        <span className="font-semibold">{plan.storageLimit}GB</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span>Social Accounts:</span>
                        <span className="font-semibold">{plan.maxSocialAccounts}</span>
                      </div>
                    </div>

                    <div className="border-t pt-4">
                      <h4 className="font-semibold mb-3">Features Included:</h4>
                      <div className="space-y-2">
                        {plan.features.slice(0, 6).map((feature, index) => (
                          <div key={index} className="flex items-center gap-2 text-sm">
                            <CheckCircle className="h-4 w-4 text-green-500 flex-shrink-0" />
                            <span>{feature}</span>
                          </div>
                        ))}
                        {plan.features.length > 6 && (
                          <div className="text-sm text-gray-500">
                            +{plan.features.length - 6} more features
                          </div>
                        )}
                      </div>
                    </div>

                    <Button
                      className="w-full bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white font-semibold py-3"
                      onClick={() => handlePurchase(plan.id)}
                    >
                      Get Lifetime Access - ${plan.lifetimePrice}
                    </Button>

                    <p className="text-xs text-center text-gray-500">
                      30-day money-back guarantee
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* FAQ Section */}
      <section className="py-16 px-4 bg-gray-50">
        <div className="max-w-4xl mx-auto">
          <h2 className="text-3xl font-bold text-center mb-12">
            Frequently Asked Questions
          </h2>

          <div className="space-y-6">
            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">What does lifetime access include?</h3>
              <p className="text-gray-600">
                Lifetime access includes all current features and any future features we add.
                You'll have unlimited use of the platform with the credits and storage included in your plan.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">What happens when I run out of credits?</h3>
              <p className="text-gray-600">
                When you run out of credits, you can purchase additional credit packs at any time.
                Credits are consumed for video processing, but your lifetime access to features never expires.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">Can I upgrade my storage later?</h3>
              <p className="text-gray-600">
                Yes! You can purchase additional storage space as an add-on whenever you need it.
                Storage limits are flexible and can be increased at any time.
              </p>
            </div>

            <div className="bg-white rounded-lg p-6 shadow-sm">
              <h3 className="font-semibold text-lg mb-2">What's the money-back guarantee?</h3>
              <p className="text-gray-600">
                We offer a 30-day money-back guarantee. If you're not satisfied with your lifetime access,
                contact our support team within 30 days for a full refund.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-20 px-4 bg-gradient-to-r from-purple-600 to-blue-600 text-white">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl md:text-4xl font-bold mb-6">
            Don't Miss This Limited-Time Offer
          </h2>
          <p className="text-xl mb-8 opacity-90">
            Lifetime access won't be available forever. Secure your spot in the creative revolution today.
          </p>
          <Button
            size="lg"
            className="bg-white text-purple-600 hover:bg-gray-100 font-semibold px-8 py-4 text-lg"
            onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
          >
            Get Lifetime Access Now
          </Button>
        </div>
      </section>
    </div>
  );
}
