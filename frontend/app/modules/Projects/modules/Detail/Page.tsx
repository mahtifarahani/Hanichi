import {useQueryClient} from '@tanstack/react-query';
import {createFileRoute, Link} from '@tanstack/react-router';
import {AlertCircle, Clock, Loader2, Play, RefreshCw} from 'lucide-react';
import {useCallback} from 'react';

import {useGetAssessment} from '@API/Proxy/endpoints/assessment/assessment';
import {getGetPlanQueryKey, useGetPlan} from '@API/Proxy/endpoints/plan/plan';
import {
  getGetProjectQueryKey,
  getListProjectsQueryKey,
  useGetProject,
  useUpdateProject
} from '@API/Proxy/endpoints/projects/projects';
import {getGetTodayQueryKey} from '@API/Proxy/endpoints/today/today';
import type {Plan} from '@API/Proxy/types';
import {ProjectPlanReviewsPanel} from '@Learner/components/ProjectPlanReviewsPanel';
import {ProjectPracticePanel} from '@Practice/components/ProjectPracticePanel';

import {BidiText} from '@components/ui/BidiText';
import {Button} from '@components/ui/Button';
import {Card} from '@components/ui/Card';
import {usePageHeader} from '@components/widget/AppBar';
import {usePollingGuard} from '@utils/usePollingTimeout';

import {ProjectHeader} from './components/ProjectHeader';
import {ProjectJourney} from './components/ProjectJourney';
import {ProjectNextAction} from './components/ProjectNextAction';
import {ProjectNotebookPanel} from './components/ProjectNotebookPanel';
import {ProjectPlanView} from './components/ProjectPlanView';
import {ProjectProgressPanel} from './components/ProjectProgressPanel';
import {SourcesSidePanel} from './components/SourcesSidePanel';

export const Route = createFileRoute('/_protected/_page/projects/$projectId')({
  validateSearch: (search: Record<string, unknown>): {step?: string} => ({
    step: typeof search.step === 'string' && search.step.length > 0 ? search.step : undefined
  }),
  component: ProjectDetailPage
});

