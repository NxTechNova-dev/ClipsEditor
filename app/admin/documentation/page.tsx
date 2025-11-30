'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  BookOpen,
  Settings,
  CreditCard,
  Users,
  BarChart3,
  Shield,
  Zap,
  Crown,
  AlertTriangle,
  CheckCircle,
  Info,
  DollarSign,
  Video,
  Image,
  Globe,
  Smartphone,
  Headphones,
  Calendar,
  Gift,
  Timer,
  Target,
  ArrowRight,
  Star,
  Award
} from 'lucide-react';

export default function AdminDocumentationPage() {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-purple-50">
      <div className="max-w-7xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3 mb-4">
            <BookOpen className="h-8 w-8 text-purple-600" />
            <h1 className="text-4xl font-black text-gray-900">Admin Documentation</h1>
          </div>
          <p className="text-xl text-gray-600 max-w-3xl mx-auto">
            Complete guide to managing your Editur AI platform. Learn how to configure plans,
            manage features, handle pricing, and optimize your monetization strategy.
          </p>
        </div>

        {/* Navigation Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-6 mb-8">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="plans">Plans & Pricing</TabsTrigger>
            <TabsTrigger value="features">Feature Management</TabsTrigger>
            <TabsTrigger value="credits">Credits System</TabsTrigger>
            <TabsTrigger value="users">User Management</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Info className="h-5 w-5" />
                  System Overview
                </CardTitle>
                <CardDescription>
                  Understanding the core architecture of your Editur AI platform
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Core Principles</h3>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span><strong>Unified Credits System:</strong> All video processing requires credits</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span><strong>No Feature Overrides:</strong> Credits control everything</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle className="h-4 w-4 text-green-500 mt-0.5 flex-shrink-0" />
                        <span><strong>Scalable Architecture:</strong> Add-ons extend capabilities</span>
                      </li>
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-lg font-semibold mb-3">Monetization Flow</h3>
                    <div className="space-y-2 text-sm">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">1</Badge>
                        <span>User selects plan → Gets base credits</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">2</Badge>
                        <span>Uses credits for video processing</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline">3</Badge>
                        <span>Purchases add-ons for more credits</span>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6">
                  <div className="flex items-start gap-3">
                    <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
                    <div>
                      <h4 className="font-semibold text-yellow-800">Critical Understanding</h4>
                      <p className="text-yellow-700 text-sm mt-1">
                        Every feature that processes videos (AI clips, faceless videos, editing) consumes credits.
                        Plans provide base credits. Add-ons provide additional credits. Nothing bypasses this system.
                      </p>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Settings className="h-5 w-5" />
                  Quick Start Guide
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid md:grid-cols-3 gap-6">
                  <div className="text-center">
                    <div className="w-12 h-12 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Settings className="h-6 w-6 text-purple-600" />
                    </div>
                    <h3 className="font-semibold mb-2">1. Configure Plans</h3>
                    <p className="text-sm text-gray-600">Set up subscription plans with base credits and features</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <DollarSign className="h-6 w-6 text-blue-600" />
                    </div>
                    <h3 className="font-semibold mb-2">2. Set Feature Pricing</h3>
                    <p className="text-sm text-gray-600">Configure add-on pricing for additional credits</p>
                  </div>
                  <div className="text-center">
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
                      <Users className="h-6 w-6 text-green-600" />
                    </div>
                    <h3 className="font-semibold mb-2">3. Monitor & Optimize</h3>
                    <p className="text-sm text-gray-600">Track usage and adjust pricing for maximum revenue</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Plans & Pricing Tab */}
          <TabsContent value="plans" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>Subscription Plans Configuration</CardTitle>
                <CardDescription>
                  How to create and manage subscription plans with proper credit allocation
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="plan-types">
                    <AccordionTrigger>Plan Types & Credit Allocation</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <div className="grid md:grid-cols-3 gap-4">
                          <Card className="border-green-200 bg-green-50">
                            <CardHeader className="pb-3">
                              <CardTitle className="text-lg flex items-center gap-2">
                                <CheckCircle className="h-5 w-5 text-green-600" />
                                Free Plans
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="text-sm space-y-1">
                                <li>• $0 monthly/yearly pricing</li>
                                <li>• Automatic user assignment</li>
                                <li>• Base credits for basic features</li>
                                <li>• No checkout required</li>
                              </ul>
                            </CardContent>
                          </Card>

                          <Card className="border-blue-200 bg-blue-50">
                            <CardHeader className="pb-3">
                              <CardTitle className="text-lg flex items-center gap-2">
                                <CreditCard className="h-5 w-5 text-blue-600" />
                                Paid Plans
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="text-sm space-y-1">
                                <li>• Monthly/yearly recurring pricing</li>
                                <li>• Stripe checkout integration</li>
                                <li>• Higher credit allocations</li>
                                <li>• Premium feature access</li>
                              </ul>
                            </CardContent>
                          </Card>

                          <Card className="border-purple-200 bg-purple-50">
                            <CardHeader className="pb-3">
                              <CardTitle className="text-lg flex items-center gap-2">
                                <Crown className="h-5 w-5 text-purple-600" />
                                Lifetime Plans
                              </CardTitle>
                            </CardHeader>
                            <CardContent>
                              <ul className="text-sm space-y-1">
                                <li>• One-time payment, never expires</li>
                                <li>• Highest credit allocations</li>
                                <li>• All features unlocked forever</li>
                                <li>• Separate landing page (/lifetime)</li>
                              </ul>
                            </CardContent>
                          </Card>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <h4 className="font-semibold text-blue-800 mb-2">Credit Allocation Strategy</h4>
                          <p className="text-blue-700 text-sm">
                            Plans should provide base credits sufficient for typical usage. Users can purchase add-ons
                            for additional credits when needed. This creates multiple revenue streams.
                          </p>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="credit-calculation">
                    <AccordionTrigger>Credit Calculation & Consumption</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <h4 className="font-semibold">How Credits Are Consumed</h4>
                        <div className="grid md:grid-cols-2 gap-4">
                          <div>
                            <h5 className="font-medium mb-2">Video Processing Actions</h5>
                            <ul className="text-sm space-y-1">
                              <li>• Video upload: 1 credit per minute</li>
                              <li>• AI clip generation: 2 credits per clip</li>
                              <li>• Faceless video: 5 credits per video</li>
                              <li>• Video editing: 1 credit per minute</li>
                              <li>• Publishing: 1 credit per post</li>
                            </ul>
                          </div>
                          <div>
                            <h5 className="font-medium mb-2">Plan Credit Examples</h5>
                            <ul className="text-sm space-y-1">
                              <li>• Free Plan: 100 credits/month</li>
                              <li>• Pro Plan: 1,000 credits/month</li>
                              <li>• Enterprise: 10,000 credits/month</li>
                              <li>• Lifetime: 50,000 credits one-time</li>
                            </ul>
                          </div>
                        </div>

                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <h4 className="font-semibold text-yellow-800 mb-2">Credit Depletion Handling</h4>
                          <p className="text-yellow-700 text-sm">
                            When users run out of credits, they see purchase prompts for add-ons.
                            This creates natural upgrade opportunities without blocking functionality.
                          </p>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Features Tab */}
          <TabsContent value="features" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>Feature Management System</CardTitle>
                <CardDescription>
                  Understanding how features work and how they're controlled by credits
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="feature-pricing">
                    <AccordionTrigger>Feature Pricing & Add-ons</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <h4 className="font-semibold">How Feature Add-ons Work</h4>
                        <p className="text-sm text-gray-600 mb-4">
                          Feature add-ons don't unlock new capabilities - they provide additional credits
                          for existing features. This maintains the unified credits system.
                        </p>

                        <div className="grid md:grid-cols-2 gap-6">
                          <div>
                            <h5 className="font-medium mb-3">Available Add-on Types</h5>
                            <div className="space-y-3">
                              <div className="p-3 bg-purple-50 rounded-lg">
                                <div className="font-medium text-purple-800">Video Processing Credits</div>
                                <div className="text-sm text-purple-600">Additional credits for all video operations</div>
                              </div>
                              <div className="p-3 bg-blue-50 rounded-lg">
                                <div className="font-medium text-blue-800">AI Clip Credits</div>
                                <div className="text-sm text-blue-600">Credits specifically for clip generation</div>
                              </div>
                              <div className="p-3 bg-green-50 rounded-lg">
                                <div className="font-medium text-green-800">Storage Upgrade</div>
                                <div className="text-sm text-green-600">Additional cloud storage capacity</div>
                              </div>
                            </div>
                          </div>

                          <div>
                            <h5 className="font-medium mb-3">Premium Add-ons</h5>
                            <div className="space-y-3">
                              <div className="p-3 bg-orange-50 rounded-lg">
                                <div className="font-medium text-orange-800">Priority Support</div>
                                <div className="text-sm text-orange-600">Faster response times and dedicated support</div>
                              </div>
                              <div className="p-3 bg-pink-50 rounded-lg">
                                <div className="font-medium text-pink-800">API Rate Upgrade</div>
                                <div className="text-sm text-pink-600">Higher API limits and processing capacity</div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="ai-clip-generation">
                    <AccordionTrigger>AI Clip Generation - Detailed Explanation</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-6">
                          <h4 className="font-semibold text-blue-800 mb-3 flex items-center gap-2">
                            <Video className="h-5 w-5" />
                            What is AI Clip Generation?
                          </h4>
                          <p className="text-blue-700 text-sm mb-4">
                            AI Clip Generation automatically analyzes long-form videos and extracts the most engaging
                            moments, converting them into short-form clips optimized for platforms like TikTok, Instagram Reels, and YouTube Shorts.
                          </p>

                          <h5 className="font-medium text-blue-800 mb-2">How It Works:</h5>
                          <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
                            <li>Upload a long-form video (5-60 minutes)</li>
                            <li>AI analyzes engagement patterns, audio peaks, and visual interest</li>
                            <li>Automatically generates 3-10 short clips (15-60 seconds each)</li>
                            <li>Each clip is optimized for virality with hooks, pacing, and CTAs</li>
                            <li>Clips are ready for immediate publishing or further editing</li>
                          </ol>
                        </div>

                        <div className="grid md:grid-cols-2 gap-4">
                          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                            <h5 className="font-medium text-green-800 mb-2">Credit Consumption</h5>
                            <ul className="text-sm text-green-700 space-y-1">
                              <li>• Base cost: 2 credits per clip generated</li>
                              <li>• Example: Generate 5 clips = 10 credits</li>
                              <li>• Plans include base clip allowances</li>
                              <li>• Purchase add-ons for more clips</li>
                            </ul>
                          </div>

                          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                            <h5 className="font-medium text-purple-800 mb-2">Business Impact</h5>
                            <ul className="text-sm text-purple-700 space-y-1">
                              <li>• Convert 1-hour video into 10 viral shorts</li>
                              <li>• 10x content output from single video</li>
                              <li>• Automated content repurposing</li>
                              <li>• Consistent posting without extra effort</li>
                            </ul>
                          </div>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="faceless-video">
                    <AccordionTrigger>Faceless Video Generation - Complete Guide</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-6">
                          <h4 className="font-semibold text-indigo-800 mb-3 flex items-center gap-2">
                            <Video className="h-5 w-5" />
                            What is Faceless Video Generation?
                          </h4>
                          <p className="text-indigo-700 text-sm mb-4">
                            Faceless Video Generation creates professional video content using AI-generated avatars,
                            voice synthesis, and automated animation. Perfect for content creators who want to scale
                            production without appearing on camera.
                          </p>

                          <h5 className="font-medium text-indigo-800 mb-2">Supported Inputs:</h5>
                          <ul className="text-sm text-indigo-700 space-y-1 list-disc list-inside">
                            <li>Text scripts for voice synthesis</li>
                            <li>Custom avatar selection from library</li>
                            <li>Background images/videos</li>
                            <li>Custom branding and styling</li>
                            <li>Multiple language voice options</li>
                          </ul>
                        </div>

                        <div className="grid md:grid-cols-3 gap-4">
                          <div className="bg-green-50 border border-green-200 rounded-lg p-4">
                            <h5 className="font-medium text-green-800 mb-2">Credit Cost</h5>
                            <div className="text-2xl font-bold text-green-600 mb-1">5 credits</div>
                            <div className="text-sm text-green-700">per video (up to 5 minutes)</div>
                          </div>

                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                            <h5 className="font-medium text-blue-800 mb-2">Processing Time</h5>
                            <div className="text-2xl font-bold text-blue-600 mb-1">2-5 minutes</div>
                            <div className="text-sm text-blue-700">depending on length</div>
                          </div>

                          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
                            <h5 className="font-medium text-purple-800 mb-2">Output Quality</h5>
                            <div className="text-2xl font-bold text-purple-600 mb-1">1080p HD</div>
                            <div className="text-sm text-purple-700">professional quality</div>
                          </div>
                        </div>

                        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                          <h4 className="font-semibold text-yellow-800 mb-2">Important Credit Rule</h4>
                          <p className="text-yellow-700 text-sm">
                            <strong>Faceless video generation ALWAYS consumes credits.</strong> Even if a plan
                            includes "unlimited" faceless videos, the actual processing still requires credits
                            (5 credits per video). Plans provide base credits, add-ons provide more credits.
                          </p>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Credits System Tab */}
          <TabsContent value="credits" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>The Unified Credits System</CardTitle>
                <CardDescription>
                  Understanding how credits control all video processing and why this system works
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg p-6">
                  <h4 className="font-semibold text-green-800 mb-3 flex items-center gap-2">
                    <Zap className="h-5 w-5" />
                    Why Credits Control Everything
                  </h4>
                  <div className="grid md:grid-cols-2 gap-6">
                    <div>
                      <h5 className="font-medium text-green-800 mb-2">Fair Resource Allocation</h5>
                      <p className="text-sm text-green-700">
                        Credits ensure fair usage of expensive AI processing resources.
                        Heavy users pay more, casual users pay less.
                      </p>
                    </div>
                    <div>
                      <h5 className="font-medium text-green-800 mb-2">Scalable Revenue</h5>
                      <p className="text-sm text-green-700">
                        Multiple revenue streams: subscriptions + add-ons + credit purchases.
                        Users naturally upgrade as they scale.
                      </p>
                    </div>
                  </div>
                </div>

                <Accordion type="single" collapsible className="w-full">
                  <AccordionItem value="credit-flow">
                    <AccordionTrigger>Credit Acquisition & Consumption Flow</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <h4 className="font-semibold">How Users Get Credits</h4>
                        <div className="grid md:grid-cols-3 gap-4">
                          <Card className="border-green-200">
                            <CardHeader className="pb-2">
                              <CardTitle className="text-lg">Subscription Plans</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <p className="text-sm">Monthly/yearly plans provide base credits that reset each billing cycle.</p>
                            </CardContent>
                          </Card>

                          <Card className="border-blue-200">
                            <CardHeader className="pb-2">
                              <CardTitle className="text-lg">Lifetime Plans</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <p className="text-sm">One-time payment provides large credit allocation that never expires.</p>
                            </CardContent>
                          </Card>

                          <Card className="border-purple-200">
                            <CardHeader className="pb-2">
                              <CardTitle className="text-lg">Add-on Purchases</CardTitle>
                            </CardHeader>
                            <CardContent>
                              <p className="text-sm">Users can buy additional credits anytime they run low.</p>
                            </CardContent>
                          </Card>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>

                  <AccordionItem value="credit-pricing">
                    <AccordionTrigger>Credit Pricing Strategy</AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-4">
                        <h4 className="font-semibold">Recommended Credit Packages</h4>
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse border border-gray-300">
                            <thead>
                              <tr className="bg-gray-50">
                                <th className="border border-gray-300 p-3 text-left">Package</th>
                                <th className="border border-gray-300 p-3 text-left">Credits</th>
                                <th className="border border-gray-300 p-3 text-left">Price</th>
                                <th className="border border-gray-300 p-3 text-left">Cost per Credit</th>
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td className="border border-gray-300 p-3">Starter Pack</td>
                                <td className="border border-gray-300 p-3">500</td>
                                <td className="border border-gray-300 p-3">$9.99</td>
                                <td className="border border-gray-300 p-3">$0.02</td>
                              </tr>
                              <tr className="bg-gray-50">
                                <td className="border border-gray-300 p-3">Pro Pack</td>
                                <td className="border border-gray-300 p-3">2,500</td>
                                <td className="border border-gray-300 p-3">$39.99</td>
                                <td className="border border-gray-300 p-3">$0.016</td>
                              </tr>
                              <tr>
                                <td className="border border-gray-300 p-3">Enterprise Pack</td>
                                <td className="border border-gray-300 p-3">10,000</td>
                                <td className="border border-gray-300 p-3">$149.99</td>
                                <td className="border border-gray-300 p-3">$0.015</td>
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                          <h4 className="font-semibold text-blue-800 mb-2">Pricing Strategy</h4>
                          <p className="text-blue-700 text-sm">
                            Volume discounts encourage larger purchases. Base plans include enough credits for
                            typical usage, with add-ons providing flexibility for power users.
                          </p>
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                </Accordion>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Users Tab */}
          <TabsContent value="users" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>User Management & Analytics</CardTitle>
                <CardDescription>
                  Monitor user behavior, plan usage, and optimize your monetization
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-lg font-semibold mb-3">User Segmentation</h3>
                    <div className="space-y-3">
                      <div className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                        <span className="font-medium">Free Users</span>
                        <Badge variant="outline">Low engagement</Badge>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                        <span className="font-medium">Paid Subscribers</span>
                        <Badge variant="outline">Medium engagement</Badge>
                      </div>
                      <div className="flex items-center justify-between p-3 bg-purple-50 rounded-lg">
                        <span className="font-medium">Lifetime Users</span>
                        <Badge variant="outline">High engagement</Badge>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-lg font-semibold mb-3">Key Metrics to Track</h3>
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <BarChart3 className="h-4 w-4 text-blue-500" />
                        <span>Credit consumption rate</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-green-500" />
                        <span>Plan upgrade conversion</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <DollarSign className="h-4 w-4 text-purple-500" />
                        <span>Add-on purchase frequency</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <Users className="h-4 w-4 text-orange-500" />
                        <span>User retention by plan type</span>
                      </li>
                    </ul>
                  </div>
                </div>

                <div className="bg-gray-50 border border-gray-200 rounded-lg p-6">
                  <h4 className="font-semibold mb-3">Optimization Strategies</h4>
                  <div className="grid md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <h5 className="font-medium text-gray-800 mb-2">Increase Revenue</h5>
                      <ul className="space-y-1 text-gray-600">
                        <li>• Monitor credit depletion patterns</li>
                        <li>• Optimize add-on pricing</li>
                        <li>• Create upgrade triggers</li>
                        <li>• A/B test pricing strategies</li>
                      </ul>
                    </div>
                    <div>
                      <h5 className="font-medium text-gray-800 mb-2">Improve Retention</h5>
                      <ul className="space-y-1 text-gray-600">
                        <li>• Ensure adequate base credits</li>
                        <li>• Provide usage insights</li>
                        <li>• Offer proactive upgrade suggestions</li>
                        <li>• Monitor satisfaction metrics</li>
                      </ul>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-8">
            <Card>
              <CardHeader>
                <CardTitle>Analytics & Reporting Dashboard</CardTitle>
                <CardDescription>
                  Monitor platform performance and user behavior patterns
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid md:grid-cols-3 gap-6">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <DollarSign className="h-5 w-5 text-green-500" />
                        Revenue Analytics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        <li>• Subscription revenue by plan</li>
                        <li>• Add-on purchase tracking</li>
                        <li>• Lifetime value calculations</li>
                        <li>• Churn rate analysis</li>
                      </ul>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Video className="h-5 w-5 text-blue-500" />
                        Usage Analytics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        <li>• Credit consumption patterns</li>
                        <li>• Feature usage frequency</li>
                        <li>• Processing time metrics</li>
                        <li>• Peak usage hours</li>
                      </ul>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-lg flex items-center gap-2">
                        <Users className="h-5 w-5 text-purple-500" />
                        User Analytics
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ul className="text-sm space-y-1">
                        <li>• User acquisition sources</li>
                        <li>• Plan distribution</li>
                        <li>• Feature adoption rates</li>
                        <li>• Support ticket volume</li>
                      </ul>
                    </CardContent>
                  </Card>
                </div>

                <div className="bg-gradient-to-r from-blue-50 to-purple-50 border border-blue-200 rounded-lg p-6">
                  <h4 className="font-semibold text-blue-800 mb-3">Key Performance Indicators</h4>
                  <div className="grid md:grid-cols-4 gap-4 text-center">
                    <div>
                      <div className="text-2xl font-bold text-blue-600">MRR</div>
                      <div className="text-sm text-blue-700">Monthly Recurring Revenue</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-blue-600">ARPU</div>
                      <div className="text-sm text-blue-700">Average Revenue Per User</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-blue-600">LTV</div>
                      <div className="text-sm text-blue-700">Customer Lifetime Value</div>
                    </div>
                    <div>
                      <div className="text-2xl font-bold text-blue-600">Churn</div>
                      <div className="text-sm text-blue-700">Monthly Churn Rate</div>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
