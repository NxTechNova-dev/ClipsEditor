const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function ensureAdminExists() {
  try {
    console.log('🔍 Checking for admin user...');

    // Check if admin user exists
    const existingAdmin = await prisma.user.findUnique({
      where: { email: 'admin@admin.com' }
    });

    if (existingAdmin) {
      console.log('✅ Admin user already exists');
      console.log('📧 Email: admin@admin.com');
      console.log('🔑 Password: 123456789');
      console.log('👤 Role:', existingAdmin.role);
      return { exists: true, created: false };
    }

    // Create admin user
    console.log('🔨 Creating admin user...');
    const hashedPassword = await bcrypt.hash('123456789', 10);
    
    const admin = await prisma.user.create({
      data: {
        name: 'admin',
        email: 'admin@admin.com',
        password: hashedPassword,
        role: 'ADMIN',
        createdAt: new Date(),
        updatedAt: new Date()
      }
    });

    console.log('✅ Admin user created successfully!');
    console.log('📧 Email: admin@admin.com');
    console.log('🔑 Password: 123456789');
    console.log('👤 User ID:', admin.id);
    
    return { exists: false, created: true, userId: admin.id };

  } catch (error) {
    console.error('❌ Error ensuring admin user:', error);
    throw error;
  } finally {
    await prisma.$disconnect();
  }
}

// Run the function
ensureAdminExists()
  .then((result) => {
    console.log('\n✨ Done!');
    if (result.created) {
      console.log('Admin user was created successfully.');
    } else if (result.exists) {
      console.log('Admin user already exists - no action needed.');
    }
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Failed to ensure admin user exists');
    console.error('Error:', error.message);
    process.exit(1);
  });
