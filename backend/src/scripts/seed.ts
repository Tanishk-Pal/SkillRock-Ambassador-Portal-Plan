import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { connectDB } from '../config/database';
import { Admin } from '../models/Admin';
import { Ambassador } from '../models/Ambassador';
import { Task } from '../models/Task';
import { RewardTier } from '../models/RewardTier';
import { CommissionSetting } from '../models/CommissionSetting';
import { recalculateAllRanks } from '../services/pointsService';
import { DECEMBER_2026_TASKS } from '../config/decemberTasks';

dotenv.config();

export const seedDatabase = async () => {
  await connectDB();
  console.log('[Seed] Initializing database defaults...');

  // 1. Admin Account Configuration
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@skillrock.in').toLowerCase().trim();
  const password = process.env.ADMIN_DEFAULT_PASSWORD || 'SkillRock@Admin2026';
  const passwordHash = await bcrypt.hash(password, 12);

  const existingAdmin = await Admin.findOne({ email: adminEmail });
  if (!existingAdmin) {
    await Admin.create({
      email: adminEmail,
      passwordHash,
      name: 'Tanishk Pal (Director)',
      role: 'admin',
    });
    console.log(`[Seed] Created Admin account: ${adminEmail}`);
  } else {
    existingAdmin.passwordHash = passwordHash;
    existingAdmin.role = 'admin';
    await existingAdmin.save();
    console.log(`[Seed] Updated Admin credentials for: ${adminEmail}`);
  }

  // Also ensure secondary admin matches configured password if set
  if (process.env.ADMIN_DEFAULT_PASSWORD) {
    const customAdmin = await Admin.findOne({ email: adminEmail });
    if (customAdmin) {
      customAdmin.passwordHash = passwordHash;
      await customAdmin.save();
    }
  }

  // 2. Initial 4 Dynamic Tasks (December 2026 Structure - Total 850 pts)
  for (const t of DECEMBER_2026_TASKS) {
    const existing = await Task.findOne({ taskNumber: t.taskNumber });
    if (!existing) {
      await Task.create(t);
      console.log(`[Seed] Inserted dynamic task slot #${t.taskNumber}: ${t.title}`);
    }
  }

  // 3. Exact 4-Month Reward Tiers matching SkillRock Milestone Structure
  const rewardTierCount = await RewardTier.countDocuments();
  if (rewardTierCount === 0) {
    const defaultTiers = [
      {
        monthLabel: 'MONTH 1',
        tierCategory: 'The Explorer',
        pointsRequired: 600,
        physicalRewards: 'Premium SkillRock Diary & Planner',
        digitalRewards: 'Verified Digital Badge',
        badgeColor: '#F97316',
        orderIndex: 1,
        isActive: true,
      },
      {
        monthLabel: 'MONTH 2',
        tierCategory: 'The Trailblazer',
        pointsRequired: 1200,
        physicalRewards: 'SkillRock Branded Stainless Steel Bottle',
        digitalRewards: 'Verified Digital Badge',
        badgeColor: '#6366F1',
        orderIndex: 2,
        isActive: true,
      },
      {
        monthLabel: 'MONTH 3',
        tierCategory: 'The Changemaker',
        pointsRequired: 1800,
        physicalRewards: 'Premium Face Wash & Personal Care Kit',
        digitalRewards: 'Verified Digital Badge',
        badgeColor: '#10B981',
        orderIndex: 3,
        isActive: true,
      },
      {
        monthLabel: 'MONTH 4',
        tierCategory: 'SkillRock Champ',
        pointsRequired: 2400,
        physicalRewards: 'Program Graduation Honors Kit',
        digitalRewards: 'Verified 4-Month Digital Certificate + Elite Champ Badge',
        badgeColor: '#3B82F6',
        orderIndex: 4,
        isActive: true,
      },
    ];
    await RewardTier.insertMany(defaultTiers);
    console.log('[Seed] Inserted exact 4 default SkillRock reward tiers.');
  }

  // 4. Commission Settings
  const commissionCount = await CommissionSetting.countDocuments();
  if (commissionCount === 0) {
    await CommissionSetting.create({
      defaultRatePercent: 20,
      fixedCommissionPerCourse: 0,
      eligibilityRules: '20% commission on verified paid course enrolments. Cancelled or refunded orders are void.',
    });
    console.log('[Seed] Initialized 20% default commission settings.');
  }

  // 5. Clean ambassador count - only real ambassadors approved or added by admin
  const ambCount = await Ambassador.countDocuments();
  console.log(`[Seed] Current approved ambassadors in roster: ${ambCount}`);

  // 6. Recalculate ranks if ambassadors exist
  if (ambCount > 0) {
    await recalculateAllRanks();
  }
  console.log('[Seed] Database initialization complete!');
};

if (require.main === module) {
  seedDatabase()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed Error]:', err);
      process.exit(1);
    });
}
