import { prisma } from '@/lib/prisma';

export interface StorageUsage {
  totalUsed: number; // bytes
  totalLimit: number; // bytes
  percentage: number;
  breakdown: {
    videos: number;
    clips: number;
    editedVideos: number;
  };
}

/**
 * Calculate total storage used by a user across all their files
 */
export async function calculateUserStorage(userId: string): Promise<StorageUsage> {
  try {
    // Get all videos with file sizes
    const videos = await prisma.video.findMany({
      where: { userId },
      select: { fileSize: true }
    });

    // Get all clips with file sizes
    const clips = await prisma.clip.findMany({
      where: { video: { userId } },
      select: { fileSize: true }
    });

    // Get all edited videos with file sizes
    const editedVideos = await prisma.editedVideo.findMany({
      where: { userId },
      select: { fileSize: true }
    });

    // Calculate totals
    const videoSize = videos.reduce((sum, video) => sum + (video.fileSize || 0), 0);
    const clipSize = clips.reduce((sum, clip) => sum + (clip.fileSize ? parseInt(clip.fileSize) : 0), 0);
    const editedSize = editedVideos.reduce((sum, edited) => sum + (edited.fileSize || 0), 0);

    const totalUsed = videoSize + clipSize + editedSize;

    // Get user's storage limit from subscription
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscription: {
          include: {
            subscriptionPlan: true
          }
        }
      }
    });

    const limitGB = user?.subscription?.subscriptionPlan?.storageLimit || 1;
    const totalLimit = limitGB * 1024 * 1024 * 1024; // Convert GB to bytes

    return {
      totalUsed,
      totalLimit,
      percentage: totalLimit > 0 ? (totalUsed / totalLimit) * 100 : 0,
      breakdown: {
        videos: videoSize,
        clips: clipSize,
        editedVideos: editedSize
      }
    };
  } catch (error) {
    console.error('Error calculating user storage:', error);
    return {
      totalUsed: 0,
      totalLimit: 1024 * 1024 * 1024, // 1GB default
      percentage: 0,
      breakdown: {
        videos: 0,
        clips: 0,
        editedVideos: 0
      }
    };
  }
}

/**
 * Check if user can upload a file based on storage limits
 */
export async function canUploadToStorage(
  userId: string,
  fileSize: number
): Promise<{ allowed: boolean; reason?: string; usage?: StorageUsage }> {
  try {
    const usage = await calculateUserStorage(userId);

    if (usage.totalUsed + fileSize > usage.totalLimit) {
      const remainingBytes = Math.max(0, usage.totalLimit - usage.totalUsed);
      const remainingGB = (remainingBytes / (1024 * 1024 * 1024)).toFixed(1);
      const neededGB = (fileSize / (1024 * 1024 * 1024)).toFixed(1);

      return {
        allowed: false,
        reason: `Storage limit exceeded. You need ${neededGB}GB but only have ${remainingGB}GB remaining.`,
        usage
      };
    }

    return { allowed: true, usage };
  } catch (error) {
    console.error('Error checking storage upload permission:', error);
    return {
      allowed: false,
      reason: 'Unable to check storage limits. Please try again.'
    };
  }
}

/**
 * Get detailed storage information for dashboard
 */
export async function getStorageDetails(userId: string) {
  try {
    const usage = await calculateUserStorage(userId);

    // Get file counts and recent files
    const [videoCount, clipCount, editedCount, recentFiles] = await Promise.all([
      prisma.video.count({ where: { userId } }),
      prisma.clip.count({ where: { video: { userId } } }),
      prisma.editedVideo.count({ where: { userId } }),
      prisma.video.findMany({
        where: { userId },
        select: {
          id: true,
          title: true,
          fileSize: true,
          createdAt: true,
          status: true
        },
        orderBy: { createdAt: 'desc' },
        take: 10
      })
    ]);

    // Get user's plan info
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        subscription: {
          include: {
            subscriptionPlan: true
          }
        }
      }
    });

    return {
      overview: {
        totalUsed: usage.totalUsed,
        totalLimit: usage.totalLimit,
        percentage: usage.percentage,
        videoFiles: videoCount,
        clipFiles: clipCount,
        editedFiles: editedCount,
        planName: user?.subscription?.subscriptionPlan?.name || 'Free',
        storageLimitGB: user?.subscription?.subscriptionPlan?.storageLimit || 1
      },
      breakdown: [
        {
          category: 'Original Videos',
          size: usage.breakdown.videos,
          count: videoCount,
          color: '#8B5CF6'
        },
        {
          category: 'Generated Clips',
          size: usage.breakdown.clips,
          count: clipCount,
          color: '#10B981'
        },
        {
          category: 'Edited Videos',
          size: usage.breakdown.editedVideos,
          count: editedCount,
          color: '#F59E0B'
        }
      ],
      files: recentFiles.map(file => ({
        id: file.id,
        name: file.title || 'Untitled',
        type: 'video' as const,
        size: file.fileSize || 0,
        createdAt: file.createdAt.toISOString(),
        lastAccessed: file.createdAt.toISOString() // Using createdAt as lastAccessed for now
      }))
    };
  } catch (error) {
    console.error('Error getting storage details:', error);
    throw error;
  }
}

/**
 * Format file size for display
 */
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}
