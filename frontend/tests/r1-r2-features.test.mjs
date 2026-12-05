// frontend/tests/r1-r2-features.test.mjs
// Browser UI & Functional E2E tests for:
// - R1: Admin Submission Delete (confirmation modal, cancel/confirm, points preservation, prior-points warning)
// - R2: Systematic & Interactive Task Information Panel (Markdown + fallback, colors/icons, accordions, checklist persistence)
// - R3: Portal Alignment (Dashboard, Tasks, TaskManagement preview, zero overflow at 360px & 1024px)

import { launchCdpBrowser } from './cdp-client.mjs';
import { ensureServer } from './server-manager.mjs';
import { mockAdminUser, mockAmbassadorUser, resetMockState } from './mock-api.mjs';

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

class FeatureTestRunner {
  constructor() {
    this.results = [];
    this.currentGroup = '';
  }

  setGroup(groupName) {
    this.currentGroup = groupName;
    console.log(`\n============================================================`);
    console.log(`  ${groupName.toUpperCase()}`);
    console.log(`============================================================`);
  }

  async runTest(name, fn) {
    const startTime = Date.now();
    try {
      await fn();
      const durationMs = Date.now() - startTime;
      console.log(`  [PASS] ${name} (${durationMs}ms)`);
      this.results.push({ group: this.currentGroup, name, passed: true, durationMs });
    } catch (err) {
      const durationMs = Date.now() - startTime;
      console.error(`  [FAIL] ${name} (${durationMs}ms)`);
      console.error(`         Reason: ${err.message}`);
      this.results.push({
        group: this.currentGroup,
        name,
        passed: false,
        durationMs,
        error: err.message,
      });
    }
  }

  summary() {
    const total = this.results.length;
    const passed = this.results.filter((r) => r.passed).length;
    const failed = total - passed;

    console.log(`\n============================================================`);
    console.log(`  R1 & R2 FEATURE TEST SUMMARY`);
    console.log(`============================================================`);
    console.log(`  Total Tests : ${total}`);
    console.log(`  Passed      : ${passed}`);
    console.log(`  Failed      : ${failed}`);
    console.log(`  Pass Rate   : ${total > 0 ? ((passed / total) * 100).toFixed(1) : 0}%`);
    console.log(`============================================================\n`);

    return { total, passed, failed, results: this.results };
  }
}

