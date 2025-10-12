import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

// Simple endpoint to create admin user - no auth required for initial setup
export async function POST(request: NextRequest) {
  try {
    console.log('🔍 Admin user creation requested...');

    // Check if admin already exists
    const existingAdmin = await prisma.user.findUnique({
      where: { email: 'admin@admin.com' }
    });

    if (existingAdmin) {
      console.log('ℹ️ Admin user already exists');
      return NextResponse.json({
        success: true,
        message: 'Admin user already exists',
        data: {
          email: 'admin@admin.com',
          role: existingAdmin.role,
          created: false,
          existingSince: existingAdmin.createdAt
        }
      }, { status: 200 });
    }

    // Create admin user
    console.log('🔨 Creating admin user...');
    const hashedPassword = await bcrypt.hash('123456789', 10);
    
    const admin = await prisma.user.create({
      data: {
        name: 'admin',
        email: 'admin@admin.com',
        password: hashedPassword,
        role: 'ADMIN'
      }
    });

    console.log('✅ Admin user created successfully!');

    return NextResponse.json({
      success: true,
      message: 'Admin user created successfully',
      data: {
        userId: admin.id,
        email: 'admin@admin.com',
        password: '123456789',
        role: admin.role,
        created: true,
        createdAt: admin.createdAt
      },
      instructions: {
        loginUrl: '/login',
        credentials: {
          email: 'admin@admin.com',
          password: '123456789'
        }
      }
    }, { status: 201 });

  } catch (error) {
    console.error('❌ Error creating admin user:', error);
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to create admin user', 
        details: error instanceof Error ? error.message : 'Unknown error',
        hint: 'Check database connection and schema'
      },
      { status: 500 }
    );
  }
}

// GET endpoint to check if admin exists
export async function GET(request: NextRequest) {
  try {
    const existingAdmin = await prisma.user.findUnique({
      where: { email: 'admin@admin.com' },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true
      }
    });

    if (existingAdmin) {
      return NextResponse.json({
        success: true,
        exists: true,
        data: existingAdmin,
        credentials: {
          email: 'admin@admin.com',
          password: '123456789'
        }
      });
    }

    return NextResponse.json({
      success: true,
      exists: false,
      message: 'Admin user does not exist. Use POST to create it.'
    });

  } catch (error) {
    return NextResponse.json(
      { 
        success: false,
        error: 'Failed to check admin user', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}