// frontend/tests/mock-api.mjs
// Authoritative mock API responses for E2E responsive testing

export const mockAdminUser = {
  id: 'admin-1',
  _id: 'admin-1',
  name: 'SkillRock Admin',
  email: 'admin@skillrock.in',
  role: 'admin',
};

export const mockAmbassadorUser = {
  id: 'amb-1',
  _id: 'amb-1',
  srid: 'SR1001',
  name: 'Sarah Connor',
  email: 'sarah@skillrock.com',
  phone: '+1 (555) 234-5678',
  role: 'ambassador',
  totalPoints: 2450,
  currentRank: 3,
  badgeTier: 'The Explorer',
  college: 'Stanford University',
  city: 'San Francisco',
  state: 'CA',
  linkedin: 'https://linkedin.com/in/sarah-connor',
  instagram: 'https://instagram.com/sarah_c',
  avatar: '',
  badges: ['Top Performer', 'Campus Lead'],
  activitiesCount: 14,
  status: 'active',
  joinedAt: '2026-01-15T00:00:00.000Z',
};

export const mockDashboardData = {
  ambassador: mockAmbassadorUser,
  taskStats: {
    totalTasks: 12,
    completedTasks: 8,
    pendingTasks: 2,
    approvedSubmissions: 7,
    rejectedSubmissions: 1,
  },
  salesStats: {
    totalSales: 15,
    totalRevenue: 45000,
    totalCommission: 6750,
    pendingSales: 1,
  },
  recentTransactions: [
    {
      _id: 'tx-1',
      ambassadorId: 'amb-1',
      srid: 'SR1001',
      amount: 250,
      type: 'task_completion',
      reason: 'Campus Workshop Reels',
      balanceAfter: 2450,
      createdAt: '2026-11-01T10:00:00.000Z',
    },
    {
      _id: 'tx-2',
      ambassadorId: 'amb-1',
      srid: 'SR1001',
      amount: 500,
      type: 'referral_sale',
      reason: 'Full Stack Web Dev Referral',
      balanceAfter: 2200,
      createdAt: '2026-10-28T14:30:00.000Z',
    },
  ],
};

