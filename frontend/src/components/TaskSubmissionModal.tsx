import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Upload,
  CheckCircle2,
  AlertCircle,
  Send,
  Loader2,
  Clock,
  Instagram,
  Linkedin,
  Video,
  Plus,
  Trash2,
  DollarSign,
  Sparkles,
  Info,
  Calendar,
  Users,
  Youtube,
} from 'lucide-react';
import { StudentDemoEntry, Task, TaskSubmissionData } from '../types';
import { taskAPI, ambassadorAPI } from '../services/api';
import { TaskInformationPanel } from './TaskInformationPanel';

interface TaskSubmissionModalProps {
  task: Task | null;
  onClose: () => void;
  onSuccess: () => void;
}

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

export const TaskSubmissionModal: React.FC<TaskSubmissionModalProps> = ({
  task,
  onClose,
  onSuccess,
}) => {
  if (!task) return null;

  const taskType = getTaskSubmissionType(task);
  const submission = task.submission;
  const prevData: TaskSubmissionData = submission?.submissionData || {};
  const isApproved = task.userStatus === 'Approved' || submission?.status === 'approved';
  const isPending =
    task.userStatus === 'Submitted' ||
    task.userStatus === 'Under Review' ||
    submission?.status === 'submitted' ||
    submission?.status === 'under_review';
  const isLocked = isApproved || isPending;

  // --- Task 2: Awareness & Self-Introduction Reels Form State ---
  const [instagramReelUrl, setInstagramReelUrl] = useState(prevData.instagramReelUrl || '');
  const [linkedinPostUrl, setLinkedinPostUrl] = useState(prevData.linkedinPostUrl || '');
  const [reelDescription, setReelDescription] = useState(prevData.reelDescription || '');
  const [introInstagramReelUrl, setIntroInstagramReelUrl] = useState(prevData.introInstagramReelUrl || '');
  const [introLinkedinPostUrl, setIntroLinkedinPostUrl] = useState(prevData.introLinkedinPostUrl || '');

  // --- Task 3: LinkedIn Personal Branding Form State ---
  const [linkedinPost1Url, setLinkedinPost1Url] = useState(
    prevData.linkedinPost1Url || prevData.linkedinPostUrl || ''
  );
  const [linkedinPost2Url, setLinkedinPost2Url] = useState(prevData.linkedinPost2Url || '');

  // --- Task 4: Student Interview & Product Demo Form State ---
  const [linkedinInterviewPostUrl, setLinkedinInterviewPostUrl] = useState(
    prevData.linkedinInterviewPostUrl || ''
  );
  const [studentEntries, setStudentEntries] = useState<StudentDemoEntry[]>(() => {
    if (Array.isArray(prevData.studentEntries) && prevData.studentEntries.length > 0) {
      return prevData.studentEntries;
    }
    return [
      {
        entryId: `entry-${Date.now()}-1`,
        studentName: '',
        studentIdentifier: '',
        youtubeUrl: '',
        verificationStatus: 'pending',
      },
    ];
  });

  // --- Task 1: Course Sales Challenge Form State ---
  const [salesGeneratedCount, setSalesGeneratedCount] = useState<number | ''>(
    prevData.salesGeneratedCount !== undefined ? prevData.salesGeneratedCount : ''
  );
  const [orderReferenceId, setOrderReferenceId] = useState(prevData.orderReferenceId || '');
  const [salesSummary, setSalesSummary] = useState<{ totalSales: number; totalCommission: number } | null>(null);

  // --- Common Fields ---
  const [additionalComments, setAdditionalComments] = useState(
    prevData.additionalComments || prevData.textResponse || ''
  );
  const [genericLinks, setGenericLinks] = useState(
    Array.isArray(prevData.links) ? prevData.links.join('\n') : ''
  );
  const [selectedFiles, setSelectedFiles] = useState<FileList | null>(null);

  const [loading, setLoading] = useState(false);
  const isSubmittingRef = useRef(false);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  // Fetch verified sales if affiliate challenge
  useEffect(() => {
    if (taskType === 'affiliate_sales') {
      ambassadorAPI
        .getSales()
        .then((res) => {
          if (res.data.success && res.data.summary) {
            setSalesSummary({
              totalSales: res.data.summary.totalSales || 0,
              totalCommission: res.data.summary.totalCommission || 0,
            });
          }
        })
        .catch(() => {});
    }
  }, [taskType]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFiles(e.target.files);
    }
  };

  const handleAddStudentEntry = () => {
    if (studentEntries.length >= 20) return;
    setStudentEntries((prev) => [
      ...prev,
      {
        entryId: `entry-${Date.now()}-${prev.length + 1}`,
        studentName: '',
        studentIdentifier: '',
        youtubeUrl: '',
        verificationStatus: 'pending',
      },
    ]);
  };

  const handleUpdateStudentEntry = (
    index: number,
    field: 'studentName' | 'studentIdentifier' | 'youtubeUrl',
    val: string
  ) => {
    setStudentEntries((prev) =>
      prev.map((entry, idx) => (idx === index ? { ...entry, [field]: val } : entry))
    );
  };

  const handleRemoveStudentEntry = (index: number) => {
    if (studentEntries.length <= 1) {
      setStudentEntries([
        {
          entryId: `entry-${Date.now()}-1`,
          studentName: '',
          studentIdentifier: '',
          youtubeUrl: '',
          verificationStatus: 'pending',
        },
      ]);
      return;
    }
    setStudentEntries((prev) => prev.filter((_, idx) => idx !== index));
  };

  // URL Validator Helpers
  const isValidUrl = (url: string) => {
    if (!url || typeof url !== 'string') return false;
    try {
      const u = new URL(url.trim());
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  };

  const isValidPlatformUrl = (url: string, allowedHosts: string[]) => {
    if (!isValidUrl(url)) return false;
    try {
      const host = new URL(url.trim()).hostname.toLowerCase();
      return allowedHosts.some((h) => host === h || host.endsWith(`.${h}`));
    } catch {
      return false;
    }
  };

  const extractYouTubeVideoId = (url: string): string | null => {
    if (!isValidUrl(url)) return null;
    try {
      const u = new URL(url.trim());
      const host = u.hostname.toLowerCase();
      const isYt =
        host === 'youtu.be' ||
        host === 'youtube.com' ||
        host.endsWith('.youtube.com') ||
        host === 'youtube-nocookie.com' ||
        host.endsWith('.youtube-nocookie.com');
      if (!isYt) return null;
      if (host === 'youtu.be') {
        const id = u.pathname.replace(/^\/+/, '').split('/')[0];
        return /^[a-zA-Z0-9_-]{11}$/.test(id) ? id : null;
      }
      const vParam = u.searchParams.get('v');
      if (vParam && /^[a-zA-Z0-9_-]{11}$/.test(vParam)) return vParam;
      const pathMatch = u.pathname.match(/^\/(?:embed|shorts|live|v)\/([a-zA-Z0-9_-]{11})(?:\/|$)/i);
      return pathMatch ? pathMatch[1] : null;
    } catch {
      return null;
    }
  };

  const normalizeUrlKey = (url: string) => {
    const u = new URL(url.trim());
    return `${u.origin.toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}${u.search}`;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || isSubmittingRef.current || !!successMsg || isLocked) return;
    isSubmittingRef.current = true;
    setError(null);
    setLoading(true);

    try {
      const formData = new FormData();
      formData.append('submissionType', taskType);
      if (additionalComments) formData.append('additionalComments', additionalComments);

      // Task-Specific Validation (December 2026 Structure)
      if (taskType === 'reel_challenge') {
        if (!instagramReelUrl.trim() || !isValidPlatformUrl(instagramReelUrl, ['instagram.com'])) {
          throw new Error('Reel 1: Instagram Reel URL is required and must be a valid Instagram URL (e.g. https://www.instagram.com/reel/...).');
        }
        if (!linkedinPostUrl.trim() || !isValidPlatformUrl(linkedinPostUrl, ['linkedin.com', 'lnkd.in'])) {
          throw new Error('Reel 1: LinkedIn Reel/Post URL is required and must be a valid LinkedIn URL (e.g. https://www.linkedin.com/posts/...).');
        }
        if (!reelDescription.trim() || reelDescription.trim().length < 10) {
          throw new Error('Reel 1: Please enter a short description of your Awareness Reel (minimum 10 characters).');
        }
        if (!introInstagramReelUrl.trim() || !isValidPlatformUrl(introInstagramReelUrl, ['instagram.com'])) {
          throw new Error('Reel 2 (Self-Introduction): Instagram Reel URL is required and must be a valid Instagram URL.');
        }
        if (!introLinkedinPostUrl.trim() || !isValidPlatformUrl(introLinkedinPostUrl, ['linkedin.com', 'lnkd.in'])) {
          throw new Error('Reel 2 (Self-Introduction): LinkedIn Reel/Post URL is required and must be a valid LinkedIn URL.');
        }
        if (normalizeUrlKey(instagramReelUrl) === normalizeUrlKey(introInstagramReelUrl)) {
          throw new Error('Reel 1 and Reel 2 must have different Instagram Reel URLs.');
        }
        if (normalizeUrlKey(linkedinPostUrl) === normalizeUrlKey(introLinkedinPostUrl)) {
          throw new Error('Reel 1 and Reel 2 must have different LinkedIn Post URLs.');
        }

        formData.append('instagramReelUrl', instagramReelUrl.trim());
        formData.append('linkedinPostUrl', linkedinPostUrl.trim());
        formData.append('reelDescription', reelDescription.trim());
        formData.append('introInstagramReelUrl', introInstagramReelUrl.trim());
        formData.append('introLinkedinPostUrl', introLinkedinPostUrl.trim());
      } else if (taskType === 'monthly_highlight') {
        if (!linkedinPost1Url.trim() || !isValidPlatformUrl(linkedinPost1Url, ['linkedin.com', 'lnkd.in'])) {
          throw new Error('LinkedIn Post 1 URL (Welcome Kit Unboxing) is required and must be a valid LinkedIn URL.');
        }
        if (!linkedinPost2Url.trim() || !isValidPlatformUrl(linkedinPost2Url, ['linkedin.com', 'lnkd.in'])) {
          throw new Error('LinkedIn Post 2 URL (My Student Ambassador Journey) is required and must be a valid LinkedIn URL.');
        }
        if (normalizeUrlKey(linkedinPost1Url) === normalizeUrlKey(linkedinPost2Url)) {
          throw new Error('Post 1 and Post 2 must be two separate LinkedIn post URLs.');
        }

        formData.append('linkedinPost1Url', linkedinPost1Url.trim());
        formData.append('linkedinPost2Url', linkedinPost2Url.trim());
      } else if (taskType === 'campus_growth') {
        if (!linkedinInterviewPostUrl.trim() || !isValidPlatformUrl(linkedinInterviewPostUrl, ['linkedin.com', 'lnkd.in'])) {
          throw new Error('Mandatory LinkedIn Interview Activity Post URL is required and must be a valid LinkedIn URL.');
        }

        if (studentEntries.length === 0) {
          throw new Error('Please add at least 1 student interview & demonstration entry.');
        }
        if (studentEntries.length > 20) {
          throw new Error('Maximum 20 student entries are allowed.');
        }

        const seenIdentifiers = new Set<string>();
        const seenVideoIds = new Set<string>();
        const cleanEntries = studentEntries.map((entry, idx) => {
          const studentName = entry.studentName.trim();
          const studentIdentifier = entry.studentIdentifier.trim();
          const youtubeUrl = entry.youtubeUrl.trim();

          if (!studentName) {
            throw new Error(`Student #${idx + 1}: Student Name is required.`);
          }
          if (!studentIdentifier) {
            throw new Error(`Student #${idx + 1}: College Email or SkillRock User ID is required.`);
          }
          const ytId = extractYouTubeVideoId(youtubeUrl);
          if (!ytId) {
            throw new Error(`Student #${idx + 1}: Please enter a valid YouTube video URL (youtube.com/watch?v=... or youtu.be/...).`);
          }

          const idKey = studentIdentifier.toLowerCase();
          if (seenIdentifiers.has(idKey)) {
            throw new Error(`Duplicate student entry for "${studentIdentifier}". Each student can only be submitted once.`);
          }
          seenIdentifiers.add(idKey);

          if (seenVideoIds.has(ytId)) {
            throw new Error(`Duplicate YouTube video URL at Student #${idx + 1}. Each student needs a unique demonstration video.`);
          }
          seenVideoIds.add(ytId);

          return {
            entryId: entry.entryId || `entry-${idx + 1}-${ytId}`,
            studentName,
            studentIdentifier,
            youtubeUrl,
          };
        });

        formData.append('linkedinInterviewPostUrl', linkedinInterviewPostUrl.trim());
        formData.append('studentEntries', JSON.stringify(cleanEntries));
      } else if (taskType === 'affiliate_sales') {
        const parsedSales = Number(salesGeneratedCount);
        if (salesGeneratedCount === '' || !Number.isInteger(parsedSales) || parsedSales < 1) {
          throw new Error('Number of successful paid sales is required and must be at least 1.');
        }
        if (!orderReferenceId.trim() || orderReferenceId.trim().length < 3) {
          throw new Error('Relevant Order / Reference ID is required (minimum 3 characters).');
        }

        formData.append('salesGeneratedCount', String(parsedSales));
        formData.append('orderReferenceId', orderReferenceId.trim());
      } else {
        // Custom
        if (genericLinks.trim()) {
          const linkList = genericLinks
            .split('\n')
            .map((l) => l.trim())
            .filter((l) => l.length > 0);
          linkList.forEach((link) => formData.append('links', link));
        }
      }

      // Append proof files
      if (selectedFiles) {
        for (let i = 0; i < selectedFiles.length; i++) {
          formData.append('files', selectedFiles[i]);
        }
      }

      const res = await taskAPI.submitTask(task._id, formData);
      if (res.data.success) {
        setSuccessMsg('Your task-specific submission has been recorded! Points will be awarded upon Admin verification.');
        setLoading(false);
        onSuccess();
        // Keep isSubmittingRef.current = true to prevent double submission during the timeout cooldown
        if (closeTimerRef.current) {
          clearTimeout(closeTimerRef.current);
        }
        closeTimerRef.current = setTimeout(() => {
          onClose();
        }, 1500);
      } else {
        setError(res.data.message || 'Failed to submit task proof. Please check your inputs.');
        isSubmittingRef.current = false;
        setLoading(false);
      }
    } catch (err: any) {
      setError(err.message || err.response?.data?.message || 'Failed to submit task proof. Please check your inputs.');
      isSubmittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-8 shadow-2xl border border-slate-100 max-h-[92vh] overflow-y-auto relative animate-in fade-in zoom-in-95 duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          disabled={loading}
          className="absolute right-4 top-4 sm:right-5 sm:top-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          title="Close modal"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Task Header */}
        <div className="mb-6">
          <div className="flex flex-wrap items-center gap-2 mb-2.5 pr-10">
            <span className="text-xs font-bold px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60 uppercase tracking-wider">
              {task.category}
            </span>
            <span className="text-xs font-extrabold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full border border-indigo-200/60">
              +{task.points} pts
            </span>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-full border ${
                task.isMandatory
                  ? 'bg-rose-50 text-rose-700 border-rose-200/70'
                  : 'bg-slate-100 text-slate-600 border-slate-200'
              }`}
            >
              {task.isMandatory ? 'Mandatory' : 'Optional'}
            </span>
            {task.briefMonth && (
              <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-violet-50 text-violet-700 border border-violet-200/60">
                {task.briefMonth}
              </span>
            )}
            {task.deadline && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70">
                <Calendar className="w-3.5 h-3.5 shrink-0" />
                <span>Due {new Date(task.deadline).toLocaleDateString()}</span>
              </span>
            )}
          </div>

          <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight pr-8 break-words">
            {task.title}
          </h3>
          <div className="mt-4">
            <TaskInformationPanel task={task} />
          </div>
        </div>

        {/* Previous Feedback / Rejection Notice */}
        {submission && submission.status === 'rejected' && (
          <div className="mb-6 p-4 rounded-2xl bg-red-50 border border-red-200 text-red-900 flex items-start gap-3 shadow-2xs">
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-extrabold text-red-800">Admin Correction Request:</p>
              <p className="mt-0.5 text-red-700">{submission.adminFeedback || 'Please correct requirements and resubmit.'}</p>
              <p className="mt-1 text-[11px] text-red-600 font-semibold">
                You can edit your fields below and resubmit for review.
              </p>
            </div>
          </div>
        )}

        {/* Approved Status Notice */}
        {isApproved && (
          <div className="mb-6 p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-start gap-3 shadow-2xs">
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-emerald-600 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-extrabold text-emerald-800">Submission Approved & Points Awarded!</p>
              <p className="mt-0.5 text-emerald-700">
                You have earned{' '}
                <strong className="font-black text-emerald-900">
                  +{submission?.awardedPoints ?? task.points} points
                </strong>{' '}
                for this challenge.
                {submission?.adminFeedback && ` Note: "${submission.adminFeedback}"`}
              </p>
            </div>
          </div>
        )}

        {/* Under Review Status Notice */}
        {isPending && !isApproved && (
          <div className="mb-6 p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 flex items-start gap-3 shadow-2xs">
            <Clock className="w-5 h-5 flex-shrink-0 text-amber-600 mt-0.5" />
            <div className="text-xs sm:text-sm">
              <p className="font-extrabold text-amber-800">Submission Under Review</p>
              <p className="mt-0.5 text-amber-700">
                Your submission for this challenge has been received and is currently being evaluated by the admin team.
                {submission?.submittedAt && ` Submitted on ${new Date(submission.submittedAt).toLocaleDateString()}.`}
              </p>
              <p className="mt-1 text-[11px] text-amber-600 font-semibold">
                You will be notified once points are verified or if revisions are needed.
              </p>
            </div>
          </div>
        )}

        {/* Submission Form */}
        {!isLocked ? (
          <form onSubmit={handleSubmit} className="space-y-5">
            {error && (
              <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs sm:text-sm font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* ============================================================== */}
            {/* TASK 2 / FORM: SKILLROCK AWARENESS & SELF-INTRODUCTION REELS */}
            {/* ============================================================== */}
            {taskType === 'reel_challenge' && (
              <div className="space-y-4">
                <div className="p-3 bg-blue-50/70 rounded-2xl border border-blue-200/70 text-xs text-blue-900 flex items-start gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                  <span>
                    Complete and publish <strong>both Reel 1 (Awareness Reel) and Reel 2 (Self-Introduction Reel)</strong> on{' '}
                    <strong>Instagram and LinkedIn</strong> to earn <strong>150 points</strong>.
                  </span>
                </div>

                {/* REEL 1 — AWARENESS REEL */}
                <div className="p-4 rounded-2xl border border-pink-200/80 bg-pink-50/30 space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <h5 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Video className="w-4 h-4 text-pink-600" />
                      <span>Reel 1 — SkillRock Awareness Reel</span>
                    </h5>
                    <span className="text-[10px] font-bold text-pink-700 bg-pink-100 px-2 py-0.5 rounded-full border border-pink-200">
                      Learn &amp; Build + Free Test Series Only
                    </span>
                  </div>

                  {/* Reel 1 Instagram Reel URL - REQUIRED */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Instagram className="w-4 h-4 text-pink-600" />
                        Reel 1 Instagram URL <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-pink-600 font-bold bg-pink-50 px-2 py-0.5 rounded-full border border-pink-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="url"
                      value={instagramReelUrl}
                      onChange={(e) => setInstagramReelUrl(e.target.value)}
                      required
                      placeholder="https://www.instagram.com/reel/Cxxxxxx/"
                      className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-pink-500 outline-none font-mono text-xs"
                    />
                  </div>

                  {/* Reel 1 LinkedIn Reel/Post URL - REQUIRED */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Linkedin className="w-4 h-4 text-blue-600" />
                        Reel 1 LinkedIn URL <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="url"
                      value={linkedinPostUrl}
                      onChange={(e) => setLinkedinPostUrl(e.target.value)}
                      required
                      placeholder="https://www.linkedin.com/posts/username_awareness-reel-xxxxxx"
                      className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono text-xs"
                    />
                  </div>

                  {/* Short Description of Reel 1 - REQUIRED */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>
                        Short Description of Reel 1 <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                        Required
                      </span>
                    </label>
                    <textarea
                      value={reelDescription}
                      onChange={(e) => setReelDescription(e.target.value)}
                      required
                      minLength={10}
                      rows={2}
                      placeholder="Briefly describe how Reel 1 demonstrates Learn & Build (80% marks, certificate, 100% refund conditions) and Free Test Series..."
                      className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                {/* REEL 2 — SELF-INTRODUCTION & SKILLROCK JOURNEY REEL */}
                <div className="p-4 rounded-2xl border border-indigo-200/80 bg-indigo-50/30 space-y-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h5 className="text-xs font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <span>Reel 2 — Self-Introduction Reel (30–60 sec)</span>
                    </h5>
                    <span className="text-[10px] font-bold text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full border border-indigo-200">
                      Face Visible • T-Shirt Optional
                    </span>
                  </div>

                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    Original self-created 30–60s reel with your face visible (if wearing the SkillRock T-shirt, logo must be visible) sharing why you joined SkillRock, your ambassador experience, what SkillRock does for students, and why they should join.
                  </p>

                  {/* Reel 2 Instagram Reel URL - REQUIRED */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Instagram className="w-4 h-4 text-pink-600" />
                        Reel 2 Instagram URL (Self-Intro) <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-pink-600 font-bold bg-pink-50 px-2 py-0.5 rounded-full border border-pink-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="url"
                      value={introInstagramReelUrl}
                      onChange={(e) => setIntroInstagramReelUrl(e.target.value)}
                      required
                      placeholder="https://www.instagram.com/reel/Cyyyyyy/"
                      className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-pink-500 outline-none font-mono text-xs"
                    />
                  </div>

                  {/* Reel 2 LinkedIn Reel/Post URL - REQUIRED */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <Linkedin className="w-4 h-4 text-blue-600" />
                        Reel 2 LinkedIn URL (Self-Intro) <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="url"
                      value={introLinkedinPostUrl}
                      onChange={(e) => setIntroLinkedinPostUrl(e.target.value)}
                      required
                      placeholder="https://www.linkedin.com/posts/username_self-intro-reel-xxxxxx"
                      className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 bg-white text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono text-xs"
                    />
                  </div>
                </div>

                {/* Supporting Screenshot - OPTIONAL */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-slate-500" />
                      Supporting Screenshot
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">Optional</span>
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all border border-dashed border-slate-300 rounded-2xl p-2 cursor-pointer"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">Optional screenshot showing your published reels or metrics.</p>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TASK 3 / FORM: LINKEDIN PERSONAL BRANDING */}
            {/* ============================================================== */}
            {taskType === 'monthly_highlight' && (
              <div className="space-y-4">
                <div className="p-3 bg-indigo-50/70 rounded-2xl border border-indigo-200/70 text-xs text-indigo-900 flex items-start gap-2">
                  <Linkedin className="w-4 h-4 text-indigo-600 flex-shrink-0 mt-0.5" />
                  <span>
                    Two separate LinkedIn posts are mandatory: <strong>Post 1 (Welcome Kit Unboxing — 100 pts)</strong> and{' '}
                    <strong>Post 2 (My Student Ambassador Journey — 100 pts)</strong>.
                  </span>
                </div>

                {/* Post 1 — Welcome Kit Unboxing */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Linkedin className="w-4 h-4 text-blue-600" />
                      LinkedIn Post 1 URL — Welcome Kit Unboxing (100 pts) <span className="text-red-500">*</span>
                    </span>
                    <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 shrink-0">
                      Required
                    </span>
                  </label>
                  <input
                    type="url"
                    value={linkedinPost1Url}
                    onChange={(e) => setLinkedinPost1Url(e.target.value)}
                    required
                    placeholder="https://www.linkedin.com/posts/username_welcome-kit-xxxxxx"
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono text-xs"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must show your welcome kit, unboxing &amp; wearing the SkillRock T-shirt, and becoming a SkillRock Student Ambassador.
                  </p>
                </div>

                {/* Post 2 — My Student Ambassador Journey */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Linkedin className="w-4 h-4 text-indigo-600" />
                      LinkedIn Post 2 URL — My Student Ambassador Journey (100 pts) <span className="text-red-500">*</span>
                    </span>
                    <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200 shrink-0">
                      Required
                    </span>
                  </label>
                  <input
                    type="url"
                    value={linkedinPost2Url}
                    onChange={(e) => setLinkedinPost2Url(e.target.value)}
                    required
                    placeholder="https://www.linkedin.com/posts/username_ambassador-journey-xxxxxx"
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-mono text-xs"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Original post on &ldquo;What I Learned as a SkillRock Student Ambassador&rdquo; (separate URL from Post 1).
                  </p>
                </div>

                {/* Screenshot Upload - OPTIONAL */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-slate-500" />
                      Supporting Screenshots
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">Optional</span>
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all border border-dashed border-slate-300 rounded-2xl p-2 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TASK 4 / FORM: STUDENT INTERVIEW & PRODUCT DEMONSTRATION */}
            {/* ============================================================== */}
            {taskType === 'campus_growth' && (
              <div className="space-y-4">
                <div className="p-3.5 bg-emerald-50/70 rounded-2xl border border-emerald-200/70 text-xs text-emerald-950 flex items-start gap-2">
                  <Youtube className="w-4 h-4 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      20 pts per verified unique student (max 20 students = 400 pts) + Mandatory LinkedIn Interview Post.
                    </p>
                    <p className="text-[11px] text-emerald-800">
                      Demonstrate <strong>Learn &amp; Build</strong>, <strong>Free Test Series</strong>, and{' '}
                      <strong>Skill Exchange</strong> (~6–7 min per student) uploaded to YouTube as <strong>UNLISTED</strong>.
                    </p>
                  </div>
                </div>

                {/* Mandatory LinkedIn Interview Activity Post URL */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-1.5">
                      <Linkedin className="w-4 h-4 text-blue-600" />
                      LinkedIn Interview Activity Post URL <span className="text-red-500">*</span>
                    </span>
                    <span className="text-[10px] text-blue-600 font-bold bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200 shrink-0">
                      Required
                    </span>
                  </label>
                  <input
                    type="url"
                    value={linkedinInterviewPostUrl}
                    onChange={(e) => setLinkedinInterviewPostUrl(e.target.value)}
                    required
                    placeholder="https://www.linkedin.com/posts/username_interview-activity-xxxxxx"
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-blue-500 outline-none font-mono text-xs"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Mandatory LinkedIn post containing a genuine photograph from your SkillRock student interview/demo activity.
                  </p>
                </div>

                {/* Dynamic Student Interview Entries (YouTube Unlisted) */}
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <label className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
                      <Users className="w-4 h-4 text-indigo-600" />
                      <span>
                        Student Interview &amp; Demo Videos ({studentEntries.length}/20) <span className="text-red-500">*</span>
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={handleAddStudentEntry}
                      disabled={studentEntries.length >= 20}
                      data-testid="add-another-video-btn"
                      className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 hover:text-indigo-700 bg-indigo-50 px-3 py-1.5 rounded-xl border border-indigo-200 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add Another Video</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {studentEntries.map((entry, idx) => (
                      <div
                        key={entry.entryId || idx}
                        data-testid={`student-entry-row-${idx}`}
                        className="p-3.5 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-indigo-700 bg-indigo-50 px-2.5 py-0.5 rounded-full border border-indigo-200">
                            Student #{idx + 1} (20 pts if verified)
                          </span>
                          {studentEntries.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveStudentEntry(idx)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-400 hover:text-red-600 transition-colors"
                              title="Remove this student entry"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Remove</span>
                            </button>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              Student Name <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={entry.studentName}
                              onChange={(e) => handleUpdateStudentEntry(idx, 'studentName', e.target.value)}
                              required
                              placeholder="e.g. Riya Sharma"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-bold text-slate-700 mb-1">
                              College Email or SkillRock User ID <span className="text-red-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={entry.studentIdentifier}
                              onChange={(e) => handleUpdateStudentEntry(idx, 'studentIdentifier', e.target.value)}
                              required
                              placeholder="e.g. riya@college.edu or SR-USER-102"
                              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                            />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-700 mb-1 flex items-center gap-1">
                            <Video className="w-3.5 h-3.5 text-red-500" />
                            <span>
                              YouTube Video URL (Unlisted) <span className="text-red-500">*</span>
                            </span>
                          </label>
                          <input
                            type="url"
                            value={entry.youtubeUrl}
                            onChange={(e) => handleUpdateStudentEntry(idx, 'youtubeUrl', e.target.value)}
                            required
                            placeholder="https://www.youtube.com/watch?v=xxxxxxxxxxx or https://youtu.be/xxxxxxxxxxx"
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <p className="text-[11px] text-amber-700 mt-2 font-medium flex items-center gap-1">
                    <Info className="w-3.5 h-3.5 flex-shrink-0" />
                    <span>
                      Upload videos as <strong>Unlisted</strong> on YouTube (~6–7 min each). Duplicate students or duplicate videos are blocked.
                    </span>
                  </p>
                </div>

                {/* Optional Screenshot Upload */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-slate-500" />
                      Additional Supporting Screenshots
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">Optional</span>
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all border border-dashed border-slate-300 rounded-2xl p-2 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* TASK 1 / FORM: SKILLROCK COURSE SALES CHALLENGE */}
            {/* ============================================================== */}
            {taskType === 'affiliate_sales' && (
              <div className="space-y-4">
                {/* Live SRID Sales Attributed Box */}
                <div className="p-3.5 bg-gradient-to-r from-amber-50 to-orange-50 rounded-2xl border border-amber-200/80 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-2.5">
                    <DollarSign className="w-5 h-5 text-amber-600 flex-shrink-0" />
                    <div>
                      <span className="font-extrabold text-slate-900 block">Verified Attributed Sales:</span>
                      <span className="text-[11px] text-slate-600">
                        {salesSummary
                          ? `${salesSummary.totalSales} verified order(s) attributed to your SRID`
                          : 'Loading verified purchases...'}
                      </span>
                    </div>
                  </div>
                  <span className="font-mono font-black text-amber-700 bg-white px-3 py-1 rounded-xl border border-amber-200">
                    100 pts + 20% Commission
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Number of Successful Sales */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>
                        Number of Successful Sales <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={salesGeneratedCount}
                      onChange={(e) => setSalesGeneratedCount(e.target.value === '' ? '' : Number(e.target.value))}
                      required
                      placeholder="e.g. 1"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none font-bold"
                    />
                  </div>

                  {/* Relevant Order / Reference ID */}
                  <div>
                    <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                      <span>
                        Relevant Order / Reference ID <span className="text-red-500">*</span>
                      </span>
                      <span className="text-[10px] text-indigo-600 font-bold bg-indigo-50 px-2 py-0.5 rounded-full border border-indigo-200">
                        Required
                      </span>
                    </label>
                    <input
                      type="text"
                      value={orderReferenceId}
                      onChange={(e) => setOrderReferenceId(e.target.value)}
                      required
                      placeholder="e.g. ORD-20261202-12345 or PAY-..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                </div>

                <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>
                    Must be tracked via your SRID. Cancelled, failed, refunded, or duplicate Order IDs are rejected.
                  </span>
                </p>

                {/* Sales Evidence Upload (Optional) */}
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Upload className="w-4 h-4 text-slate-500" />
                      Supporting Screenshot
                    </span>
                    <span className="text-[10px] text-slate-400 font-semibold">Optional</span>
                  </label>
                  <input
                    type="file"
                    multiple
                    accept="image/*,.pdf"
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all border border-dashed border-slate-300 rounded-2xl p-2 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* CUSTOM / FALLBACK TASK */}
            {/* ============================================================== */}
            {taskType === 'custom' && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    Activity Report / Summary
                  </label>
                  <textarea
                    value={additionalComments}
                    onChange={(e) => setAdditionalComments(e.target.value)}
                    placeholder="Describe your task execution..."
                    rows={4}
                    className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    Verification Links
                  </label>
                  <textarea
                    value={genericLinks}
                    onChange={(e) => setGenericLinks(e.target.value)}
                    placeholder="https://..."
                    rows={2}
                    className="w-full px-4 py-2 rounded-2xl border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5">
                    Upload Verification Proof
                  </label>
                  <input
                    type="file"
                    multiple
                    onChange={handleFileChange}
                    className="block w-full text-xs text-slate-500 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100 transition-all border border-dashed border-slate-300 rounded-2xl p-2 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* Additional Comments (For all tasks) */}
            {taskType !== 'custom' && (
              <div>
                <label className="block text-xs font-bold text-slate-800 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                  <span>Additional Comments</span>
                  <span className="text-[10px] text-slate-400 font-semibold">Optional</span>
                </label>
                <textarea
                  value={additionalComments}
                  onChange={(e) => setAdditionalComments(e.target.value)}
                  placeholder="Any extra context, challenges faced, or key highlights for the review team..."
                  rows={2}
                  className="w-full px-4 py-2.5 rounded-2xl border border-slate-200 text-xs focus:ring-2 focus:ring-indigo-500 outline-none"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="px-5 py-2.5 rounded-2xl text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !!successMsg || isLocked}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-2xl text-xs sm:text-sm font-bold bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-md shadow-indigo-500/20 disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none transition-all hover:scale-[1.01]"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Submitting...</span>
                  </>
                ) : successMsg ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Submitted!</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>Submit for Review</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            {taskType === 'campus_growth' && Array.isArray(prevData.studentEntries) && prevData.studentEntries.length > 0 && (
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
                <p className="text-xs font-extrabold text-slate-800 uppercase tracking-wider">
                  Submitted Student Interview Entries ({prevData.studentEntries.length})
                </p>
                <div className="space-y-2">
                  {prevData.studentEntries.map((entry, idx) => (
                    <div
                      key={entry.entryId || idx}
                      className="p-2.5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900">
                          #{idx + 1} {entry.studentName}
                        </p>
                        <p className="text-[11px] text-slate-500">{entry.studentIdentifier}</p>
                        {entry.verificationStatus === 'rejected' && entry.rejectionReason && (
                          <p className="text-[11px] text-rose-600 mt-0.5">Reason: {entry.rejectionReason}</p>
                        )}
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                          entry.verificationStatus === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : entry.verificationStatus === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {entry.verificationStatus === 'approved'
                          ? 'Approved (+20 pts)'
                          : entry.verificationStatus === 'rejected'
                          ? 'Rejected'
                          : 'Pending Review'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div className="pt-2 flex justify-end">
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-2xl text-sm font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
