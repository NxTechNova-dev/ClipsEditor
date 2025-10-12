import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { authenticateApiKey } from '@/lib/api-auth';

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
    const { searchParams } = new URL(request.url);
    
    // Parse query parameters
    const days = parseInt(searchParams.get('days') || '30');
    const page = parseInt(searchParams.get('page') || '1');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100); // Max 100 items per page
    const endpoint = searchParams.get('endpoint');
    const startDate = searchParams.get('start_date');
    const endDate = searchParams.get('end_date');

    // Build date filter
    let dateFilter: any = {};
    if (startDate && endDate) {
      dateFilter = {
        timestamp: {
          gte: new Date(startDate),
          lte: new Date(endDate)
        }
      };
    } else {
      const since = new Date();
      since.setDate(since.getDate() - days);
      dateFilter = {
        timestamp: {
          gte: since
        }
      };
    }

    // Build where clause
    const whereClause: any = {
      clientId: client.id,
      ...dateFilter
    };

    if (endpoint) {
      whereClause.endpoint = {
        contains: endpoint,
        mode: 'insensitive'
      };
    }

    // Get usage statistics
    const [usageStats, totalCount, usageRecords] = await Promise.all([
      // Aggregate statistics
      prisma.apiUsage.aggregate({
        where: whereClause,
        _sum: {
          creditsConsumed: true,
          requestPayloadSize: true,
          responsePayloadSize: true,
          processingTimeMs: true
        },
        _count: {
          id: true
        },
        _avg: {
          processingTimeMs: true,
          creditsConsumed: true
        }
      }),

      // Total count for pagination
      prisma.apiUsage.count({
        where: whereClause
      }),

      // Paginated usage records
      prisma.apiUsage.findMany({
        where: whereClause,
        include: {
          apiKey: {
            select: {
              name: true,
              keyPrefix: true
            }
          }
        },
        orderBy: {
          timestamp: 'desc'
        },
        skip: (page - 1) * limit,
        take: limit
      })
    ]);

    // Group usage by endpoint
    const endpointUsage = await prisma.apiUsage.groupBy({
      by: ['endpoint'],
      where: whereClause,
      _sum: {
        creditsConsumed: true
      },
      _count: {
        id: true
      },
      orderBy: {
        _sum: {
          creditsConsumed: 'desc'
        }
      }
    });

    // Group usage by day for trend analysis
    const dailyUsage = await prisma.$queryRaw`
      SELECT 
        DATE_TRUNC('day', timestamp) as date,
        SUM(credits_consumed) as credits_consumed,
        COUNT(*) as request_count,
        AVG(processing_time_ms) as avg_processing_time
      FROM "ApiUsage" 
      WHERE client_id = ${client.id}
        AND timestamp >= ${dateFilter.timestamp?.gte || new Date(Date.now() - days * 24 * 60 * 60 * 1000)}
        ${dateFilter.timestamp?.lte ? `AND timestamp <= ${dateFilter.timestamp.lte}` : ''}
      GROUP BY DATE_TRUNC('day', timestamp)
      ORDER BY date DESC
      LIMIT 30
    `;

    // Calculate total pages
    const totalPages = Math.ceil(totalCount / limit);

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalCreditsConsumed: usageStats._sum.creditsConsumed || 0,
          totalRequests: usageStats._count.id || 0,
          averageCreditsPerRequest: usageStats._avg.creditsConsumed || 0,
          averageProcessingTime: usageStats._avg.processingTimeMs || 0,
          totalDataTransferred: (usageStats._sum.requestPayloadSize || 0) + (usageStats._sum.responsePayloadSize || 0),
          period: {
            days,
            startDate: dateFilter.timestamp?.gte || new Date(Date.now() - days * 24 * 60 * 60 * 1000),
            endDate: dateFilter.timestamp?.lte || new Date()
          }
        },
        endpointBreakdown: endpointUsage.map((item: any) => ({
          endpoint: item.endpoint,
          creditsConsumed: item._sum.creditsConsumed || 0,
          requestCount: item._count.id || 0,
          percentage: totalCount > 0 ? ((item._count.id / totalCount) * 100).toFixed(2) : '0.00'
        })),
        dailyTrend: dailyUsage,
        recentUsage: usageRecords.map(record => ({
          id: record.id,
          endpoint: record.endpoint,
          method: record.method,
          creditsConsumed: record.creditsConsumed,
          statusCode: record.statusCode,
          processingTimeMs: record.processingTimeMs,
          timestamp: record.timestamp,
          apiKey: record.apiKey ? {
            name: record.apiKey.name,
            prefix: record.apiKey.keyPrefix
          } : null,
          errorMessage: record.errorMessage
        })),
        pagination: {
          currentPage: page,
          totalPages,
          totalItems: totalCount,
          itemsPerPage: limit,
          hasNextPage: page < totalPages,
          hasPreviousPage: page > 1
        }
      }
    });

  } catch (error) {
    console.error('Usage statistics fetch error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}