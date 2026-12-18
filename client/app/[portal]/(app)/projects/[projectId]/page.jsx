'use client';

import { Suspense, useState } from 'react';
import Link, { usePortalRouter } from '@/components/link';
import { useParams, useSearchParams } from 'next/navigation';
import { Check, Download, FileDown, Flag, Hash, Info, Pencil, X } from 'lucide-react';
import { AssignTask } from '@/components/assign-task';
import { Feed } from '@/components/feed';
import { Facts, Roadmap } from '@/components/project-overview';
import { ProjectSetup } from '@/components/project-setup';
import {
  Confirm,
  ErrorNote,
  Field,
  Form,
  Loading,
  Status,
  useAction,
  useLoad,
} from '@/components/shared';
import { SignCard, SignatureList } from '@/components/signing';
import { Team } from '@/components/team';
import { TeamMeeting } from '@/components/team-meeting';
import { UpcomingMeetings } from '@/components/upcoming-meetings';
import { Workflow } from '@/components/workflow';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, fileUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { PROJECT_STATUS, formatDateTime, meetingStatus } from '@/lib/labels';

const TAB_STYLE =
  'rounded-full px-6 text-sm data-active:bg-primary data-active:text-primary-foreground data-active:shadow-md data-active:shadow-primary/30 data-active:ring-0 dark:data-active:bg-primary dark:data-active:text-primary-foreground';

