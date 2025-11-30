'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import HomeHeader from '@/components/HomeHeader';
import { Button } from '@/components/ui/button';
import { Crown, ArrowRight, Shield, CheckCircle } from 'lucide-react';

interface LifetimePlan {
  id: string;
  name: string;
  description: string;
  lifetimePrice: number;
  creditsAllowed: number;
  storageLimit: number;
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
    router.push(`/checkout/lifetime/${planId}`);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50">
      <HomeHeader />

      <section className="relative overflow-hidden bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 text-white min-h-screen flex items-center">
        <div className="absolute inset-0 bg-black/20"></div>
        
        <div className="relative max-w-7xl mx-auto px-4 py-20 lg:py-32">
          <div className="text-center max-w-6xl mx-auto">
            <div className="mb-6">
              <h1 className="text-6xl md:text-8xl lg:text-9xl font-black mb-4 leading-tight">
                <span className="bg-gradient-to-r from-yellow-400 via-pink-500 to-purple-400 bg-clip-text text-transparent">
                  LIFETIME
                </span>
                <br />
                <span className="text-white text-5xl md:text-7xl lg:text-8xl drop-shadow-2xl">
                  ACCESS TO
                </span>
                <br />
                <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent text-4xl md:text-6xl lg:text-7xl">
                  EDITUR AI
                </span>
              </h1>
            </div>

            <div className="bg-gradient-to-r from-black/30 to-purple-900/30 backdrop-blur-sm rounded-3xl p-8 mb-8 border border-white/10">
              <div className="grid md:grid-cols-3 gap-6 text-center">
                <div>
                  <div className="text-5xl font-black text-yellow-400 mb-2">$2,997</div>
                  <div className="text-gray-200">One-Time Payment</div>
                </div>
                <div>
                  <div className="text-5xl font-black text-green-400 mb-2">$35,964</div>
                  <div className="text-gray-200">Money Saved vs Monthly</div>
                </div>
                <div>
                  <div className="text-5xl font-black text-blue-400 mb-2">∞</div>
                  <div className="text-gray-200">Lifetime Access</div>
                </div>
              </div>
            </div>

            <p className="text-xl md:text-2xl lg:text-3xl text-gray-200 mb-8 max-w-4xl mx-auto leading-relaxed">
              Stop paying monthly subscriptions forever. Get everything you need to create viral content
              that drives millions of views and builds your brand into a powerhouse.
            </p>

            <div className="mb-8">
              <Button
                size="lg"
                className="bg-gradient-to-r from-yellow-400 to-orange-500 hover:from-yellow-500 hover:to-orange-600 text-black font-black text-2xl px-12 py-6 rounded-full shadow-2xl transform hover:scale-105 transition-all duration-200 mb-4"
                onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })}
              >
                <Crown className="mr-4 h-8 w-8" />
                GET LIFETIME ACCESS NOW
                <ArrowRight className="ml-4 h-8 w-8" />
              </Button>
            </div>

            <div className="flex flex-wrap justify-center items-center gap-6 text-sm text-gray-300">
              <div className="flex items-center gap-1">
                <Shield className="h-4 w-4 text-green-400" />
                <span>60-Day Money-Back Guarantee</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle className="h-4 w-4 text-green-400" />
                <span>No Setup Fees</span>
              </div>
              <div className="flex items-center gap-1">
                <CheckCircle className="h-4 w-4 text-green-400" />
                <span>Cancel Anytime</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="pricing" className="py-20 px-4 bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-6xl font-black text-white mb-6">
              Limited-Time Lifetime Deal
            </h2>
            <p className="text-xl text-gray-200 max-w-3xl mx-auto mb-8">
              This exclusive pricing won't be available forever.
              Early adopters get the best deal of their lives.
            </p>
          </div>

          {isLoading ? (
            <div className="flex justify-center items-center h-64">
              <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-yellow-400"></div>
            </div>
          ) : lifetimePlans.length === 0 ? (
            <div className="text-center py-12">
              <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-8 text-white">
                <h3 className="text-2xl font-bold mb-4">Coming Soon!</h3>
                <p className="text-gray-200">Lifetime plans will be available shortly. Stay tuned!</p>
              </div>
            </div>
          ) : (
            <div className="max-w-4xl mx-auto">
              {lifetimePlans.map((plan) => (
                <div key={plan.id} className="relative bg-gradient-to-br from-yellow-400 via-orange-500 to-red-500 rounded-3xl p-8 shadow-2xl transform hover:scale-105 transition-all duration-300 mb-8">
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <div className="bg-gradient-to-r from-purple-600 to-blue-600 text-white px-6 py-2 rounded-full font-bold text-sm shadow-lg">
                      🔥 MOST POPULAR
                    </div>
                  </div>

                  <div className="text-center mb-8">
                    <h3 className="text-3xl font-black text-black mb-2">{plan.name}</h3>
                    <p className="text-black/80 mb-6">{plan.description}</p>

                    <div className="mb-6">
                      <div className="flex items-center justify-center gap-2 mb-2">
                        <span className="text-6xl font-black text-black">${plan.lifetimePrice}</span>
                        <span className="text-black/60 text-xl">one-time</span>
                      </div>
                      <div className="bg-black/10 rounded-full px-4 py-2 inline-block mb-4">
                        <span className="text-black font-semibold">💰 Save $35,964 vs monthly subscriptions</span>
                      </div>
                    </div>
                  </div>

                  <Button
                    className="w-full bg-black hover:bg-gray-800 text-white font-black text-xl py-6 rounded-2xl shadow-2xl transform hover:scale-105 transition-all duration-200 mb-4"
                    onClick={() => handlePurchase(plan.id)}
                  >
                    <Crown className="mr-3 h-6 w-6" />
                    Get Lifetime Access Now - ${plan.lifetimePrice}
                    <ArrowRight className="ml-3 h-6 w-6" />
                  </Button>

                  <div className="bg-black/10 rounded-xl p-4">
                    <div className="flex items-center justify-center gap-2 mb-2">
                      <Shield className="h-5 w-5 text-green-600" />
                      <span className="font-bold text-black">60-Day Money-Back Guarantee</span>
                    </div>
                    <div className="text-sm text-black/70 text-center">
                      Not satisfied? Get a full refund within 60 days, no questions asked.
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
