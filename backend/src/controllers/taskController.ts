import { Request, Response } from 'express';
import crypto from 'crypto';
import { Task } from '../models/Task';
import { TaskSubmission } from '../models/TaskSubmission';
import { CourseSale } from '../models/CourseSale';

export const getTaskSubmissionType = (task: {
  title?: string;
  category?: string;
  submissionType?: string;
  taskNumber?: number;
}): 'reel_challenge' | 'monthly_highlight' | 'campus_growth' | 'affiliate_sales' | 'custom' => {
  if (task.submissionType && task.submissionType !== 'custom') {
    return task.submissionType as any;
  }
  const title = (task.title || '').toLowerCase();
  const cat = (task.category || '').toLowerCase();

  if (title.includes('reel') || cat === 'content creation') {
    return 'reel_challenge';
  }
  if (title.includes('highlight') || cat === 'monthly highlights') {
    return 'monthly_highlight';
  }
  if (title.includes('growth') || title.includes('fest') || title.includes('trial') || title.includes('campus growth')) {
    if (title.includes('affiliate') || title.includes('sales') || title.includes('earn')) {
      return 'affiliate_sales';
    }
    return 'campus_growth';
  }
  if (title.includes('affiliate') || title.includes('sales') || title.includes('earn') || title.includes('course')) {
    return 'affiliate_sales';
  }
  return 'custom';
};

