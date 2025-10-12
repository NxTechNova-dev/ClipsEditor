import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';

export async function POST(request: NextRequest) {
  try {
    console.log('🌱 Starting manual database seeding...');

    // Create admin user
    console.log('Creating admin user...');
    
    // Hash the password
    const hashedPassword = await bcrypt.hash('123456789', 10);
    
    // Check if admin user already exists
    const existingAdmin = await prisma.user.findUnique({
      where: {
        email: 'admin@admin.com'
      }
    });
    
    if (!existingAdmin) {
      await prisma.user.create({
        data: {
          name: 'admin',
          email: 'admin@admin.com',
          password: hashedPassword,
          role: 'ADMIN',
          updatedAt: new Date(),
          createdAt: new Date()
        }
      });
      console.log('✅ Admin user created successfully');
    } else {
      console.log('ℹ️ Admin user already exists');
    }

    // Create a test trial user for demonstration
    console.log('Creating test trial user...');
    
    const existingTrialUser = await prisma.user.findUnique({
      where: {
        email: 'trial@test.com'
      }
    });
    
    if (!existingTrialUser) {
      const trialUser = await prisma.user.create({
        data: {
          name: 'Trial User',
          email: 'trial@test.com',
          password: await bcrypt.hash('password123', 10),
          role: 'USER',
          trialCreditsUsed: 0,
          hasRequiredPayment: false,
          updatedAt: new Date(),
          createdAt: new Date()
        }
      });
      
      // Give trial user 30 trial credits
      await prisma.creditTransaction.create({
        data: {
          userId: trialUser.id,
          type: 'TRIAL',
          amount: 30,
          description: 'Initial trial credits (3 free reels)',
          createdAt: new Date()
        }
      });
      
      console.log('✅ Trial user created with 30 trial credits');
    } else {
      console.log('ℹ️ Trial user already exists');
    }

    return NextResponse.json({
      success: true,
      message: 'Database seeding completed successfully',
      data: {
        adminUser: {
          email: 'admin@admin.com',
          password: '123456789',
          created: !existingAdmin
        },
        trialUser: {
          email: 'trial@test.com',
          password: 'password123',
          created: !existingTrialUser
        }
      }
    }, { status: 200 });

  } catch (error) {
    console.error('❌ Error during manual seeding:', error);
    return NextResponse.json(
      { 
        error: 'Seeding failed', 
        details: error instanceof Error ? error.message : 'Unknown error' 
      },
      { status: 500 }
    );
  }
}