import {useQueryClient} from '@tanstack/react-query';
import {Link, useNavigate} from '@tanstack/react-router';
import {
  AlertCircle,
  Check,
  Clock,
  Compass,
  Flag,
  Loader2,
  MoreVertical,
  Pencil,
  Pin,
  PinOff,
  Play,
  RefreshCw,
  Trash2,
  Users,
  X
} from 'lucide-react';
import {type FormEvent, useEffect, useLayoutEffect, useMemo, useRef, useState} from 'react';
import {
  Button as AriaButton,
  Dialog as AriaDialog,
  Heading,
  Modal,
  ModalOverlay
} from 'react-aria-components';

import {getGetPlanQueryKey} from '@API/Proxy/endpoints/plan/plan';
import {
  getGetProjectQueryKey,
  getListProjectsQueryKey,
  useDeleteProject,
  useListProjects,
  useUpdateProject
} from '@API/Proxy/endpoints/projects/projects';
import {getGetTodayQueryKey} from '@API/Proxy/endpoints/today/today';
import type {Plan, PriorityLevel, Project} from '@API/Proxy/types';
import {PlanSetupCard} from '@Plan/components/PlanSetupCard';
import {
  HIGH_IMPORTANCE_BADGE,
  HIGH_URGENCY_BADGE,
  IMPORTANCE_OPTIONS,
  PRIORITY_HINT,
  URGENCY_OPTIONS
} from '@Projects/priorityMeta';

import {Badge} from '@components/ui/Badge';
import {BidiText} from '@components/ui/BidiText';
import {Button} from '@components/ui/Button';
import {Chip} from '@components/ui/Chip';
import {Dialog} from '@components/ui/Dialog';
import {PageTitle} from '@components/ui/PageTitle';
import {Select} from '@components/ui/Select';
import {ApiError} from '@libs/Http';

import {ConvertProjectToGroupDialog} from './ConvertProjectToGroupDialog';

export type ProjectHeaderProps = {
  project: Project;
  hasCompletedAssessment?: boolean;
  canRebuildPlan?: boolean;
  completedSteps?: number;
  onPlanCreated?: (plan: Plan, headers: Headers) => void;
};

