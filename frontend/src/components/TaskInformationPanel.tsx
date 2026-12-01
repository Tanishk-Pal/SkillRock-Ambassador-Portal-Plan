import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  CheckSquare,
  ChevronDown,
  Compass,
  ExternalLink,
  ListChecks,
  ShieldAlert,
  Sparkles,
  Square,
  Target,
  Trophy,
  ChevronsDownUp,
  ChevronsUpDown,
} from 'lucide-react';
import {
  InlineSpan,
  parseTaskInformation,
  TaskInfoInput,
  TaskSection,
  TaskSectionKind,
} from '../utils/taskDescriptionParser';

interface TaskInformationPanelProps {
  task: TaskInfoInput;
  disablePersistence?: boolean;
}

function parseStoredChecklist(raw: string | null): Record<string, boolean> {
  if (!raw) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, boolean>;
    }
    return {};
  } catch {
    return {};
  }
}

const SECTION_THEMES: Record<
  TaskSectionKind,
  {
    card: string;
    headerHover: string;
    iconBox: string;
    badge: string;
    bullet: string;
    stepCircle: string;
    callout: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  mission: {
    card: 'bg-indigo-50/70 border-indigo-200/80',
    headerHover: 'hover:bg-indigo-100/40',
    iconBox: 'bg-indigo-100 text-indigo-700 border-indigo-200',
    badge: 'bg-indigo-100/90 text-indigo-700 border-indigo-200',
    bullet: 'bg-indigo-500',
    stepCircle: 'bg-indigo-600 text-white',
    callout: 'bg-indigo-100/70 border-indigo-200 text-indigo-900',
    Icon: Target,
  },
  steps: {
    card: 'bg-blue-50/60 border-blue-200/80',
    headerHover: 'hover:bg-blue-100/40',
    iconBox: 'bg-blue-100 text-blue-700 border-blue-200',
    badge: 'bg-blue-100/90 text-blue-700 border-blue-200',
    bullet: 'bg-blue-500',
    stepCircle: 'bg-blue-600 text-white',
    callout: 'bg-blue-100/70 border-blue-200 text-blue-900',
    Icon: ListChecks,
  },
  requirements: {
    card: 'bg-emerald-50/60 border-emerald-200/80',
    headerHover: 'hover:bg-emerald-100/40',
    iconBox: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    badge: 'bg-emerald-100/90 text-emerald-700 border-emerald-200',
    bullet: 'bg-emerald-500',
    stepCircle: 'bg-emerald-600 text-white',
    callout: 'bg-emerald-100/70 border-emerald-200 text-emerald-900',
    Icon: CheckSquare,
  },
  rewards: {
    card: 'bg-amber-50/70 border-amber-200/80',
    headerHover: 'hover:bg-amber-100/40',
    iconBox: 'bg-amber-100 text-amber-700 border-amber-200',
    badge: 'bg-amber-100/90 text-amber-800 border-amber-200',
    bullet: 'bg-amber-500',
    stepCircle: 'bg-amber-600 text-white',
    callout: 'bg-amber-100/80 border-amber-200 text-amber-950',
    Icon: Trophy,
  },
  guidelines: {
    card: 'bg-rose-50/60 border-rose-200/80',
    headerHover: 'hover:bg-rose-100/40',
    iconBox: 'bg-rose-100 text-rose-700 border-rose-200',
    badge: 'bg-rose-100/90 text-rose-700 border-rose-200',
    bullet: 'bg-rose-500',
    stepCircle: 'bg-rose-600 text-white',
    callout: 'bg-rose-100/70 border-rose-200 text-rose-900',
    Icon: ShieldAlert,
  },
  overview: {
    card: 'bg-slate-50/90 border-slate-200/90',
    headerHover: 'hover:bg-slate-100/70',
    iconBox: 'bg-violet-100 text-violet-700 border-violet-200',
    badge: 'bg-slate-200/80 text-slate-700 border-slate-300/70',
    bullet: 'bg-violet-500',
    stepCircle: 'bg-violet-600 text-white',
    callout: 'bg-violet-50 border-violet-200 text-violet-900',
    Icon: Compass,
  },
};

