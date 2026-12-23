'use client';

import type { QuotationDetail } from '@oneohm/api-contracts';
import { Button, Input, useToast } from '@oneohm/design-system/web';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  Check,
  Download,
  FilePen,
  FolderPlus,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { api, expectStatus } from '@/lib/api/api-client';
import { describeError } from '@/lib/api/api-error';
import { useCan } from '@/providers/current-user';
import { hasExpired, isOpen } from '../quotation-status';
import { AcceptDialog } from './accept-dialog';
import { CreateProjectDialog } from './create-project-dialog';
import { RejectDialog } from './reject-dialog';

type Step = 'approve' | 'send' | 'accept';

/** Each quotation shows only the next steps its status and the person's role allow. */
export function QuotationActions({ quotation }: { readonly quotation: QuotationDetail }) {
  const t = useTranslations('quotations.actions');
  const toast = useToast();
  const queryClient = useQueryClient();
  const canCreate = useCan('quotations.create');
  const canApprove = useCan('quotations.approve_discount');
  const canStartProject = useCan('projects.create');
  const [rejecting, setRejecting] = useState(false);
  const [starting, setStarting] = useState(false);
  const [accepting, setAccepting] = useState(false);
  useStartFromLink(quotation, canStartProject, setStarting);
  const [changed, setChanged] = useState('');
  const params = { params: { id: quotation.id } };

  const step = useMutation({
    mutationFn: (which: Step) => {
      if (which === 'approve') return expectStatus(api.quotations.approveDiscount(params), 200);
      if (which === 'send')
        return expectStatus(
          api.quotations.sendQuotation({
            ...params,
            body: changed ? { whatChanged: changed } : {},
          }),
          200,
        );
      return expectStatus(api.quotations.acceptQuotation(params), 200);
    },
    onSuccess: async (updated, which) => {
      queryClient.setQueryData(['quotation', quotation.id], updated);
      await queryClient.invalidateQueries({ queryKey: ['quotations'] });
      setAccepting(false);
      toast({ tone: 'success', title: t(`done.${which}`), reference: updated.number });
    },
    onError: (error) =>
      toast({ tone: 'error', title: t('failed'), description: describeError(error) }),
  });
  const busy = (which: Step) => step.isPending && step.variables === which;
  const open = isOpen(quotation.status);
  const pending = quotation.discountPendingApproval;
  const expired = hasExpired(quotation);
  const backedOut = quotation.status === 'accepted' && !quotation.projectId;

  return (
    <>
      <Button asChild variant="quiet" leadingIcon={<Download />}>
        <a
          href={`/api/v1/quotations/${quotation.id}/pdf?disposition=inline`}
          target="_blank"
          rel="noopener"
        >
          {t('pdf')}
        </a>
      </Button>
      {pending && canApprove && (
        <Button
          variant="primary"
          leadingIcon={<ShieldCheck />}
          pending={busy('approve')}
          disabled={step.isPending}
          onClick={() => step.mutate('approve')}
        >
          {t('approve')}
        </Button>
      )}
      {open && canCreate && (
        <>
          <Button asChild variant="quiet" leadingIcon={<FilePen />}>
            <Link href={`/quotations/new?from=${quotation.id}`}>{t('revise')}</Link>
          </Button>
          <Button
            variant="secondary"
            leadingIcon={<X />}
            disabled={step.isPending}
            onClick={() => setRejecting(true)}
          >
            {t('reject')}
          </Button>
          {quotation.revision > 1 && (
            <Input
              aria-label={t('whatChanged')}
              placeholder={t('whatChanged')}
              maxLength={200}
              value={changed}
              onChange={(event) => setChanged(event.target.value)}
            />
          )}
          <Button
            variant={quotation.status === 'draft' && !pending ? 'primary' : 'secondary'}
            leadingIcon={<Send />}
            pending={busy('send')}
            disabled={step.isPending || pending || expired}
            onClick={() => step.mutate('send')}
          >
            {quotation.status === 'sent' ? t('sendAgain') : t('send')}
          </Button>
          {/* The customer accepts what they were sent: a draft is sent first (QA F30). */}
          {quotation.status === 'sent' && (
            <Button
              variant={pending ? 'secondary' : 'primary'}
              leadingIcon={<Check />}
              disabled={step.isPending || pending || expired}
              onClick={() => setAccepting(true)}
            >
              {t('accept')}
            </Button>
          )}
        </>
      )}
      {/* The customer stepped back before a project started, or it was marked by mistake. */}
      {backedOut && canCreate && (
        <Button variant="secondary" leadingIcon={<X />} onClick={() => setRejecting(true)}>
          {t('reject')}
        </Button>
      )}
      {backedOut && canStartProject && (
        <Button variant="primary" leadingIcon={<FolderPlus />} onClick={() => setStarting(true)}>
          {t('createProject')}
        </Button>
      )}
      {quotation.projectId && (
        <Button asChild variant="primary" trailingIcon={<ArrowRight />}>
          <Link href={`/projects/${quotation.projectId}`}>{t('openProject')}</Link>
        </Button>
      )}
      <AcceptDialog
        quotation={quotation}
        open={accepting}
        onOpenChange={setAccepting}
        pending={busy('accept')}
        onConfirm={() => step.mutate('accept')}
      />
      <RejectDialog quotation={quotation} open={rejecting} onOpenChange={setRejecting} />
      <CreateProjectDialog quotation={quotation} open={starting} onOpenChange={setStarting} />
    </>
  );
}

/**
 * `?start=project` (the command centre's "Start project") opens the "Create project" form
 * once, only when this quote can still start one; the flag is then dropped from the URL.
 */
function useStartFromLink(
  quotation: QuotationDetail,
  allowed: boolean,
  open: (value: boolean) => void,
) {
  const params = useSearchParams();
  const router = useRouter();
  const asked = params.get('start') === 'project';
  const ready = quotation.status === 'accepted' && !quotation.projectId && allowed;
  useEffect(() => {
    if (!asked) return;
    if (ready) open(true);
    router.replace(`/quotations/${quotation.id}`, { scroll: false });
  }, [asked, ready, open, router, quotation.id]);
}
