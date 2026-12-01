export type TaskSectionKind =
  | 'mission'
  | 'steps'
  | 'requirements'
  | 'rewards'
  | 'guidelines'
  | 'overview';

export interface InlineSpan {
  type: 'text' | 'bold' | 'italic' | 'url' | 'hashtag';
  value: string;
}

export interface UnorderedListItem {
  id: string;
  spans: InlineSpan[];
}

export interface OrderedListItem {
  id: string;
  stepNumber: number;
  spans: InlineSpan[];
}

export type TaskBlock =
  | { type: 'paragraph'; spans: InlineSpan[] }
  | { type: 'subheading'; spans: InlineSpan[] }
  | { type: 'callout'; spans: InlineSpan[] }
  | { type: 'unordered-list'; items: UnorderedListItem[] }
  | { type: 'ordered-list'; items: OrderedListItem[] };

export interface TaskSection {
  id: string;
  title: string;
  emoji?: string;
  kind: TaskSectionKind;
  defaultOpen: boolean;
  interactiveChecklist: boolean;
  blocks: TaskBlock[];
}

export interface ParsedTaskInfo {
  sections: TaskSection[];
  totalChecklistItems: number;
  hasStructuredMarkdown: boolean;
}

export interface TaskInfoInput {
  _id?: string;
  fullDescription?: string;
  instructions?: string[];
  submissionRequirements?: string[];
}