export const mockTasks = [
  {
    _id: 'task-101',
    taskNumber: 1,
    title: 'Instagram Campus Reel Challenge',
    category: 'Content Creation',
    submissionType: 'reel_challenge',
    briefMonth: 'November 2026',
    shortDescription: 'Create a 30s reel showcasing SkillRock courses to campus peers.',
    fullDescription: 'Post an engaging reel with #SkillRockCampus and tag @skillrockedu on Instagram.',
    instructions: ['Film in campus library or lab', 'Tag official account @skillrockedu', 'Submit link here'],
    points: 300,
    deadline: '2026-11-30T23:59:59.000Z',
    isMandatory: true,
    allowedSubmissionTypes: ['url'],
    submissionRequirements: ['Public Instagram reel link'],
    status: 'active',
    userStatus: 'pending',
    submission: null,
  },
  {
    _id: 'task-102',
    taskNumber: 2,
    title: 'Peer Course Trial Feedback',
    category: 'Product Trials',
    submissionType: 'custom',
    briefMonth: 'November 2026',
    shortDescription: 'Gather feedback from 5 peers on the Python course trial module.',
    fullDescription: 'Collect constructive feedback on UX, content quality, and quizzes from fellow students.',
    instructions: ['Interview 5 peers', 'Fill the feedback summary form'],
    points: 200,
    deadline: '2026-11-25T23:59:59.000Z',
    isMandatory: false,
    allowedSubmissionTypes: ['text'],
    submissionRequirements: ['Summary of peer feedback'],
    status: 'active',
    userStatus: 'approved',
    submission: {
      _id: 'sub-102',
      taskId: 'task-102',
      ambassadorId: 'amb-1',
      srid: 'SR1001',
      submissionData: { textResponse: '5 peer interviews completed with positive feedback on Python quizzes.' },
      status: 'approved',
      awardedPoints: 200,
      submittedAt: '2026-11-05T12:00:00.000Z',
      resubmissionCount: 0,
    },
  },
  {
    _id: 'task-103',
    taskNumber: 3,
    title: 'SkillRock Affiliate & Earn Challenge',
    category: 'Campus Leadership',
    submissionType: 'affiliate_sales',
    briefMonth: 'November 2026',
    shortDescription: '### Promote SkillRock **courses** to peers and earn 250 bonus points.',
    fullDescription: [
      '**Full Description**',
      '',
      '### Your Mission',
      'Promote SkillRock flagship courses across your campus network using your SRID referral code.',
      '',
      '### What You Need to Do',
      '1. Share course links from https://skillrock.onrender.com/ with interested peers.',
      '2. Host a short demo or 1-on-1 walkthrough for interested students.',
      '3. Track your attributed orders on your dashboard.',
      '',
      '### Submission Requirements',
      '- Number of courses promoted and sales generated.',
      '- List of course names shared with your campus network.',
      '- Promotional post URLs (if shared on social media).',
      '',
      '### Points & Rewards',
      '- 1 verified course sale = **250 points** + 20% commission.',
      '',
      '### Important Guidelines',
      '- Only genuine paid student enrolments count toward rewards.',
      '',
      '**One genuine sale. 250 points. Real impact.**',
    ].join('\n'),
    instructions: ['Stale seed instruction should not appear when Markdown exists'],
    points: 250,
    deadline: '2026-12-15T23:59:59.000Z',
    isMandatory: false,
    allowedSubmissionTypes: ['text', 'url', 'image'],
    submissionRequirements: ['Stale seed requirement should not appear when Markdown exists'],
    status: 'active',
    userStatus: 'Not Started',
    submission: null,
  },
  {
    _id: 'task-104',
    taskNumber: 4,
    title: 'SkillRock Ambassador Monthly Highlight',
    category: 'Monthly Highlights',
    submissionType: 'monthly_highlight',
    briefMonth: 'November 2026',
    shortDescription: 'Publish a LinkedIn carousel reflecting on your ambassador journey.',
    fullDescription: [
      '# 🌟 SkillRock Ambassador Monthly Highlight',
      '### Share Your Journey, Growth & Impact',
      'Reflect on your campus leadership milestones this month.',
      '',
      '## 🎯 What Your Content Should Include',
      '**1. Your Ambassador Journey**',
      '- Key workshops or peer sessions hosted at your college.',
      '*Only mention authentic student feedback and real metrics.*',
      '',
      '## 📢 Publishing Requirements',
      '- Publish publicly on LinkedIn and link https://skillrock.onrender.com/ in your post.',
      '**Suggested hashtags:**',
      '#SkillRock #StudentAmbassador #Leadership #StudentCommunity',
      '',
      '## 📤 Submission Requirements',
      '- **LinkedIn Post URL (Required):** Direct link to your live post.',
      '- **Google Drive Carousel PDF (Optional):** Backup PDF slides.',
      '',
      '## 🔍 Review & Approval',
      '- Evaluated on storytelling clarity, visual polish, and engagement.',
    ].join('\n'),
    instructions: [],
    points: 150,
    deadline: '2026-12-20T23:59:59.000Z',
    isMandatory: true,
    allowedSubmissionTypes: ['url', 'document'],
    submissionRequirements: [],
    status: 'active',
    userStatus: 'Not Started',
    submission: null,
  },
  {
    _id: 'task-105',
    taskNumber: 5,
    title: 'Student Interview & Product Demonstration',
    category: 'Product Understanding',
    submissionType: 'campus_growth',
    briefMonth: 'DECEMBER 2026',
    shortDescription: 'Demonstrate Learn & Build, Free Test Series, and Skill Exchange via YouTube.',
    fullDescription: '### Objective\nDemonstrate all 3 features via Unlisted YouTube videos (20 pts per student, max 20 = 400 pts).',
    instructions: ['Upload unlisted YouTube video', 'Publish LinkedIn Interview post'],
    points: 400,
    deadline: '2026-12-31T23:59:59.000Z',
    isMandatory: true,
    allowedSubmissionTypes: ['video_url', 'url'],
    submissionRequirements: ['LinkedIn Interview Post URL', 'YouTube video URLs'],
    status: 'active',
    userStatus: 'Not Started',
    submission: null,
  },
];

