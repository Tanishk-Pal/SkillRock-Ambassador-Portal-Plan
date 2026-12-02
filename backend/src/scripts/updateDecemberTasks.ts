import dotenv from 'dotenv';
import { connectDB } from '../config/database';
import { Task } from '../models/Task';
import { DECEMBER_2026_TASKS } from '../config/decemberTasks';

dotenv.config();

/**
 * Safely updates active task slots 1-4 to December 2026 structure
 * without deleting or modifying any ambassador accounts, points, leaderboard,
 * or historical November submissions.
 */
async function updateDecemberTasks() {
  await connectDB();

  for (const t of DECEMBER_2026_TASKS) {
    const existing = await Task.findOne({ taskNumber: t.taskNumber });
    if (existing) {
      await Task.updateOne(
        { _id: existing._id },
        {
          $set: {
            title: t.title,
            category: t.category,
            submissionType: t.submissionType,
            briefMonth: t.briefMonth,
            shortDescription: t.shortDescription,
            fullDescription: t.fullDescription,
            instructions: t.instructions,
            points: t.points,
            deadline: t.deadline,
            isMandatory: t.isMandatory,
            allowedSubmissionTypes: t.allowedSubmissionTypes,
            submissionRequirements: t.submissionRequirements,
            status: t.status,
          },
        }
      );
      console.log(`[December Update] Updated Task #${t.taskNumber}: ${t.title} (${t.points} pts)`);
    } else {
      await Task.create(t);
      console.log(`[December Update] Created Task #${t.taskNumber}: ${t.title} (${t.points} pts)`);
    }
  }

  console.log('[December Update] All 4 December 2026 tasks synchronized (Total: 850 pts).');
  process.exit(0);
}

updateDecemberTasks().catch((err) => {
  console.error('[December Update Error]:', err);
  process.exit(1);
});
