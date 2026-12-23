import type { LeadDetail } from '@oneohm/api-contracts';
import {
  customerActions,
  type DatabaseExecutor,
  leadActivities,
  leads,
  notify,
  users,
} from '@oneohm/database';
import { effectiveStep, type LeadStage, type LeadStep } from '@oneohm/domain';
import { and, eq, notInArray, sql } from 'drizzle-orm';
import type { Actor } from '../../common/auth/actor';
import { interestChangeNote } from './lead-interest-history';
import { STAGE_LABEL } from './lead-labels';
import { loadLeadSteps, movedNote } from './lead-steps-read';
import { type LeadPatch, type lostColumns, lostNote } from './lead-update';

type ActivityKind = 'note' | 'call' | 'visit' | 'whatsapp' | 'stage_change' | 'follow_up';

/** One line on the lead's timeline; `internal` keeps it from the reseller. */
export async function logLead(
  db: DatabaseExecutor,
  leadId: string,
  userId: string | null,
  kind: ActivityKind,
  note: string,
  internal = false,
): Promise<void> {
  await db.insert(leadActivities).values({ leadId, userId, kind, note, internal });
  // A call written on the lead is the call the customer asked for (a "To call" ask is done).
  if (kind === 'call')
    await db
      .update(customerActions)
      .set({ status: 'closed', closedAt: new Date(), updatedAt: new Date() })
      .where(
        and(
          eq(customerActions.type, 'callback'),
          eq(customerActions.status, 'received'),
          // The lead's customer, or the customer with the lead's number (a lead not linked yet).
          sql`${customerActions.customerId} in (select c.id from customers c, leads l where l.id = ${leadId} and (c.id = l.customer_id or c.phone_e164 = l.phone_e164))`,
        ),
      );
}

/** Tells the new owner the lead is theirs, with a link to it. */
export function tellLeadOwner(
  db: DatabaseExecutor,
  owner: string,
  lead: { readonly id: string; readonly name: string; readonly city: string },
  by: string,
  words: { readonly title: string; readonly body: string } = {
    title: 'A lead is yours to follow up',
    body: `${lead.name}, ${lead.city}. From ${by}.`,
  },
): Promise<void> {
  return notify(
    db,
    { userId: owner },
    {
      kind: 'lead_assigned',
      ...words,
      subject: { type: 'lead', id: lead.id },
      dedupeKey: `lead_owner:${lead.id}:${owner}:${Date.now()}`,
    },
  );
}

export interface LeadChange {
  readonly patch: LeadPatch;
  readonly step: LeadStep | null;
  readonly stage: LeadStage;
  readonly lost: ReturnType<typeof lostColumns>;
  readonly owner: string | null | undefined;
}

/** The timeline lines for one update: the move (with why it was lost), follow-up, owner. */
export async function logLeadChanges(
  db: DatabaseExecutor,
  actor: Actor,
  current: LeadDetail,
  { patch, step, stage, lost, owner }: LeadChange,
): Promise<void> {
  const move = moveLine(current, { patch, step, stage, lost });
  if (move) await logLead(db, current.id, actor.userId, move.kind, move.note);
  const followUp = followUpNote(current, patch);
  if (followUp) await logLead(db, current.id, actor.userId, 'follow_up', followUp);
  const interest = await interestChangeNote(db, current, patch);
  if (interest) await logLead(db, current.id, actor.userId, 'note', interest, true);
  if (!owner || owner === current.owner?.id) return;
  const [person] = await db.select({ name: users.fullName }).from(users).where(eq(users.id, owner));
  const note = `Owner set to ${person?.name ?? 'someone new'}.`;
  await logLead(db, current.id, actor.userId, 'note', note, true);
  if (owner !== actor.userId) await tellLeadOwner(db, owner, current, actor.fullName);
}

/** The stage move (with why it was lost), or why a lost lead's revisit day changed. */
function moveLine(
  current: LeadDetail,
  { patch, step, stage, lost }: Omit<LeadChange, 'owner'>,
): { readonly kind: ActivityKind; readonly note: string } | null {
  const moved = movedNote(current, step, patch.stage);
  const lostNow = stage === 'lost' && current.stage !== 'lost';
  if (moved) {
    return { kind: 'stage_change', note: lostNow ? `${moved} ${lostNote(lost)}` : moved };
  }
  if (stage === 'lost' && patch.revisitOn !== undefined) {
    return { kind: 'follow_up', note: lostNote(lost) };
  }
  return null;
}

