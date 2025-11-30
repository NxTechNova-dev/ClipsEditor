'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import HomeHeader from '@/components/HomeHeader';
import { Button } from '@/components/ui/button';
import { Crown, ArrowRight } from 'lucide-react';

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

      <div className="text-center py-20">
        <h1 className="text-4xl font-bold mb-4">Lifetime Access</h1>
        <p className="text-xl text-gray-600 mb-8">Coming Soon - High-Converting Landing Page</p>

        {isLoading ? (
          <div className="flex justify-center items-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-600"></div>
          </div>
        ) : lifetimePlans.length === 0 ? (
          <div className="bg-white rounded-lg p-8 shadow-lg max-w-md mx-auto">
            <h3 className="text-xl font-bold mb-4">Lifetime Plans</h3>
            <p className="text-gray-600">No lifetime plans available yet.</p>
          </div>
        ) : (
          <div className="max-w-md mx-auto">
            {lifetimePlans.map((plan) => (
              <div key={plan.id} className="bg-white rounded-lg p-6 shadow-lg mb-4">
                <h3 className="text-xl font-bold mb-2">{plan.name}</h3>
                <p className="text-gray-600 mb-4">{plan.description}</p>
                <div className="text-2xl font-bold text-purple-600 mb-4">${plan.lifetimePrice}</div>
                <Button
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                  onClick={() => handlePurchase(plan.id)}
                >
                  <Crown className="mr-2 h-5 w-5" />
                  Get Lifetime Access
                  <ArrowRight className="ml-2 h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
