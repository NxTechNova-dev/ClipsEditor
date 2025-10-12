import { NextRequest } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';

interface AuthResult {
  success: boolean;
  error?: string;
  status?: number;
  client?: any;
  apiKey?: any;
}

export async function authenticateApiKey(request: NextRequest): Promise<AuthResult> {
  try {
    // Get Authorization header
    const authHeader = request.headers.get('Authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return {
        success: false,
        error: 'Missing or invalid Authorization header. Expected: Bearer <api_key>',
        status: 401
      };
    }

    const apiKey = authHeader.substring(7); // Remove 'Bearer ' prefix

    // Validate API key format
    if (!apiKey.startsWith('editur_live_') && !apiKey.startsWith('editur_test_')) {
      return {
        success: false,
        error: 'Invalid API key format',
        status: 401
      };
    }

    // Hash the provided key to match against stored hash
    const keyHash = crypto.createHash('sha256').update(apiKey).digest('hex');

    // Find the API key in database
    const dbApiKey = await prisma.apiKey.findUnique({
      where: {
        keyHash,
        isActive: true
      },
      include: {
        client: {
          include: {
            user: true
          }
        }
      }
    });

    if (!dbApiKey) {
      return {
        success: false,
        error: 'Invalid or inactive API key',
        status: 401
      };
    }

    // Check if key has expired
    if (dbApiKey.expiresAt && new Date() > dbApiKey.expiresAt) {
      return {
        success: false,
        error: 'API key has expired',
        status: 401
      };
    }

    // Check if client is active
    if (dbApiKey.client.status !== 'ACTIVE') {
      return {
        success: false,
        error: 'API client account is not active',
        status: 403
      };
    }

    // Update last used timestamp and request count
    await prisma.apiKey.update({
      where: { id: dbApiKey.id },
      data: {
        lastUsedAt: new Date(),
        requestCount: {
          increment: 1
        }
      }
    });

    return {
      success: true,
      client: dbApiKey.client,
      apiKey: dbApiKey
    };

  } catch (error) {
    console.error('API key authentication error:', error);
    return {
      success: false,
      error: 'Authentication failed',
      status: 500
    };
  }
}

export async function checkApiKeyPermissions(
  apiKey: any,
  requiredPermission: string
): Promise<boolean> {
  try {
    // If no permissions are set, allow all (for backward compatibility)
    if (!apiKey.permissions || !Array.isArray(apiKey.permissions)) {
      return true;
    }

    // Check if the API key has the required permission
    return apiKey.permissions.includes(requiredPermission) || 
           apiKey.permissions.includes('*'); // Wildcard permission

  } catch (error) {
    console.error('Permission check error:', error);
    return false;
  }
}

export async function consumeCredits(
  clientId: string,
  amount: number,
  description: string,
  metadata?: {
    endpoint?: string;
    videoId?: string;
    clipId?: string;
    usageLogId?: string;
  }
): Promise<{ success: boolean; remainingCredits?: number; error?: string }> {
  try {
    return await prisma.$transaction(async (tx) => {
      // Get current client data
      const client = await tx.apiClient.findUnique({
        where: { id: clientId }
      });

      if (!client) {
        return { success: false, error: 'Client not found' };
      }

      // Check if sufficient credits
      if (client.creditBalance < amount) {
        return {
          success: false,
          error: `Insufficient credits. Required: ${amount}, Available: ${client.creditBalance}`
        };
      }

      // Deduct credits
      const updatedClient = await tx.apiClient.update({
        where: { id: clientId },
        data: {
          creditBalance: {
            decrement: amount
          },
          lastActivityAt: new Date()
        }
      });

      // Record the transaction
      await tx.apiCreditTransaction.create({
        data: {
          clientId,
          type: getTransactionType(metadata?.endpoint || ''),
          amount: -amount, // Negative for consumption
          description,
          videoId: metadata?.videoId,
          usageLogId: metadata?.usageLogId,
          balanceBefore: client.creditBalance,
          balanceAfter: updatedClient.creditBalance
        }
      });

      return {
        success: true,
        remainingCredits: updatedClient.creditBalance
      };
    });

  } catch (error) {
    console.error('Credit consumption error:', error);
    return { success: false, error: 'Failed to consume credits' };
  }
}

function getTransactionType(endpoint: string): any {
  if (endpoint.includes('/videos/process')) return 'VIDEO_PROCESSING';
  if (endpoint.includes('/clips')) return 'CLIP_GENERATION';
  if (endpoint.includes('/webhook')) return 'WEBHOOK_DELIVERY';
  return 'API_REQUEST';
}