export const getAmbassadorTasks = async (req: Request, res: Response) => {
  try {
    const ambassadorId = req.user!.id;
    const tasks = await Task.find({ status: 'active' }).sort({ taskNumber: 1 }).lean();

    // Fetch latest submissions by this ambassador for each task
    const submissions = await TaskSubmission.find({ ambassadorId }).sort({ createdAt: -1 }).lean();

    const submissionMap: Record<string, any> = {};
    for (const sub of submissions) {
      const taskIdStr = sub.taskId.toString();
      if (!submissionMap[taskIdStr]) {
        submissionMap[taskIdStr] = sub; // latest submission
      }
    }

    const tasksWithStatus = tasks.map((task) => {
      const sub = submissionMap[task._id.toString()];
      let userStatus = 'Not Started';
      if (sub) {
        if (sub.status === 'approved') userStatus = 'Approved';
        else if (sub.status === 'rejected') userStatus = 'Rejected';
        else if (sub.status === 'under_review') userStatus = 'Under Review';
        else userStatus = 'Submitted';
      }

      const submissionType = getTaskSubmissionType(task);

      return {
        ...task,
        submissionType,
        userStatus,
        submission: sub || null,
      };
    });

    return res.json({
      success: true,
      tasks: tasksWithStatus,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getTaskDetail = async (req: Request, res: Response) => {
  try {
    const { taskId } = req.params;
    const ambassadorId = req.user!.id;

    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    const submissions = await TaskSubmission.find({ taskId, ambassadorId })
      .sort({ createdAt: -1 })
      .lean();

    const submissionType = getTaskSubmissionType(task);

    return res.json({
      success: true,
      task: {
        ...task.toObject(),
        submissionType,
      },
      latestSubmission: submissions[0] || null,
      submissionHistory: submissions,
    });
  } catch (error: any) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const submitTask = async (req: Request, res: Response) => {
  const { taskId } = req.params;
  const ambassadorId = req.user?.id;
  const srid = req.user?.srid;

  try {
    const task = await Task.findById(taskId);
    if (!task) {
      return res.status(404).json({ success: false, message: 'Task not found.' });
    }

    // Check if task is past deadline
    if (new Date() > new Date(task.deadline)) {
      return res.status(400).json({ success: false, message: 'Deadline for this task has passed.' });
    }

    // Check previous submissions (atomic uniqueness check)
    const existingSubmission = await TaskSubmission.findOne({
      taskId,
      ambassadorId,
    });
    if (existingSubmission) {
      if (existingSubmission.status === 'approved') {
        return res.status(400).json({ success: false, message: 'This task has already been approved and points awarded.' });
      }
      if (existingSubmission.status === 'submitted' || existingSubmission.status === 'under_review') {
        return res.status(400).json({
          success: false,
          message: 'A submission for this task has already been submitted and is pending review.',
        });
      }
    }

    const taskType = getTaskSubmissionType(task);
    const body = req.body;

    // Helpers for URL validation
    const isValidUrl = (val: string) => {
      if (!val || typeof val !== 'string') return false;
      try {
        const u = new URL(val.trim());
        return u.protocol === 'http:' || u.protocol === 'https:';
      } catch {
        return false;
      }
    };

    const isValidPlatformUrl = (val: string, allowedHosts: string[]) => {
      if (!isValidUrl(val)) return false;
      try {
        const host = new URL(val.trim()).hostname.toLowerCase();
        return allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
      } catch {
        return false;
      }
    };

    const extractYouTubeVideoId = (val: string): string | null => {
      if (!isValidUrl(val)) return null;
      try {
        const u = new URL(val.trim());
        const host = u.hostname.toLowerCase();
        const isYtHost =
          host === 'youtu.be' ||
          host === 'youtube.com' ||
          host.endsWith('.youtube.com') ||
          host === 'youtube-nocookie.com' ||
          host.endsWith('.youtube-nocookie.com');
        if (!isYtHost) return null;

        if (host === 'youtu.be') {
          const id = u.pathname.replace(/^\/+/, '').split('/')[0];
          return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
        }

        const vParam = u.searchParams.get('v');
        if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) {
          return vParam;
        }

        const pathMatch = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})(?:\/|$)/i);
        return pathMatch ? pathMatch[1] : null;
      } catch {
        return null;
      }
    };

    const normalizeUrlKey = (val: string) => {
      const u = new URL(val.trim());
      return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}${u.search}`;
    };

    const submissionData: any = {
      submissionType: taskType,
      additionalComments: body.additionalComments || body.textResponse || '',
      submittedAt: new Date(),
    };

    // Extract uploaded files
    const filePaths: string[] = [];
    if (req.files && Array.isArray(req.files)) {
      for (const file of req.files) {
        filePaths.push(`/uploads/${file.filename}`);
      }
    }
    submissionData.filePaths = filePaths;

    // Task-Specific Backend Validations (December 2026 Structure)
    if (taskType === 'reel_challenge') {
      const {
        instagramReelUrl,
        linkedinPostUrl,
        reelDescription,
        introInstagramReelUrl,
        introLinkedinPostUrl,
        driveVideoUrl,
      } = body;

      if (!instagramReelUrl || !isValidPlatformUrl(instagramReelUrl, ['instagram.com'])) {
        return res.status(400).json({
          success: false,
          message: 'Reel 1: Instagram Reel URL is required and must be a valid Instagram URL (e.g. https://www.instagram.com/reel/...).',
        });
      }

      if (!linkedinPostUrl || !isValidPlatformUrl(linkedinPostUrl, ['linkedin.com', 'lnkd.in'])) {
        return res.status(400).json({
          success: false,
          message: 'Reel 1: LinkedIn Reel/Post URL is required and must be a valid LinkedIn URL (e.g. https://www.linkedin.com/posts/...).',
        });
      }

      const cleanReelDesc = typeof reelDescription === 'string' ? reelDescription.trim() : '';
      if (!cleanReelDesc || cleanReelDesc.length < 10) {
        return res.status(400).json({
          success: false,
          message: 'Reel 1: A short description of the reel (at least 10 characters) is required.',
        });
      }

      if (!introInstagramReelUrl || !isValidPlatformUrl(introInstagramReelUrl, ['instagram.com'])) {
        return res.status(400).json({
          success: false,
          message: 'Reel 2 (Self-Introduction): Instagram Reel URL is required and must be a valid Instagram URL.',
        });
      }

      if (!introLinkedinPostUrl || !isValidPlatformUrl(introLinkedinPostUrl, ['linkedin.com', 'lnkd.in'])) {
        return res.status(400).json({
          success: false,
          message: 'Reel 2 (Self-Introduction): LinkedIn Reel/Post URL is required and must be a valid LinkedIn URL.',
        });
      }

      if (normalizeUrlKey(instagramReelUrl) === normalizeUrlKey(introInstagramReelUrl)) {
        return res.status(400).json({
          success: false,
          message: 'Reel 1 and Reel 2 must have different Instagram Reel URLs.',
        });
      }

      if (normalizeUrlKey(linkedinPostUrl) === normalizeUrlKey(introLinkedinPostUrl)) {
        return res.status(400).json({
          success: false,
          message: 'Reel 1 and Reel 2 must have different LinkedIn Post URLs.',
        });
      }

      if (driveVideoUrl && !isValidUrl(driveVideoUrl)) {
        return res.status(400).json({
          success: false,
          message: 'Backup video URL must be a valid URL if provided.',
        });
      }

      submissionData.instagramReelUrl = instagramReelUrl.trim();
      submissionData.linkedinPostUrl = linkedinPostUrl.trim();
      submissionData.reelDescription = cleanReelDesc;
      submissionData.introInstagramReelUrl = introInstagramReelUrl.trim();
      submissionData.introLinkedinPostUrl = introLinkedinPostUrl.trim();
      if (driveVideoUrl) submissionData.driveVideoUrl = driveVideoUrl.trim();
      submissionData.links = [
        instagramReelUrl.trim(),
        linkedinPostUrl.trim(),
        introInstagramReelUrl.trim(),
        introLinkedinPostUrl.trim(),
        ...(driveVideoUrl ? [driveVideoUrl.trim()] : []),
      ];
    } else if (taskType === 'monthly_highlight') {
      const { linkedinPost1Url, linkedinPost2Url, driveCarouselUrl } = body;

      if (!linkedinPost1Url || !isValidPlatformUrl(linkedinPost1Url, ['linkedin.com', 'lnkd.in'])) {
        return res.status(400).json({
          success: false,
          message: 'LinkedIn Post 1 URL (Welcome Kit Unboxing) is required and must be a valid LinkedIn URL.',
        });
      }

      if (!linkedinPost2Url || !isValidPlatformUrl(linkedinPost2Url, ['linkedin.com', 'lnkd.in'])) {
        return res.status(400).json({
          success: false,
          message: 'LinkedIn Post 2 URL (My Student Ambassador Journey) is required and must be a valid LinkedIn URL.',
        });
      }

      if (normalizeUrlKey(linkedinPost1Url) === normalizeUrlKey(linkedinPost2Url)) {
        return res.status(400).json({
          success: false,
          message: 'LinkedIn Post 1 and Post 2 must be two separate, distinct LinkedIn post URLs.',
        });
      }

      if (driveCarouselUrl && !isValidUrl(driveCarouselUrl)) {
        return res.status(400).json({
          success: false,
          message: 'Carousel URL must be a valid URL if provided.',
        });
      }

      submissionData.linkedinPost1Url = linkedinPost1Url.trim();
      submissionData.linkedinPost2Url = linkedinPost2Url.trim();
      submissionData.linkedinPostUrl = linkedinPost1Url.trim();
      if (driveCarouselUrl) submissionData.driveCarouselUrl = driveCarouselUrl.trim();
      submissionData.links = [
        linkedinPost1Url.trim(),
        linkedinPost2Url.trim(),
        ...(driveCarouselUrl ? [driveCarouselUrl.trim()] : []),
      ];
    } else if (taskType === 'campus_growth') {
      const { linkedinInterviewPostUrl } = body;

      if (!linkedinInterviewPostUrl || !isValidPlatformUrl(linkedinInterviewPostUrl, ['linkedin.com', 'lnkd.in'])) {
        return res.status(400).json({
          success: false,
          message: 'Mandatory LinkedIn Interview Activity Post URL is required and must be a valid LinkedIn URL.',
        });
      }

      let rawEntries: any[] = [];
      if (Array.isArray(body.studentEntries)) {
        rawEntries = body.studentEntries;
      } else if (typeof body.studentEntries === 'string') {
        try {
          const parsed = JSON.parse(body.studentEntries);
          if (Array.isArray(parsed)) rawEntries = parsed;
        } catch {
          return res.status(400).json({
            success: false,
            message: 'Invalid student entries format.',
          });
        }
      }

      if (rawEntries.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'At least 1 student interview & demonstration entry is required.',
        });
      }

      if (rawEntries.length > 20) {
        return res.status(400).json({
          success: false,
          message: 'Maximum 20 student entries allowed (up to 400 points).',
        });
      }

      const seenIdentifiers = new Set<string>();
      const seenVideoIds = new Set<string>();
      const normalizedEntries: any[] = [];

      for (let i = 0; i < rawEntries.length; i++) {
        const item = rawEntries[i] || {};
        const studentName = typeof item.studentName === 'string' ? item.studentName.trim() : '';
        const studentIdentifier = typeof item.studentIdentifier === 'string' ? item.studentIdentifier.trim() : '';
        const youtubeUrl = typeof item.youtubeUrl === 'string' ? item.youtubeUrl.trim() : '';

        if (!studentName) {
          return res.status(400).json({
            success: false,
            message: `Student #${i + 1}: Student Name is required.`,
          });
        }
        if (!studentIdentifier) {
          return res.status(400).json({
            success: false,
            message: `Student #${i + 1}: College Email or SkillRock User ID is required.`,
          });
        }

        const ytId = extractYouTubeVideoId(youtubeUrl);
        if (!ytId) {
          return res.status(400).json({
            success: false,
            message: `Student #${i + 1}: Please provide a valid YouTube video URL (youtube.com/watch?v=..., youtu.be/..., etc.).`,
          });
        }

        const idKey = studentIdentifier.toLowerCase();
        if (seenIdentifiers.has(idKey)) {
          return res.status(400).json({
            success: false,
            message: `Duplicate student entry detected for "${studentIdentifier}". Each student may only be submitted once.`,
          });
        }
        seenIdentifiers.add(idKey);

        if (seenVideoIds.has(ytId)) {
          return res.status(400).json({
            success: false,
            message: `Duplicate YouTube video URL detected at Student #${i + 1}. Each student requires a separate demonstration video.`,
          });
        }
        seenVideoIds.add(ytId);

        normalizedEntries.push({
          entryId: typeof item.entryId === 'string' && item.entryId.trim() ? item.entryId.trim() : crypto.randomUUID(),
          studentName,
          studentIdentifier,
          youtubeUrl,
          verificationStatus: 'pending',
          rejectionReason: '',
        });
      }

      submissionData.linkedinInterviewPostUrl = linkedinInterviewPostUrl.trim();
      submissionData.studentEntries = normalizedEntries;
      submissionData.links = [
        linkedinInterviewPostUrl.trim(),
        ...normalizedEntries.map((e) => e.youtubeUrl),
      ];
    } else if (taskType === 'affiliate_sales') {
      const { salesGeneratedCount, orderReferenceId, coursesPromotedCount, courseNames } = body;

      const parsedSalesCount = Number(salesGeneratedCount);
      if (salesGeneratedCount === undefined || !Number.isInteger(parsedSalesCount) || parsedSalesCount < 1) {
        return res.status(400).json({
          success: false,
          message: 'Number of successful paid sales is required and must be at least 1.',
        });
      }

      const cleanOrderRef = typeof orderReferenceId === 'string' ? orderReferenceId.trim() : '';
      if (!cleanOrderRef || cleanOrderRef.length < 3) {
        return res.status(400).json({
          success: false,
          message: 'A valid Order / Reference ID is required.',
        });
      }

      const normalizedOrderRef = cleanOrderRef.toUpperCase();

      // Prevent duplicate sale claims across submissions
      const duplicateClaimQuery: any = {
        'submissionData.orderReferenceIdNormalized': normalizedOrderRef,
      };
      if (existingSubmission) {
        duplicateClaimQuery._id = { $ne: existingSubmission._id };
      }
      const existingClaim = await TaskSubmission.findOne(duplicateClaimQuery).lean();
      if (existingClaim) {
        return res.status(400).json({
          success: false,
          message: `Order / Reference ID "${cleanOrderRef}" has already been claimed. Duplicate sale claims are not allowed.`,
        });
      }

      // Cross-check against CourseSale records if present
      const escapedOrderRef = cleanOrderRef.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const matchedSale = await CourseSale.findOne({
        $or: [
          { orderId: { $regex: `^${escapedOrderRef}$`, $options: 'i' } },
          { paymentId: { $regex: `^${escapedOrderRef}$`, $options: 'i' } },
        ],
      }).lean();

      if (matchedSale) {
        if (matchedSale.paymentStatus === 'cancelled' || matchedSale.paymentStatus === 'refunded') {
          return res.status(400).json({
            success: false,
            message: `Order "${cleanOrderRef}" is marked as ${matchedSale.paymentStatus}. Cancelled or refunded orders do not qualify.`,
          });
        }
        if (srid && matchedSale.srid && matchedSale.srid.toUpperCase() !== String(srid).toUpperCase()) {
          return res.status(400).json({
            success: false,
            message: `Order "${cleanOrderRef}" is not attributed to your SRID (${srid}).`,
          });
        }
      }

      let promoLinks: string[] = [];
      if (body.promotionalUrls) {
        if (Array.isArray(body.promotionalUrls)) {
          promoLinks = body.promotionalUrls;
        } else if (typeof body.promotionalUrls === 'string') {
          try {
            const parsedPromo = JSON.parse(body.promotionalUrls);
            promoLinks = Array.isArray(parsedPromo) ? parsedPromo : [];
          } catch {
            promoLinks = body.promotionalUrls.split('\n').map((l: string) => l.trim()).filter(Boolean);
          }
        }
      }

      submissionData.salesGeneratedCount = parsedSalesCount;
      submissionData.orderReferenceId = cleanOrderRef;
      submissionData.orderReferenceIdNormalized = normalizedOrderRef;
      if (coursesPromotedCount !== undefined && !isNaN(Number(coursesPromotedCount))) {
        submissionData.coursesPromotedCount = Number(coursesPromotedCount);
      }
      if (typeof courseNames === 'string' && courseNames.trim()) {
        submissionData.courseNames = courseNames.trim();
      }
      if (promoLinks.length > 0) {
        submissionData.promotionalUrls = promoLinks;
        submissionData.links = promoLinks;
      }
    } else {
      // Custom / Fallback task
      let links: string[] = [];
      if (body.links) {
        links = Array.isArray(body.links) ? body.links : [body.links];
      }
      submissionData.textResponse = body.textResponse || body.additionalComments || '';
      submissionData.links = links;
      submissionData.videoUrl = body.videoUrl || '';
    }

    // Check if there was a rejected submission to update atomically (resubmission), or create new
    let finalSubmission;
    if (existingSubmission && existingSubmission.status === 'rejected') {
      const updatedSubmission = await TaskSubmission.findOneAndUpdate(
        { _id: existingSubmission._id, status: 'rejected' },
        {
          $set: {
            submissionData,
            status: 'submitted',
            submittedAt: new Date(),
          },
          $inc: { resubmissionCount: 1 },
        },
        { new: true }
      );
      if (!updatedSubmission) {
        return res.status(400).json({
          success: false,
          message: 'A submission for this task has already been submitted and is pending review.',
        });
      }
      finalSubmission = updatedSubmission;
    } else {
      finalSubmission = await TaskSubmission.create({
        taskId,
        ambassadorId,
        srid: srid || 'SR0000',
        submissionData,
        status: 'submitted',
        submittedAt: new Date(),
        resubmissionCount: 0,
      });
    }

    return res.status(201).json({
      success: true,
      message: 'Task submitted successfully for Admin review.',
      submission: finalSubmission,
    });
  } catch (error: any) {
    if (error.code === 11000) {
      // E11000 duplicate key error from MongoDB unique index { taskId: 1, ambassadorId: 1 }
      const existing = await TaskSubmission.findOne({ taskId, ambassadorId });
      return res.status(400).json({
        success: false,
        message: 'A submission for this task already exists.',
        submission: existing || undefined,
      });
    }
    console.error('Task submission error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};
