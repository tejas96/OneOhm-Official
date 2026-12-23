import type { DatabaseExecutor } from '@oneohm/database';
import { noticeCustomer, queueCustomerMessage } from '@oneohm/database';
import { languageOfPhone } from '../documents/document-request-messages';
import { chatOpenFor, type SendContext } from '../send-to-customer/send-context';
import { deliverRouted, templateOn, wasDelivered } from '../send-to-customer/send-deliver';
import type { Built } from '../send-to-customer/send-messages';
import { inLanguage } from '../whatsapp/assistant/language';
import { conversationForPhone, queueReply } from '../whatsapp/chat-store';
import { dayWords } from './visit-messages';
import type { VisitTarget } from './visit-reads';
import { VISIT_WORDS, workWords } from './visit-words';

/** Who a visit message goes to: the customer's number, language and whether the chat is open. */
export async function visitContext(
  db: DatabaseExecutor,
  target: Pick<
    VisitTarget,
    'customerId' | 'customerName' | 'phone' | 'projectId' | 'leadId' | 'taskId' | 'serviceRequestId'
  >,
): Promise<SendContext> {
  return {
    // A lead booked before it is a customer has no record yet: '' marks it (see tellVisit).
    customerId: target.customerId ?? '',
    customerName: target.customerName,
    phone: target.phone,
    language: await languageOfPhone(db, target.phone),
    projectId: target.projectId,
    projectCode: null,
    leadId: target.leadId,
    taskId: target.taskId,
    serviceRequestId: target.serviceRequestId,
    place: { customer: true, project: false, lead: false, task: false },
    chatOpen: await chatOpenFor(db, target.phone),
  };
}

/**
 * Tells the customer in their language: the chat message inside the 24-hour window, else the
 * approved template (whose quick reply opens the chat step). One key, one message. Answers
 * whether the customer hears of it: not when the template is switched off (QA A-21).
 */
export async function tellVisit(
  tx: DatabaseExecutor,
  ctx: SendContext,
  build: () => Built,
  key: string,
  userId: string | null,
): Promise<boolean> {
  const built = await inLanguage(ctx.language, async () => build());
  if (ctx.customerId)
    return wasDelivered(tx, built, await deliverRouted(tx, ctx, built, key, userId));
  // A lead without a customer record: its WhatsApp chat while open, else the approved template.
  if (ctx.chatOpen) {
    const chat = await conversationForPhone(tx, ctx.phone);
    for (const [index, reply] of built.replies.entries())
      await queueReply(tx, chat, reply, userId, index === 0 ? key : `${key}:${index}`);
    return true;
  }
  const { template } = built;
  const queued = await queueCustomerMessage(tx, ctx.phone, template.key, template.payload, key);
  return queued && (await templateOn(tx, template.key));
}

/**
 * The cancel notice: in the chat while it is open, and always in the app inbox. Answers
 * whether it went on WhatsApp.
 */
export async function tellCancelled(
  tx: DatabaseExecutor,
  ctx: SendContext,
  given: { kind: Parameters<typeof workWords>[0]; home: string },
  key: string,
): Promise<boolean> {
  const body = await inLanguage(ctx.language, async () =>
    VISIT_WORDS.cancelled(workWords(given.kind), given.home),
  );
  if (ctx.chatOpen) {
    const chat = await conversationForPhone(tx, ctx.phone);
    await queueReply(tx, chat, { kind: 'text', body }, null, key);
  }
  await noticeCustomer(tx, ctx.phone, 'visit_cancelled', { home: given.home, body }, key);
  return ctx.chatOpen;
}

/** "Your visit on Fri 6 Nov: Ravi will call before coming." after the person who comes changed. */
export async function tellCrewChanged(
  tx: DatabaseExecutor,
  ctx: SendContext,
  given: { day: string; name: string; phone: string; key: string },
): Promise<void> {
  const body = await inLanguage(ctx.language, async () =>
    VISIT_WORDS.crewChanged(dayWords(given.day), given.name, given.phone),
  );
  if (ctx.chatOpen) {
    const chat = await conversationForPhone(tx, ctx.phone);
    await queueReply(tx, chat, { kind: 'text', body }, null, given.key);
  }
  await noticeCustomer(tx, ctx.phone, 'visit_crew_changed', { body }, given.key);
}
