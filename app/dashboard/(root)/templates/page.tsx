'use client';

import { useState, useEffect } from 'react';
import { Palette, Play, Download, Star, Filter, Search } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import HomeHeader from '@/components/HomeHeader';

interface Template {
  id: string;
  name: string;
  description: string;
  category: string;
  thumbnail: string;
  isPremium: boolean;
  downloads: number;
  rating: number;
  tags: string[];
  style: {
    primaryColor: string;
    secondaryColor: string;
    fontFamily: string;
    animation: string;
  };
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isLoading, setIsLoading] = useState(true);

  const categories = ['all', 'social-media', 'business', 'education', 'gaming', 'lifestyle'];

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      setIsLoading(true);
      
      // Mock data for templates - in real implementation, this would be an API call
      const mockTemplates: Template[] = [
        {
          id: '1',
          name: 'Modern Minimal',
          description: 'Clean and professional template perfect for business content',
          category: 'business',
          thumbnail: '/video_to_short.webp',
          isPremium: false,
          downloads: 1204,
          rating: 4.8,
          tags: ['minimal', 'clean', 'professional'],
          style: {
            primaryColor: '#6366F1',
            secondaryColor: '#F8FAFC',
            fontFamily: 'Inter',
            animation: 'fade'
          }
        },
        {
          id: '2',
          name: 'Social Buzz',
          description: 'Vibrant and engaging template for social media content',
          category: 'social-media',
          thumbnail: '/short_to_short.webp',
          isPremium: true,
          downloads: 856,
          rating: 4.9,
          tags: ['vibrant', 'social', 'engaging'],
          style: {
            primaryColor: '#F59E0B',
            secondaryColor: '#1F2937',
            fontFamily: 'Poppins',
            animation: 'bounce'
          }
        },
        {
          id: '3',
          name: 'Educational Focus',
          description: 'Clear and informative template for educational videos',
          category: 'education',
          thumbnail: '/faceless.webp',
          isPremium: false,
          downloads: 623,
          rating: 4.6,
          tags: ['educational', 'clear', 'informative'],
          style: {
            primaryColor: '#10B981',
            secondaryColor: '#FFFFFF',
            fontFamily: 'Open Sans',
            animation: 'slide'
          }
        },
        {
          id: '4',
          name: 'Gaming Highlights',
          description: 'Dynamic template with gaming-inspired effects',
          category: 'gaming',
          thumbnail: '/video_to_short.webp',
          isPremium: true,
          downloads: 945,
          rating: 4.7,
          tags: ['gaming', 'dynamic', 'effects'],
          style: {
            primaryColor: '#EF4444',
            secondaryColor: '#000000',
            fontFamily: 'Roboto',
            animation: 'pulse'
          }
        },
        {
          id: '5',
          name: 'Lifestyle Vlog',
          description: 'Warm and personal template for lifestyle content',
          category: 'lifestyle',
          thumbnail: '/short_to_short.webp',
          isPremium: false,
          downloads: 782,
          rating: 4.5,
          tags: ['lifestyle', 'warm', 'personal'],
          style: {
            primaryColor: '#F97316',
            secondaryColor: '#FEF3C7',
            fontFamily: 'Lora',
            animation: 'smooth'
          }
        },
        {
          id: '6',
          name: 'Corporate Pro',
          description: 'Premium corporate template with sophisticated styling',
          category: 'business',
          thumbnail: '/faceless.webp',
          isPremium: true,
          downloads: 567,
          rating: 4.9,
          tags: ['corporate', 'premium', 'sophisticated'],
          style: {
            primaryColor: '#1E40AF',
            secondaryColor: '#F1F5F9',
            fontFamily: 'Montserrat',
            animation: 'elegant'
          }
        }
      ];

      setTemplates(mockTemplates);
    } catch (error) {
      console.error('Error fetching templates:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredTemplates = templates.filter(template => {
    const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         template.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         template.tags.some(tag => tag.toLowerCase().includes(searchTerm.toLowerCase()));
    const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory;
    return matchesSearch && matchesCategory;
  });

  const handleUseTemplate = (template: Template) => {
    // In real implementation, this would apply the template to the user's current project
    console.log('Using template:', template.name);
    // Could redirect to editor with template applied
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <HomeHeader pageName="Templates" />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <HomeHeader pageName="Templates" />
      
      {/* Search and Filters */}
      <div className="flex flex-col sm:flex-row gap-4">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-3 h-4 w-4 text-gray-400" />
          <Input
            placeholder="Search templates..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="pl-10"
          />
        </div>
        <div className="flex gap-2">
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-3 py-2 border rounded-md"
          >
            <option value="all">All Categories</option>
            <option value="business">Business</option>
            <option value="social-media">Social Media</option>
            <option value="education">Education</option>
            <option value="gaming">Gaming</option>
            <option value="lifestyle">Lifestyle</option>
          </select>
        </div>
      </div>

      {/* Templates Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredTemplates.map((template) => (
          <Card key={template.id} className="group hover:shadow-lg transition-all duration-200">
            <CardHeader className="pb-3">
              <div className="relative">
                <img
                  src={template.thumbnail}
                  alt={template.name}
                  className="w-full h-32 object-cover rounded-md mb-3"
                />
                <div className="absolute top-2 left-2 flex gap-2">
                  {template.isPremium && (
                    <Badge className="bg-yellow-500 text-yellow-900">
                      Premium
                    </Badge>
                  )}
                  <div className="flex items-center gap-1 bg-black/50 rounded px-2 py-1">
                    <Star className="h-3 w-3 text-yellow-400 fill-current" />
                    <span className="text-white text-xs">{template.rating}</span>
                  </div>
                </div>
                <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-200 rounded-md flex items-center justify-center">
                  <Button
                    size="sm"
                    className="bg-white text-black hover:bg-gray-100"
                    onClick={() => handleUseTemplate(template)}
                  >
                    <Play className="h-4 w-4 mr-1" />
                    Preview
                  </Button>
                </div>
              </div>
              
              <div className="flex justify-between items-start">
                <CardTitle className="text-lg">{template.name}</CardTitle>
                <div className="flex items-center gap-1 text-sm text-gray-500">
                  <Download className="h-3 w-3" />
                  {template.downloads}
                </div>
              </div>
              <CardDescription>{template.description}</CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-4">
              {/* Style Preview */}
              <div className="flex items-center gap-3 p-3 bg-gray-50 rounded-md">
                <div 
                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: template.style.primaryColor }}
                />
                <div 
                  className="w-6 h-6 rounded-full border-2 border-white shadow-sm"
                  style={{ backgroundColor: template.style.secondaryColor }}
                />
                <span className="text-sm text-gray-600 flex-1">
                  {template.style.fontFamily}
                </span>
              </div>
              
              {/* Tags */}
              <div className="flex flex-wrap gap-1">
                {template.tags.map((tag) => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    {tag}
                  </Badge>
                ))}
              </div>
              
              {/* Action Button */}
              <Button 
                className="w-full" 
                onClick={() => handleUseTemplate(template)}
                disabled={template.isPremium} // Disable if premium and user doesn't have access
              >
                {template.isPremium ? 'Upgrade to Use' : 'Use Template'}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredTemplates.length === 0 && (
        <div className="text-center py-12">
          <Palette className="mx-auto mb-4 text-gray-300" size={64} />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {searchTerm ? 'No templates found' : 'No templates available'}
          </h3>
          <p className="text-gray-500 mb-4">
            {searchTerm 
              ? 'Try adjusting your search terms or filters' 
              : 'Check back later for new templates'
            }
          </p>
        </div>
      )}
    </div>
  );
}