function renderInlineSpans(spans: InlineSpan[]) {
  return spans.map((span, idx) => {
    if (span.type === 'bold') {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {span.value}
        </strong>
      );
    }
    if (span.type === 'italic') {
      return (
        <em key={idx} className="italic text-slate-600">
          {span.value}
        </em>
      );
    }
    if (span.type === 'url') {
      return (
        <a
          key={idx}
          href={span.value}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 underline font-medium break-all"
        >
          <span>{span.value}</span>
          <ExternalLink className="w-3 h-3 shrink-0" />
        </a>
      );
    }
    if (span.type === 'hashtag') {
      return (
        <span
          key={idx}
          className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200/80 mx-0.5 my-0.5 break-all"
        >
          {span.value}
        </span>
      );
    }
    return <React.Fragment key={idx}>{span.value}</React.Fragment>;
  });
}

function countSectionItems(section: TaskSection): { count: number; label: string } {
  let orderedCount = 0;
  let unorderedCount = 0;
  for (const b of section.blocks) {
    if (b.type === 'ordered-list') orderedCount += b.items.length;
    if (b.type === 'unordered-list') unorderedCount += b.items.length;
  }
  if (orderedCount > 0 && unorderedCount === 0) {
    return { count: orderedCount, label: orderedCount === 1 ? '1 step' : `${orderedCount} steps` };
  }
  const total = orderedCount + unorderedCount;
  if (total > 0) {
    return { count: total, label: total === 1 ? '1 item' : `${total} items` };
  }
  return { count: 0, label: 'Info' };
}