export const mockRewards = [
  {
    _id: 'rew-1',
    monthLabel: 'November 2026',
    tierCategory: 'Tier 1: Bronze',
    pointsRequired: 500,
    physicalRewards: 'SkillRock Swag Pack (Stickers, Pen, Bottle)',
    digitalRewards: 'Certificate of Recognition',
    badgeColor: 'bg-amber-600',
    orderIndex: 1,
    isActive: true,
  },
  {
    _id: 'rew-2',
    monthLabel: 'November 2026',
    tierCategory: 'Tier 2: Silver',
    pointsRequired: 1200,
    physicalRewards: 'SkillRock Hoodie + Tech Backpack',
    digitalRewards: 'LinkedIn Recommendation + Free Course Voucher',
    badgeColor: 'bg-slate-400',
    orderIndex: 2,
    isActive: true,
  },
  {
    _id: 'rew-3',
    monthLabel: 'November 2026',
    tierCategory: 'Tier 3: Gold',
    pointsRequired: 2500,
    physicalRewards: 'Noise Cancelling Wireless Headphones + Glass Trophy',
    digitalRewards: '1-on-1 Executive Mentorship + Priority Placement',
    badgeColor: 'bg-amber-400',
    orderIndex: 3,
    isActive: true,
  },
];

export const mockLeaderboard = [
  {
    _id: 'amb-top-1',
    name: 'David Miller',
    college: 'MIT',
    srid: 'SR1009',
    totalPoints: 3400,
    currentRank: 1,
    badgeTier: 'Diamond Ambassador',
  },
  {
    _id: 'amb-top-2',
    name: 'Emma Watson',
    college: 'Harvard University',
    srid: 'SR1004',
    totalPoints: 2980,
    currentRank: 2,
    badgeTier: 'Platinum Ambassador',
  },
  {
    _id: 'amb-1',
    name: 'Sarah Connor',
    college: 'Stanford University',
    srid: 'SR1001',
    totalPoints: 2450,
    currentRank: 3,
    badgeTier: 'Gold Ambassador',
  },
  {
    _id: 'amb-top-4',
    name: 'Liam Chen',
    college: 'UC Berkeley',
    srid: 'SR1012',
    totalPoints: 2100,
    currentRank: 4,
    badgeTier: 'Gold Ambassador',
  },
];

const mockTransactionsList = [
  {
    _id: 'pt-1',
    ambassadorId: 'amb-1',
    srid: 'SR1001',
    amount: 300,
    type: 'task_completion',
    reason: 'Reel Challenge Submission Approval',
    balanceAfter: 2450,
    createdAt: '2026-11-04T12:00:00.000Z',
  },
  {
    _id: 'pt-2',
    ambassadorId: 'amb-1',
    srid: 'SR1001',
    amount: 500,
    type: 'referral_sale',
    reason: 'Course Sale: Full Stack Web Dev',
    balanceAfter: 2150,
    createdAt: '2026-11-02T15:30:00.000Z',
  },
];

export const mockPointsHistory = {
  success: true,
  totalPoints: 2450,
  currentRank: 3,
  badgeTier: 'The Explorer',
  transactions: mockTransactionsList,
  pointsHistory: mockTransactionsList,
};

