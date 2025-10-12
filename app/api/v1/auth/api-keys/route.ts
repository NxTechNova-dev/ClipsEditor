import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import crypto from 'crypto';
import { authenticateApiKey } from '@/lib/api-auth';

export async function POST(request: NextRequest) {
  try {
    // Authenticate the request
    const authResult = await authenticateApiKey(request);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { client, apiKey } = authResult;
    const body = await request.json();
    const { name, permissions = [], expiresAt } = body;

    // Validate required fields
    if (!name) {
      return NextResponse.json(
        { error: 'Missing required field: name' },
        { status: 400 }
      );
    }

    // Generate new API key
    const keyBytes = crypto.randomBytes(32);
    const fullKey = `editur_live_${keyBytes.toString('hex')}`;
    const keyHash = crypto.createHash('sha256').update(fullKey).digest('hex');
    const keyPrefix = fullKey.substring(0, 16); // editur_live_12345678

    // Validate expiration date if provided
    let expirationDate = null;
    if (expiresAt) {
      expirationDate = new Date(expiresAt);
      if (expirationDate <= new Date()) {
        return NextResponse.json(
          { error: 'Expiration date must be in the future' },
          { status: 400 }
        );
      }
    }

    // Create new API key
    const newApiKey = await prisma.apiKey.create({
      data: {
        clientId: client.id,
        keyHash,
        keyPrefix,
        name,
        permissions: permissions,
        expiresAt: expirationDate,
        isActive: true
      }
    });

    // Return the full key only once (never stored in database)
    return NextResponse.json({
      success: true,
      message: 'API key created successfully',
      data: {
        id: newApiKey.id,
        name: newApiKey.name,
        key: fullKey, // This is the only time the full key is returned
        prefix: newApiKey.keyPrefix,
        permissions: newApiKey.permissions,
        expiresAt: newApiKey.expiresAt,
        createdAt: newApiKey.createdAt
      },
      warning: 'Store this API key securely. It will not be shown again.'
    }, { status: 201 });

  } catch (error) {
    console.error('API key creation error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    // Authenticate the request
    const authResult = await authenticateApiKey(request);
    if (!authResult.success) {
      return NextResponse.json(
        { error: authResult.error },
        { status: authResult.status }
      );
    }

    const { client } = authResult;

    // Get all API keys for the client (excluding sensitive data)
    const apiKeys = await prisma.apiKey.findMany({
      where: {
        clientId: client.id
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        permissions: true,
        lastUsedAt: true,
        expiresAt: true,
        isActive: true,
        requestCount: true,
        createdAt: true,
        updatedAt: true
      },
      orderBy: {
        createdAt: 'desc'
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        apiKeys,
        total: apiKeys.length,
        active: apiKeys.filter(key => key.isActive).length
      }
    });

  } catch (error) {
    console.error('API keys fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}