/** "Next action on <day> at <time>: <what>." when the day or time changed; else null. */
function followUpNote(current: LeadDetail, patch: LeadPatch): string | null {
  const day = patch.nextActionOn ?? current.nextActionOn;
  const time = patch.nextActionTime === undefined ? current.nextActionTime : patch.nextActionTime;
  const newDay = Boolean(patch.nextActionOn) && patch.nextActionOn !== current.nextActionOn;
  const newTime =
    patch.nextActionTime !== undefined && patch.nextActionTime !== current.nextActionTime;
  if (!day || !(newDay || newTime)) return null;
  const what = patch.nextActionNote ? `: ${patch.nextActionNote}` : '';
  const at = newDay && patch.nextActionTime === undefined ? '' : time ? ` at ${time}` : '';
  return `Next action on ${day}${at}${what}.`;
}

/**
 * A move the system makes on its own (a person's first contact, a quotation sent, a
 * quotation accepted), written to the timeline with why. `note` says what happened; the
 * move is added when the stage changes. Only a new lead becomes contacted, and a lead past
 * new is left alone without a line; sending never pulls a lead back from won, and never
 * reopens a lost lead.
 */
export async function autoMoveLead(
  db: DatabaseExecutor,
  leadId: string,
  /** Null when the customer did it themselves (accepting on WhatsApp). */
  userId: string | null,
  stage: 'contacted' | 'quoted' | 'won',
  note: string,
): Promise<void> {
  const [lead] = await db
    .select({ stage: leads.stage, stepKey: leads.stepKey })
    .from(leads)
    .where(eq(leads.id, leadId))
    .limit(1);
  if (!lead) return;
  const blocked = stage === 'quoted' ? ['quoted', 'won', 'lost'] : ['won'];
  if (stage === 'contacted' && lead.stage !== 'new') return;
  if (blocked.includes(lead.stage)) {
    await logLead(db, leadId, userId, 'note', note);
    return;
  }
  const steps = await loadLeadSteps(db);
  const from = effectiveStep(steps, lead.stage, lead.stepKey);
  const to = effectiveStep(steps, stage, null);
  await db
    .update(leads)
    .set({
      stage,
      stepKey: null,
      ...(stage === 'won'
        ? { wonAt: new Date(), lostReasonKey: null, lostReason: null, revisitOn: null }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(leads.id, leadId));
  const moved = `Moved from ${from?.name ?? STAGE_LABEL[lead.stage]} to ${to?.name ?? STAGE_LABEL[stage]}.`;
  await logLead(db, leadId, userId, 'stage_change', `${note} ${moved}`);
}

/** A person answered this number on WhatsApp: its new leads are contacted. */
export async function contactLeadsByPhone(
  db: DatabaseExecutor,
  phone: string,
  userId: string,
): Promise<void> {
  const fresh = await db
    .select({ id: leads.id })
    .from(leads)
    .where(and(eq(leads.phoneE164, phone), eq(leads.stage, 'new')));
  for (const lead of fresh) {
    await autoMoveLead(db, lead.id, userId, 'contacted', 'First WhatsApp reply by the team.');
  }
}

/**
 * A next action the system sets for the lead's owner (follow up a sent quote, start the
 * project of an accepted one), with its timeline line. `openOnly` leaves a won or lost
 * lead alone, and a lead already on this very step keeps its day; false when nothing was set.
 */
export async function setLeadNextAction(
  db: DatabaseExecutor,
  leadId: string,
  userId: string | null,
  next: { readonly on: string; readonly note: string; readonly openOnly?: boolean },
): Promise<boolean> {
  const [set] = await db
    .update(leads)
    .set({
      nextActionOn: next.on,
      nextActionTime: null,
      nextActionNote: next.note,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(leads.id, leadId),
        sql`${leads.nextActionNote} is distinct from ${next.note}`,
        next.openOnly ? notInArray(leads.stage, ['won', 'lost']) : undefined,
      ),
    )
    .returning({ id: leads.id });
  if (!set) return false;
  await logLead(db, leadId, userId, 'follow_up', `Next action on ${next.on}: ${next.note}.`);
  return true;
}

/** The system's next action is done (the project of an accepted quote exists), or not needed. */
export async function clearLeadNextAction(
  db: DatabaseExecutor,
  leadId: string,
  userId: string | null,
  note: string,
  outcome: 'Done' | 'Not needed' = 'Done',
): Promise<void> {
  const [cleared] = await db
    .update(leads)
    .set({ nextActionOn: null, nextActionTime: null, nextActionNote: null, updatedAt: new Date() })
    .where(and(eq(leads.id, leadId), eq(leads.nextActionNote, note)))
    .returning({ id: leads.id });
  if (cleared) await logLead(db, leadId, userId, 'follow_up', `${outcome}: ${note}.`);
}
