require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const LeaveBalance = require('../models/LeaveBalance');
const { ROLES, DEFAULT_BALANCES } = require('../config/constants');

// ============================================================
// OWNER: Sohan
// SCRIPT: Database Seed Script (Idempotent)
// Creates 1 Admin, 1 HR, 2 Employees and their LeaveBalance records
// ============================================================

const SEED_USERS = [
  {
    name: 'Sohan Admin',
    email: 'admin@example.com',
    password: process.env.SEED_ADMIN_PASSWORD || 'Password123!',
    role: ROLES.ADMIN,
  },
  {
    name: 'Sohan HR',
    email: 'hr@example.com',
    password: process.env.SEED_HR_PASSWORD || 'Password123!',
    role: ROLES.HR,
  },
  {
    name: 'Souvojit Employee',
    email: 'employee1@example.com',
    password: process.env.SEED_EMP1_PASSWORD || 'Password123!',
    role: ROLES.EMPLOYEE,
  },
  {
    name: 'Soumyajit Employee',
    email: 'employee2@example.com',
    password: process.env.SEED_EMP2_PASSWORD || 'Password123!',
    role: ROLES.EMPLOYEE,
  },
];

const seedDatabase = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    console.error('Error: MONGO_URI environment variable is not defined.');
    process.exit(1);
  }

  console.log('Connecting to database...');
  await mongoose.connect(mongoUri);
  console.log('Database connected.');

  // Ensure indexes are ready
  await User.init();
  await LeaveBalance.init();

  console.log('Seeding users and balances (idempotent)...');

  for (const userData of SEED_USERS) {
    let user = await User.findOne({ email: userData.email });

    if (!user) {
      // User.pre('save') handles bcrypt hashing
      user = new User({
        name: userData.name,
        email: userData.email,
        password: userData.password,
        role: userData.role,
      });
      await user.save();
      console.log(`[Created] User: ${user.name} (${user.email}) [Role: ${user.role}]`);
    } else {
      // Ensure role is up-to-date
      if (user.role !== userData.role) {
        user.role = userData.role;
        await user.save();
      }
      console.log(`[Exists]  User: ${user.name} (${user.email}) [Role: ${user.role}]`);
    }

    // Ensure matching LeaveBalance exists
    let balance = await LeaveBalance.findOne({ employee_id: user._id });
    if (!balance) {
      balance = await LeaveBalance.create({
        employee_id: user._id,
        sick: DEFAULT_BALANCES.sick,
        casual: DEFAULT_BALANCES.casual,
        annual: DEFAULT_BALANCES.annual,
      });
      console.log(`  -> [Created] LeaveBalance for ${user.email}: sick=${balance.sick}, casual=${balance.casual}, annual=${balance.annual}`);
    } else {
      console.log(`  -> [Exists]  LeaveBalance for ${user.email}: sick=${balance.sick}, casual=${balance.casual}, annual=${balance.annual}`);
    }
  }

  console.log('Database seed completed successfully.');
  await mongoose.disconnect();
  console.log('Database disconnected.');
};

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed script failed:', err.message);
      process.exit(1);
    });
}

module.exports = seedDatabase;
