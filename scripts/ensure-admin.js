const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient({
  log: ['error', 'warn'],
});

const sleep = (ms) => new Promise(resolve => setTimeout(resolve, ms));

async function ensureAdminExists() {
  let retries = 5;
  let lastError = null;

  console.log('==> [ADMIN] Starting admin user check...');
  console.log('==> [ADMIN] Database URL configured:', !!process.env.DATABASE_URL);

  // Retry logic for database connection issues
  while (retries > 0) {
    try {
      console.log(`==> [ADMIN] Attempt ${6 - retries}/5 - Connecting to database...`);
      
      // Test connection first
      await prisma.$connect();
      console.log('==> [ADMIN] Database connection successful');

      // Check if admin user exists
      console.log('==> [ADMIN] Checking for admin user...');
      const existingAdmin = await prisma.user.findUnique({
        where: { email: 'admin@admin.com' }
      });

      if (existingAdmin) {
        console.log('==> [ADMIN] ✅ Admin user already exists');
        console.log('==> [ADMIN] 📧 Email: admin@admin.com');
        console.log('==> [ADMIN] 🔑 Password: 123456789');
        console.log('==> [ADMIN] 👤 Role:', existingAdmin.role);
        console.log('==> [ADMIN] 🆔 User ID:', existingAdmin.id);
        return { exists: true, created: false };
      }

      // Create admin user
      console.log('==> [ADMIN] 🔨 Creating new admin user...');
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

      console.log('==> [ADMIN] ✅ Admin user created successfully!');
      console.log('==> [ADMIN] 📧 Email: admin@admin.com');
      console.log('==> [ADMIN] 🔑 Password: 123456789');
      console.log('==> [ADMIN] 🆔 User ID:', admin.id);
      console.log('==> [ADMIN] 👤 Role:', admin.role);
      
      return { exists: false, created: true, userId: admin.id };

    } catch (error) {
      lastError = error;
      retries--;
      
      console.error(`==> [ADMIN] ⚠️ Attempt failed: ${error.message}`);
      
      if (retries > 0) {
        console.log(`==> [ADMIN] Retrying in 3 seconds... (${retries} attempts remaining)`);
        await sleep(3000);
      } else {
        console.error('==> [ADMIN] ❌ All retry attempts exhausted');
        throw error;
      }
    }
  }

  throw lastError;
}

// Run the function with proper error handling
ensureAdminExists()
  .then((result) => {
    console.log('\n==> [ADMIN] ✨ Done!');
    if (result.created) {
      console.log('==> [ADMIN] Admin user was created successfully.');
    } else if (result.exists) {
      console.log('==> [ADMIN] Admin user already exists - no action needed.');
    }
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n==> [ADMIN] 💥 Failed to ensure admin user exists');
    console.error('==> [ADMIN] Error type:', error.constructor.name);
    console.error('==> [ADMIN] Error message:', error.message);
    if (error.code) {
      console.error('==> [ADMIN] Error code:', error.code);
    }
    console.error('==> [ADMIN] Full error:', error);
    
    // Don't fail the deployment if admin creation fails
    // This allows the app to start even if there are DB issues
    console.log('==> [ADMIN] ⚠️ Continuing deployment despite admin setup failure...');
    process.exit(0);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
