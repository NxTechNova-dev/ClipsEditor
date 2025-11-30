'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  CheckCircle,
  Star,
  Zap,
  Shield,
  Clock,
  Users,
  ArrowRight,
  Play,
  Award,
  TrendingUp,
  DollarSign,
  Lock,
  Check,
  X,
  Sparkles,
  Crown,
  Rocket,
  Heart,
  MessageSquare,
  Target,
  BarChart3,
  Video,
  Image,
  Music,
  Globe,
  Smartphone,
  Headphones,
  Mail,
  Calendar,
  Gift,
  Timer,
  AlertTriangle
} from 'lucide-react';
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

interface Testimonial {
  name: string;
  role: string;
  company: string;
  content: string;
  avatar: string;
  rating: number;
}

const testimonials: Testimonial[] = [
  {
    name: "Sarah Johnson",
    role: "Content Creator",
    company: "SarahCreates",
    content: "This lifetime deal saved me thousands! I was paying $99/month before. Now I have everything forever.",
    avatar: "SJ",
    rating: 5
  },
  {
    name: "Mike Chen",
    role: "Marketing Director",
    company: "TechCorp",
    content: "Best investment ever. Our video production costs dropped 80% since switching to Editur AI.",
    avatar: "MC",
    rating: 5
  },
  {
    name: "Emily Rodriguez",
    role: "Social Media Manager",
    company: "FashionForward",
    content: "The AI features are incredible. I can create professional videos in minutes instead of hours.",
    avatar: "ER",
    rating: 5
  }
];

const features = [
  {
    icon: Video,
    title: "AI Video Generation",
    description: "Create professional videos from text, images, or existing content with advanced AI"
  },
  {
    icon: Image,
    title: "Smart Editing Tools",
    description: "Auto-cut, background removal, text-to-speech, and intelligent B-roll suggestions"
  },
  {
    icon: Globe,
    title: "Multi-Platform Publishing",
    description: "One-click publishing to YouTube, TikTok, Instagram, Facebook, and more"
  },
  {
    icon: BarChart3,
    title: "Analytics Dashboard",
    description: "Track performance, engagement, and optimize your content strategy"
  },
  {
    icon: Smartphone,
    title: "Mobile App Access",
    description: "Create and manage content from anywhere with our mobile app"
  },
  {
    icon: Headphones,
    title: "Premium Support",
    description: "24/7 priority support with dedicated account manager"
  }
];

const stats = [
  { number: "50K+", label: "Videos Created" },
  { number: "10K+", label: "Happy Users" },
  { number: "99.9%", label: "Uptime" },
  { number: "24/7", label: "Support" }
];

export default function LifetimePage() {
  const [lifetimePlans, setLifetimePlans] = useState<LifetimePlan[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [timeLeft, setTimeLeft] = useState({ days: 7, hours: 12, minutes: 34, seconds: 56 });
  const router = useRouter();

  useEffect(() => {
    fetchLifetimePlans();
    // Countdown timer
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev.seconds > 0) return { ...prev, seconds: prev.seconds - 1 };
        if (prev.minutes > 0) return { ...prev, minutes: prev.minutes - 1, seconds: 59 };
        if (prev.hours > 0) return { ...prev, hours: prev.hours - 1, minutes: 59, seconds: 59 };
        if (prev.days > 0) return { ...prev, days: prev.days - 1, hours: 23, minutes: 59, seconds: 59 };
        return prev;
      });
    }, 1000);

    return () => clearInterval(timer);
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
                  Get Lifetime Access
                </Button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