function ProjectDetailPage() {
  const {projectId} = Route.useParams();
  const {step: focusStepId} = Route.useSearch();
  const queryClient = useQueryClient();

  const sourcesPoll = usePollingGuard();
  const assessmentPoll = usePollingGuard();
  const planPoll = usePollingGuard();

  const projectQuery = useGetProject(projectId, {
    query: {
      refetchInterval: (query) => {
        const res = query.state.data;
        if (res?.status !== 200) return false;
        const hasPending = res.data.sources.some(
          (source) => source.status === 'queued' || source.status === 'processing'
        );
        return sourcesPoll.poll(hasPending ? 'sources' : false, 2000);
      }
    }
  });

  const assessmentQuery = useGetAssessment(projectId, {
    query: {
      retry: (failureCount, error) => error.status !== 404 && failureCount < 3,
      refetchInterval: (query) => {
        const res = query.state.data;
        if (res?.status !== 200) return false;
        const {status} = res.data;
        const active =
          status === 'mapping' || status === 'questioning' || status === 'grading' ? status : false;
        return assessmentPoll.poll(active, 3000);
      }
    }
  });

  const planQuery = useGetPlan(projectId, {
    query: {
      retry: (failureCount, error) => error.status !== 404 && failureCount < 3,
      refetchInterval: (query) => {
        const res = query.state.data;
        if (res?.status !== 200) return false;
        return planPoll.poll(res.data.status === 'generating' ? 'generating' : false, 2500);
      }
    }
  });

  const setPlanData = useCallback(
    (plan: Plan, headers: Headers) => {
      queryClient.setQueryData(getGetPlanQueryKey(projectId), {
        status: 200 as const,
        data: plan,
        headers
      });
    },
    [projectId, queryClient]
  );

  const updateProject = useUpdateProject();
  const handleStartFromQueue = async () => {
    try {
      await updateProject.mutateAsync({projectId, data: {queued: false}});
      await Promise.all([
        queryClient.invalidateQueries({queryKey: getGetProjectQueryKey(projectId)}),
        queryClient.invalidateQueries({queryKey: getListProjectsQueryKey()}),
        queryClient.invalidateQueries({queryKey: getGetTodayQueryKey()})
      ]);
    } catch {
      // Server state remains unchanged on error.
    }
  };

  const project = projectQuery.data?.status === 200 ? projectQuery.data.data : undefined;
  const assessment = assessmentQuery.data?.status === 200 ? assessmentQuery.data.data : undefined;
  const plan = planQuery.data?.status === 200 ? planQuery.data.data : undefined;

  usePageHeader({
    back: {to: '/', label: 'بازگشت به امروز'},
    title: project ? <BidiText>{project.title}</BidiText> : 'پروژه'
  });

  const hasProcessingSources =
    project?.sources.some((source) => source.status === 'queued' || source.status === 'processing') ?? false;

  const isPlanNotFound = planQuery.error?.status === 404;
  const isAssessmentNotFound = assessmentQuery.error?.status === 404;

  if (projectQuery.isPending) {
    return (
      <section className="motion-fade flex flex-col gap-6">
        <div className="h-6 w-24 animate-pulse rounded-full bg-line/60" />
        <div className="h-10 w-2/3 animate-pulse rounded-2xl bg-line/60" />
        <div className="h-10 w-full animate-pulse rounded-2xl bg-line/40" />
        <Card className="h-56 animate-pulse bg-surface/70" />
      </section>
    );
  }

  if (projectQuery.error || !project) {
    const isNotFound = projectQuery.error?.status === 404;
    return (
      <section className="mx-auto flex max-w-2xl flex-col gap-6">
        <Card className="flex flex-col items-start gap-4 p-6">
          <div className="flex items-center gap-2 text-danger">
            <AlertCircle className="size-5 shrink-0" />
            <h1 className="font-bold">
              {isNotFound ? 'این پروژه پیدا نشد' : 'دریافت اطلاعات پروژه انجام نشد'}
            </h1>
          </div>
          {projectQuery.error && <p className="text-sm text-ink-soft">{projectQuery.error.message}</p>}
          <div className="flex flex-wrap gap-2">
            {!isNotFound && (
              <Button type="button" variant="outline" size="sm" onPress={() => void projectQuery.refetch()}>
                <RefreshCw className="size-3.5" />
                تلاش دوباره
              </Button>
            )}
            <Link
              to="/"
              className="inline-flex h-9 items-center justify-center rounded-full bg-ink px-4 text-sm font-bold text-paper"
            >
              برگشت به امروز
            </Link>
          </div>
        </Card>
      </section>
    );
  }

  const isLoadingMain =
    (planQuery.isPending && !isPlanNotFound) || (assessmentQuery.isPending && !isAssessmentNotFound);
  const planFetchError = planQuery.error && !isPlanNotFound ? planQuery.error : null;

  return (
    <section className="motion-reveal flex flex-col gap-7 lg:gap-8">
      <ProjectHeader
        project={project}
        hasCompletedAssessment={assessment?.status === 'completed'}
        canRebuildPlan={Boolean(plan && assessment?.status === 'completed' && plan.status !== 'generating')}
        completedSteps={plan?.completedSteps ?? 0}
        onPlanCreated={setPlanData}
      />

      {project.status === 'queued' && (
        <Card className="flex flex-wrap items-center justify-between gap-4 border-line bg-paper/70 px-5 py-4">
          <div className="flex min-w-0 items-start gap-3">
            <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-surface text-ink-soft ring-1 ring-line">
              <Clock className="size-4" />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="text-sm font-bold text-ink">این پروژه در صف انتظار است</p>
              <p className="text-xs leading-relaxed text-ink-soft">
                {project.startAfterProjectId && project.startAfterProjectTitle ? (
                  <>
                    به‌محض تمام شدن پروژه‌ی{' '}
                    <Link
                      to="/projects/$projectId"
                      params={{projectId: project.startAfterProjectId}}
                      className="font-bold text-ink underline decoration-line underline-offset-4 transition hover:text-accent"
                    >
                      <BidiText>{project.startAfterProjectTitle}</BidiText>
                    </Link>
                    ، این پروژه به‌صورت خودکار وارد برنامه‌ی امروزت می‌شود. تا آن زمان می‌توانی منابعش را آماده
                    کنی.
                  </>
                ) : (
                  'این پروژه فعلاً در برنامه‌ی امروزت نمایش داده نمی‌شود. هر زمان آماده بودی می‌توانی شروعش کنی یا از منوی پروژه آن را به پایان پروژه‌ی دیگری گره بزنی.'
                )}
              </p>
            </div>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            isDisabled={updateProject.isPending}
            onPress={() => void handleStartFromQueue()}
          >
            {updateProject.isPending ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Play className="size-3.5" />
            )}
            شروع از همین الان
          </Button>
        </Card>
      )}

      <ProjectJourney hasProcessingSources={hasProcessingSources} assessment={assessment} plan={plan} />

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_19rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className="min-w-0">
          {isLoadingMain ? (
            <Card className="h-56 animate-pulse bg-surface/70" />
          ) : planFetchError ? (
            <Card className="flex flex-col items-start gap-4 p-6">
              <div className="flex items-center gap-2 text-danger">
                <AlertCircle className="size-5 shrink-0" />
                <h2 className="font-bold">دریافت برنامه انجام نشد</h2>
              </div>
              <p className="text-sm text-ink-soft">{planFetchError.message}</p>
              <Button type="button" variant="outline" size="sm" onPress={() => void planQuery.refetch()}>
                <RefreshCw className="size-3.5" />
                تلاش دوباره
              </Button>
            </Card>
          ) : plan?.status === 'ready' ? (
            <ProjectPlanView projectId={project.id} plan={plan} focusStepId={focusStepId} />
          ) : (
            <ProjectNextAction
              projectId={project.id}
              projectGoal={project.goal}
              projectDailyMinutes={project.dailyMinutes}
              projectStudyDaysPerWeek={project.studyDaysPerWeek}
              projectTargetDate={project.targetDate}
              sources={project.sources}
              hasProcessingSources={hasProcessingSources}
              assessment={assessment}
              plan={plan}
              onPlanUpdated={setPlanData}
              isPlanPollingPaused={planPoll.isTimedOut}
              isCheckingPlan={planQuery.isFetching}
              onManualCheckPlan={() => planPoll.checkNow(() => planQuery.refetch())}
            />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-4">
          <ProjectProgressPanel projectId={project.id} />
          <ProjectPlanReviewsPanel projectId={project.id} planReady={plan?.status === 'ready'} />
          <ProjectPracticePanel projectId={project.id} />
          <SourcesSidePanel
            projectId={project.id}
            projectGoal={project.goal}
            sources={project.sources}
            hasProcessingSources={hasProcessingSources}
          />
          <ProjectNotebookPanel projectId={project.id} />
        </div>
      </div>
    </section>
  );
}