export const ProjectHeader = ({
  project,
  hasCompletedAssessment = false,
  canRebuildPlan = false,
  completedSteps = 0,
  onPlanCreated
}: ProjectHeaderProps) => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(project.title);
  const [renameError, setRenameError] = useState<string | null>(null);

  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const [isPriorityOpen, setIsPriorityOpen] = useState(false);
  const [urgencyDraft, setUrgencyDraft] = useState<PriorityLevel>(project.urgency);
  const [importanceDraft, setImportanceDraft] = useState<PriorityLevel>(project.importance);
  const [priorityError, setPriorityError] = useState<string | null>(null);

  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [startAfterDraft, setStartAfterDraft] = useState<string>(project.startAfterProjectId ?? '');
  const [queueError, setQueueError] = useState<string | null>(null);

  const [isRebuildOpen, setIsRebuildOpen] = useState(false);
  const [isConvertOpen, setIsConvertOpen] = useState(false);
  const goalKey = `${project.id}:${project.goal}`;
  const [expandedGoalKey, setExpandedGoalKey] = useState<string | null>(null);
  const isGoalExpanded = expandedGoalKey === goalKey;
  const [isGoalTruncated, setIsGoalTruncated] = useState(false);

  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const goalRef = useRef<HTMLSpanElement>(null);

  const updateProject = useUpdateProject();
  const deleteProject = useDeleteProject();
  const projectsQuery = useListProjects({query: {enabled: isQueueOpen, staleTime: 60_000}});
  const prerequisiteOptions = useMemo(
    () =>
      (projectsQuery.data?.status === 200 ? projectsQuery.data.data : []).filter(
        (item) => item.id !== project.id && item.status !== 'archived'
      ),
    [projectsQuery.data, project.id]
  );

  useLayoutEffect(() => {
    const el = goalRef.current;
    if (!el || isGoalExpanded) return;

    const measure = () => {
      setIsGoalTruncated(el.scrollHeight > el.clientHeight + 1);
    };

    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [project.goal, isGoalExpanded]);

  useEffect(() => {
    if (isEditingTitle) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditingTitle]);

  useEffect(() => {
    if (!isMenuOpen) return;
    const isDesktop = () => window.matchMedia('(min-width: 640px)').matches;
    const handlePointerDown = (event: MouseEvent) => {
      if (!isDesktop()) return;
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (!isDesktop()) return;
      if (event.key === 'Escape') setIsMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMenuOpen]);

  const startEditing = () => {
    setIsMenuOpen(false);
    setTitleDraft(project.title);
    setRenameError(null);
    setIsEditingTitle(true);
  };

  const cancelEditing = () => {
    setIsEditingTitle(false);
    setTitleDraft(project.title);
    setRenameError(null);
  };

  const handleRenameSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = titleDraft.trim();
    if (!trimmed) {
      setRenameError('عنوان پروژه نمی‌تواند خالی باشد.');
      return;
    }
    if (trimmed === project.title) {
      setIsEditingTitle(false);
      return;
    }

    setRenameError(null);
    try {
      await updateProject.mutateAsync({projectId: project.id, data: {title: trimmed}});
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(project.id)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
      setIsEditingTitle(false);
    } catch (err) {
      setRenameError(err instanceof ApiError ? err.message : 'تغییر نام انجام نشد.');
    }
  };

  const handleTogglePin = async () => {
    setIsMenuOpen(false);
    try {
      await updateProject.mutateAsync({projectId: project.id, data: {pinned: !project.pinned}});
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(project.id)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()})
      ]);
    } catch {
      // Pin state stays synced with server data on failure.
    }
  };

  const openPriorityDialog = () => {
    setIsMenuOpen(false);
    setUrgencyDraft(project.urgency);
    setImportanceDraft(project.importance);
    setPriorityError(null);
    setIsPriorityOpen(true);
  };

  const handlePrioritySave = async () => {
    if (urgencyDraft === project.urgency && importanceDraft === project.importance) {
      setIsPriorityOpen(false);
      return;
    }

    setPriorityError(null);
    try {
      await updateProject.mutateAsync({
        projectId: project.id,
        data: {urgency: urgencyDraft, importance: importanceDraft}
      });
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(project.id)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
      setIsPriorityOpen(false);
    } catch (err) {
      setPriorityError(err instanceof ApiError ? err.message : 'ذخیره‌ی اولویت انجام نشد.');
    }
  };

  const openQueueDialog = () => {
    setIsMenuOpen(false);
    setStartAfterDraft(project.startAfterProjectId ?? '');
    setQueueError(null);
    setIsQueueOpen(true);
  };

  const handleQueueSave = async () => {
    setQueueError(null);
    try {
      await updateProject.mutateAsync({
        projectId: project.id,
        data: startAfterDraft
          ? {queued: true, startAfterProjectId: startAfterDraft}
          : {queued: true, clearStartAfterProject: true}
      });
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(project.id)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
      setIsQueueOpen(false);
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'ذخیره‌ی تنظیمات صف انجام نشد.');
    }
  };

  const handleStartFromQueue = async () => {
    setIsMenuOpen(false);
    setQueueError(null);
    try {
      await updateProject.mutateAsync({
        projectId: project.id,
        data: {queued: false}
      });
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(project.id)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
      setIsQueueOpen(false);
    } catch (err) {
      setQueueError(err instanceof ApiError ? err.message : 'خروج از صف انجام نشد.');
    }
  };

  const handleDeleteConfirm = async () => {
    setDeleteError(null);
    try {
      await deleteProject.mutateAsync({projectId: project.id});
      queryClient.removeQueries({queryKey: getGetProjectQueryKey(project.id)});
      queryClient.removeQueries({queryKey: getGetPlanQueryKey(project.id)});
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
      setIsDeleteOpen(false);
      await navigate({to: '/'});
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'حذف پروژه انجام نشد.');
    }
  };

  const menuItems = (
    <>
      <button
        type="button"
        role="menuitem"
        onClick={startEditing}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
      >
        <Pencil className="size-4 text-ink-soft" />
        تغییر نام
      </button>

      <button
        type="button"
        role="menuitem"
        onClick={openPriorityDialog}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
      >
        <Flag className="size-4 text-ink-soft" />
        تنظیم اولویت
      </button>

      {project.status === 'queued' && (
        <button
          type="button"
          role="menuitem"
          disabled={updateProject.isPending}
          onClick={() => void handleStartFromQueue()}
          className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper disabled:opacity-50 sm:h-9 sm:gap-2.5"
        >
          <Play className="size-4 text-accent" />
          شروع از صف
        </button>
      )}

      {project.status !== 'archived' && (
        <button
          type="button"
          role="menuitem"
          onClick={openQueueDialog}
          className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
        >
          <Clock className="size-4 text-ink-soft" />
          {project.status === 'queued' ? 'تنظیمات صف' : 'انتقال به صف'}
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        disabled={updateProject.isPending}
        onClick={() => void handleTogglePin()}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper disabled:opacity-50 sm:h-9 sm:gap-2.5"
      >
        {project.pinned ? (
          <>
            <PinOff className="size-4 text-ink-soft" />
            برداشتن پین از منو
          </>
        ) : (
          <>
            <Pin className="size-4 text-ink-soft" />
            پین کردن در منو
          </>
        )}
      </button>

      {hasCompletedAssessment && (
        <Link
          to="/projects/$projectId/assessment"
          params={{projectId: project.id}}
          role="menuitem"
          onClick={() => setIsMenuOpen(false)}
          className="flex h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
        >
          <Compass className="size-4 text-ink-soft" />
          نتیجه‌ی تعیین سطح
        </Link>
      )}

      {canRebuildPlan && (
        <button
          type="button"
          role="menuitem"
          onClick={() => {
            setIsMenuOpen(false);
            setIsRebuildOpen(true);
          }}
          className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
        >
          <RefreshCw className="size-4 text-ink-soft" />
          ساختن دوباره‌ی برنامه
        </button>
      )}

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setIsMenuOpen(false);
          setIsConvertOpen(true);
        }}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-ink transition hover:bg-paper sm:h-9 sm:gap-2.5"
      >
        <Users className="size-4 text-ink-soft" />
        تبدیل به گروه
      </button>

      <div className="my-1 border-t border-line/70" />

      <button
        type="button"
        role="menuitem"
        onClick={() => {
          setIsMenuOpen(false);
          setDeleteError(null);
          setIsDeleteOpen(true);
        }}
        className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-xl px-3 text-sm font-semibold text-danger transition hover:bg-danger-soft sm:h-9 sm:gap-2.5"
      >
        <Trash2 className="size-4" />
        حذف پروژه
      </button>
    </>
  );

  const menuButton = (
    <div ref={menuRef} className="relative">
      <button
        type="button"
        onClick={() => setIsMenuOpen((prev) => !prev)}
        aria-label="منوی پروژه"
        aria-expanded={isMenuOpen}
        className="grid size-9 cursor-pointer place-items-center rounded-full text-ink-soft transition outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30"
      >
        <MoreVertical className="size-5" />
      </button>

      {isMenuOpen && (
        <div
          role="menu"
          className="motion-popover absolute end-0 top-11 z-20 hidden min-w-52 rounded-2xl border border-line bg-surface p-1.5 shadow-lg sm:block"
        >
          {menuItems}
        </div>
      )}

      <ModalOverlay
        isOpen={isMenuOpen}
        onOpenChange={setIsMenuOpen}
        isDismissable
        className="motion-overlay fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:hidden"
      >
        <Modal className="motion-sheet flex max-h-[85dvh] w-full flex-col overflow-hidden rounded-t-3xl border-t border-line bg-surface text-ink shadow-2xl outline-none">
          <AriaDialog aria-label="منوی پروژه" className="flex min-h-0 flex-1 flex-col outline-none">
            {({close}) => (
              <>
                <div className="flex shrink-0 justify-center pt-2.5 pb-1" aria-hidden="true">
                  <span className="h-1 w-10 rounded-full bg-line" />
                </div>

                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line/80 px-5 pt-1.5 pb-3">
                  <Heading slot="title" className="text-base font-black text-ink">
                    منوی پروژه
                  </Heading>
                  <AriaButton
                    type="button"
                    onPress={close}
                    aria-label="بستن"
                    className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full border border-line/80 bg-paper/70 text-ink-soft transition-colors outline-none hover:bg-ink/5 pressed:scale-95 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30"
                  >
                    <X className="size-4" />
                  </AriaButton>
                </div>

                <div
                  role="menu"
                  className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto px-3 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
                >
                  {menuItems}
                </div>
              </>
            )}
          </AriaDialog>
        </Modal>
      </ModalOverlay>
    </div>
  );

  return (
    <>
      <PageTitle
        title={<BidiText>{project.title}</BidiText>}
        customTitle={
          isEditingTitle ? (
            <form onSubmit={handleRenameSubmit} className="flex w-full flex-col gap-2.5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  ref={inputRef}
                  type="text"
                  value={titleDraft}
                  maxLength={120}
                  dir="rtl"
                  disabled={updateProject.isPending}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') cancelEditing();
                  }}
                  aria-label="عنوان پروژه"
                  className="h-11 w-full min-w-0 rounded-2xl border-2 border-ink bg-surface px-4 text-base font-bold text-ink outline-none sm:flex-1 sm:text-xl"
                />
                <div className="flex shrink-0 items-center justify-end gap-2">
                  <Button type="submit" size="sm" isDisabled={updateProject.isPending}>
                    {updateProject.isPending ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    ذخیره
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    isDisabled={updateProject.isPending}
                    onPress={cancelEditing}
                  >
                    <X className="size-4" />
                    انصراف
                  </Button>
                </div>
              </div>
              {renameError && <p className="text-sm text-danger">{renameError}</p>}
            </form>
          ) : (
            <div className="flex items-start justify-between gap-3">
              <h1 className="min-w-0 flex-1 text-2xl leading-snug font-black tracking-tight text-ink sm:text-4xl">
                <BidiText>{project.title}</BidiText>
              </h1>
              <div className="flex shrink-0 items-center gap-1 pt-0.5">
                <button
                  type="button"
                  onClick={startEditing}
                  aria-label="ویرایش عنوان پروژه"
                  title="ویرایش عنوان"
                  className="grid size-9 cursor-pointer place-items-center rounded-full text-ink-soft/80 transition outline-none hover:bg-ink/5 hover:text-ink focus-visible:ring-4 focus-visible:ring-accent/30"
                >
                  <Pencil className="size-4" />
                </button>
                {menuButton}
              </div>
            </div>
          )
        }
        subtitle={
          <span className="flex flex-col gap-2">
            <span className="flex flex-col items-start gap-1">
              <span ref={goalRef} className={isGoalExpanded ? 'block w-full' : 'line-clamp-2 w-full'}>
                <BidiText>{project.goal}</BidiText>
              </span>
              {(isGoalTruncated || isGoalExpanded) && (
                <button
                  type="button"
                  onClick={() => setExpandedGoalKey((prev) => (prev === goalKey ? null : goalKey))}
                  className="cursor-pointer text-xs font-bold text-accent transition outline-none hover:underline focus-visible:ring-2 focus-visible:ring-accent/40"
                >
                  {isGoalExpanded ? 'بستن' : 'نمایش کامل هدف'}
                </button>
              )}
            </span>
            {(project.status === 'queued' || project.urgency === 'high' || project.importance === 'high') && (
              <span className="flex flex-wrap items-center gap-1.5">
                {project.status === 'queued' && (
                  <Badge variant="neutral">
                    <Clock className="size-3" />
                    {project.startAfterProjectTitle ? (
                      <>
                        در صف · بعد از <BidiText>{project.startAfterProjectTitle}</BidiText>
                      </>
                    ) : (
                      'در صف'
                    )}
                  </Badge>
                )}
                {project.urgency === 'high' && (
                  <Badge variant={HIGH_URGENCY_BADGE.variant}>{HIGH_URGENCY_BADGE.label}</Badge>
                )}
                {project.importance === 'high' && (
                  <Badge variant={HIGH_IMPORTANCE_BADGE.variant}>{HIGH_IMPORTANCE_BADGE.label}</Badge>
                )}
              </span>
            )}
          </span>
        }
      />

      {/* Edit project priority dialog */}
      <Dialog
        isOpen={isPriorityOpen}
        onOpenChange={(open) => {
          if (!open) setPriorityError(null);
          setIsPriorityOpen(open);
        }}
        title="تنظیم اولویت پروژه"
        description={PRIORITY_HINT}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-ink">فوریت زمانی</span>
            <div className="flex flex-wrap gap-2">
              {URGENCY_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  variant={urgencyDraft === option.value ? 'selected' : 'subtle'}
                  isDisabled={updateProject.isPending}
                  onPress={() => setUrgencyDraft(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <span className="text-xs font-bold text-ink">اهمیت</span>
            <div className="flex flex-wrap gap-2">
              {IMPORTANCE_OPTIONS.map((option) => (
                <Chip
                  key={option.value}
                  variant={importanceDraft === option.value ? 'selected' : 'subtle'}
                  isDisabled={updateProject.isPending}
                  onPress={() => setImportanceDraft(option.value)}
                >
                  {option.label}
                </Chip>
              ))}
            </div>
          </div>

          {priorityError && (
            <div className="flex items-start gap-2 rounded-2xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{priorityError}</span>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2 pt-1">
            <Button
              type="button"
              variant="ghost"
              size="md"
              isDisabled={updateProject.isPending}
              onPress={() => setIsPriorityOpen(false)}
            >
              انصراف
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              isDisabled={updateProject.isPending}
              onPress={() => void handlePrioritySave()}
            >
              {updateProject.isPending && <Loader2 className="size-4 animate-spin" />}
              ذخیره
            </Button>
          </div>
        </div>
      </Dialog>

      {/* Queue settings dialog */}
      <Dialog
        isOpen={isQueueOpen}
        onOpenChange={(open) => {
          if (!open) setQueueError(null);
          setIsQueueOpen(open);
        }}
        title={project.status === 'queued' ? 'تنظیمات صف پروژه' : 'انتقال پروژه به صف'}
        description="پروژه‌های در صف در برنامه‌ی امروزت نمایش داده نمی‌شوند تا وقتی خودت شروعشان کنی یا پروژه‌ی پیش‌نیازشان تمام شود."
      >
        <div className="flex flex-col gap-4">
          <Select
            label="شروع خودکار بعد از اتمام پروژه‌ی (اختیاری)"
            value={startAfterDraft || '__none__'}
            isDisabled={updateProject.isPending}
            onChange={(val) => setStartAfterDraft(val === '__none__' ? '' : val)}
            options={[
              {id: '__none__', label: 'بدون پیش‌نیاز (فقط در صف بماند)'},
              ...prerequisiteOptions.map((item) => ({id: item.id, label: item.title}))
            ]}
          />

          {queueError && (
            <div className="flex items-start gap-2 rounded-2xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger">
              <AlertCircle className="mt-0.5 size-4 shrink-0" />
              <span>{queueError}</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div>
              {project.status === 'queued' && (
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  isDisabled={updateProject.isPending}
                  onPress={() => void handleStartFromQueue()}
                >
                  <Play className="size-4" />
                  خروج از صف و شروع
                </Button>
              )}
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                size="md"
                isDisabled={updateProject.isPending}
                onPress={() => setIsQueueOpen(false)}
              >
                انصراف
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                isDisabled={updateProject.isPending}
                onPress={() => void handleQueueSave()}
              >
                {updateProject.isPending && <Loader2 className="size-4 animate-spin" />}
                ذخیره در صف
              </Button>
            </div>
          </div>
        </div>
      </Dialog>

      {/* Confirm rebuild plan dialog */}
      <Dialog
        isOpen={isRebuildOpen}
        onOpenChange={setIsRebuildOpen}
        title="تنظیم زمان و ساختن دوبارهٔ برنامه"
        description="می‌توانی زمان روزانه، روزهای هفته، تاریخ پایان یا حالت پوشش سرفصل‌ها را قبل از بازسازی تغییر دهی."
      >
        <PlanSetupCard
          projectId={project.id}
          initialDailyMinutes={project.dailyMinutes}
          initialStudyDaysPerWeek={project.studyDaysPerWeek}
          initialTargetDate={project.targetDate}
          isRebuild
          completedSteps={completedSteps}
          compact
          onCancel={() => setIsRebuildOpen(false)}
          onCreated={(created) => {
            onPlanCreated?.(created, new Headers());
            setIsRebuildOpen(false);
          }}
        />
      </Dialog>

      {/* Confirm delete project dialog */}
      <Dialog
        isOpen={isDeleteOpen}
        onOpenChange={setIsDeleteOpen}
        title="حذف پروژه؟"
        description="با حذف این پروژه، همه‌ی منابع، برنامه‌ی یادگیری و پیشرفت آن برای همیشه پاک می‌شوند."
      >
        {deleteError && (
          <div className="flex items-start gap-2 rounded-2xl border border-danger/20 bg-red-50 px-4 py-3 text-sm text-danger">
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{deleteError}</span>
          </div>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="ghost"
            size="md"
            isDisabled={deleteProject.isPending}
            onPress={() => setIsDeleteOpen(false)}
          >
            انصراف
          </Button>
          <Button
            type="button"
            size="md"
            isDisabled={deleteProject.isPending}
            onPress={() => void handleDeleteConfirm()}
            className="bg-danger text-white hover:bg-danger/90"
          >
            {deleteProject.isPending && <Loader2 className="size-4 animate-spin" />}
            حذف همیشگی
          </Button>
        </div>
      </Dialog>

      <ConvertProjectToGroupDialog
        isOpen={isConvertOpen}
        onOpenChange={setIsConvertOpen}
        projectId={project.id}
        projectTitle={project.title}
      />
    </>
  );
};
