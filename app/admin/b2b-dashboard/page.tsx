"use client";

import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Eye, Users, CreditCard, Activity, Settings, RefreshCw } from 'lucide-react';

interface ApiClient {
  id: string;
  companyName: string;
  contactEmail: string;
  creditBalance: number;
  monthlyQuota: number;
  status: 'ACTIVE' | 'SUSPENDED' | 'CANCELLED';
  createdAt: string;
  lastActivityAt?: string;
  package?: {
    name: string;
    monthlyPrice: number;
  };
  _count: {
    apiKeys: number;
    usageLogs: number;
  };
}

interface UsageStats {
  totalClients: number;
  activeClients: number;
  totalCreditsConsumed: number;
  totalApiCalls: number;
  monthlyRevenue: number;
}

const AdminB2BDashboard = () => {
  const [clients, setClients] = useState<ApiClient[]>([]);
  const [usageStats, setUsageStats] = useState<UsageStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      
      // Mock data for demonstration
      const mockUsageStats: UsageStats = {
        totalClients: 12,
        activeClients: 8,
        totalCreditsConsumed: 45320,
        totalApiCalls: 15678,
        monthlyRevenue: 2340
      };
      
      const mockClients: ApiClient[] = [
        {
          id: '1',
          companyName: 'TechFlow Solutions',
          contactEmail: 'api@techflow.com',
          creditBalance: 1250,
          monthlyQuota: 5000,
          status: 'ACTIVE',
          createdAt: '2024-01-15T10:30:00Z',
          lastActivityAt: '2024-01-20T14:22:00Z',
          package: { name: 'Professional', monthlyPrice: 99 },
          _count: { apiKeys: 3, usageLogs: 1234 }
        },
        {
          id: '2',
          companyName: 'StartupAI Inc',
          contactEmail: 'dev@startupai.com',
          creditBalance: 340,
          monthlyQuota: 1000,
          status: 'ACTIVE',
          createdAt: '2024-01-10T09:15:00Z',
          lastActivityAt: '2024-01-19T11:45:00Z',
          package: { name: 'Starter', monthlyPrice: 29 },
          _count: { apiKeys: 1, usageLogs: 567 }
        },
        {
          id: '3',
          companyName: 'Enterprise Corp',
          contactEmail: 'integration@enterprise.com',
          creditBalance: 5420,
          monthlyQuota: 20000,
          status: 'ACTIVE',
          createdAt: '2024-01-05T16:20:00Z',
          lastActivityAt: '2024-01-20T15:30:00Z',
          package: { name: 'Enterprise', monthlyPrice: 299 },
          _count: { apiKeys: 5, usageLogs: 3456 }
        }
      ];
      
      setUsageStats(mockUsageStats);
      setClients(mockClients);
      
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredClients = clients.filter(client => {
    const matchesSearch = client.companyName.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         client.contactEmail.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'all' || client.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <RefreshCw className="h-8 w-8 animate-spin" />
        <span className="ml-2">Loading dashboard...</span>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">B2B API Dashboard</h1>
          <p className="text-gray-600">Manage API clients and monitor usage</p>
        </div>
        <Button onClick={fetchDashboardData} variant="outline">
          <RefreshCw className="h-4 w-4 mr-2" />
          Refresh
        </Button>
      </div>

      {/* Usage Statistics */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Users className="h-4 w-4 mr-2" />
              Total Clients
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usageStats?.totalClients}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Activity className="h-4 w-4 mr-2" />
              Active Clients
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-green-600">{usageStats?.activeClients}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <CreditCard className="h-4 w-4 mr-2" />
              Credits Consumed
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usageStats?.totalCreditsConsumed.toLocaleString()}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <Activity className="h-4 w-4 mr-2" />
              API Calls
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{usageStats?.totalApiCalls.toLocaleString()}</div>
          </CardContent>
        </Card>
        
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center">
              <CreditCard className="h-4 w-4 mr-2" />
              Monthly Revenue
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${usageStats?.monthlyRevenue.toLocaleString()}</div>
          </CardContent>
        </Card>
      </div>

      {/* Client Management */}
      <Card>
        <CardHeader>
          <CardTitle>API Clients</CardTitle>
          <CardDescription>Manage your B2B API clients and their usage</CardDescription>
          
          {/* Filters */}
          <div className="flex gap-4 mt-4">
            <Input
              placeholder="Search clients..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="max-w-sm"
            />
            <select 
              value={statusFilter} 
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 border rounded-md"
            >
              <option value="all">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Company</TableHead>
                <TableHead>Contact</TableHead>
                <TableHead>Package</TableHead>
                <TableHead>Credits</TableHead>
                <TableHead>API Keys</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Activity</TableHead>
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredClients.map((client) => (
                <TableRow key={client.id}>
                  <TableCell>
                    <div>
                      <div className="font-medium">{client.companyName}</div>
                      <div className="text-sm text-gray-500">ID: {client.id}</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">{client.contactEmail}</div>
                  </TableCell>
                  <TableCell>
                    {client.package ? (
                      <div>
                        <div className="font-medium">{client.package.name}</div>
                        <div className="text-sm text-gray-500">${client.package.monthlyPrice}/mo</div>
                      </div>
                    ) : (
                      <span className="text-gray-400">No package</span>
                    )}
                  </TableCell>
                  <TableCell>
                    <div>
                      <div className="font-medium">{client.creditBalance.toLocaleString()}</div>
                      <div className="text-sm text-gray-500">/{client.monthlyQuota.toLocaleString()} quota</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="text-center">
                      <div className="font-medium">{client._count.apiKeys}</div>
                      <div className="text-sm text-gray-500">keys</div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <Badge 
                      variant={client.status === 'ACTIVE' ? 'default' : client.status === 'SUSPENDED' ? 'destructive' : 'secondary'}
                    >
                      {client.status}
                    </Badge>
                  </TableCell>
                  <TableCell>
                    <div className="text-sm">
                      {client.lastActivityAt 
                        ? new Date(client.lastActivityAt).toLocaleDateString()
                        : 'Never'
                      }
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex gap-2">
                      <Button size="sm" variant="outline">
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button size="sm" variant="outline">
                        <Settings className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminB2BDashboard;