export const TaskInformationPanel: React.FC<TaskInformationPanelProps> = ({
  task,
  disablePersistence = false,
}) => {
  const parsed = useMemo(
    () =>
      parseTaskInformation({
        _id: task._id,
        fullDescription: task.fullDescription,
        instructions: task.instructions,
        submissionRequirements: task.submissionRequirements,
      }),
    [task._id, task.fullDescription, task.instructions, task.submissionRequirements]
  );

  const storageKey = !disablePersistence && task._id ? `ssap_task_checklist_${task._id}` : null;
  const prevTaskIdRef = useRef<string | undefined>(task._id);

  const [openSections, setOpenSections] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    parsed.sections.forEach((sec) => {
      initial[sec.id] = sec.defaultOpen;
    });
    return initial;
  });

  // Reset accordion defaults when switching to a different task; preserve user toggles while editing same task
  useEffect(() => {
    const taskChanged = prevTaskIdRef.current !== task._id;
    prevTaskIdRef.current = task._id;

    setOpenSections((prev) => {
      const next: Record<string, boolean> = {};
      parsed.sections.forEach((sec) => {
        next[sec.id] = !taskChanged && prev[sec.id] !== undefined ? prev[sec.id] : sec.defaultOpen;
      });
      return next;
    });
  }, [task._id, parsed.sections]);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>(() => {
    if (!storageKey) return {};
    try {
      return parseStoredChecklist(localStorage.getItem(storageKey));
    } catch {
      return {};
    }
  });

  useEffect(() => {
    if (!storageKey) {
      setCheckedItems({});
      return;
    }
    try {
      setCheckedItems(parseStoredChecklist(localStorage.getItem(storageKey)));
    } catch {
      setCheckedItems({});
    }
  }, [storageKey, task._id]);

  const toggleChecklistItem = (itemId: string) => {
    setCheckedItems((prev) => {
      const next = { ...prev, [itemId]: !prev[itemId] };
      if (storageKey) {
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // Ignore storage quota/security errors safely
        }
      }
      return next;
    });
  };

  const toggleSection = (sectionId: string) => {
    setOpenSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  const allExpanded =
    parsed.sections.length > 0 && parsed.sections.every((sec) => Boolean(openSections[sec.id]));

  const handleToggleAll = () => {
    const targetState = !allExpanded;
    const next: Record<string, boolean> = {};
    parsed.sections.forEach((sec) => {
      next[sec.id] = targetState;
    });
    setOpenSections(next);
  };

  // Compute checked count only across current parsed checklist item IDs
  const checklistItemIds = useMemo(() => {
    const ids: string[] = [];
    for (const sec of parsed.sections) {
      if (!sec.interactiveChecklist) continue;
      for (const b of sec.blocks) {
        if (b.type === 'unordered-list' || b.type === 'ordered-list') {
          for (const item of b.items) ids.push(item.id);
        }
      }
    }
    return ids;
  }, [parsed.sections]);

  const checkedCount = checklistItemIds.filter((id) => Boolean(checkedItems[id])).length;
  const totalChecklist = checklistItemIds.length;
  const checklistPercent = totalChecklist > 0 ? Math.round((checkedCount / totalChecklist) * 100) : 0;

  if (parsed.sections.length === 0) {
    return null;
  }

  return (
    <div
      data-testid="task-information-panel"
      className="rounded-2xl border border-slate-200/90 bg-white/95 p-3.5 sm:p-4 space-y-3 shadow-2xs min-w-0 overflow-hidden"
    >
      {/* Top Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-200/70 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h4 className="text-xs sm:text-sm font-extrabold text-slate-900 tracking-tight">
              Task Information
            </h4>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {totalChecklist > 0 && (
            <span
              data-testid="checklist-counter"
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                checkedCount === totalChecklist
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-700 border-slate-200'
              }`}
            >
              <CheckSquare className="w-3 h-3 shrink-0" />
              <span>
                {checkedCount}/{totalChecklist} Checked
              </span>
            </span>
          )}

          {parsed.sections.length > 1 && (
            <button
              type="button"
              data-testid="toggle-all-sections"
              onClick={handleToggleAll}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/70 transition-colors"
            >
              {allExpanded ? (
                <>
                  <ChevronsDownUp className="w-3.5 h-3.5 shrink-0" />
                  <span>Collapse All</span>
                </>
              ) : (
                <>
                  <ChevronsUpDown className="w-3.5 h-3.5 shrink-0" />
                  <span>Expand All</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Compact Checklist Progress Bar */}
      {totalChecklist > 0 && (
        <div className="space-y-1">
          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              data-testid="checklist-progress-bar"
              className="h-full rounded-full bg-emerald-500 transition-all duration-300"
              style={{ width: `${checklistPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Structured Color-Coded Accordion Sections */}
      <div className="space-y-2.5">
        {parsed.sections.map((section) => {
          const theme = SECTION_THEMES[section.kind];
          const IconComponent = theme.Icon;
          const isOpen = Boolean(openSections[section.id]);
          const meta = countSectionItems(section);

          return (
            <div
              key={section.id}
              data-testid={`task-section-${section.id}`}
              data-section-kind={section.kind}
              className={`rounded-2xl border transition-colors min-w-0 overflow-hidden ${theme.card}`}
            >
              <button
                type="button"
                aria-expanded={isOpen}
                data-testid={`section-toggle-${section.id}`}
                onClick={() => toggleSection(section.id)}
                className={`w-full flex items-center justify-between gap-2.5 p-3 sm:p-3.5 text-left transition-colors ${theme.headerHover}`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div
                    className={`w-7 h-7 rounded-xl border flex items-center justify-center shrink-0 ${theme.iconBox}`}
                  >
                    <IconComponent className="w-3.5 h-3.5" />
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {section.emoji && (
                      <span className="text-sm leading-none shrink-0" aria-hidden="true">
                        {section.emoji}
                      </span>
                    )}
                    <span className="font-bold text-slate-900 text-xs sm:text-sm break-words">
                      {section.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${theme.badge}`}
                    >
                      {meta.label}
                    </span>
                  </div>
                </div>

                <ChevronDown
                  className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isOpen && (
                <div
                  data-testid={`section-body-${section.id}`}
                  className="px-3.5 pb-3.5 pt-1 sm:px-4 sm:pb-4 space-y-2.5 border-t border-black/5 bg-white/60 min-w-0"
                >
                  {section.blocks.map((block, bIdx) => {
                    if (block.type === 'paragraph') {
                      return (
                        <p
                          key={bIdx}
                          className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words"
                        >
                          {renderInlineSpans(block.spans)}
                        </p>
                      );
                    }

                    if (block.type === 'subheading') {
                      return (
                        <div
                          key={bIdx}
                          className="pt-1 text-xs sm:text-sm font-bold text-slate-900 border-l-2 border-indigo-400 pl-2.5 break-words"
                        >
                          {renderInlineSpans(block.spans)}
                        </div>
                      );
                    }

                    if (block.type === 'callout') {
                      return (
                        <div
                          key={bIdx}
                          className={`p-2.5 rounded-xl border text-xs flex items-start gap-2 break-words ${theme.callout}`}
                        >
                          <Sparkles className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <div className="min-w-0 break-words leading-relaxed">
                            {renderInlineSpans(block.spans)}
                          </div>
                        </div>
                      );
                    }

                    if (block.type === 'ordered-list') {
                      return (
                        <ol key={bIdx} className="space-y-2">
                          {block.items.map((item) => {
                            if (section.interactiveChecklist) {
                              const isChecked = Boolean(checkedItems[item.id]);
                              return (
                                <li key={item.id} className="min-w-0">
                                  <div
                                    role="checkbox"
                                    tabIndex={0}
                                    aria-checked={isChecked}
                                    data-testid={`checklist-item-${item.id}`}
                                    onClick={(e) => {
                                      if ((e.target as HTMLElement).closest('a')) return;
                                      toggleChecklistItem(item.id);
                                    }}
                                    onKeyDown={(e) => {
                                      if (e.key === ' ' || e.key === 'Enter') {
                                        e.preventDefault();
                                        toggleChecklistItem(item.id);
                                      }
                                    }}
                                    className={`w-full flex items-start gap-2.5 p-2 rounded-xl border text-left transition-all min-w-0 cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 ${
                                      isChecked
                                        ? 'bg-emerald-50/90 border-emerald-300 text-slate-500'
                                        : 'bg-white/90 border-slate-200/80 hover:border-emerald-300 text-slate-700'
                                    }`}
                                  >
                                    {isChecked ? (
                                      <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                    ) : (
                                      <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                    )}
                                    <span
                                      className={`text-xs sm:text-sm leading-relaxed break-words min-w-0 flex-1 ${
                                        isChecked ? 'line-through text-slate-400' : 'text-slate-700'
                                      }`}
                                    >
                                      <span className="font-bold mr-1">{item.stepNumber}.</span>
                                      {renderInlineSpans(item.spans)}
                                    </span>
                                  </div>
                                </li>
                              );
                            }

                            return (
                              <li key={item.id} className="flex items-start gap-2.5 min-w-0">
                                <span
                                  className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 mt-0.5 ${theme.stepCircle}`}
                                >
                                  {item.stepNumber}
                                </span>
                                <span className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words min-w-0 flex-1">
                                  {renderInlineSpans(item.spans)}
                                </span>
                              </li>
                            );
                          })}
                        </ol>
                      );
                    }

                    // unordered-list
                    return (
                      <ul key={bIdx} className="space-y-1.5">
                        {block.items.map((item) => {
                          if (section.interactiveChecklist) {
                            const isChecked = Boolean(checkedItems[item.id]);
                            return (
                              <li key={item.id} className="min-w-0">
                                <div
                                  role="checkbox"
                                  tabIndex={0}
                                  aria-checked={isChecked}
                                  data-testid={`checklist-item-${item.id}`}
                                  onClick={(e) => {
                                    if ((e.target as HTMLElement).closest('a')) return;
                                    toggleChecklistItem(item.id);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === ' ' || e.key === 'Enter') {
                                      e.preventDefault();
                                      toggleChecklistItem(item.id);
                                    }
                                  }}
                                  className={`w-full flex items-start gap-2.5 p-2 rounded-xl border text-left transition-all min-w-0 cursor-pointer select-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 ${
                                    isChecked
                                      ? 'bg-emerald-50/90 border-emerald-300 text-slate-500'
                                      : 'bg-white/90 border-slate-200/80 hover:border-emerald-300 text-slate-700'
                                  }`}
                                >
                                  {isChecked ? (
                                    <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                                  ) : (
                                    <Square className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                                  )}
                                  <span
                                    className={`text-xs sm:text-sm leading-relaxed break-words min-w-0 flex-1 ${
                                      isChecked ? 'line-through text-slate-400' : 'text-slate-700'
                                    }`}
                                  >
                                    {renderInlineSpans(item.spans)}
                                  </span>
                                </div>
                              </li>
                            );
                          }

                          return (
                            <li key={item.id} className="flex items-start gap-2.5 min-w-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 mt-2 ${theme.bullet}`}
                              />
                              <span className="text-xs sm:text-sm text-slate-700 leading-relaxed break-words min-w-0 flex-1">
                                {renderInlineSpans(item.spans)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
