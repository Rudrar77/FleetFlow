const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();

async function addSafetyOfficer() {
  try {
    const hashedPassword = await bcrypt.hash('password123', 10);
    
    // Check if safety officer already exists
    const existing = await prisma.user.findUnique({
      where: { email: 'safety@fleetflow.com' }
    });
    
    if (existing) {
      console.log('Safety Officer already exists');
    } else {
      const user = await prisma.user.create({
        data: {
          name: 'Safety Officer',
          email: 'safety@fleetflow.com',
          password: hashedPassword,
          role: 'SafetyOfficer'
        }
      });
      console.log('Safety Officer created:', user.email, user.role);
    }
    
    // List all users
    const users = await prisma.user.findMany();
    console.log('\nAll users:');
    users.forEach(u => console.log(`- ${u.email} (${u.role})`));
    
  } catch (err) {
    console.error('Error:', err.message);
  } finally {
    await prisma.$disconnect();
  }
}

addSafetyOfficer();
