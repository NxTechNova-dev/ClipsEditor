'use client';

import { useState, useEffect } from 'react';
import HomeHeader from '@/components/HomeHeader';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { FaYoutube, FaTiktok, FaInstagram, FaFacebook, FaPlus, FaCheckCircle } from 'react-icons/fa';
import { Loader2, LayoutGrid, CalendarDays, BarChart3, PlusCircle } from 'lucide-react';
import ScheduledPostsTable from '@/components/social/ScheduledPostsTable';
import { ROUTES } from '@/lib/constants';
import Link from 'next/link';

interface SocialAccount {
  id: string;
  platform: 'YOUTUBE' | 'TIKTOK' | 'INSTAGRAM' | 'FACEBOOK' | 'TWITTER';
  accountName: string;
}

export default function SocialDashboardPage() {
  const [activeTab, setActiveTab] = useState('overview');
  const [accounts, setAccounts] = useState<SocialAccount[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      setIsLoading(true);
      const response = await fetch(ROUTES.API.SOCIAL.ACCOUNTS);
      if (response.ok) {
        const data = await response.json();
        setAccounts(data.accounts || []);
      }
    } catch (error) {
      console.error('Error fetching accounts:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleConnect = (platform: string) => {
    const platformUpperCase = platform.toUpperCase() as keyof typeof ROUTES.API.AUTH.AUTHORIZE;
    if (ROUTES.API.AUTH.AUTHORIZE[platformUpperCase]) {
      window.location.href = ROUTES.API.AUTH.AUTHORIZE[platformUpperCase];
    }
  };

  const getPlatformIcon = (platform: string) => {
    switch (platform) {
      case 'YOUTUBE': return <FaYoutube size={24} className="text-red-600" />;
      case 'TIKTOK': return <FaTiktok size={24} className="text-black dark:text-white" />;
      case 'INSTAGRAM': return <FaInstagram size={24} className="text-pink-600" />;
      case 'FACEBOOK': return <FaFacebook size={24} className="text-blue-600" />;
      default: return null;
    }
  };

  if (isLoading) {
    return (
      <>
        <HomeHeader pageName="Social Dashboard" />
        <div className="flex justify-center items-center h-[60vh]">
          <Loader2 className="w-10 h-10 text-purple-500 animate-spin" />
        </div>
      </>
    );
  }

  // Zero State: No Accounts Connected
  if (accounts.length === 0) {
    return (
      <>
        <HomeHeader pageName="Social Dashboard" />
        <div className="p-8 max-w-6xl mx-auto">
          <div className="text-center mb-12">
            <div className="inline-flex items-center justify-center p-3 bg-purple-500/10 rounded-full mb-4">
              <LayoutGrid className="w-8 h-8 text-purple-400" />
            </div>
            <h2 className="text-3xl font-bold text-white mb-3">Connect Your Channels</h2>
            <p className="text-gray-400 max-w-2xl mx-auto">
              To start using the Social Dashboard, connect at least one social media account.
              You'll be able to schedule posts, track performance, and manage all your content in one place.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { id: 'YOUTUBE', name: 'YouTube', desc: 'Publish Shorts & Videos' },
              { id: 'FACEBOOK', name: 'Facebook', desc: 'Post to Pages & Groups' },
              { id: 'INSTAGRAM', name: 'Instagram', desc: 'Share Reels & Posts' },
              { id: 'TIKTOK', name: 'TikTok', desc: 'Upload Trending Content' },
            ].map((platform) => (
              <Card key={platform.id} className="bg-[#1f1035] border-white/10 hover:border-purple-500/50 transition-all group">
                <CardHeader className="text-center pb-4">
                  <div className="mx-auto mb-3 bg-white/5 p-4 rounded-full group-hover:bg-white/10 transition-colors">
                    {getPlatformIcon(platform.id)}
                  </div>
                  <CardTitle className="text-white">{platform.name}</CardTitle>
                  <CardDescription>{platform.desc}</CardDescription>
                </CardHeader>
                <CardFooter>
                  <Button
                    className="w-full bg-purple-600 hover:bg-purple-700 text-white"
                    onClick={() => handleConnect(platform.id)}
                  >
                    Connect {platform.name}
                  </Button>
                </CardFooter>
              </Card>
            ))}
          </div>
        </div>
      </>
    );
  }

  // Active State: Dashboard
  return (
    <>
      <HomeHeader pageName="Social Dashboard" />
      <div className="p-6">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-8 gap-4">
          <div>
            <h2 className="text-2xl font-bold text-white mb-1">Overview</h2>
            <p className="text-gray-400">Manage your social presence across {accounts.length} connected platforms.</p>
          </div>
          <Link href={ROUTES.SOCIAL_ACCOUNTS}>
            <Button variant="outline" className="border-purple-500/30 hover:bg-purple-500/10 text-purple-300">
              <PlusCircle className="w-4 h-4 mr-2" />
              Manage Accounts
            </Button>
          </Link>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <Card className="bg-gradient-to-br from-[#1f1035] to-[#2d1b4e] border-white/10">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-300">Connected Accounts</CardTitle>
              <LayoutGrid className="h-4 w-4 text-purple-400" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">{accounts.length}</div>
              <div className="flex items-center gap-2 mt-2">
                {accounts.map(acc => (
                  <div key={acc.id} title={`${acc.platform}: ${acc.accountName}`} className="bg-white/10 p-1.5 rounded-full">
                    {getPlatformIcon(acc.platform)}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
          {/* Placeholder Stats until backend implemented */}
          <Card className="bg-[#1f1035] border-white/10 opacity-70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-300">Total Reach</CardTitle>
              <BarChart3 className="h-4 w-4 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">-</div>
              <p className="text-xs text-gray-500">Analytics coming soon</p>
            </CardContent>
          </Card>
          <Card className="bg-[#1f1035] border-white/10 opacity-70">
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-gray-300">Engagement Rate</CardTitle>
              <BarChart3 className="h-4 w-4 text-gray-500" />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-white">-</div>
              <p className="text-xs text-gray-500">Analytics coming soon</p>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="overview" value={activeTab} onValueChange={setActiveTab} className="w-full">
          {/* Transparent background for TabsList to fix white box issue */}
          <TabsList className="grid w-full grid-cols-3 lg:w-[400px] mb-8 bg-black/20 border border-white/5 p-1">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="scheduled">Scheduled</TabsTrigger>
            <TabsTrigger value="published">Published</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <Card className="bg-[#1f1035] border-white/10">
              <CardHeader>
                <CardTitle className="text-lg text-white flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-purple-400" />
                  Upcoming Posts
                </CardTitle>
                <CardDescription>Your scheduled content for the next 7 days</CardDescription>
              </CardHeader>
              <CardContent>
                <ScheduledPostsTable filter="SCHEDULED" className="border-0" />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="scheduled">
            <Card className="bg-[#1f1035] border-white/10">
              <CardHeader>
                <CardTitle className="text-lg text-white">Scheduled Content</CardTitle>
                <CardDescription>Manage your content queue</CardDescription>
              </CardHeader>
              <CardContent>
                <ScheduledPostsTable filter="SCHEDULED" />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="published">
            <Card className="bg-[#1f1035] border-white/10">
              <CardHeader>
                <CardTitle className="text-lg text-white">Published History</CardTitle>
                <CardDescription>View your previously published videos</CardDescription>
              </CardHeader>
              <CardContent>
                <ScheduledPostsTable filter="PUBLISHED" />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}