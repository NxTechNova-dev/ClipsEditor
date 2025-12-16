"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import { useState, useEffect } from "react";

interface SubscriptionPlan {
  id: string;
  name: string;
  description: string;
  monthlyPrice: number;
  yearlyPrice: number;
  features: string[];
  planFeatures?: {
    enabled: boolean;
    config?: Record<string, any> | null;
    feature: {
      key: string;
      name: string;
      description?: string | null;
    }
  }[];
  minutesAllowed: number;
  maxFileSize: number;
  storageLimit: number;
  isActive: boolean;
  isPopular?: boolean;
}

const PricingSection = () => {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPlans = async () => {
      try {
        const response = await fetch('/api/subscription-plans');
        if (response.ok) {
          const data = await response.json();
          // Use the fetched plans directly
          setPlans(data.subscriptionPlans || []);
        } else {
          setPlans([]); // Set to empty if fetch fails
        }
      } catch (error) {
        console.error('Error fetching plans:', error);
        setPlans([]); // Set to empty on error
      } finally {
        setIsLoading(false);
      }
    };
    fetchPlans();
  }, []);

  const mapPlanFeatures = (plan: SubscriptionPlan) => {
    if (plan.planFeatures && plan.planFeatures.length > 0) {
      return plan.planFeatures
        .filter((feature) => feature.enabled)
        .map((feature) => {
          if (feature.config?.max_per_week) {
            return `${feature.feature.name} (${feature.config.max_per_week}/week)`;
          }
          if (feature.config?.max_social_accounts) {
            return `${feature.feature.name} (${feature.config.max_social_accounts} accounts)`;
          }
          if (feature.config?.storage_gb) {
            return `${feature.feature.name} (${feature.config.storage_gb}GB storage)`;
          }
          return feature.feature.name;
        });
    }

    return plan.features;
  };

  return (
    <section className="text-white py-20 px-4 sm:px-12 text-center">
      {/* Main Heading */}
      <motion.h2
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.2 }}
        className="text-3xl sm:text-6xl font-bold mb-6"
      >
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">Choose Your</span><br />
        <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-white">Money-Making Machine</span>
      </motion.h2>

      <motion.p
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 0.4 }}
        className="text-xl text-gray-300 max-w-3xl mx-auto mb-16"
      >
        Join 127,000+ creators making <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400 font-bold">$10K+/month</span> with our AI video editor
      </motion.p>

      {/* Pricing Cards */}
      {isLoading ? (
        <div className="flex justify-center items-center py-20">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-purple-500"></div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 max-w-7xl mx-auto">
          {plans.map((plan, index) => (
            <motion.div
              key={plan.id}
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8, delay: 0.6 + (index * 0.2) }}
              className={`rounded-2xl p-8 relative flex flex-col h-full ${plan.isPopular
                ? 'bg-gradient-to-br from-[#8B5CF6]/30 to-[#7C3AED]/30 border-2 border-[#8B5CF6] transform scale-105 shadow-2xl shadow-purple-900/20'
                : 'bg-gray-800/50 border border-gray-600'
                }`}
            >
              {plan.isPopular && (
                <div className="absolute -top-4 left-1/2 transform -translate-x-1/2 bg-gradient-to-r from-[#FFD700] to-[#F59E0B] text-black px-6 py-2 rounded-full text-sm font-bold shadow-lg">
                  🔥 POPULAR
                </div>
              )}

              <h3 className={`text-2xl font-bold mb-4 ${plan.isPopular ? 'text-yellow-400' : 'text-white'}`}>{plan.name}</h3>
              <p className="text-gray-300 text-sm mb-4">{plan.description}</p>

              <div className="mb-6">
                <div className={`text-5xl font-bold ${plan.isPopular ? 'text-yellow-400' : 'text-white'}`}>${plan.monthlyPrice}</div>
                <div className="text-gray-300">/month</div>
              </div>

              <ul className="text-left space-y-3 mb-8 flex-grow">
                {mapPlanFeatures(plan).map((feature, i) => (
                  <li key={i} className="flex items-start">
                    <span className={`mr-2 flex-shrink-0 ${plan.isPopular ? 'text-yellow-400' : 'text-green-400'}`}>✓</span>
                    <span className="text-sm">{feature}</span>
                  </li>
                ))}
              </ul>

              <div className="mt-6 pt-6 border-t border-gray-700">
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-400">Video length</span>
                  <span className="text-gray-300">Max {plan.minutesAllowed} minutes</span>
                </div>
                <div className="flex justify-between text-sm mb-2">
                  <span className="text-gray-400">Storage</span>
                  <span className="text-gray-300">{plan.storageLimit} GB</span>
                </div>
                <div className="flex justify-between text-sm mb-4">
                  <span className="text-gray-400">Max file size</span>
                  <span className="text-gray-300">{plan.maxFileSize} MB</span>
                </div>
              </div>

              <Link href="/pricing">
                <button className={`w-full font-bold py-3 px-6 rounded-full transition-all duration-300 mt-4 ${plan.isPopular
                  ? 'bg-gradient-to-r from-[#FFD700] to-[#F59E0B] hover:from-[#F59E0B] hover:to-[#D97706] text-black shadow-lg shadow-orange-500/20'
                  : 'bg-gray-700 hover:bg-gray-600 text-white'
                  }`}>
                  Get Started
                </button>
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      {/* Money Back Guarantee */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.2 }}
        className="mt-16 bg-gradient-to-r from-green-600/20 to-green-500/20 border border-green-500/30 rounded-2xl p-8 max-w-7xl mx-auto w-full"
      >
        <div className="flex items-center justify-center mb-4">
          <span className="text-4xl mr-3">🛡️</span>
          <h3 className="text-2xl font-bold text-green-400">14-Day Money-Back Guarantee</h3>
        </div>
        <p className="text-gray-200 text-lg">
          Not making money within 14 days? Get a <span className="text-green-400 font-bold">full refund</span>.
          No questions asked. We're that confident you'll love it.
        </p>
        <div className="flex flex-wrap justify-center gap-6 mt-6 text-sm text-gray-300">
          <span className="flex items-center"><span className="text-green-400 mr-1">✓</span> No contracts</span>
          <span className="flex items-center"><span className="text-green-400 mr-1">✓</span> Cancel anytime</span>
          <span className="flex items-center"><span className="text-green-400 mr-1">✓</span> Keep all videos</span>
          <span className="flex items-center"><span className="text-green-400 mr-1">✓</span> No hidden fees</span>
        </div>
      </motion.div>

      {/* Social Proof */}
      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 1, delay: 1.4 }}
        className="mt-16"
      >
        <div className="flex flex-wrap justify-center items-center gap-8 md:gap-16">
          <div className="text-center">
            <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">127,439+</div>
            <div className="text-sm text-gray-200 mt-2">Happy Creators</div>
          </div>
          <div className="text-center">
            <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">$50M+</div>
            <div className="text-sm text-gray-200 mt-2">Revenue Generated</div>
          </div>
          <div className="text-center">
            <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">4.9⭐</div>
            <div className="text-sm text-gray-200 mt-2">Average Rating</div>
          </div>
          <div className="text-center">
            <div className="text-3xl md:text-4xl font-bold text-transparent bg-clip-text bg-gradient-to-r from-purple-400 to-pink-400">2.5M+</div>
            <div className="text-sm text-gray-200 mt-2">Videos Created</div>
          </div>
        </div>
      </motion.div>
    </section>
  );
};

export default PricingSection;