export async function runR1R2FeatureTests(options = {}) {
  resetMockState();
  const runner = new FeatureTestRunner();
  let serverInfo = null;
  let browser = null;

  try {
    serverInfo = await ensureServer({ port: options.serverPort || 5174 });
    const baseUrl = serverInfo.baseUrl;

    browser = await launchCdpBrowser({ port: options.cdpPort || 9348 });
    const page = await browser.newPage();

    // =========================================================================
    // GROUP 1: R1 — Admin Submission Delete & Points Preservation
    // =========================================================================
    runner.setGroup('Group 1: R1 Admin Submission Delete & Points Preservation');

    await page.setViewport({ width: 1024, height: 800, mobile: false });
    await page.navigate(`${baseUrl}/admin/login`);
    await page.seedAuth(mockAdminUser, 'mock-admin-token-xyz');
    await page.navigate(`${baseUrl}/admin/submissions`);
    await page.waitForSelector('[data-testid="delete-submission-sub-approved-102"]', { timeout: 6000 });
    await sleep(200);

    await runner.runTest('1.1 Every submission card displays a Delete button, saved points, and prior-points warning', async () => {
      const info = await page.evaluate(`
        (() => {
          const delApproved = document.querySelector('[data-testid="delete-submission-sub-approved-102"]');
          const delSubmitted = document.querySelector('[data-testid="delete-submission-sub-submitted-103"]');
          const delRejected = document.querySelector('[data-testid="delete-submission-sub-rejected-104"]');
          const savedPts = document.querySelector('[data-testid="ambassador-saved-points-sub-approved-102"]')?.textContent || '';
          const priorWarn = document.querySelector('[data-testid="prior-points-warning-sub-rejected-104"]')?.textContent || '';
          return {
            hasAllDeleteBtns: Boolean(delApproved && delSubmitted && delRejected),
            savedPts,
            priorWarn,
          };
        })()
      `);
      if (!info.hasAllDeleteBtns) {
        throw new Error('Expected Delete buttons on all 3 submission cards (approved, submitted, rejected)');
      }
      if (!info.savedPts.includes('2,450')) {
        throw new Error(`Expected saved points badge to include 2,450, got: "${info.savedPts}"`);
      }
      if (!info.priorWarn.toLowerCase().includes('prior points already awarded')) {
        throw new Error(`Expected prior-points warning on sub-rejected-104, got: "${info.priorWarn}"`);
      }
    });

    await runner.runTest('1.2 Clicking Approve on a submission with priorTaskPointsAwarded defaults points input to 0 and displays APPROVED (+0 pts)', async () => {
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const rejectedCard = cards.find(c => c.querySelector('[data-testid="delete-submission-sub-rejected-104"]'));
          const approveBtn = Array.from(rejectedCard.querySelectorAll('button')).find(b => b.textContent.includes('Approve'));
          approveBtn.click();
        })()
      `);
      await sleep(150);

      const modalState = await page.evaluate(`
        (() => {
          const numInput = document.querySelector('input[type="number"]');
          const bodyText = document.body.textContent || '';
          const val = numInput ? numInput.value : null;
          const submitBtn = document.querySelector('form button[type="submit"]');
          if (submitBtn) submitBtn.click();
          return { val, hasHelperNote: bodyText.includes('Defaulted to 0 pts') };
        })()
      `);
      await sleep(250);

      if (modalState.val !== '0') {
        throw new Error(`Expected default points input to be '0', got '${modalState.val}'`);
      }
      if (!modalState.hasHelperNote) {
        throw new Error('Expected helper note explaining 0 pts default when prior points were awarded');
      }

      const updatedBadge = await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const card104 = cards.find(c => c.querySelector('[data-testid="delete-submission-sub-rejected-104"]'));
          return card104 ? card104.textContent : '';
        })()
      `);
      if (!updatedBadge.includes('APPROVED (+0 pts)') || updatedBadge.includes('APPROVED (+150 pts)')) {
        throw new Error(`Expected APPROVED (+0 pts) badge after 0-point re-approval, got: "${updatedBadge.slice(0, 200)}"`);
      }
    });

    await runner.runTest('1.3 Clicking Delete opens confirmation modal; Cancel preserves submission', async () => {
      await page.click('[data-testid="delete-submission-sub-approved-102"]');
      await page.waitForSelector('[data-testid="delete-submission-modal"]', { timeout: 3000 });

      const modalText = await page.evaluate(
        `document.querySelector('[data-testid="delete-submission-modal"]').textContent`
      );
      if (!modalText.includes('Sarah Connor') || !modalText.includes('SR1001')) {
        throw new Error('Delete confirmation modal missing ambassador name or SRID');
      }
      if (!modalText.toLowerCase().includes('points') || !modalText.toLowerCase().includes('unchanged')) {
        throw new Error('Delete confirmation modal missing explicit points-preservation notice');
      }

      await page.click('[data-testid="cancel-delete-submission"]');
      await sleep(150);

      const stillPresent = await page.evaluate(`
        ({
          modalOpen: Boolean(document.querySelector('[data-testid="delete-submission-modal"]')),
          cardPresent: Boolean(document.querySelector('[data-testid="delete-submission-sub-approved-102"]')),
        })
      `);
      if (stillPresent.modalOpen) {
        throw new Error('Delete modal did not close on Cancel');
      }
      if (!stillPresent.cardPresent) {
        throw new Error('Submission card was removed even though Cancel was clicked');
      }
    });

    await runner.runTest('1.4 Confirm Delete removes approved submission and preserves ambassador points in Admin & Ambassador UI', async () => {
      await page.click('[data-testid="delete-submission-sub-approved-102"]');
      await page.waitForSelector('[data-testid="delete-submission-modal"]', { timeout: 3000 });
      await page.click('[data-testid="confirm-delete-submission"]');
      await sleep(300);

      const adminAfter = await page.evaluate(`
        (() => ({
          deletedCardExists: Boolean(document.querySelector('[data-testid="delete-submission-sub-approved-102"]')),
          remainingSavedPts: document.querySelector('[data-testid="ambassador-saved-points-sub-submitted-103"]')?.textContent || '',
          bannerText: document.querySelector('[data-testid="submissions-action-banner"]')?.textContent || '',
        }))()
      `);
      if (adminAfter.deletedCardExists) {
        throw new Error('Deleted approved submission card is still present in SubmissionsReview');
      }
      if (!adminAfter.bannerText.toLowerCase().includes('preserved')) {
        throw new Error(`Expected points-preserved success banner, got: "${adminAfter.bannerText}"`);
      }
      if (!adminAfter.remainingSavedPts.includes('2,450')) {
        throw new Error(`Expected remaining card saved points to remain 2,450, got: "${adminAfter.remainingSavedPts}"`);
      }

      // Check zero horizontal overflow at 360px on Admin SubmissionsReview
      await page.setViewport({ width: 360, height: 740, mobile: true });
      await sleep(150);
      const adminOverflow = await page.checkNoHorizontalOverflow();
      if (!adminOverflow.pass) {
        throw new Error(`Admin SubmissionsReview overflows at 360px: ${adminOverflow.scrollWidth} > ${adminOverflow.innerWidth}`);
      }

      // Switch to Ambassador Dashboard and My Points and confirm 2,450 pts preserved
      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await page.navigate(`${baseUrl}/login`);
      await page.seedAuth(mockAmbassadorUser, 'mock-e2e-token-xyz');
      await page.navigate(`${baseUrl}/dashboard`);
      await page.waitForSelector('header', { timeout: 5000 });
      await sleep(250);

      const dashPtsText = await page.evaluate(`document.body.textContent`);
      if (!dashPtsText.includes('2,450')) {
        throw new Error('Ambassador Dashboard does not show preserved 2,450 points after approved submission deletion');
      }

      await page.navigate(`${baseUrl}/my-points`);
      await page.waitForSelector('header', { timeout: 5000 });
      await sleep(250);
      const myPointsText = await page.evaluate(`document.body.textContent`);
      if (!myPointsText.includes('2,450')) {
        throw new Error('Ambassador My Points page does not show preserved 2,450 points');
      }
    });

    // =========================================================================
    // GROUP 2: R2 & R3 — Structured & Interactive Task Information Display
    // =========================================================================
    runner.setGroup('Group 2: R2 & R3 Structured Interactive Task Information Display');

    await runner.runTest('2.1 Rich Markdown task renders structured colored sections with zero raw ### or ** markers (/dashboard)', async () => {
      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await page.navigate(`${baseUrl}/login`);
      await page.seedAuth(mockAmbassadorUser, 'mock-e2e-token-xyz');
      await page.navigate(`${baseUrl}/dashboard`);
      await page.waitForSelector('h4', { timeout: 5000 });
      await sleep(200);

      // Open Task #4 Monthly Highlight (rich Markdown with #, ##, **, *, URLs, hashtags)
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const targetCard = cards.find(c => c.textContent.includes('SkillRock Ambassador Monthly Highlight'));
          const btn = targetCard.querySelector('button');
          btn.click();
        })()
      `);
      await page.waitForSelector('[data-testid="task-information-panel"]', { timeout: 3000 });
      await sleep(150);

      const panelCheck = await page.evaluate(`
        (() => {
          const panel = document.querySelector('[data-testid="task-information-panel"]');
          const text = panel.textContent || '';
          const sections = Array.from(panel.querySelectorAll('[data-section-kind]'));
          const kinds = sections.map(s => s.getAttribute('data-section-kind'));
          const modalText = panel.closest('.max-w-3xl')?.textContent || '';
          return {
            text,
            hasRawHashes: /###|##/.test(text),
            hasRawBold: /\\*\\*/.test(text),
            sectionCount: sections.length,
            kinds,
            hasDeadlinePill: modalText.includes('Due '),
            hasMandatoryPill: modalText.includes('Mandatory'),
            hasChecklistCounter: Boolean(panel.querySelector('[data-testid="checklist-counter"]')),
          };
        })()
      `);

      if (panelCheck.hasRawHashes || panelCheck.hasRawBold) {
        throw new Error(`Raw Markdown syntax leaked into TaskInformationPanel: ${panelCheck.text.slice(0, 200)}`);
      }
      if (panelCheck.sectionCount < 3) {
        throw new Error(`Expected >= 3 structured sections for Task #4, got ${panelCheck.sectionCount}`);
      }
      if (!panelCheck.kinds.includes('requirements') || !panelCheck.kinds.includes('guidelines')) {
        throw new Error(`Expected semantic kinds (requirements, guidelines), got ${JSON.stringify(panelCheck.kinds)}`);
      }
      if (!panelCheck.hasDeadlinePill || !panelCheck.hasMandatoryPill) {
        throw new Error('Modal header missing Mandatory or Due deadline metadata pills');
      }
      if (!panelCheck.hasChecklistCounter) {
        throw new Error('Expected live checklist counter on Task #4 with publishing/submission requirements');
      }
    });

    await runner.runTest('2.2 Expand All / Collapse All and individual accordion toggles update aria-expanded cleanly', async () => {
      // Currently Task #4 modal is open. Expand All -> all sections expanded
      await page.click('[data-testid="toggle-all-sections"]');
      await sleep(150);

      const allExpandedState = await page.evaluate(`
        (() => {
          const toggles = Array.from(document.querySelectorAll('[data-testid^="section-toggle-"]'));
          return {
            count: toggles.length,
            allOpen: toggles.every(t => t.getAttribute('aria-expanded') === 'true'),
            hasUrlLink: Boolean(document.querySelector('[data-testid="task-information-panel"] a[href*="skillrock.onrender.com"]')),
            hasNestedButtonAnchor: Boolean(document.querySelector('[data-testid="task-information-panel"] button a')),
            hasHashtagChip: (document.querySelector('[data-testid="task-information-panel"]').textContent || '').includes('#SkillRock'),
          };
        })()
      `);
      if (!allExpandedState.allOpen) {
        throw new Error('Expand All button did not expand all sections');
      }
      if (!allExpandedState.hasUrlLink || !allExpandedState.hasHashtagChip) {
        throw new Error('Expanded sections missing clickable URL link or #SkillRock hashtag chip');
      }
      if (allExpandedState.hasNestedButtonAnchor) {
        throw new Error('Invalid HTML detected: <a> link nested inside <button>');
      }

      // Collapse All -> all sections collapsed
      await page.click('[data-testid="toggle-all-sections"]');
      await sleep(150);
      const allCollapsed = await page.evaluate(`
        Array.from(document.querySelectorAll('[data-testid^="section-toggle-"]')).every(t => t.getAttribute('aria-expanded') === 'false')
      `);
      if (!allCollapsed) {
        throw new Error('Collapse All button did not collapse all sections');
      }

      // Expand All again, then toggle one individual section closed
      await page.click('[data-testid="toggle-all-sections"]');
      await sleep(150);
      const firstToggleTestId = await page.evaluate(
        `document.querySelector('[data-testid^="section-toggle-"]').getAttribute('data-testid')`
      );
      await page.click(`[data-testid="${firstToggleTestId}"]`);
      await sleep(100);
      const firstAria = await page.evaluate(
        `document.querySelector('[data-testid="${firstToggleTestId}"]').getAttribute('aria-expanded')`
      );
      if (firstAria !== 'false') {
        throw new Error(`Expected individual section toggle to set aria-expanded="false", got "${firstAria}"`);
      }
    });

    await runner.runTest('2.3 Interactive requirement checklist toggles and persists across modal close/reopen', async () => {
      // Ensure checklist item is visible and click it
      const firstItemId = await page.evaluate(
        `document.querySelector('[data-testid^="checklist-item-"]').getAttribute('data-testid')`
      );
      const beforeCounter = await page.evaluate(
        `document.querySelector('[data-testid="checklist-counter"]').textContent`
      );
      await page.click(`[data-testid="${firstItemId}"]`);
      await sleep(100);

      const afterCheck = await page.evaluate(`
        ({
          checked: document.querySelector('[data-testid="${firstItemId}"]').getAttribute('aria-checked'),
          counter: document.querySelector('[data-testid="checklist-counter"]').textContent,
        })
      `);
      if (afterCheck.checked !== 'true' || afterCheck.counter === beforeCounter) {
        throw new Error(`Checklist item did not update state/counter: ${JSON.stringify(afterCheck)}`);
      }

      // Close modal and reopen Task #4 on /tasks route
      await page.click('button[title="Close modal"]');
      await sleep(150);
      await page.navigate(`${baseUrl}/tasks`);
      await page.waitForSelector('h4', { timeout: 5000 });
      await sleep(200);

      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const targetCard = cards.find(c => c.textContent.includes('SkillRock Ambassador Monthly Highlight'));
          targetCard.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('[data-testid="task-information-panel"]', { timeout: 3000 });
      await sleep(150);

      // Expand all so checklist item is visible and verify persisted aria-checked="true"
      await page.click('[data-testid="toggle-all-sections"]');
      await sleep(150);

      const persisted = await page.evaluate(`
        ({
          checked: document.querySelector('[data-testid="${firstItemId}"]')?.getAttribute('aria-checked'),
          counter: document.querySelector('[data-testid="checklist-counter"]')?.textContent,
        })
      `);
      if (persisted.checked !== 'true' || !persisted.counter.startsWith('1/')) {
        throw new Error(`Checklist state did not persist across modal close/reopen: ${JSON.stringify(persisted)}`);
      }
    });

    await runner.runTest('2.4 Task modal has zero horizontal overflow at 360px and 1024px', async () => {
      // Currently Task #4 modal is open on /tasks with all sections expanded
      await page.setViewport({ width: 360, height: 740, mobile: true });
      await sleep(200);
      const mobileOverflow = await page.checkNoHorizontalOverflow();
      if (!mobileOverflow.pass) {
        throw new Error(`TaskSubmissionModal overflows at 360px: ${mobileOverflow.scrollWidth} > ${mobileOverflow.innerWidth}`);
      }

      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await sleep(150);
      const desktopOverflow = await page.checkNoHorizontalOverflow();
      if (!desktopOverflow.pass) {
        throw new Error(`TaskSubmissionModal overflows at 1024px: ${desktopOverflow.scrollWidth} > ${desktopOverflow.innerWidth}`);
      }

      await page.click('button[title="Close modal"]');
      await sleep(150);
    });

    await runner.runTest('2.5 Plain fallback task (#1) renders Overview, Instructions, Requirements and preserves submission form', async () => {
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const targetCard = cards.find(c => c.textContent.includes('Instagram Campus Reel Challenge'));
          targetCard.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('[data-testid="task-information-panel"]', { timeout: 3000 });
      await sleep(150);

      const fallbackCheck = await page.evaluate(`
        (() => {
          const panel = document.querySelector('[data-testid="task-information-panel"]');
          const text = panel.textContent || '';
          const modal = panel.closest('.max-w-3xl');
          const hasIgInput = Boolean(modal.querySelector('input[placeholder*="instagram.com"]'));
          const hasLiInput = Boolean(modal.querySelector('input[placeholder*="linkedin.com"]'));
          const hasSubmitBtn = Array.from(modal.querySelectorAll('button[type="submit"]')).some(b => b.textContent.includes('Submit for Review'));
          return { text, hasIgInput, hasLiInput, hasSubmitBtn };
        })()
      `);
      if (
        !fallbackCheck.text.includes('Overview') ||
        !fallbackCheck.text.includes('Instructions & Steps') ||
        !fallbackCheck.text.includes('Submission Requirements')
      ) {
        throw new Error(`Plain fallback sections missing: ${fallbackCheck.text}`);
      }
      if (!fallbackCheck.hasIgInput || !fallbackCheck.hasLiInput || !fallbackCheck.hasSubmitBtn) {
        throw new Error('Reel Challenge submission form inputs or submit button regressed');
      }

      await page.click('button[title="Close modal"]');
      await sleep(150);
    });

    await runner.runTest('2.6 Admin TaskManagement Preview Task Info toggle renders structured preview cleanly', async () => {
      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await page.navigate(`${baseUrl}/admin/login`);
      await page.seedAuth(mockAdminUser, 'mock-admin-token-xyz');
      await page.navigate(`${baseUrl}/admin/tasks`);
      await page.waitForSelector('h2', { timeout: 5000 });
      await sleep(250);

      // Click Edit on Task #3 (rich Markdown)
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const task3Card = cards.find(c => c.textContent.includes('SkillRock Affiliate & Earn Challenge'));
          const editBtn = Array.from(task3Card.querySelectorAll('button')).find(b => b.textContent.includes('Edit'));
          editBtn.click();
        })()
      `);
      await page.waitForSelector('[data-testid="toggle-task-info-preview"]', { timeout: 3000 });
      await page.click('[data-testid="toggle-task-info-preview"]');
      await page.waitForSelector('[data-testid="task-info-preview-container"]', { timeout: 3000 });
      await sleep(150);

      const previewState = await page.evaluate(`
        (() => {
          const container = document.querySelector('[data-testid="task-info-preview-container"]');
          const text = container.textContent || '';
          return {
            hasPanel: Boolean(container.querySelector('[data-testid="task-information-panel"]')),
            hasMission: text.includes('Your Mission'),
            hasRawHashes: /###|##/.test(text),
            hasRawBold: /\\*\\*/.test(text),
          };
        })()
      `);
      if (!previewState.hasPanel || !previewState.hasMission || previewState.hasRawHashes || previewState.hasRawBold) {
        throw new Error(`Admin TaskManagement preview failed validation: ${JSON.stringify(previewState)}`);
      }
    });

    // =========================================================================
    // GROUP 3: December 2026 Task Forms & Task 4 Per-Student Verification
    // =========================================================================
    runner.setGroup('Group 3: December 2026 Task Forms & Per-Student Admin Verification');

    await runner.runTest('3.1 Task 1 (Course Sales), Task 3 (2 LinkedIn Posts), Task 4 (Multi-YouTube + Add Another Video) render cleanly', async () => {
      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await page.navigate(`${baseUrl}/login`);
      await page.seedAuth(mockAmbassadorUser, 'mock-e2e-token-xyz');
      await page.navigate(`${baseUrl}/tasks`);
      await page.waitForSelector('h4', { timeout: 5000 });
      await sleep(200);

      // Task 1: affiliate_sales shows Successful Sales & Order/Reference ID
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const c = cards.find(el => el.textContent.includes('SkillRock Affiliate & Earn Challenge'));
          c.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('input[placeholder*="ORD-"]', { timeout: 3000 });
      await page.click('button[title="Close modal"]');
      await sleep(150);

      // Task 2: reel_challenge shows separate Reel 1 and Reel 2 (Self-Intro) URL fields
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const c = cards.find(el => el.textContent.includes('Instagram Campus Reel Challenge'));
          c.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('input[placeholder*="Cyyyyyy"]', { timeout: 3000 });
      const hasReel2Li = await page.evaluate(`Boolean(document.querySelector('input[placeholder*="self-intro-reel"]'))`);
      if (!hasReel2Li) {
        throw new Error('Reel 2 Self-Introduction LinkedIn URL input missing on reel_challenge form');
      }
      await page.click('button[title="Close modal"]');
      await sleep(150);

      // Task 3: monthly_highlight shows two distinct LinkedIn inputs
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const c = cards.find(el => el.textContent.includes('SkillRock Ambassador Monthly Highlight'));
          c.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('input[placeholder*="welcome-kit"]', { timeout: 3000 });
      const hasPost2 = await page.evaluate(`Boolean(document.querySelector('input[placeholder*="ambassador-journey"]'))`);
      if (!hasPost2) {
        throw new Error('LinkedIn Post 2 input missing on monthly_highlight form');
      }
      await page.click('button[title="Close modal"]');
      await sleep(150);

      // Task 4: campus_growth shows LinkedIn Interview URL, YouTube URL, and Add Another Video button
      await page.evaluate(`
        (() => {
          const cards = Array.from(document.querySelectorAll('div.rounded-3xl'));
          const c = cards.find(el => el.textContent.includes('Student Interview & Product Demonstration'));
          c.querySelector('button').click();
        })()
      `);
      await page.waitForSelector('[data-testid="add-another-video-btn"]', { timeout: 3000 });
      await page.click('[data-testid="add-another-video-btn"]');
      await sleep(150);

      const t4Check = await page.evaluate(`
        (() => ({
          rowCount: document.querySelectorAll('[data-testid^="student-entry-row-"]').length,
          hasLinkedInInterview: Boolean(document.querySelector('input[placeholder*="interview-activity"]')),
          hasYouTubeInput: Boolean(document.querySelector('input[placeholder*="youtube.com"]')),
        }))()
      `);
      if (t4Check.rowCount !== 2 || !t4Check.hasLinkedInInterview || !t4Check.hasYouTubeInput) {
        throw new Error(`Task 4 form validation failed: ${JSON.stringify(t4Check)}`);
      }
      await page.click('button[title="Close modal"]');
      await sleep(150);
    });

    await runner.runTest('3.2 Admin SubmissionsReview verifies Task 4 student entries individually and calculates 20 pts/student', async () => {
      await page.setViewport({ width: 1024, height: 800, mobile: false });
      await page.navigate(`${baseUrl}/admin/login`);
      await page.seedAuth(mockAdminUser, 'mock-admin-token-xyz');
      await page.navigate(`${baseUrl}/admin/submissions`);
      await page.waitForSelector('[data-testid="approve-student-entry-mock-stu-1"]', { timeout: 5000 });
      await sleep(150);

      // Approve student 1 (+20 pts)
      await page.click('[data-testid="approve-student-entry-mock-stu-1"]');
      await sleep(250);

      const cardState = await page.evaluate(`
        (() => {
          const card = document.querySelector('[data-testid="delete-submission-sub-interview-105"]').closest('div.rounded-3xl');
          return card ? card.textContent : '';
        })()
      `);
      if (!cardState.includes('Approved: 1 (+20 pts)') || !cardState.includes('Approve (+20 pts)')) {
        throw new Error(`Expected Task 4 card to compute +20 pts after approving 1 student, got: ${cardState.slice(0, 300)}`);
      }
    });

    return runner.summary();
  } finally {
    if (browser) {
      await browser.close();
    }
    if (serverInfo?.spawned) {
      await serverInfo.teardown();
    }
  }
}

if (process.argv[1] && process.argv[1].endsWith('r1-r2-features.test.mjs')) {
  runR1R2FeatureTests()
    .then((summary) => {
      process.exit(summary.failed > 0 ? 1 : 0);
    })
    .catch((err) => {
      console.error('Fatal test execution error:', err);
      process.exit(1);
    });
}
