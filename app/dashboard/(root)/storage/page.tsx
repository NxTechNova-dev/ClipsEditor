'use client';

import { useState, useEffect } from 'react';
import { Database, Trash2, Download, HardDrive, Cloud, FileVideo, Image, Archive } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import HomeHeader from '@/components/HomeHeader';

interface StorageData {
  overview: {
    totalUsed: number; // in bytes
    totalLimit: number; // in bytes
    videoFiles: number;
    clipFiles: number;
    editedFiles: number;
  };
  files: Array<{
    id: string;
    name: string;
    type: 'video' | 'clip' | 'edited';
    size: number;
    createdAt: string;
    lastAccessed: string;
  }>;
  breakdown: Array<{
    category: string;
    size: number;
    count: number;
    color: string;
  }>;
}

export default function StoragePage() {
  const [storageData, setStorageData] = useState<StorageData | null>(null);
  const [selectedFiles, setSelectedFiles] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchStorageData();
  }, []);

  const fetchStorageData = async () => {
    try {
      setIsLoading(true);
      
      // Mock data - in real implementation, this would be an API call
      const mockData: StorageData = {
        overview: {
          totalUsed: 2.4 * 1024 * 1024 * 1024, // 2.4 GB
          totalLimit: 10 * 1024 * 1024 * 1024, // 10 GB
          videoFiles: 15,
          clipFiles: 42,
          editedFiles: 8
        },
        files: [
          {
            id: '1',
            name: 'Product Demo Video.mp4',
            type: 'video',
            size: 156 * 1024 * 1024, // 156 MB
            createdAt: '2024-01-05T10:30:00Z',
            lastAccessed: '2024-01-06T14:20:00Z'
          },
          {
            id: '2',
            name: 'Tutorial Clip 1.mp4',
            type: 'clip',
            size: 25 * 1024 * 1024, // 25 MB
            createdAt: '2024-01-05T10:35:00Z',
            lastAccessed: '2024-01-06T09:15:00Z'
          },
          {
            id: '3',
            name: 'Edited Tutorial.mp4',
            type: 'edited',
            size: 45 * 1024 * 1024, // 45 MB
            createdAt: '2024-01-05T11:20:00Z',
            lastAccessed: '2024-01-06T16:45:00Z'
          }
        ],
        breakdown: [
          { category: 'Original Videos', size: 1.2 * 1024 * 1024 * 1024, count: 15, color: '#8B5CF6' },
          { category: 'Generated Clips', size: 0.8 * 1024 * 1024 * 1024, count: 42, color: '#10B981' },
          { category: 'Edited Videos', size: 0.4 * 1024 * 1024 * 1024, count: 8, color: '#F59E0B' }
        ]
      };

      setStorageData(mockData);
    } catch (error) {
      console.error('Error fetching storage data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatFileSize = (bytes: number) => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;
    
    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }
    
    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  const getUsagePercentage = () => {
    if (!storageData) return 0;
    return (storageData.overview.totalUsed / storageData.overview.totalLimit) * 100;
  };

  const getFileIcon = (type: string) => {
    switch (type) {
      case 'video': return <FileVideo className="h-5 w-5 text-blue-500" />;
      case 'clip': return <Image className="h-5 w-5 text-green-500" />;
      case 'edited': return <Archive className="h-5 w-5 text-orange-500" />;
      default: return <Database className="h-5 w-5 text-gray-500" />;
    }
  };

  const handleFileSelect = (fileId: string) => {
    setSelectedFiles(prev => 
      prev.includes(fileId) 
        ? prev.filter(id => id !== fileId)
        : [...prev, fileId]
    );
  };

  const handleDeleteSelected = async () => {
    if (window.confirm(`Are you sure you want to delete ${selectedFiles.length} selected file(s)? This action cannot be undone.`)) {
      // In real implementation, this would call an API to delete files
      console.log('Deleting files:', selectedFiles);
      setSelectedFiles([]);
      // Refresh data
      fetchStorageData();
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <HomeHeader pageName="Storage" />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <HomeHeader pageName="Storage Management" />
      
      {/* Storage Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Storage Used</CardTitle>
            <HardDrive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatFileSize(storageData?.overview.totalUsed || 0)}
            </div>
            <div className="mt-2">
              <Progress value={getUsagePercentage()} className="h-2" />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              of {formatFileSize(storageData?.overview.totalLimit || 0)} total
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Video Files</CardTitle>
            <FileVideo className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{storageData?.overview.videoFiles}</div>
            <p className="text-xs text-muted-foreground">Original uploads</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Generated Clips</CardTitle>
            <Image className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{storageData?.overview.clipFiles}</div>
            <p className="text-xs text-muted-foreground">AI-generated clips</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Edited Files</CardTitle>
            <Archive className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{storageData?.overview.editedFiles}</div>
            <p className="text-xs text-muted-foreground">User-edited videos</p>
          </CardContent>
        </Card>
      </div>

      {/* Storage Breakdown */}
      <Card>
        <CardHeader>
          <CardTitle>Storage Breakdown</CardTitle>
          <CardDescription>How your storage is being used</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {storageData?.breakdown.map((category) => (
              <div key={category.category} className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div 
                    className="w-4 h-4 rounded"
                    style={{ backgroundColor: category.color }}
                  />
                  <div>
                    <span className="font-medium">{category.category}</span>
                    <span className="text-sm text-gray-500 ml-2">({category.count} files)</span>
                  </div>
                </div>
                <span className="font-medium">{formatFileSize(category.size)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* File Management */}
      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <div>
              <CardTitle>File Management</CardTitle>
              <CardDescription>Manage your uploaded and generated files</CardDescription>
            </div>
            {selectedFiles.length > 0 && (
              <Button variant="destructive" size="sm" onClick={handleDeleteSelected}>
                <Trash2 className="h-4 w-4 mr-2" />
                Delete Selected ({selectedFiles.length})
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {storageData?.files.map((file) => (
              <div
                key={file.id}
                className={`flex items-center justify-between p-3 rounded-lg border transition-colors ${
                  selectedFiles.includes(file.id) ? 'bg-purple-50 border-purple-200' : 'hover:bg-gray-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={selectedFiles.includes(file.id)}
                    onChange={() => handleFileSelect(file.id)}
                    className="rounded"
                  />
                  {getFileIcon(file.type)}
                  <div>
                    <div className="font-medium">{file.name}</div>
                    <div className="text-sm text-gray-500">
                      {formatFileSize(file.size)} • 
                      Created {new Date(file.createdAt).toLocaleDateString()} • 
                      Last accessed {new Date(file.lastAccessed).toLocaleDateString()}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    {file.type}
                  </Badge>
                  <Button size="sm" variant="outline">
                    <Download className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}