const HEADING_REGEX = /^(#{1,4})\s+(.+?)\s*#*$/;
const ORDERED_ITEM_REGEX = /^\s*(\d+)[.)]\s+(.+)$/;
const UNORDERED_ITEM_REGEX = /^\s*[-*•]\s+(.+)$/;
const STANDALONE_BOLD_REGEX = /^\*\*(.+?)\*\*\s*:?$/;
const STANDALONE_ITALIC_REGEX = /^\*([^*\n]+)\*$/;
const LEADING_FULL_DESC_REGEX = /^(?:#{1,4}\s*)?(?:\*\*)?full\s*description(?:\*\*)?\s*:?\s*$/i;

export function stripMarkdownText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^\s*[-*•]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*([^*\n]+)\*/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/\n+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function extractLeadingEmoji(rawTitle: string): { emoji?: string; title: string } {
  const cleaned = rawTitle
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*\*/g, '')
    .replace(/^#+\s*/, '')
    .trim();

  try {
    const match = cleaned.match(/^([\p{Extended_Pictographic}\uFE0F\u200D]+)\s+(.+)$/u);
    if (match) {
      return { emoji: match[1], title: match[2].trim() };
    }
  } catch {
    // Fallback if runtime lacks Unicode property escapes
  }
  return { title: cleaned };
}

export function classifySectionKind(title: string): TaskSectionKind {
  const t = title.toLowerCase();
  if (
    t.includes('reward') ||
    t.includes('point') ||
    t.includes('prize') ||
    t.includes('incentive') ||
    t.includes('commission')
  ) {
    return 'rewards';
  }
  if (
    t.includes('requirement') ||
    t.includes('submission') ||
    t.includes('submit') ||
    t.includes('posting') ||
    t.includes('publishing') ||
    t.includes('format') ||
    t.includes('deliverable') ||
    t.includes('checklist')
  ) {
    return 'requirements';
  }
  if (
    t.includes('guideline') ||
    t.includes('evaluation') ||
    t.includes('criteria') ||
    t.includes('review') ||
    t.includes('approval') ||
    t.includes('rule') ||
    t.includes('important') ||
    t.includes('note')
  ) {
    return 'guidelines';
  }
  if (
    t.includes('what you need') ||
    t.includes('what your post') ||
    t.includes('what your content') ||
    t.includes('step') ||
    t.includes('instruction') ||
    t.includes('how to') ||
    t.includes('include') ||
    t.includes('action')
  ) {
    return 'steps';
  }
  if (
    t.includes('mission') ||
    t.includes('goal') ||
    t.includes('journey') ||
    t.includes('share your') ||
    t.includes('about')
  ) {
    return 'mission';
  }
  return 'overview';
}

export function parseInlineSpans(raw: string): InlineSpan[] {
  if (!raw) return [];
  const cleaned = raw.replace(/^#{1,4}\s+/, '');
  const tokenRegex = /(https?:\/\/[^\s<>()]+|\*\*[^*]+\*\*|\*[^*\n]+\*|#[A-Za-z0-9_]+)/g;
  const spans: InlineSpan[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(cleaned)) !== null) {
    if (match.index > lastIndex) {
      const plain = cleaned.slice(lastIndex, match.index).replace(/\*\*/g, '');
      if (plain) spans.push({ type: 'text', value: plain });
    }

    const token = match[0];
    if (token.startsWith('http://') || token.startsWith('https://')) {
      const trailingMatch = token.match(/^(.+?)([.,;:!?)]+)$/);
      if (trailingMatch) {
        spans.push({ type: 'url', value: trailingMatch[1] });
        spans.push({ type: 'text', value: trailingMatch[2] });
      } else {
        spans.push({ type: 'url', value: token });
      }
    } else if (token.startsWith('**') && token.endsWith('**')) {
      const inner = token.slice(2, -2).trim();
      if (inner) spans.push({ type: 'bold', value: inner });
    } else if (token.startsWith('*') && token.endsWith('*')) {
      const inner = token.slice(1, -1).trim();
      if (inner) spans.push({ type: 'italic', value: inner });
    } else if (token.startsWith('#')) {
      spans.push({ type: 'hashtag', value: token });
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < cleaned.length) {
    const tail = cleaned.slice(lastIndex).replace(/\*\*/g, '');
    if (tail) spans.push({ type: 'text', value: tail });
  }

  return spans;
}

function slugifyId(input: string, index: number): string {
  const base = input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'section'}-${index}`;
}

function parseLinesIntoBlocks(lines: string[], sectionKey: string): TaskBlock[] {
  const blocks: TaskBlock[] = [];
  let i = 0;
  let listCounter = 0;

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) {
      i++;
      continue;
    }

    // Ordered list
    if (ORDERED_ITEM_REGEX.test(line)) {
      const items: OrderedListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(ORDERED_ITEM_REGEX);
        if (!m) break;
        items.push({
          id: `${sectionKey}-ol-${listCounter++}`,
          stepNumber: Number(m[1]),
          spans: parseInlineSpans(m[2].trim()),
        });
        i++;
      }
      if (items.length > 0) {
        blocks.push({ type: 'ordered-list', items });
      }
      continue;
    }

    // Unordered list
    if (UNORDERED_ITEM_REGEX.test(line)) {
      const items: UnorderedListItem[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(UNORDERED_ITEM_REGEX);
        if (!m) break;
        items.push({
          id: `${sectionKey}-ul-${listCounter++}`,
          spans: parseInlineSpans(m[1].trim()),
        });
        i++;
      }
      if (items.length > 0) {
        blocks.push({ type: 'unordered-list', items });
      }
      continue;
    }

    // Standalone bold line -> subheading or callout
    const boldMatch = line.match(STANDALONE_BOLD_REGEX);
    if (boldMatch) {
      const innerText = boldMatch[1].trim();
      const looksLikeSubheading =
        /^\d+[.)]\s+/.test(innerText) ||
        line.endsWith(':') ||
        innerText.endsWith(':');
      blocks.push({
        type: looksLikeSubheading ? 'subheading' : 'callout',
        spans: parseInlineSpans(line),
      });
      i++;
      continue;
    }

    // Standalone italic note -> callout
    const italicMatch = line.match(STANDALONE_ITALIC_REGEX);
    if (italicMatch) {
      blocks.push({
        type: 'callout',
        spans: parseInlineSpans(line),
      });
      i++;
      continue;
    }

    // Paragraph (group consecutive plain lines until blank or structural marker)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const curr = lines[i].trim();
      if (
        !curr ||
        ORDERED_ITEM_REGEX.test(curr) ||
        UNORDERED_ITEM_REGEX.test(curr) ||
        STANDALONE_BOLD_REGEX.test(curr) ||
        STANDALONE_ITALIC_REGEX.test(curr)
      ) {
        break;
      }
      paraLines.push(curr);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({
        type: 'paragraph',
        spans: parseInlineSpans(paraLines.join(' ')),
      });
    }
  }

  return blocks;
}

export function parseTaskInformation(task: TaskInfoInput): ParsedTaskInfo {
  const rawDesc = (task.fullDescription || '').replace(/\r\n/g, '\n').trim();
  const rawLines = rawDesc ? rawDesc.split('\n') : [];

  // Strip leading **Full Description** label if present
  while (rawLines.length > 0 && (!rawLines[0].trim() || LEADING_FULL_DESC_REGEX.test(rawLines[0].trim()))) {
    rawLines.shift();
  }

  const hasHashHeadings = rawLines.some((l) => HEADING_REGEX.test(l.trim()));
  const hasLists = rawLines.some(
    (l) => ORDERED_ITEM_REGEX.test(l.trim()) || UNORDERED_ITEM_REGEX.test(l.trim())
  );
  const hasStandaloneBold = rawLines.some((l) => STANDALONE_BOLD_REGEX.test(l.trim()));
  const hasStructuredMarkdown = hasHashHeadings || hasLists || (rawLines.length > 1 && hasStandaloneBold);

  const sections: TaskSection[] = [];

  if (hasStructuredMarkdown) {
    interface RawSection {
      title: string;
      emoji?: string;
      lines: string[];
    }

    const rawSections: RawSection[] = [];
    let current: RawSection | null = null;

    for (const line of rawLines) {
      const trimmed = line.trim();
      const headingMatch = trimmed.match(HEADING_REGEX);

      if (headingMatch) {
        if (current) rawSections.push(current);
        const extracted = extractLeadingEmoji(headingMatch[2]);
        current = {
          title: extracted.title || 'Task Details',
          emoji: extracted.emoji,
          lines: [],
        };
        continue;
      }

      // If there are NO # headings at all, split top-level sections on standalone bold headers
      if (!hasHashHeadings && STANDALONE_BOLD_REGEX.test(trimmed)) {
        const boldInner = trimmed.match(STANDALONE_BOLD_REGEX)?.[1] || trimmed;
        const looksLikeSectionHeader =
          boldInner.length <= 60 && !boldInner.endsWith('.');
        if (looksLikeSectionHeader) {
          if (current) rawSections.push(current);
          const extracted = extractLeadingEmoji(boldInner);
          current = {
            title: extracted.title || 'Task Details',
            emoji: extracted.emoji,
            lines: [],
          };
          continue;
        }
      }

      if (!current) {
        current = { title: 'Overview', lines: [] };
      }
      current.lines.push(line);
    }

    if (current) rawSections.push(current);

    // Fold any empty heading (e.g. `# Title` directly followed by `### Subtitle`) into the next section
    const pendingPrefixes: string[] = [];
    rawSections.forEach((rawSec, idx) => {
      const key = slugifyId(rawSec.title, idx);
      const blocks = parseLinesIntoBlocks(rawSec.lines, key);

      if (blocks.length === 0) {
        const prefixText = rawSec.emoji ? `${rawSec.emoji} ${rawSec.title}` : rawSec.title;
        if (prefixText) pendingPrefixes.push(prefixText);
        return;
      }

      if (pendingPrefixes.length > 0) {
        const prefixLabel = pendingPrefixes.splice(0, pendingPrefixes.length).join(' — ');
        blocks.unshift({
          type: 'subheading',
          spans: [{ type: 'bold', value: prefixLabel }],
        });
      }

      const kind = classifySectionKind(rawSec.title);
      const hasListBlock = blocks.some((b) => b.type === 'unordered-list' || b.type === 'ordered-list');
      const interactiveChecklist = kind === 'requirements' && hasListBlock;

      sections.push({
        id: key,
        title: rawSec.title,
        emoji: rawSec.emoji,
        kind,
        defaultOpen: sections.length < 2,
        interactiveChecklist,
        blocks,
      });
    });

    // If everything was somehow empty headings, emit one overview section
    if (sections.length === 0 && pendingPrefixes.length > 0) {
      sections.push({
        id: 'overview-0',
        title: 'Task Overview',
        kind: 'overview',
        defaultOpen: true,
        interactiveChecklist: false,
        blocks: [{ type: 'paragraph', spans: parseInlineSpans(pendingPrefixes.join(' — ')) }],
      });
    }
  } else {
    // Plain-text fallback mode (e.g. seed.ts / mock-api.mjs tasks)
    const fallbackText = rawLines.join(' ').trim();
    if (fallbackText) {
      sections.push({
        id: 'overview-0',
        title: 'Overview',
        kind: 'overview',
        defaultOpen: true,
        interactiveChecklist: false,
        blocks: [{ type: 'paragraph', spans: parseInlineSpans(fallbackText) }],
      });
    }

    const instructions = Array.isArray(task.instructions)
      ? task.instructions.map((s) => s.trim()).filter(Boolean)
      : [];
    if (instructions.length > 0) {
      sections.push({
        id: 'instructions-1',
        title: 'Instructions & Steps',
        kind: 'steps',
        defaultOpen: sections.length < 2,
        interactiveChecklist: false,
        blocks: [
          {
            type: 'ordered-list',
            items: instructions.map((item, idx) => ({
              id: `instructions-1-ol-${idx}`,
              stepNumber: idx + 1,
              spans: parseInlineSpans(item),
            })),
          },
        ],
      });
    }

    const reqs = Array.isArray(task.submissionRequirements)
      ? task.submissionRequirements.map((s) => s.trim()).filter(Boolean)
      : [];
    if (reqs.length > 0) {
      sections.push({
        id: 'requirements-2',
        title: 'Submission Requirements',
        kind: 'requirements',
        defaultOpen: sections.length < 2,
        interactiveChecklist: true,
        blocks: [
          {
            type: 'unordered-list',
            items: reqs.map((item, idx) => ({
              id: `requirements-2-ul-${idx}`,
              spans: parseInlineSpans(item),
            })),
          },
        ],
      });
    }
  }

  let totalChecklistItems = 0;
  for (const sec of sections) {
    if (!sec.interactiveChecklist) continue;
    for (const block of sec.blocks) {
      if (block.type === 'unordered-list' || block.type === 'ordered-list') {
        totalChecklistItems += block.items.length;
      }
    }
  }

  return {
    sections,
    totalChecklistItems,
    hasStructuredMarkdown,
  };
}
