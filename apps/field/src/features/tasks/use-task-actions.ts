import type { ProjectTask } from '@oneohm/api-contracts';
import type { WaitingParty } from '@oneohm/domain';
import { ApiError, describeError, NetworkError, unwrap } from '@oneohm/mobile-ui';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { api, keys } from '@/api/api';
import { type ToastOptions, useToast } from '@/components/toast';
import { TASK } from '@/copy/tasks';
import { resendPendingPin } from '@/features/site/use-pending-pin';
import { activityKey } from './task-timeline';

/**
 * Start, wait, complete and approve; managers move the due date, reviewers send work back
 * and anyone working it posts an update. Each refreshes the list and the task's activity.
 */
export function useTaskActions(task: ProjectTask) {
  const client = useQueryClient();
  const toast = useToast();
  const params = { id: task.id };
  const settle = (message: string, options?: ToastOptions) => (updated: ProjectTask) => {
    client.setQueryData<ProjectTask[]>(keys.tasks, (current) =>
      current?.map((item) => (item.id === updated.id ? updated : item)),
    );
    client.setQueryData<ProjectTask>(keys.task(updated.id), updated);
    toast(message, options);
    // Refresh in the background; a finished task leaves the list once the screen has closed.
    void client.invalidateQueries({ queryKey: keys.tasks });
    void client.invalidateQueries({ queryKey: activityKey(updated.id) });
  };
  // A "no" can mean someone else changed the task (finished it on the web): read it again,
  // so the screen shows how it stands now instead of a button that cannot work (QA A-86).
  const reload = (error: unknown) => {
    if (!(error instanceof ApiError) || error instanceof NetworkError) return;
    void client.invalidateQueries({ queryKey: keys.task(task.id) });
    void client.invalidateQueries({ queryKey: keys.tasks });
    void client.invalidateQueries({ queryKey: activityKey(task.id) });
  };
  // The footer buttons sit far from the error box above the form; a toast shows it wherever
  // the person has scrolled to.
  const failed = (error: unknown) => {
    toast(describeError(error), { tone: 'error' });
    reload(error);
  };

  const start = useMutation({
    mutationFn: () => unwrap(api.tasks.startTask({ params })),
    onSuccess: settle(TASK.done.started),
    onError: failed,
  });
  const wait = useMutation({
    mutationFn: (input: { party: WaitingParty; note: string }) =>
      unwrap(
        api.tasks.markWaiting({
          params,
          body: { party: input.party, note: input.note.trim() || null },
        }),
      ),
    onSuccess: settle(TASK.done.waiting),
    onError: reload,
  });
  const complete = useMutation({
    mutationFn: async (input: { facts: Record<string, string>; note: string }) => {
      // A roof pin kept on the phone for want of signal goes first (design 9).
      const refused = await resendPendingPin(task.id, client);
      if (refused) toast(refused, { tone: 'error' });
      return unwrap(
        api.tasks.completeTask({
          params,
          body: {
            facts: Object.fromEntries(
              Object.entries(input.facts).filter(([, value]) => value.trim().length > 0),
            ),
            note: input.note.trim() || null,
          },
        }),
      );
    },
    // A finished task gets the small success illustration (PRD 9.2).
    onSuccess: (updated) =>
      updated.status === 'in_review'
        ? settle(TASK.done.review)(updated)
        : settle(TASK.done.completed, { illustration: 'success' })(updated),
    onError: failed,
  });
  const approve = useMutation({
    mutationFn: () => unwrap(api.tasks.approveTask({ params })),
    onSuccess: settle(TASK.done.approved, { illustration: 'success' }),
    onError: failed,
  });
  const reschedule = useMutation({
    mutationFn: (input: { dueDate: string; reason: string }) =>
      unwrap(api.tasks.rescheduleTask({ params, body: { ...input, reason: input.reason.trim() } })),
    onSuccess: settle(TASK.done.rescheduled),
    onError: reload,
  });
  const sendBack = useMutation({
    mutationFn: (reason: string) =>
      unwrap(api.tasks.returnTask({ params, body: { reason: reason.trim() } })),
    onSuccess: settle(TASK.done.returned),
    onError: reload,
  });
  const postUpdate = useMutation({
    mutationFn: (note: string) =>
      unwrap(api.tasks.postTaskUpdate({ params, body: { note: note.trim() } })),
    onSuccess: settle(TASK.done.updated),
    onError: reload,
  });
  return { start, wait, complete, approve, reschedule, sendBack, postUpdate };
}
