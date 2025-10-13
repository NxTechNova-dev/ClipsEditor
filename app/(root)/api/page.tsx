'use client';

import { motion } from 'framer-motion';
import { useState } from 'react';
import { Code, Key, Zap, Shield, BarChart3, ArrowRight, Copy, CheckCircle } from 'lucide-react';
import Link from 'next/link';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import BgImage from '@/components/BgImage';
import { useLogoContext } from "@/context/LogoContext";

const ApiPage = () => {
  const [copiedCode, setCopiedCode] = useState(false);
  const { branding } = useLogoContext();

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const features = [
    {
      icon: <Zap className="h-8 w-8" />,
      title: "Lightning Fast Processing",
      description: "Process videos and generate clips in minutes, not hours. Our AI-powered engine delivers results at unprecedented speed."
    },
    {
      icon: <Shield className="h-8 w-8" />,
      title: "Enterprise Security", 
      description: "Bank-grade security with API key authentication, rate limiting, and comprehensive monitoring."
    },
    {
      icon: <BarChart3 className="h-8 w-8" />,
      title: "Real-time Analytics",
      description: "Track usage, monitor performance, and get insights into your video processing workflows."
    },
    {
      icon: <Key className="h-8 w-8" />,
      title: "Simple Authentication",
      description: "Get started in minutes with our straightforward API key authentication system."
    }
  ];

  const endpoints = [
    {
      method: "POST",
      endpoint: "/api/v1/videos/process",
      description: "Upload and process videos to generate AI-powered clips",
      color: "bg-green-100 text-green-800"
    },
    {
      method: "GET", 
      endpoint: "/api/v1/videos/{id}/status",
      description: "Check the processing status of your video",
      color: "bg-blue-100 text-blue-800"
    },
    {
      method: "GET",
      endpoint: "/api/v1/videos/{id}/clips",
      description: "Retrieve your generated video clips",
      color: "bg-blue-100 text-blue-800"
    },
    {
      method: "GET",
      endpoint: "/api/v1/credits/balance",
      description: "Check your current credit balance and usage",
      color: "bg-blue-100 text-blue-800"
    }
  ];

  const codeExample = `// Initialize the EditurAI client
const editurAI = new EditurAI({
  apiKey: 'editur_live_your_api_key_here'
});

// Process a video
const result = await editurAI.videos.process({
  file: videoFile,
  numClips: 3,
  aspectRatio: '9:16'
});

// Get the generated clips
const clips = await editurAI.videos.getClips(result.videoId);
console.log('Generated clips:', clips);`;

  const pricingTiers = [
    {
      name: "Starter",
      credits: "1,000",
      price: "$29",
      pricePerCredit: "$0.029",
      features: ["Video processing", "Clip generation", "Basic support", "Webhook notifications"]
    },
    {
      name: "Professional", 
      credits: "5,000",
      price: "$99",
      pricePerCredit: "$0.020",
      features: ["Everything in Starter", "Priority processing", "Advanced analytics", "Premium support"],
      popular: true
    },
    {
      name: "Enterprise",
      credits: "20,000",
      price: "$299", 
      pricePerCredit: "$0.015",
      features: ["Everything in Professional", "Custom integrations", "Dedicated support", "Volume discounts"]
    }
  ];

  return (
    <div className='relative min-h-screen bg-[#010C0A] pt-6 px-2 sm:px-4 md:px-6'>
      <BgImage />
      <div className='relative items-center z-10'>
        <Navbar />
      </div>

      {/* Hero Section */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto text-center">
          <motion.h1
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-4xl sm:text-6xl font-bold text-white mb-6"
          >
            <span className="text-white">Powerful Video AI</span><br />
            <span className="text-[#8B5CF6]">API for Developers</span>
          </motion.h1>
          
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl text-gray-300 mb-12 max-w-3xl mx-auto"
          >
            Integrate {branding.siteName}'s cutting-edge video processing capabilities into your applications. 
            Process videos, generate clips, and scale your video operations with our RESTful API.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="flex flex-col sm:flex-row gap-4 justify-center"
          >
            <Link 
              href="/api-dashboard" 
              className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold py-4 px-8 rounded-lg text-lg transition-all duration-300 hover:scale-105 inline-flex items-center justify-center"
            >
              Get Started Free
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
            <Link 
              href="#documentation" 
              className="bg-transparent border-2 border-[#8B5CF6] text-[#8B5CF6] hover:bg-[#8B5CF6] hover:text-white font-bold py-4 px-8 rounded-lg text-lg transition-all duration-300"
            >
              <Code className="mr-2 h-5 w-5" />
              View Docs
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Features Section */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-6">
              Why Choose Our API?
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Built for scale, designed for developers. Our API delivers enterprise-grade performance with developer-friendly simplicity.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
                className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700 hover:border-[#8B5CF6] transition-all duration-300"
              >
                <div className="text-[#8B5CF6] mb-4">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-semibold text-white mb-3">
                  {feature.title}
                </h3>
                <p className="text-gray-300">
                  {feature.description}
                </p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Code Example Section */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-12"
          >
            <h2 className="text-3xl sm:text-4xl font-bold text-white mb-6">
              Simple Integration
            </h2>
            <p className="text-xl text-gray-300">
              Get started with just a few lines of code. Our API is designed to be intuitive and powerful.
            </p>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="bg-gray-900/80 rounded-xl border border-gray-700 overflow-hidden"
          >
            <div className="flex items-center justify-between p-4 border-b border-gray-700">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 bg-red-500 rounded-full"></div>
                <div className="w-3 h-3 bg-yellow-500 rounded-full"></div>
                <div className="w-3 h-3 bg-green-500 rounded-full"></div>
              </div>
              <button
                onClick={() => copyCode(codeExample)}
                className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors"
              >
                {copiedCode ? <CheckCircle className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedCode ? 'Copied!' : 'Copy'}
              </button>
            </div>
            <pre className="p-6 text-sm text-gray-300 overflow-x-auto">
              <code>{codeExample}</code>
            </pre>
          </motion.div>
        </div>
      </section>

      {/* API Endpoints Section */}
      <section id="documentation" className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-6">
              API Endpoints
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Comprehensive API documentation for all available endpoints. Process videos, check status, and manage your account.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {endpoints.map((endpoint, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
                className="bg-gray-800/50 backdrop-blur-sm rounded-xl p-6 border border-gray-700"
              >
                <div className="flex items-center gap-3 mb-4">
                  <span className={`px-3 py-1 rounded-full text-sm font-semibold ${endpoint.color}`}>
                    {endpoint.method}
                  </span>
                  <code className="text-[#8B5CF6] font-mono text-sm">
                    {endpoint.endpoint}
                  </code>
                </div>
                <p className="text-gray-300">
                  {endpoint.description}
                </p>
              </motion.div>
            ))}
          </div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.4 }}
            className="text-center mt-12"
          >
            <Link
              href="/api-dashboard"
              className="bg-[#8B5CF6] hover:bg-[#7C3AED] text-white font-bold py-3 px-8 rounded-lg text-lg transition-all duration-300 inline-flex items-center"
            >
              View Full Documentation
              <ArrowRight className="ml-2 h-5 w-5" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Pricing Section */}
      <section className="relative z-10 py-20 px-4 sm:px-6 lg:px-8">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="text-center mb-16"
          >
            <h2 className="text-3xl sm:text-5xl font-bold text-white mb-6">
              <span className="text-[#FFD700]">Credit-Based</span> Pricing
            </h2>
            <p className="text-xl text-gray-300 max-w-3xl mx-auto">
              Pay only for what you use. No hidden fees, no surprise charges. Scale up or down as needed.
            </p>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {pricingTiers.map((tier, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.8, delay: index * 0.1 }}
                className={`bg-gray-800/50 backdrop-blur-sm rounded-xl p-8 border ${
                  tier.popular ? 'border-[#8B5CF6] relative' : 'border-gray-700'
                } hover:border-[#8B5CF6] transition-all duration-300`}
              >
                {tier.popular && (
                  <div className="absolute -top-4 left-1/2 transform -translate-x-1/2">
                    <span className="bg-[#8B5CF6] text-white px-4 py-2 rounded-full text-sm font-semibold">
                      Most Popular
                    </span>
                  </div>
                )}
                
                <div className="text-center mb-8">
                  <h3 className="text-2xl font-bold text-white mb-2">{tier.name}</h3>
                  <div className="text-4xl font-bold text-[#8B5CF6] mb-2">{tier.price}</div>
                  <div className="text-gray-400 mb-2">{tier.credits} credits</div>
                  <div className="text-sm text-gray-500">{tier.pricePerCredit} per credit</div>
                </div>

                <ul className="space-y-3 mb-8">
                  {tier.features.map((feature, featureIndex) => (
                    <li key={featureIndex} className="flex items-center text-gray-300">
                      <CheckCircle className="h-5 w-5 text-[#8B5CF6] mr-3 flex-shrink-0" />
                      {feature}
                    </li>
                  ))}
                </ul>

                <Link
                  href="/api-dashboard"
                  className={`w-full py-3 px-6 rounded-lg font-semibold text-center block transition-all duration-300 ${
                    tier.popular
                      ? 'bg-[#8B5CF6] hover:bg-[#7C3AED] text-white'
                      : 'bg-gray-700 hover:bg-gray-600 text-white'
                  }`}
                >
                  Get Started
                </Link>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};

export default ApiPage;