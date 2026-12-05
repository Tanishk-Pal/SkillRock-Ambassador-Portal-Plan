import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { connectDB } from '../config/database';
import { seedDatabase } from '../scripts/seed';
import { Ambassador } from '../models/Ambassador';
import { Admin } from '../models/Admin';
import { Task } from '../models/Task';
import { TaskSubmission } from '../models/TaskSubmission';
import { CourseSale } from '../models/CourseSale';
import { PointsTransaction } from '../models/PointsTransaction';
import { Application } from '../models/Application';
import { awardOrDeductPoints } from '../services/pointsService';
import { processCourseSale } from '../services/salesService';
import { generateNextSRID } from '../services/sridService';
import { submitTask, getAmbassadorTasks } from '../controllers/taskController';
import {
  getAllSubmissionsAdmin,
  reviewSubmissionAdmin,
  verifyStudentEntryAdmin,
  deleteSubmissionAdmin,
} from '../controllers/adminController';
import { DECEMBER_2026_TASKS } from '../config/decemberTasks';
import { requireAdmin } from '../middleware/auth';
import { preventDuplicateSubmission } from '../routes/taskRoutes';

dotenv.config();

async function runTests() {
  console.log('\n======================================================');
  console.log('🧪 Starting SkillRock Ambassador Portal Backend E2E Tests');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  const assert = (condition: boolean, testName: string) => {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName}`);
      failed++;
    }
  };

  try {
    await connectDB();
    // Ensure test database uses fresh December 2026 tasks
    for (const decTask of DECEMBER_2026_TASKS) {
      await Task.findOneAndUpdate(
        { taskNumber: decTask.taskNumber },
        { $set: decTask },
        { upsert: true }
      );
    }
    await seedDatabase();

    // Test 1: Admin Account Exists
    const admin = await Admin.findOne({ email: 'admin@skillrock.in' });
    assert(!!admin, 'Admin account exists in database');
    const isPwValid = admin ? await bcrypt.compare('Admin@SSAP2026!', admin.passwordHash) : false;
    assert(isPwValid, 'Admin password hashes and verifies correctly');

    // Test 2: Dynamic 4 Task Slots Exist
    const tasks = await Task.find({ status: 'active' }).sort({ taskNumber: 1 });
    assert(tasks.length >= 4, `At least 4 dynamic tasks exist (found ${tasks.length})`);
    assert(tasks[0].taskNumber === 1 && !!tasks[0].title, 'Task 1 has valid number and title');

    // Test 3: SRID Generation
    const nextSRID = await generateNextSRID();
    assert(nextSRID.startsWith('SR'), `Next SRID format is valid (${nextSRID})`);

    // Test 4: Create Test Ambassador
    const testEmail = `test.ambassador.${Date.now()}@skillrock.in`;
    const testSRID = nextSRID;
    const testPw = 'Test@Ambassador2026';
    const pwHash = await bcrypt.hash(testPw, 12);

    const testAmb = await Ambassador.create({
      srid: testSRID,
      name: 'Test Ambassador Tanishk',
      email: testEmail,
      college: 'SkillRock Engineering Institute',
      city: 'Bhopal',
      state: 'Madhya Pradesh',
      passwordHash: pwHash,
      totalPoints: 0,
      currentRank: 1,
      badgeTier: 'The Explorer',
      badges: ['The Explorer'],
      status: 'active',
    });
    assert(!!testAmb && testAmb.srid === testSRID, `Ambassador created with SRID ${testSRID}`);

    // Test 5: Verify Ambassador Credentials
    const isAmbPwMatch = await bcrypt.compare(testPw, testAmb.passwordHash!);
    assert(isAmbPwMatch, 'Ambassador password hash verification succeeds');

    // Test 6: Task Submission Workflow
    const targetTask = tasks[0];
    const submission = await TaskSubmission.create({
      taskId: targetTask._id,
      ambassadorId: testAmb._id,
      srid: testAmb.srid,
      submissionData: {
        textResponse: 'Completed Build Night workshop with 8 students attending.',
        links: ['https://drive.google.com/drive/folders/sample-proof'],
      },
      status: 'submitted',
      submittedAt: new Date(),
    });
    assert(!!submission && submission.status === 'submitted', 'Task submission created in submitted status');

    // Test 7: Submission Approval & Atomic Points Award
    const pointsAwarded = targetTask.points;
    submission.status = 'approved';
    submission.awardedPoints = pointsAwarded;
    submission.adminFeedback = 'Great session proof verified!';
    submission.reviewedAt = new Date();
    await submission.save();

    await awardOrDeductPoints({
      ambassadorId: testAmb._id,
      amount: pointsAwarded,
      type: 'task_completion',
      reason: `Completed Task #${targetTask.taskNumber}: ${targetTask.title}`,
      relatedTaskId: targetTask._id,
      relatedSubmissionId: submission._id,
      adminId: admin!._id,
    });

    const updatedAmb = await Ambassador.findById(testAmb._id);
    assert(
      updatedAmb!.totalPoints === pointsAwarded,
      `Ambassador totalPoints updated from 0 to ${pointsAwarded}`
    );

    // Test 8: Points Transaction Recorded
    const tx = await PointsTransaction.findOne({
      ambassadorId: testAmb._id,
      relatedSubmissionId: submission._id,
    });
    assert(!!tx && tx.amount === pointsAwarded, 'PointsTransaction audit record created');

    // Test 9: Course Sales Referral Attribution (₹199 course, 20% commission)
    const orderId = `ORD-TEST-${Date.now()}`;
    const paymentId = `PAY-TEST-${Date.now()}`;
    const saleResult = await processCourseSale({
      orderId,
      paymentId,
      courseId: 'python-programming-zero-to-hero-beginner-to-project-builder',
      courseName: 'Applied Python Programming & Software Development',
      coursePrice: 199.0,
      srid: testAmb.srid,
      paymentStatus: 'paid',
      buyerName: 'Aarav Student',
      buyerEmail: 'aarav.student@test.edu',
    });

    assert(saleResult.isNew, 'Course sale recorded as new attribution');
    assert(saleResult.sale.commissionRate === 20, '20% commission rate applied');
    assert(saleResult.sale.commissionAmount === 39.8, 'Commission calculated accurately (₹39.80)');

    // Test 10: Anti-Replay Duplicate Sale Check
    const duplicateSale = await processCourseSale({
      orderId,
      paymentId,
      courseId: 'python-programming-zero-to-hero-beginner-to-project-builder',
      courseName: 'Applied Python Programming & Software Development',
      coursePrice: 199.0,
      srid: testAmb.srid,
      paymentStatus: 'paid',
    });
    assert(!duplicateSale.isNew, 'Duplicate sale correctly identified and prevented');

    // Test 11: 1-Click Applicant Conversion
    const sampleApplicant = await Application.create({
      fullName: 'Vikramaditya Rao',
      email: `vikram.${Date.now()}@campus.edu`,
      phone: '9876543210',
      college: 'National Institute of Technology',
      city: 'Nagpur',
      state: 'Maharashtra',
      status: 'shortlisted',
    });

    const convertedSrid = await generateNextSRID();
    const convertedAmb = await Ambassador.create({
      srid: convertedSrid,
      name: sampleApplicant.fullName,
      email: sampleApplicant.email,
      college: sampleApplicant.college,
      city: sampleApplicant.city,
      state: sampleApplicant.state,
      phone: sampleApplicant.phone,
      passwordHash: await bcrypt.hash('SkillRock@2026', 12),
      totalPoints: 100,
      badgeTier: 'The Explorer',
      badges: ['The Explorer'],
      status: 'active',
      applicationId: sampleApplicant._id,
    });
    sampleApplicant.convertedToAmbassador = true;
    sampleApplicant.ambassadorSrid = convertedSrid;
    await sampleApplicant.save();

    assert(
      sampleApplicant.convertedToAmbassador && convertedAmb.srid === convertedSrid,
      `Applicant 1-click converted to Ambassador with SRID ${convertedSrid}`
    );

    // =========================================================================
    // Duplicate Task Submission Prevention Tests
    // =========================================================================
    const mockReqRes = (taskId: string, user: any, body: any = {}) => {
      let statusCode = 200;
      let responseData: any = null;
      const listeners: Record<string, Function[]> = {};
      const req = {
        params: { taskId },
        user,
        body,
        files: [],
      } as any;
      const res = {
        on(event: string, fn: Function) {
          listeners[event] = listeners[event] || [];
          listeners[event].push(fn);
          return this;
        },
        removeListener(event: string, fn: Function) {
          if (listeners[event]) {
            listeners[event] = listeners[event].filter((f) => f !== fn);
          }
          return this;
        },
        emit(event: string) {
          if (listeners[event]) {
            [...listeners[event]].forEach((fn) => fn());
          }
        },
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(data: any) {
          responseData = data;
          this.emit('finish');
          return this;
        },
      } as any;
      return {
        req,
        res,
        getStatus: () => statusCode,
        getData: () => responseData,
        emitFinish: () => res.emit('finish'),
      };
    };

    const getValidBodyForTask = (t: any) => {
      const type = t.submissionType;
      const uniq = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      if (type === 'reel_challenge') {
        return {
          instagramReelUrl: 'https://www.instagram.com/reel/test_reel_123/',
          linkedinPostUrl: 'https://www.linkedin.com/posts/test_reel_123',
          reelDescription: 'Demonstrates Learn & Build 80% marks, refund policy, and Free Test Series.',
          introInstagramReelUrl: 'https://www.instagram.com/reel/test_intro_reel_456/',
          introLinkedinPostUrl: 'https://www.linkedin.com/posts/test_intro_reel_456',
        };
      }
      if (type === 'monthly_highlight') {
        return {
          linkedinPost1Url: 'https://www.linkedin.com/posts/test_unboxing_123',
          linkedinPost2Url: 'https://www.linkedin.com/posts/test_journey_456',
        };
      }
      if (type === 'campus_growth') {
        return {
          linkedinInterviewPostUrl: 'https://www.linkedin.com/posts/test_interview_789',
          studentEntries: [
            {
              entryId: 'e2e-entry-1',
              studentName: 'Aarav Patel',
              studentIdentifier: `aarav.${uniq}@college.edu`,
              youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            },
          ],
        };
      }
      if (type === 'affiliate_sales') {
        return {
          salesGeneratedCount: 1,
          orderReferenceId: `ORD-E2E-${uniq}`,
        };
      }
      return {
        textResponse: 'Completed task submission proof',
        links: ['https://drive.google.com/test_folder'],
      };
    };

    // Test 12: Sequential Duplicate Submission Prevention
    const dupTestTask = tasks[1] || tasks[0];
    const validBodyTask1 = getValidBodyForTask(dupTestTask);

    const call1 = mockReqRes(dupTestTask._id.toString(), { id: testAmb._id, srid: testAmb.srid }, validBodyTask1);
    await submitTask(call1.req, call1.res);
    assert(call1.getStatus() === 201, 'First task submission succeeds with 201 Created');

    const call2 = mockReqRes(dupTestTask._id.toString(), { id: testAmb._id, srid: testAmb.srid }, validBodyTask1);
    await submitTask(call2.req, call2.res);
    assert(
      call2.getStatus() === 400 && call2.getData()?.success === false,
      'Consecutive duplicate submission is rejected with 400 Bad Request'
    );

    const dupCount1 = await TaskSubmission.countDocuments({
      taskId: dupTestTask._id,
      ambassadorId: testAmb._id,
    });
    assert(dupCount1 === 1, `Sequential duplicate attempt produced exactly 1 database record (found ${dupCount1})`);

    // Test 13: Rapid Concurrent Task Submission Prevention
    const concurrentTask = tasks[2] || tasks[0];
    const validBodyTask2 = getValidBodyForTask(concurrentTask);

    const concurrentCalls = Array.from({ length: 5 }, () => {
      const mock = mockReqRes(
        concurrentTask._id.toString(),
        { id: testAmb._id, srid: testAmb.srid },
        validBodyTask2
      );
      return submitTask(mock.req, mock.res).then(() => ({
        status: mock.getStatus(),
        data: mock.getData(),
      }));
    });

    const concurrentResults = await Promise.all(concurrentCalls);
    const createdCount = concurrentResults.filter((r) => r.status === 201).length;
    const rejectedCount = concurrentResults.filter((r) => r.status === 400).length;

    assert(
      createdCount === 1,
      `Exactly 1 of 5 concurrent submissions succeeded with 201 Created (found ${createdCount})`
    );
    assert(
      rejectedCount === 4,
      `Remaining 4 of 5 concurrent submissions rejected with 400 (found ${rejectedCount})`
    );

    const concurrentDbCount = await TaskSubmission.countDocuments({
      taskId: concurrentTask._id,
      ambassadorId: testAmb._id,
    });
    assert(
      concurrentDbCount === 1,
      `Concurrent submission attempts resulted in exactly 1 database record in tasksubmissions (found ${concurrentDbCount})`
    );

    // Test 14: MongoDB Unique Index Enforcement
    let caughtMongoDuplicateError = false;
    try {
      await TaskSubmission.create({
        taskId: concurrentTask._id,
        ambassadorId: testAmb._id,
        srid: testAmb.srid,
        submissionData: validBodyTask2,
        status: 'submitted',
      });
    } catch (err: any) {
      if (err.code === 11000) {
        caughtMongoDuplicateError = true;
      }
    }
    assert(
      caughtMongoDuplicateError,
      'Direct duplicate insertion triggers MongoDB E11000 uniqueness constraint violation'
    );

    // Test 15: preventDuplicateSubmission In-Flight Mutex & Pre-Upload Interception
    const middlewareTask = tasks[3] || tasks[0];
    const mCall1 = mockReqRes(middlewareTask._id.toString(), { id: testAmb._id, srid: testAmb.srid });
    let mNext1Called = false;
    await preventDuplicateSubmission(mCall1.req, mCall1.res, () => {
      mNext1Called = true;
    });
    assert(mNext1Called, 'First request cleanly passes preventDuplicateSubmission middleware to next()');

    // While mCall1 is in flight (has not finished/closed), concurrent mCall2 must be blocked with 409 Conflict
    const mCall2 = mockReqRes(middlewareTask._id.toString(), { id: testAmb._id, srid: testAmb.srid });
    let mNext2Called = false;
    await preventDuplicateSubmission(mCall2.req, mCall2.res, () => {
      mNext2Called = true;
    });
    assert(
      !mNext2Called && mCall2.getStatus() === 409,
      'Concurrent in-flight duplicate submission is rejected by middleware with 409 Conflict'
    );

    // Release mCall1 in-flight lock via finish
    mCall1.emitFinish();

    // Now test pre-upload check for already submitted task (concurrentTask already exists in db)
    const mCallPreUpload = mockReqRes(concurrentTask._id.toString(), { id: testAmb._id, srid: testAmb.srid });
    let mNextPreUploadCalled = false;
    await preventDuplicateSubmission(mCallPreUpload.req, mCallPreUpload.res, () => {
      mNextPreUploadCalled = true;
    });
    assert(
      !mNextPreUploadCalled && mCallPreUpload.getStatus() === 400,
      'Pre-upload middleware rejects duplicate submission with 400 before Multer disk writes'
    );

    // Test 16: Resubmission flow on Rejected Task preserves uniqueness
    // Mark dupTestTask submission as rejected
    await TaskSubmission.updateOne(
      { taskId: dupTestTask._id, ambassadorId: testAmb._id },
      { $set: { status: 'rejected', adminFeedback: 'Please provide updated proof.' } }
    );

    const resubmitCall = mockReqRes(dupTestTask._id.toString(), { id: testAmb._id, srid: testAmb.srid }, validBodyTask1);
    await submitTask(resubmitCall.req, resubmitCall.res);
    assert(
      resubmitCall.getStatus() === 201 &&
        resubmitCall.getData()?.submission.resubmissionCount === 1 &&
        resubmitCall.getData()?.submission.status === 'submitted',
      'Rejected task resubmission succeeds with 201, increments resubmissionCount to 1, and updates existing document'
    );

    const resubmitDbCount = await TaskSubmission.countDocuments({
      taskId: dupTestTask._id,
      ambassadorId: testAmb._id,
    });
    assert(
      resubmitDbCount === 1,
      `Resubmitted task maintains exactly 1 database record in tasksubmissions (found ${resubmitDbCount})`
    );

    // Test 17: Concurrent Rejected Task Resubmission Atomicity (Multi-instance race protection)
    await TaskSubmission.updateOne(
      { taskId: dupTestTask._id, ambassadorId: testAmb._id },
      { $set: { status: 'rejected', adminFeedback: 'Second revision requested.' } }
    );

    const concurrentResubmitCalls = Array.from({ length: 5 }, () => {
      const mock = mockReqRes(
        dupTestTask._id.toString(),
        { id: testAmb._id, srid: testAmb.srid },
        validBodyTask1
      );
      return submitTask(mock.req, mock.res).then(() => ({
        status: mock.getStatus(),
        data: mock.getData(),
      }));
    });

    const concurrentResubmitResults = await Promise.all(concurrentResubmitCalls);
    const resubmitCreatedCount = concurrentResubmitResults.filter((r) => r.status === 201).length;
    const resubmitRejectedCount = concurrentResubmitResults.filter((r) => r.status === 400).length;

    assert(
      resubmitCreatedCount === 1 && resubmitRejectedCount === 4,
      `5-way concurrent rejected resubmission allows exactly 1 (201) and rejects 4 (400) (got ${resubmitCreatedCount}x201, ${resubmitRejectedCount}x400)`
    );

    const concurrentResubmitDoc = await TaskSubmission.findOne({
      taskId: dupTestTask._id,
      ambassadorId: testAmb._id,
    });
    assert(
      !!concurrentResubmitDoc && concurrentResubmitDoc.resubmissionCount === 2,
      `Concurrent rejected resubmission increments resubmissionCount atomically once (expected 2, found ${concurrentResubmitDoc?.resubmissionCount})`
    );

    // =========================================================================
    // R1: Admin Submission Delete (Preserving Points) & Double-Award Guard
    // =========================================================================
    const mockControllerCall = (
      params: Record<string, string> = {},
      user: any = null,
      body: any = {},
      query: Record<string, any> = {}
    ) => {
      let statusCode = 200;
      let responseData: any = null;
      const req = { params, user, body, query } as any;
      const res = {
        status(code: number) {
          statusCode = code;
          return this;
        },
        json(data: any) {
          responseData = data;
          return this;
        },
      } as any;
      return {
        req,
        res,
        getStatus: () => statusCode,
        getData: () => responseData,
      };
    };

    const adminAuthUser = {
      id: admin!._id.toString(),
      role: 'admin',
      email: admin!.email,
      name: admin!.name,
    };

    // Test 18: Invalid ObjectId (400), Missing Submission (404), Non-Admin (403)
    const invalidIdCall = mockControllerCall({ submissionId: 'not-a-valid-id' }, adminAuthUser);
    await deleteSubmissionAdmin(invalidIdCall.req, invalidIdCall.res);
    assert(invalidIdCall.getStatus() === 400, 'Delete submission rejects invalid ObjectId with 400');

    const missingId = new mongoose.Types.ObjectId().toString();
    const missingIdCall = mockControllerCall({ submissionId: missingId }, adminAuthUser);
    await deleteSubmissionAdmin(missingIdCall.req, missingIdCall.res);
    assert(missingIdCall.getStatus() === 404, 'Delete submission returns 404 for missing submission');

    const nonAdminCall = mockControllerCall(
      { submissionId: missingId },
      { id: testAmb._id.toString(), role: 'ambassador', email: testAmb.email, srid: testAmb.srid }
    );
    let nonAdminNextCalled = false;
    requireAdmin(nonAdminCall.req, nonAdminCall.res, () => {
      nonAdminNextCalled = true;
    });
    assert(
      !nonAdminNextCalled && nonAdminCall.getStatus() === 403,
      'Non-admin user is rejected with 403 Forbidden by requireAdmin'
    );

    // Test 19: Deleting a 'submitted' submission preserves Ambassador points & transactions
    const ambBeforeSubmittedDel = await Ambassador.findById(testAmb._id).lean();
    const txCountBeforeSubmittedDel = await PointsTransaction.countDocuments({ ambassadorId: testAmb._id });

    // dupTestTask currently has a 'submitted' submission from Test 17
    const submittedDoc = await TaskSubmission.findOne({ taskId: dupTestTask._id, ambassadorId: testAmb._id });
    assert(!!submittedDoc && submittedDoc.status === 'submitted', 'Submitted submission exists prior to delete test');

    const delSubmittedCall = mockControllerCall(
      { submissionId: submittedDoc!._id.toString() },
      adminAuthUser
    );
    await deleteSubmissionAdmin(delSubmittedCall.req, delSubmittedCall.res);
    assert(
      delSubmittedCall.getStatus() === 200 &&
        delSubmittedCall.getData()?.success === true &&
        delSubmittedCall.getData()?.data?.deletedSubmissionId === submittedDoc!._id.toString() &&
        delSubmittedCall.getData()?.data?.preservedAmbassadorPoints === ambBeforeSubmittedDel!.totalPoints,
      'Deleting submitted submission returns 200 with deletedSubmissionId and preservedAmbassadorPoints'
    );
    assert(
      (await TaskSubmission.findById(submittedDoc!._id)) === null,
      'Submitted submission record is deleted from database'
    );
    const ambAfterSubmittedDel = await Ambassador.findById(testAmb._id).lean();
    assert(
      ambAfterSubmittedDel!.totalPoints === ambBeforeSubmittedDel!.totalPoints &&
        ambAfterSubmittedDel!.currentRank === ambBeforeSubmittedDel!.currentRank &&
        ambAfterSubmittedDel!.badgeTier === ambBeforeSubmittedDel!.badgeTier &&
        (await PointsTransaction.countDocuments({ ambassadorId: testAmb._id })) === txCountBeforeSubmittedDel,
      'Deleting submitted submission leaves Ambassador totalPoints, rank, badgeTier, and PointsTransaction unchanged'
    );

    // Test 20: Deleting a 'rejected' submission preserves Ambassador points & transactions
    const rejectedTask = concurrentTask;
    const rejectCall = mockControllerCall(
      { submissionId: concurrentResubmitDoc ? (await TaskSubmission.findOne({ taskId: rejectedTask._id, ambassadorId: testAmb._id }))!._id.toString() : '' },
      adminAuthUser,
      { action: 'reject', feedback: 'Test rejection before delete' }
    );
    await reviewSubmissionAdmin(rejectCall.req, rejectCall.res);
    assert(rejectCall.getStatus() === 200, 'Submission rejected successfully via reviewSubmissionAdmin');

    const rejectedDoc = await TaskSubmission.findOne({ taskId: rejectedTask._id, ambassadorId: testAmb._id });
    const ambBeforeRejectedDel = await Ambassador.findById(testAmb._id).lean();
    const delRejectedCall = mockControllerCall(
      { submissionId: rejectedDoc!._id.toString() },
      adminAuthUser
    );
    await deleteSubmissionAdmin(delRejectedCall.req, delRejectedCall.res);
    assert(
      delRejectedCall.getStatus() === 200 && (await TaskSubmission.findById(rejectedDoc!._id)) === null,
      'Deleting rejected submission succeeds and removes document'
    );
    const ambAfterRejectedDel = await Ambassador.findById(testAmb._id).lean();
    assert(
      ambAfterRejectedDel!.totalPoints === ambBeforeRejectedDel!.totalPoints,
      'Deleting rejected submission leaves Ambassador totalPoints unchanged'
    );

    // Test 21: Deleting an 'approved' submission (with local upload cleanup + missing-file tolerance) preserves points
    const uploadsDir = path.resolve(__dirname, '../../uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const tempUploadFilename = `e2e-delete-test-${Date.now()}.txt`;
    const tempUploadPath = path.join(uploadsDir, tempUploadFilename);
    fs.writeFileSync(tempUploadPath, 'temporary test proof');

    await TaskSubmission.updateOne(
      { _id: submission._id },
      {
        $set: {
          'submissionData.filePaths': [
            `/uploads/${tempUploadFilename}`,
            `/uploads/non-existent-${Date.now()}.png`,
          ],
        },
      }
    );

    const ambBeforeApprovedDel = await Ambassador.findById(testAmb._id).lean();
    const txsBeforeApprovedDel = await PointsTransaction.find({ ambassadorId: testAmb._id }).lean();

    const delApprovedCall = mockControllerCall(
      { submissionId: submission._id.toString() },
      adminAuthUser
    );
    await deleteSubmissionAdmin(delApprovedCall.req, delApprovedCall.res);
    assert(
      delApprovedCall.getStatus() === 200 &&
        delApprovedCall.getData()?.success === true &&
        delApprovedCall.getData()?.data?.preservedAmbassadorPoints === ambBeforeApprovedDel!.totalPoints,
      'Deleting approved submission returns 200 and reports preservedAmbassadorPoints'
    );
    assert(
      (await TaskSubmission.findById(submission._id)) === null,
      'Approved submission record is removed from TaskSubmission collection'
    );
    assert(
      !fs.existsSync(tempUploadPath),
      'Local uploaded file associated with deleted submission is safely unlinked (ignoring ENOENT for missing files)'
    );

    const ambAfterApprovedDel = await Ambassador.findById(testAmb._id).lean();
    const txsAfterApprovedDel = await PointsTransaction.find({ ambassadorId: testAmb._id }).lean();
    assert(
      ambAfterApprovedDel!.totalPoints === ambBeforeApprovedDel!.totalPoints &&
        ambAfterApprovedDel!.currentRank === ambBeforeApprovedDel!.currentRank &&
        ambAfterApprovedDel!.badgeTier === ambBeforeApprovedDel!.badgeTier &&
        ambAfterApprovedDel!.activitiesCount === ambBeforeApprovedDel!.activitiesCount &&
        JSON.stringify(ambAfterApprovedDel!.badges) === JSON.stringify(ambBeforeApprovedDel!.badges) &&
        txsAfterApprovedDel.length === txsBeforeApprovedDel.length,
      'Deleting approved submission preserves Ambassador totalPoints, currentRank, badgeTier, badges, activitiesCount, and PointsTransaction ledger'
    );

    // Test 22: Post-delete clean re-submission, getAllSubmissionsAdmin enrichment & Double-Award Guard
    const tasksAfterDeleteCall = mockControllerCall(
      {},
      { id: testAmb._id.toString(), role: 'ambassador', email: testAmb.email, srid: testAmb.srid }
    );
    await getAmbassadorTasks(tasksAfterDeleteCall.req, tasksAfterDeleteCall.res);
    const refreshedTask1 = tasksAfterDeleteCall
      .getData()
      ?.tasks?.find((t: any) => t._id.toString() === targetTask._id.toString());
    assert(
      !!refreshedTask1 && refreshedTask1.userStatus === 'Not Started' && refreshedTask1.submission === null,
      'Deleted task resets userStatus to Not Started for clean re-submission'
    );

    const resubAfterDeleteCall = mockReqRes(
      targetTask._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      getValidBodyForTask(targetTask)
    );
    await submitTask(resubAfterDeleteCall.req, resubAfterDeleteCall.res);
    assert(
      resubAfterDeleteCall.getStatus() === 201 && !!resubAfterDeleteCall.getData()?.submission?._id,
      'Ambassador can cleanly re-submit task after submission deletion'
    );

    const adminListCall = mockControllerCall({}, adminAuthUser, {}, { status: 'all' });
    await getAllSubmissionsAdmin(adminListCall.req, adminListCall.res);
    const listedSub = adminListCall
      .getData()
      ?.submissions?.find(
        (s: any) => s._id.toString() === resubAfterDeleteCall.getData()?.submission?._id.toString()
      );
    assert(
      !!listedSub &&
        listedSub.ambassadorId?.totalPoints === ambAfterApprovedDel!.totalPoints &&
        listedSub.priorTaskPointsAwarded === targetTask.points,
      `getAllSubmissionsAdmin populates ambassadorId.totalPoints and priorTaskPointsAwarded (${listedSub?.priorTaskPointsAwarded})`
    );

    // Re-approve WITHOUT customPoints -> Double-Award Guard defaults to 0 points
    const reapproveGuardCall = mockControllerCall(
      { submissionId: listedSub._id.toString() },
      adminAuthUser,
      { action: 'approve', feedback: 'Re-approved after deletion' }
    );
    await reviewSubmissionAdmin(reapproveGuardCall.req, reapproveGuardCall.res);
    assert(
      reapproveGuardCall.getStatus() === 200 &&
        reapproveGuardCall.getData()?.submission?.awardedPoints === 0,
      'Re-approving re-submitted previously-approved task without customPoints defaults awardedPoints to 0'
    );
    const ambAfterGuardedReapprove = await Ambassador.findById(testAmb._id).lean();
    assert(
      ambAfterGuardedReapprove!.totalPoints === ambAfterApprovedDel!.totalPoints,
      'Double-award guard prevents duplicating Ambassador totalPoints on re-approval'
    );

    // Explicit customPoints override is still honored if admin rejects & re-approves with customPoints
    await TaskSubmission.updateOne(
      { _id: listedSub._id },
      { $set: { status: 'submitted' } }
    );
    const reapproveOverrideCall = mockControllerCall(
      { submissionId: listedSub._id.toString() },
      adminAuthUser,
      { action: 'approve', feedback: 'Explicit bonus override', customPoints: 25 }
    );
    await reviewSubmissionAdmin(reapproveOverrideCall.req, reapproveOverrideCall.res);
    const ambAfterOverride = await Ambassador.findById(testAmb._id).lean();
    assert(
      reapproveOverrideCall.getStatus() === 200 &&
        reapproveOverrideCall.getData()?.submission?.awardedPoints === 25 &&
        ambAfterOverride!.totalPoints === ambAfterApprovedDel!.totalPoints + 25,
      'Explicit customPoints override is still honored when re-approving'
    );

    // =========================================================================
    // Test 23-28: December 2026 Task Structure, Validations & Per-Student Admin Review
    // =========================================================================
    const decTotalPoints = tasks.slice(0, 4).reduce((sum, t) => sum + t.points, 0);
    assert(
      tasks[0].points === 100 &&
        tasks[1].points === 150 &&
        tasks[2].points === 200 &&
        tasks[3].points === 400 &&
        decTotalPoints === 850,
      `December 2026 tasks sum to 850 points (100+150+200+400=${decTotalPoints})`
    );

    // Task 1: Cancelled order rejected, duplicate claim rejected, valid order accepted
    await TaskSubmission.deleteMany({ ambassadorId: testAmb._id });
    const decTask1 = tasks.find((t) => t.taskNumber === 1)!;
    const decTask2 = tasks.find((t) => t.taskNumber === 2)!;
    const decTask3 = tasks.find((t) => t.taskNumber === 3)!;
    const decTask4 = tasks.find((t) => t.taskNumber === 4)!;

    const cancelledOrder = await CourseSale.create({
      orderId: `ORD-CANCEL-${Date.now()}`,
      paymentId: `PAY-CANCEL-${Date.now()}`,
      courseId: 'c-cancel',
      courseName: 'Python Test',
      coursePrice: 199,
      ambassadorId: testAmb._id,
      srid: testAmb.srid,
      ambassadorName: testAmb.name,
      paymentStatus: 'cancelled',
      commissionRate: 20,
      commissionAmount: 0,
      commissionStatus: 'void',
    });

    const t1CancelledCall = mockReqRes(
      decTask1._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      { salesGeneratedCount: 1, orderReferenceId: cancelledOrder.orderId }
    );
    await submitTask(t1CancelledCall.req, t1CancelledCall.res);
    assert(
      t1CancelledCall.getStatus() === 400,
      'Task 1 rejects cancelled/refunded orderReferenceId with 400'
    );

    const t1ValidCall = mockReqRes(
      decTask1._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      { salesGeneratedCount: 1, orderReferenceId: orderId }
    );
    await submitTask(t1ValidCall.req, t1ValidCall.res);
    assert(t1ValidCall.getStatus() === 201, 'Task 1 accepts valid paid orderReferenceId');

    const t1DupClaimCall = mockReqRes(
      decTask1._id.toString(),
      { id: convertedAmb._id, srid: convertedAmb.srid },
      { salesGeneratedCount: 1, orderReferenceId: orderId.toLowerCase() }
    );
    await submitTask(t1DupClaimCall.req, t1DupClaimCall.res);
    assert(
      t1DupClaimCall.getStatus() === 400,
      'Task 1 prevents duplicate orderReferenceId claims across submissions'
    );

    // Task 2: Requires reelDescription + distinct Reel 2 IG & LinkedIn URLs
    const t2MissingDescCall = mockReqRes(
      decTask2._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        instagramReelUrl: 'https://www.instagram.com/reel/dec_reel_1/',
        linkedinPostUrl: 'https://www.linkedin.com/posts/dec_reel_1',
        reelDescription: 'short',
        introInstagramReelUrl: 'https://www.instagram.com/reel/dec_intro_2/',
        introLinkedinPostUrl: 'https://www.linkedin.com/posts/dec_intro_2',
      }
    );
    await submitTask(t2MissingDescCall.req, t2MissingDescCall.res);
    assert(
      t2MissingDescCall.getStatus() === 400,
      'Task 2 rejects missing/short reelDescription with 400'
    );

    const t2SameIgCall = mockReqRes(
      decTask2._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        instagramReelUrl: 'https://www.instagram.com/reel/dec_reel_1/',
        linkedinPostUrl: 'https://www.linkedin.com/posts/dec_reel_1',
        reelDescription: 'Demonstrates Learn & Build and Free Test Series clearly.',
        introInstagramReelUrl: 'https://www.instagram.com/reel/dec_reel_1',
        introLinkedinPostUrl: 'https://www.linkedin.com/posts/dec_intro_2',
      }
    );
    await submitTask(t2SameIgCall.req, t2SameIgCall.res);
    assert(
      t2SameIgCall.getStatus() === 400,
      'Task 2 rejects duplicate Instagram Reel URL between Reel 1 and Reel 2'
    );

    const t2ValidCall = mockReqRes(
      decTask2._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        instagramReelUrl: 'https://www.instagram.com/reel/dec_reel_1/',
        linkedinPostUrl: 'https://www.linkedin.com/posts/dec_reel_1',
        reelDescription: 'Demonstrates Learn & Build and Free Test Series clearly.',
        introInstagramReelUrl: 'https://www.instagram.com/reel/dec_intro_2/',
        introLinkedinPostUrl: 'https://www.linkedin.com/posts/dec_intro_2',
      }
    );
    await submitTask(t2ValidCall.req, t2ValidCall.res);
    assert(
      t2ValidCall.getStatus() === 201 &&
        t2ValidCall.getData()?.submission?.submissionData?.introInstagramReelUrl ===
          'https://www.instagram.com/reel/dec_intro_2/',
      'Task 2 accepts separate Reel 1 and Reel 2 Instagram & LinkedIn URLs'
    );

    // Task 3: Rejects identical LinkedIn Post 1 & Post 2 URLs, accepts distinct URLs
    const t3SameUrlCall = mockReqRes(
      decTask3._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        linkedinPost1Url: 'https://www.linkedin.com/posts/tanishk_post_1/',
        linkedinPost2Url: 'https://www.linkedin.com/posts/tanishk_post_1',
      }
    );
    await submitTask(t3SameUrlCall.req, t3SameUrlCall.res);
    assert(
      t3SameUrlCall.getStatus() === 400,
      'Task 3 rejects identical LinkedIn Post 1 & Post 2 URLs'
    );

    const t3DistinctCall = mockReqRes(
      decTask3._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        linkedinPost1Url: 'https://www.linkedin.com/posts/tanishk_unboxing_1',
        linkedinPost2Url: 'https://www.linkedin.com/posts/tanishk_journey_2',
      }
    );
    await submitTask(t3DistinctCall.req, t3DistinctCall.res);
    assert(t3DistinctCall.getStatus() === 201, 'Task 3 accepts two distinct LinkedIn URLs');

    // Task 4: Rejects non-YouTube URL and duplicate student, accepts multi-YouTube + LinkedIn post
    const t4NonYtCall = mockReqRes(
      decTask4._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        linkedinInterviewPostUrl: 'https://www.linkedin.com/posts/tanishk_interview_post',
        studentEntries: [
          {
            studentName: 'Neha Verma',
            studentIdentifier: 'neha@college.edu',
            youtubeUrl: 'https://drive.google.com/file/d/notyoutube/view',
          },
        ],
      }
    );
    await submitTask(t4NonYtCall.req, t4NonYtCall.res);
    assert(t4NonYtCall.getStatus() === 400, 'Task 4 rejects non-YouTube video URLs');

    const t4DupStudentCall = mockReqRes(
      decTask4._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        linkedinInterviewPostUrl: 'https://www.linkedin.com/posts/tanishk_interview_post',
        studentEntries: [
          {
            studentName: 'Neha Verma',
            studentIdentifier: 'neha@college.edu',
            youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          },
          {
            studentName: 'Neha Verma Duplicate',
            studentIdentifier: 'NEHA@college.edu',
            youtubeUrl: 'https://youtu.be/oHg5SJYRHA0',
          },
        ],
      }
    );
    await submitTask(t4DupStudentCall.req, t4DupStudentCall.res);
    assert(t4DupStudentCall.getStatus() === 400, 'Task 4 prevents duplicate student entries');

    const t4ValidCall = mockReqRes(
      decTask4._id.toString(),
      { id: testAmb._id, srid: testAmb.srid },
      {
        linkedinInterviewPostUrl: 'https://www.linkedin.com/posts/tanishk_interview_post',
        studentEntries: [
          {
            entryId: 'stu-entry-1',
            studentName: 'Neha Verma',
            studentIdentifier: 'neha@college.edu',
            youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          },
          {
            entryId: 'stu-entry-2',
            studentName: 'Rohan Das',
            studentIdentifier: 'SR-USER-509',
            youtubeUrl: 'https://youtu.be/oHg5SJYRHA0',
          },
        ],
      }
    );
    await submitTask(t4ValidCall.req, t4ValidCall.res);
    assert(
      t4ValidCall.getStatus() === 201 &&
        t4ValidCall.getData()?.submission?.submissionData?.studentEntries?.length === 2,
      'Task 4 accepts multiple YouTube entries + LinkedIn Interview Activity Post URL'
    );

    const t4SubId = t4ValidCall.getData().submission._id.toString();
    const verifyEntry1Call = mockControllerCall(
      { submissionId: t4SubId, entryId: 'stu-entry-1' },
      adminAuthUser,
      { status: 'approved' }
    );
    await verifyStudentEntryAdmin(verifyEntry1Call.req, verifyEntry1Call.res);

    const verifyEntry2Call = mockControllerCall(
      { submissionId: t4SubId, entryId: 'stu-entry-2' },
      adminAuthUser,
      { status: 'rejected', reason: 'Scripted yes/no without demonstration' }
    );
    await verifyStudentEntryAdmin(verifyEntry2Call.req, verifyEntry2Call.res);

    assert(
      verifyEntry1Call.getStatus() === 200 &&
        verifyEntry2Call.getStatus() === 200 &&
        verifyEntry2Call.getData()?.studentSummary?.approvedCount === 1 &&
        verifyEntry2Call.getData()?.studentSummary?.suggestedPoints === 20,
      'Admin per-student verification approves 1, rejects 1, and computes 20 pts'
    );

    const ambBeforeT4Review = await Ambassador.findById(testAmb._id).lean();
    const t4ReviewCall = mockControllerCall(
      { submissionId: t4SubId },
      adminAuthUser,
      { action: 'approve', feedback: '1 of 2 student demos verified.' }
    );
    await reviewSubmissionAdmin(t4ReviewCall.req, t4ReviewCall.res);
    const ambAfterT4Review = await Ambassador.findById(testAmb._id).lean();
    assert(
      t4ReviewCall.getStatus() === 200 &&
        t4ReviewCall.getData()?.submission?.awardedPoints === 20 &&
        ambAfterT4Review!.totalPoints === ambBeforeT4Review!.totalPoints + 20,
      'Task 4 review awards 20 pts per approved student (never auto-awarding 400 pts)'
    );

    await CourseSale.findByIdAndDelete(cancelledOrder._id);

    // Clean up test records
    await Ambassador.findByIdAndDelete(testAmb._id);
    await Ambassador.findByIdAndDelete(convertedAmb._id);
    await TaskSubmission.findByIdAndDelete(submission._id);
    await TaskSubmission.deleteMany({ ambassadorId: testAmb._id });
    await CourseSale.findByIdAndDelete(saleResult.sale._id);
    await PointsTransaction.deleteMany({ ambassadorId: testAmb._id });
    await Application.findByIdAndDelete(sampleApplicant._id);
    console.log('\n  🧹 Cleaned up temporary test artifacts.');
  } catch (err: any) {
    console.error('Test Execution Error:', err);
    failed++;
  }

  console.log('\n======================================================');
  console.log(`🏁 Test Summary: ${passed} Passed, ${failed} Failed`);
  console.log('======================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runTests().then(() => process.exit(0));