export const mockSales = {
  success: true,
  sales: [
    {
      _id: 'sale-1',
      orderId: 'ORD-9821',
      paymentId: 'PAY-112233',
      courseId: 'c-101',
      courseName: 'Full Stack Web Development Boot Camp',
      coursePrice: 4999,
      srid: 'SR1001',
      ambassadorName: 'Sarah Connor',
      paymentStatus: 'paid',
      commissionRate: 15,
      commissionAmount: 750,
      commissionStatus: 'approved',
      buyerName: 'John Doe',
      buyerEmail: 'john@example.com',
      saleTimestamp: '2026-11-02T15:30:00.000Z',
    },
    {
      _id: 'sale-2',
      orderId: 'ORD-9844',
      paymentId: 'PAY-112244',
      courseId: 'c-102',
      courseName: 'AI & Data Engineering Masterclass',
      coursePrice: 6999,
      srid: 'SR1001',
      ambassadorName: 'Sarah Connor',
      paymentStatus: 'paid',
      commissionRate: 15,
      commissionAmount: 1050,
      commissionStatus: 'eligible',
      buyerName: 'Alice Smith',
      buyerEmail: 'alice@example.com',
      saleTimestamp: '2026-11-04T18:15:00.000Z',
    },
  ],
  summary: {
    totalSales: 15,
    totalRevenue: 45000,
    totalCommission: 6750,
    paidCommission: 5000,
    pendingCommission: 1750,
  },
};

const createInitialMockSubmissions = () => [
  {
    _id: 'sub-approved-102',
    taskId: {
      _id: 'task-102',
      taskNumber: 2,
      title: 'Peer Course Trial Feedback',
      category: 'Product Trials',
      submissionType: 'custom',
      points: 200,
    },
    ambassadorId: {
      _id: 'amb-1',
      name: 'Sarah Connor',
      email: 'sarah@skillrock.com',
      srid: 'SR1001',
      college: 'Stanford University',
      totalPoints: 2450,
    },
    srid: 'SR1001',
    submissionData: {
      textResponse: '5 peer interviews completed with positive feedback on Python quizzes.',
      links: ['https://drive.google.com/file/d/peer-feedback/view'],
    },
    status: 'approved',
    awardedPoints: 200,
    priorTaskPointsAwarded: 200,
    adminFeedback: 'Great peer survey summary!',
    submittedAt: '2026-11-05T12:00:00.000Z',
    resubmissionCount: 0,
    verifiedSalesSummary: { totalPaidOrders: 0, totalRevenue: 0, totalCommission: 0 },
  },
  {
    _id: 'sub-submitted-103',
    taskId: {
      _id: 'task-103',
      taskNumber: 3,
      title: 'SkillRock Affiliate & Earn Challenge',
      category: 'Campus Leadership',
      submissionType: 'affiliate_sales',
      points: 250,
    },
    ambassadorId: {
      _id: 'amb-1',
      name: 'Sarah Connor',
      email: 'sarah@skillrock.com',
      srid: 'SR1001',
      college: 'Stanford University',
      totalPoints: 2450,
    },
    srid: 'SR1001',
    submissionData: {
      coursesPromotedCount: 3,
      salesGeneratedCount: 2,
      courseNames: 'Applied Python, Web Engineering',
      promotionalUrls: ['https://linkedin.com/posts/sarah-affiliate'],
    },
    status: 'submitted',
    awardedPoints: 0,
    priorTaskPointsAwarded: 0,
    submittedAt: '2026-11-06T10:30:00.000Z',
    resubmissionCount: 0,
    verifiedSalesSummary: { totalPaidOrders: 2, totalRevenue: 11998, totalCommission: 1800 },
  },
  {
    _id: 'sub-rejected-104',
    taskId: {
      _id: 'task-104',
      taskNumber: 4,
      title: 'SkillRock Ambassador Monthly Highlight',
      category: 'Monthly Highlights',
      submissionType: 'monthly_highlight',
      points: 150,
    },
    ambassadorId: {
      _id: 'amb-1',
      name: 'Sarah Connor',
      email: 'sarah@skillrock.com',
      srid: 'SR1001',
      college: 'Stanford University',
      totalPoints: 2450,
    },
    srid: 'SR1001',
    submissionData: {
      linkedinPostUrl: 'https://linkedin.com/posts/sarah-highlight',
    },
    status: 'rejected',
    awardedPoints: 0,
    priorTaskPointsAwarded: 150,
    adminFeedback: 'Please update post visibility to Public.',
    submittedAt: '2026-11-07T09:15:00.000Z',
    resubmissionCount: 1,
    verifiedSalesSummary: { totalPaidOrders: 0, totalRevenue: 0, totalCommission: 0 },
  },
  {
    _id: 'sub-interview-105',
    taskId: {
      _id: 'task-105',
      taskNumber: 5,
      title: 'Student Interview & Product Demonstration',
      category: 'Product Understanding',
      submissionType: 'campus_growth',
      points: 400,
    },
    ambassadorId: {
      _id: 'amb-1',
      name: 'Sarah Connor',
      email: 'sarah@skillrock.com',
      srid: 'SR1001',
      college: 'Stanford University',
      totalPoints: 2450,
    },
    srid: 'SR1001',
    submissionData: {
      linkedinInterviewPostUrl: 'https://www.linkedin.com/posts/sarah_interview-demo',
      studentEntries: [
        {
          entryId: 'mock-stu-1',
          studentName: 'Ananya Gupta',
          studentIdentifier: 'ananya@stanford.edu',
          youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          verificationStatus: 'pending',
          rejectionReason: '',
        },
        {
          entryId: 'mock-stu-2',
          studentName: 'Kabir Mehta',
          studentIdentifier: 'SR-USER-881',
          youtubeUrl: 'https://youtu.be/oHg5SJYRHA0',
          verificationStatus: 'pending',
          rejectionReason: '',
        },
      ],
    },
    status: 'submitted',
    awardedPoints: 0,
    priorTaskPointsAwarded: 0,
    submittedAt: '2026-12-02T09:00:00.000Z',
    resubmissionCount: 0,
    verifiedSalesSummary: { totalPaidOrders: 0, totalRevenue: 0, totalCommission: 0 },
  },
];

