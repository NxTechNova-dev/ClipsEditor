'use client';

import { useState, useEffect } from 'react';
import { Video, Play, Edit3, Download, Trash2, Calendar, Clock, HardDrive } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import HomeHeader from '@/components/HomeHeader';
import Link from 'next/link';

interface VideoData {
  id: string;
  title: string;
  duration: number;
  fileSize: number;
  status: string;
  uploadedAt: string;
  aspectRatio?: string;
  numClipsRequested?: number;
  clips: any[];
}

export default function VideosPage() {
  const [videos, setVideos] = useState<VideoData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  useEffect(() => {
    fetchVideos();
  }, []);

  const fetchVideos = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/videos');
      
      if (response.ok) {
        const data = await response.json();
        setVideos(data.videos || []);
      } else {
        console.error('Failed to fetch videos');
      }
    } catch (error) {
      console.error('Error fetching videos:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const formatFileSize = (bytes: number) => {
    const mb = bytes / (1024 * 1024);
    return `${mb.toFixed(1)} MB`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'processing': return 'bg-yellow-100 text-yellow-800';
      case 'failed': return 'bg-red-100 text-red-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const filteredVideos = videos.filter(video => {
    const matchesSearch = video.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = selectedStatus === 'all' || video.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  if (isLoading) {
    return (
      <div className="p-6">
        <HomeHeader pageName="My Videos" />
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <HomeHeader pageName="My Videos" />
      
      <div className="mb-6">
        <div className="flex gap-4 items-center">
          <Input
            placeholder="Search videos..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="max-w-sm"
          />
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-3 py-2 border rounded-md"
          >
            <option value="all">All Status</option>
            <option value="completed">Completed</option>
            <option value="processing">Processing</option>
            <option value="failed">Failed</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredVideos.map((video) => (
          <Card key={video.id} className="hover:shadow-lg transition-shadow">
            <CardHeader className="pb-3">
              <div className="flex justify-between items-start">
                <CardTitle className="text-lg truncate">{video.title}</CardTitle>
                <Badge className={getStatusColor(video.status)}>
                  {video.status}
                </Badge>
              </div>
              <CardDescription>
                {video.aspectRatio && `${video.aspectRatio} • `}
                {video.clips.length} clips generated
              </CardDescription>
            </CardHeader>
            
            <CardContent className="space-y-4">
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <div className="flex items-center gap-1">
                  <Clock size={16} />
                  {formatDuration(video.duration)}
                </div>
                <div className="flex items-center gap-1">
                  <HardDrive size={16} />
                  {formatFileSize(video.fileSize)}
                </div>
              </div>
              
              <div className="flex items-center gap-1 text-sm text-gray-600">
                <Calendar size={16} />
                {new Date(video.uploadedAt).toLocaleDateString()}
              </div>
              
              <div className="flex gap-2 pt-2">
                <Button size="sm" variant="outline" className="flex-1">
                  <Play size={16} className="mr-1" />
                  View
                </Button>
                {video.clips.length > 0 && (
                  <Link href={`/dashboard/home#clips`}>
                    <Button size="sm" variant="outline">
                      <Edit3 size={16} className="mr-1" />
                      Edit Clips
                    </Button>
                  </Link>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {filteredVideos.length === 0 && (
        <div className="text-center py-12">
          <Video className="mx-auto mb-4 text-gray-300" size={64} />
          <h3 className="text-lg font-medium text-gray-900 mb-2">
            {searchTerm ? 'No videos found' : 'No videos yet'}
          </h3>
          <p className="text-gray-500 mb-4">
            {searchTerm 
              ? 'Try adjusting your search terms' 
              : 'Upload your first video to get started'
            }
          </p>
          {!searchTerm && (
            <Link href="/dashboard/home">
              <Button>
                Upload Video
              </Button>
            </Link>
          )}
        </div>
      )}
    </div>
  );
}