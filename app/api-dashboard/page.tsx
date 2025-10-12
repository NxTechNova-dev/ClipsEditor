"use client";

import { useState, useEffect } from 'react';
import { useSession } from 'next-auth/react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { 
  Copy, 
  Key, 
  CreditCard, 
  Code, 
  Play, 
  Settings, 
  Plus,
  Eye,
  EyeOff,
  Trash2,
  RefreshCw
} from 'lucide-react';
import { toast } from '@/components/ui/use-toast';
import HomeHeader from '@/components/HomeHeader';

interface ApiClient {
  id: string;
  name: string;
  description: string;
  apiKey: string;
  status: string;
  creditsUsed: number;
  creditsAllowed: number;
  createdAt: string;
  lastUsed?: string;
}

interface CreditPackage {
  id: string;
  name: string;
  credits: number;
  price: number;
  description: string;
  features: string[];
}

export default function ApiPage() {
  const { data: session } = useSession();
  const [apiClients, setApiClients] = useState<ApiClient[]>([]);
  const [creditPackages, setCreditPackages] = useState<CreditPackage[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showApiKey, setShowApiKey] = useState<{[key: string]: boolean}>({});
  const [newClientName, setNewClientName] = useState('');
  const [newClientDescription, setNewClientDescription] = useState('');
  const [isCreating, setIsCreating] = useState(false);

  useEffect(() => {
    fetchApiClients();
    fetchCreditPackages();
  }, []);

  const fetchApiClients = async () => {
    try {
      const response = await fetch('/api/client/api-clients');
      if (response.ok) {
        const data = await response.json();
        setApiClients(data);
      }
    } catch (error) {
      console.error('Error fetching API clients:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchCreditPackages = async () => {
    try {
      const response = await fetch('/api/client/credit-packages');
      if (response.ok) {
        const data = await response.json();
        setCreditPackages(data);
      }
    } catch (error) {
      console.error('Error fetching credit packages:', error);
    }
  };

  const createApiClient = async () => {
    if (!newClientName.trim()) {
      toast({
        title: 'Error',
        description: 'Client name is required',
        variant: 'destructive'
      });
      return;
    }

    setIsCreating(true);
    try {
      const response = await fetch('/api/client/api-clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newClientName,
          description: newClientDescription
        })
      });

      if (response.ok) {
        const newClient = await response.json();
        setApiClients([...apiClients, newClient]);
        setNewClientName('');
        setNewClientDescription('');
        toast({
          title: 'Success',
          description: 'API client created successfully'
        });
      } else {
        throw new Error('Failed to create API client');
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to create API client',
        variant: 'destructive'
      });
    } finally {
      setIsCreating(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({
      title: 'Copied',
      description: 'API key copied to clipboard'
    });
  };

  const toggleApiKeyVisibility = (clientId: string) => {
    setShowApiKey(prev => ({
      ...prev,
      [clientId]: !prev[clientId]
    }));
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <RefreshCw className="w-8 h-8 animate-spin" />
      </div>
    );
  }

  return (
    <>
      <HomeHeader pageName="API" />
      <div className="container mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-4xl font-bold mb-4">API Platform</h1>
          <p className="text-gray-600 text-lg">
            Integrate EditurAI's powerful video processing capabilities into your applications with our RESTful API.
          </p>
        </div>

        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="clients">API Clients</TabsTrigger>
            <TabsTrigger value="credits">Credits</TabsTrigger>
            <TabsTrigger value="docs">Documentation</TabsTrigger>
            <TabsTrigger value="playground">Playground</TabsTrigger>
          </TabsList>

          <TabsContent value="overview" className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Active API Clients</CardTitle>
                  <Key className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">{apiClients.length}</div>
                  <p className="text-xs text-muted-foreground">
                    Total API integrations
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Credits Used</CardTitle>
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {apiClients.reduce((sum, client) => sum + client.creditsUsed, 0)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Across all clients
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                  <CardTitle className="text-sm font-medium">Total Credits</CardTitle>
                  <CreditCard className="h-4 w-4 text-muted-foreground" />
                </CardHeader>
                <CardContent>
                  <div className="text-2xl font-bold">
                    {apiClients.reduce((sum, client) => sum + client.creditsAllowed, 0)}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Available across all clients
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>Getting Started</CardTitle>
                <CardDescription>
                  Follow these steps to start integrating with our API
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-6 h-6 bg-purple-500 text-white rounded-full flex items-center justify-center text-sm font-bold">1</div>
                  <div>
                    <h4 className="font-medium">Create an API Client</h4>
                    <p className="text-sm text-gray-600">Generate API credentials for your application</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-6 h-6 bg-purple-500 text-white rounded-full flex items-center justify-center text-sm font-bold">2</div>
                  <div>
                    <h4 className="font-medium">Purchase Credits</h4>
                    <p className="text-sm text-gray-600">Buy credit packages to power your API requests</p>
                  </div>
                </div>
                <div className="flex items-start space-x-3">
                  <div className="flex-shrink-0 w-6 h-6 bg-purple-500 text-white rounded-full flex items-center justify-center text-sm font-bold">3</div>
                  <div>
                    <h4 className="font-medium">Start Integrating</h4>
                    <p className="text-sm text-gray-600">Use our REST API to process videos and generate clips</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="clients" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Create New API Client</CardTitle>
                <CardDescription>
                  Generate a new API key for your application
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="clientName">Client Name</Label>
                    <Input
                      id="clientName"
                      value={newClientName}
                      onChange={(e) => setNewClientName(e.target.value)}
                      placeholder="My Application"
                    />
                  </div>
                  <div>
                    <Label htmlFor="clientDescription">Description (Optional)</Label>
                    <Input
                      id="clientDescription"
                      value={newClientDescription}
                      onChange={(e) => setNewClientDescription(e.target.value)}
                      placeholder="API client for my video app"
                    />
                  </div>
                </div>
                <Button onClick={createApiClient} disabled={isCreating}>
                  {isCreating ? (
                    <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  ) : (
                    <Plus className="w-4 h-4 mr-2" />
                  )}
                  Create API Client
                </Button>
              </CardContent>
            </Card>

            <div className="space-y-4">
              {apiClients.map((client) => (
                <Card key={client.id}>
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>{client.name}</CardTitle>
                        <CardDescription>{client.description}</CardDescription>
                      </div>
                      <Badge variant={client.status === 'ACTIVE' ? 'default' : 'secondary'}>
                        {client.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <Label>API Key</Label>
                        <div className="flex items-center space-x-2">
                          <Input
                            type={showApiKey[client.id] ? "text" : "password"}
                            value={client.apiKey}
                            readOnly
                            className="font-mono text-sm"
                          />
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => toggleApiKeyVisibility(client.id)}
                          >
                            {showApiKey[client.id] ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => copyToClipboard(client.apiKey)}
                          >
                            <Copy className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                      <div>
                        <Label>Credits</Label>
                        <div className="text-lg font-semibold">
                          {client.creditsUsed} / {client.creditsAllowed}
                        </div>
                        <div className="w-full bg-gray-200 rounded-full h-2">
                          <div 
                            className="bg-purple-500 h-2 rounded-full" 
                            style={{ width: `${(client.creditsUsed / client.creditsAllowed) * 100}%` }}
                          ></div>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-sm text-gray-500">
                      <span>Created: {new Date(client.createdAt).toLocaleDateString()}</span>
                      {client.lastUsed && <span>Last used: {new Date(client.lastUsed).toLocaleDateString()}</span>}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="credits" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Credit Packages</CardTitle>
                <CardDescription>
                  Purchase credits to power your API requests
                </CardDescription>
              </CardHeader>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {creditPackages.map((package_) => (
                <Card key={package_.id} className="relative">
                  <CardHeader>
                    <CardTitle>{package_.name}</CardTitle>
                    <CardDescription>{package_.description}</CardDescription>
                    <div className="text-3xl font-bold">${package_.price}</div>
                    <div className="text-sm text-gray-500">{package_.credits} credits</div>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {package_.features.map((feature, index) => (
                        <li key={index} className="flex items-center text-sm">
                          <div className="w-2 h-2 bg-green-500 rounded-full mr-2"></div>
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Button className="w-full mt-4">
                      Purchase Package
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>

          <TabsContent value="docs" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>API Documentation</CardTitle>
                <CardDescription>
                  Complete reference for integrating with EditurAI API
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div>
                  <h3 className="text-lg font-semibold mb-2">Base URL</h3>
                  <div className="bg-gray-100 p-3 rounded-lg font-mono text-sm">
                    https://api.editur.ai/v1
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-2">Authentication</h3>
                  <p className="text-sm text-gray-600 mb-2">
                    Include your API key in the Authorization header:
                  </p>
                  <div className="bg-gray-100 p-3 rounded-lg font-mono text-sm">
                    Authorization: Bearer YOUR_API_KEY
                  </div>
                </div>

                <div>
                  <h3 className="text-lg font-semibold mb-2">Endpoints</h3>
                  <div className="space-y-4">
                    <Card>
                      <CardHeader className="pb-2">
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline">POST</Badge>
                          <code className="text-sm">/videos/process</code>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-sm text-gray-600">Upload and process a video to generate clips</p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline">GET</Badge>
                          <code className="text-sm">/videos/{'{id}'}/status</code>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-sm text-gray-600">Check the processing status of a video</p>
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader className="pb-2">
                        <div className="flex items-center space-x-2">
                          <Badge variant="outline">GET</Badge>
                          <code className="text-sm">/videos/{'{id}'}/clips</code>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-0">
                        <p className="text-sm text-gray-600">Retrieve generated clips for a video</p>
                      </CardContent>
                    </Card>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="playground" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>API Playground</CardTitle>
                <CardDescription>
                  Test API endpoints directly from your browser
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  <div>
                    <Label>Select API Client</Label>
                    <select className="w-full p-2 border rounded-lg">
                      <option value="">Choose an API client...</option>
                      {apiClients.map((client) => (
                        <option key={client.id} value={client.id}>
                          {client.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label>Endpoint</Label>
                    <select className="w-full p-2 border rounded-lg">
                      <option value="/videos/process">POST /videos/process</option>
                      <option value="/videos/status">GET /videos/status</option>
                      <option value="/videos/clips">GET /videos/clips</option>
                    </select>
                  </div>

                  <div>
                    <Label>Request Body</Label>
                    <Textarea
                      placeholder="Enter JSON request body here..."
                      rows={6}
                      className="font-mono text-sm"
                    />
                  </div>

                  <Button>
                    <Play className="w-4 h-4 mr-2" />
                    Send Request
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </>
  );
}