function Agreement({ project, isLead, onChange }) {
  const base = `/projects/${project._id}`;
  const [editing, setEditing] = useState(false);
  const isDraft = project.status === 'draft';

  async function save(form) {
    const changes = Object.fromEntries(
      Object.entries(form).filter(([key, value]) => value !== project[key]),
    );
    if (isDraft) await api(base, { method: 'PATCH', body: changes });
    else await api(`${base}/amend`, { method: 'POST', body: { changes } });
    setEditing(false);
    await onChange();
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Agreement</CardTitle>
        {isLead && project.status !== 'completed' && (
          <CardAction>
            <Button variant="outline" size="sm" onClick={() => setEditing(!editing)}>
              {!editing && <Pencil />}
              {editing ? 'Cancel' : 'Edit'}
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent>
        {editing ? (
          <Form
            onSubmit={save}
            submitLabel={isDraft ? 'Save' : 'Save and ask everyone to sign again'}
            success="Saved"
          >
            {!isDraft && (
              <p className="rounded-xl bg-brand-3/10 p-3 text-sm text-brand-6 ring-1 ring-brand-4/25">
                Saving a change cancels the current signatures. Everyone must sign again.
              </p>
            )}
            <Field
              label="Project name"
              name="title"
              defaultValue={project.title}
              required
            />
            <Field
              label="What is the project about?"
              name="description"
              multiline
              rows={6}
              defaultValue={project.description}
              required
            />
            <Field
              label="Final deadline"
              name="deadline"
              type="date"
              defaultValue={project.deadline}
              required
            />
          </Form>
        ) : (
          <div className="max-h-40 overflow-y-auto rounded-xl border-l-4 border-brand-4/70 bg-surface-2 px-3 py-2.5 text-sm leading-6 whitespace-pre-wrap text-foreground">
            {project.description}
          </div>
        )}
        {project.signedVersions.length > 0 && (
          <Button asChild variant="outline" size="sm" className="mt-3">
            <a href={fileUrl(`${base}/pdf`)}>
              <Download /> Signed copy (PDF)
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  );
}

function MeetingList({ projectId, meetings }) {
  const nextId = meetings.find((m) => meetingStatus(m).label === 'Upcoming')?._id;
  if (meetings.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-edge p-8 text-center text-brand-6">
        No meetings. They start 7 days after the last signature and stop at the deadline.
      </p>
    );
  }
  return meetings.map((m) => (
    <Link
      key={m._id}
      href={`/projects/${projectId}/meetings/${m._id}`}
      className={`group flex flex-wrap items-center gap-4 rounded-2xl border bg-surface p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-brand-4/40 hover:shadow-md shadow-black/15 ${
        m._id === nextId ? 'border-brand-4/50 bg-surface-2' : 'border-line'
      }`}
    >
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
        W{m.weekNumber}
      </span>
      <span className="min-w-0 flex-1">
        <strong className="block text-base">Week {m.weekNumber}</strong>
        <span className="text-sm text-brand-6">{formatDateTime(m.scheduledAt)}</span>
      </span>
      <span className="flex gap-2">
        {m._id === nextId && <Status label="Next" tone="info" />}
        <Status {...meetingStatus(m)} />
      </span>
    </Link>
  ));
}

function Channel() {
  const { projectId } = useParams();
  const requested = useSearchParams().get('tab');
  const router = usePortalRouter();
  const { user } = useAuth();
  const base = `/projects/${projectId}`;
  const { data, error, reload } = useLoad(async () => {
    const [detail, meetings] = await Promise.all([api(base), api(`${base}/meetings`)]);
    return { ...detail, ...meetings };
  }, [base]);
  const action = useAction();

  if (!data) {
    return (
      <div className="p-6">
        <Loading error={error} />
      </div>
    );
  }
  const { project, members, myRole, meetings } = data;
  const { status } = project;
  const isLead = myRole === 'lead';
  const isActive = status === 'active';
  const mustSign =
    status === 'pending_signatures' && project.pendingSignerIds.includes(user.id);
  const canAssign = isActive && ['lead', 'member'].includes(myRole);
  const hasMeetings = project.signedVersions.length > 0;
  const isBoss = user.globalRole === 'admin' || user.canAssignWork;
  const canSchedule =
    isBoss && status !== 'completed' && ['lead', 'member'].includes(myRole);

  const defaultTab = ['draft', 'pending_signatures'].includes(status)
    ? 'about'
    : 'updates';
  const allowed = ['updates', 'about', 'workflow', ...(hasMeetings ? ['meetings'] : [])];
  const tab = allowed.includes(requested) ? requested : defaultTab;
  const setTab = (value) => router.replace(`${base}?tab=${value}`, { scroll: false });

  const post = (path, success) =>
    action.run(async () => {
      await api(`${base}/${path}`, { method: 'POST' });
      await reload();
    }, success);

  // A draft is a set-up job: lead it step by step instead of showing a dashboard.
  if (status === 'draft' && isLead) {
    return (
      <ProjectSetup
        project={project}
        members={members}
        onChange={reload}
        onSend={() => post('request-signoff', 'Sent for signing')}
        busy={action.busy}
      />
    );
  }

  let notice = null;
  if (status === 'draft') {
    notice = isLead
      ? 'This is a draft. Check the text and team, then send it for signing.'
      : 'The admin is still writing this project.';
  } else if (status === 'pending_signatures') {
    notice = mustSign
      ? 'Your signature is needed. Read the agreement and sign it.'
      : `Waiting for ${project.pendingSignerIds.length} signature(s).`;
  }

  return (
    <Tabs value={tab} onValueChange={setTab} className="flex h-full flex-col gap-0">
      <header className="space-y-4 border-b border-line bg-surface/70 px-6 pt-5 pb-4">
        <div className="flex flex-wrap items-center gap-4">
          <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/30">
            <Hash className="size-7" />
          </span>
          <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
            <h1 className="font-heading text-3xl leading-none font-extrabold tracking-tight">
              {project.title}
            </h1>
            {status === 'active' && (
              <span
                title="Active"
                aria-label="Active"
                className="grid size-8 place-items-center rounded-full bg-emerald-500 text-white shadow-md shadow-emerald-500/30"
              >
                <Check className="size-5" strokeWidth={3} />
              </span>
            )}
            {status === 'completed' && (
              <span
                title="Closed"
                aria-label="Closed"
                className="grid size-8 place-items-center rounded-full bg-red-500 text-white shadow-md shadow-red-500/30"
              >
                <X className="size-5" strokeWidth={3} />
              </span>
            )}
            {!['active', 'completed'].includes(status) && (
              <Status {...PROJECT_STATUS[status]} />
            )}
            <TabsList className="h-11 rounded-full p-1">
              {[
                ['updates', 'Updates'],
                ['workflow', 'Workflow'],
                ...(hasMeetings ? [['meetings', 'Meetings']] : []),
                ['about', 'About'],
              ].map(([value, label]) => (
                <TabsTrigger key={value} value={value} className={TAB_STYLE}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <div className="ml-auto flex flex-wrap items-center gap-3">
            {isLead && isActive && (
              <Confirm
                trigger={
                  <Button
                    size="sm"
                    disabled={action.busy}
                    className="bg-red-600 text-white hover:bg-red-700"
                  >
                    <Flag /> Mark project finished
                  </Button>
                }
                title="Mark this project finished?"
                description="Future meetings are removed. This cannot be undone."
                confirmLabel="Finish project"
                onConfirm={() => post('complete', 'Project finished')}
              />
            )}
            {canAssign && (
              <AssignTask projectId={projectId} members={members} onAssigned={reload} />
            )}
          </div>
        </div>

        {notice && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-ocean-cyan/30 bg-ocean-cyan/[0.08] p-2.5 pr-3">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
              <Info className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1 text-sm font-medium text-foreground">
              {notice}
            </span>
            {mustSign && tab !== 'about' && (
              <Button size="sm" onClick={() => setTab('about')}>
                Read and sign
              </Button>
            )}
            {isLead && status === 'draft' && (
              <Confirm
                trigger={
                  <Button size="sm" disabled={action.busy}>
                    Send for signing
                  </Button>
                }
                title="Send this project for signing?"
                description="Editing the draft stops here. Any later change means everyone signs again."
                confirmLabel="Send for signing"
                onConfirm={() => post('request-signoff', 'Sent for signing')}
              />
            )}
          </div>
        )}

        <ErrorNote error={error} />
      </header>

      <TabsContent value="updates" className="min-h-0 flex-1">
        <Feed projectId={projectId} canPost={Boolean(myRole)} />
      </TabsContent>
      <TabsContent value="workflow" className="min-h-0 flex-1">
        <Workflow
          projectId={projectId}
          project={project}
          members={members}
          canEdit={isLead && status !== 'completed'}
        />
      </TabsContent>
      {hasMeetings && (
        <TabsContent
          value="meetings"
          className="min-h-0 flex-1 overflow-y-auto px-6 py-5"
        >
          <div className="grid min-h-full gap-4 lg:h-full lg:grid-cols-2">
            {isBoss ? (
              <div className="flex min-h-0 flex-col gap-4">
                {canSchedule && <TeamMeeting projectId={projectId} />}
                <Button
                  asChild
                  size="lg"
                  className="h-16 w-full shrink-0 rounded-2xl text-lg"
                >
                  <a href={fileUrl(`${base}/updates-summary`)}>
                    <FileDown className="size-6" /> Summarize updates
                  </a>
                </Button>
              </div>
            ) : (
              (user.globalRole === 'admin' || user.canAssignWork) && (
                <UpcomingMeetings members={members} />
              )
            )}
            <section className="min-h-0 space-y-3 overflow-y-auto pr-1">
              <h2 className="text-lg font-bold">Meeting records</h2>
              <MeetingList projectId={projectId} meetings={meetings} />
            </section>
          </div>
        </TabsContent>
      )}
      <TabsContent
        value="about"
        className="min-h-0 flex-1 overflow-y-auto px-6 py-4 lg:overflow-hidden"
      >
        <div className="stagger mx-auto flex w-full max-w-[1500px] flex-col gap-4 lg:h-full">
          <div className="grid gap-4 lg:grid-cols-2">
            <Roadmap status={status} />
            <Facts
              project={project}
              members={members}
              meetings={meetings}
              hasMeetings={hasMeetings}
            />
          </div>
          <div className="grid gap-4 lg:min-h-0 lg:flex-1 lg:grid-cols-2">
            <div className="grid auto-rows-max content-start gap-4 pr-1 sm:grid-cols-2 lg:min-h-0 lg:overflow-y-auto">
              <Agreement project={project} isLead={isLead} onChange={reload} />
              {status !== 'draft' && (
                <SignatureList project={project} members={members} />
              )}
              {mustSign && (
                <div className="sm:col-span-2">
                  <SignCard
                    key={project.documentHash}
                    project={project}
                    onSigned={reload}
                  />
                </div>
              )}
            </div>
            <div className="space-y-4 pr-1 lg:min-h-0 lg:overflow-y-auto">
              <Team
                project={project}
                members={members}
                isLead={isLead}
                onChange={reload}
              />
            </div>
          </div>
        </div>
      </TabsContent>
    </Tabs>
  );
}

export default function ProjectPage() {
  return (
    <Suspense fallback={<Loading />}>
      <Channel />
    </Suspense>
  );
}