let mockSubmissionsState = createInitialMockSubmissions();

export function resetMockState() {
  mockSubmissionsState = createInitialMockSubmissions();
  mockAmbassadorUser.totalPoints = 2450;
  mockDashboardData.ambassador.totalPoints = 2450;
  mockPointsHistory.totalPoints = 2450;
}

export function handleMockApiRequest(url, method = 'GET', postData = null, headers = {}) {
  const parsedUrl = new URL(url);
  const pathname = parsedUrl.pathname;
  const upperMethod = String(method || 'GET').toUpperCase();
  const authHeader = String(headers?.Authorization || headers?.authorization || '');
  const isAdminToken = authHeader.includes('mock-admin-token');

  if (pathname.includes('/auth/me')) {
    return { success: true, user: isAdminToken ? mockAdminUser : mockAmbassadorUser };
  }
  if (pathname.includes('/ambassador/dashboard')) {
    return { success: true, dashboard: mockDashboardData };
  }
  if (pathname.includes('/admin/submissions')) {
    const deleteMatch = pathname.match(/\/admin\/submissions\/([^/]+)$/);
    if (upperMethod === 'DELETE' && deleteMatch) {
      const targetId = deleteMatch[1];
      const existing = mockSubmissionsState.find((s) => s._id === targetId);
      if (!existing) {
        return { success: false, message: 'Submission not found.' };
      }
      mockSubmissionsState = mockSubmissionsState.filter((s) => s._id !== targetId);
      return {
        success: true,
        message: 'Submission deleted successfully. Ambassador points preserved.',
        data: {
          deletedSubmissionId: targetId,
          preservedAmbassadorPoints: mockAmbassadorUser.totalPoints,
        },
      };
    }

    const studentEntryMatch = pathname.match(/\/admin\/submissions\/([^/]+)\/student-entries\/([^/]+)$/);
    if (upperMethod === 'PATCH' && studentEntryMatch) {
      const [, targetSubId, targetEntryId] = studentEntryMatch;
      let body = {};
      try {
        body = postData ? JSON.parse(postData) : {};
      } catch {}
      let updatedSub = null;
      mockSubmissionsState = mockSubmissionsState.map((s) => {
        if (s._id !== targetSubId) return s;
        const entries = Array.isArray(s.submissionData?.studentEntries)
          ? s.submissionData.studentEntries.map((entry) =>
              entry.entryId === targetEntryId
                ? {
                    ...entry,
                    verificationStatus: body.status || 'pending',
                    rejectionReason: body.status === 'rejected' ? body.reason || '' : '',
                  }
                : entry
            )
          : [];
        updatedSub = { ...s, submissionData: { ...s.submissionData, studentEntries: entries } };
        return updatedSub;
      });
      const approvedCount = (updatedSub?.submissionData?.studentEntries || []).filter(
        (e) => e.verificationStatus === 'approved'
      ).length;
      return {
        success: true,
        message: `Student entry marked as ${body.status}.`,
        submission: updatedSub,
        studentSummary: {
          approvedCount,
          rejectedCount: 0,
          pendingCount: 0,
          suggestedPoints: Math.min(approvedCount, 20) * 20,
        },
      };
    }

    const reviewMatch = pathname.match(/\/admin\/submissions\/([^/]+)\/review$/);
    if (upperMethod === 'POST' && reviewMatch) {
      const targetId = reviewMatch[1];
      let body = {};
      try {
        body = postData ? JSON.parse(postData) : {};
      } catch {}
      mockSubmissionsState = mockSubmissionsState.map((s) => {
        if (s._id !== targetId) return s;
        if (body.action === 'approve') {
          const pts = body.customPoints !== undefined ? Number(body.customPoints) : s.taskId?.points || 150;
          return { ...s, status: 'approved', awardedPoints: pts, adminFeedback: body.feedback || '' };
        }
        return { ...s, status: 'rejected', awardedPoints: 0, adminFeedback: body.feedback || '' };
      });
      return { success: true, message: 'Submission review processed.' };
    }

    const statusParam = parsedUrl.searchParams.get('status');
    const filtered =
      statusParam && statusParam !== 'all'
        ? mockSubmissionsState.filter((s) => s.status === statusParam)
        : mockSubmissionsState;
    return { success: true, submissions: filtered };
  }
  if (pathname.includes('/admin/tasks')) {
    return { success: true, tasks: mockTasks };
  }
  if (pathname.includes('/admin/dashboard')) {
    return {
      success: true,
      stats: {
        totalAmbassadors: 42,
        activeAmbassadors: 38,
        totalPointsAwarded: 84000,
        totalRevenue: 350000,
        ambassadors: { total: 42, active: 38, pendingApplicants: 5 },
        tasks: { total: mockTasks.length, active: mockTasks.length },
        submissions: {
          total: mockSubmissionsState.length,
          pending: mockSubmissionsState.filter((s) => s.status === 'submitted').length,
          approved: mockSubmissionsState.filter((s) => s.status === 'approved').length,
        },
        sales: { totalCount: 15, totalRevenue: 350000, commissionPayable: 12000 },
        topAmbassadors: mockLeaderboard.slice(0, 3),
      },
    };
  }
  if (pathname.includes('/tasks')) {
    // Sync task userStatus/submission dynamically if mock submission was deleted
    const syncedTasks = mockTasks.map((t) => {
      if (t._id === 'task-102') {
        const sub = mockSubmissionsState.find((s) => s.taskId?._id === 'task-102');
        if (!sub) {
          return { ...t, userStatus: 'Not Started', submission: null };
        }
      }
      return t;
    });
    return { success: true, tasks: syncedTasks };
  }
  if (pathname.includes('/rewards')) {
    return { success: true, tiers: mockRewards, rewards: mockRewards };
  }
  if (pathname.includes('/leaderboard')) {
    return {
      success: true,
      topThree: mockLeaderboard.slice(0, 3),
      rankings: mockLeaderboard.slice(3),
      leaderboard: mockLeaderboard,
    };
  }
  if (pathname.includes('/ambassador/points')) {
    return mockPointsHistory;
  }
  if (pathname.includes('/ambassador/sales')) {
    return mockSales;
  }
  if (pathname.includes('/ambassador/profile')) {
    return { success: true, user: mockAmbassadorUser };
  }

  // Fallback for any other API route
  return { success: true };
}
