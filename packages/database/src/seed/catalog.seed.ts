import {
  CUSTOMER_STEP_TITLES,
  DEFAULT_MESSAGE_TEMPLATES,
  DEFAULT_MILESTONES,
  DEFAULT_SUBSIDY_RULES,
  DEFAULT_TASK_LIBRARY,
  STEP_MESSAGE_DEFAULTS,
  taskDescription,
} from '@oneohm/domain';
import type { Database } from '../client';
import {
  discoms,
  messageTemplates,
  paymentPlans,
  products,
  subsidyRules,
  taskTemplates,
} from '../schema';
import { STARTER_PRODUCTS } from './starter-products';

const rupees = (value: number) => value * 100;

/** DISCOMs named in the PRD (3.16). */
const DISCOMS = [
  {
    code: 'MSEDCL',
    name: 'Maharashtra State Electricity Distribution Co. Ltd.',
    state: 'Maharashtra',
    expectedDays: 30,
  },
  { code: 'TATA', name: 'Tata Power (Mumbai)', state: 'Maharashtra', expectedDays: 30 },
  { code: 'ADANI', name: 'Adani Electricity Mumbai', state: 'Maharashtra', expectedDays: 30 },
  { code: 'BEST', name: 'BEST Undertaking', state: 'Maharashtra', expectedDays: 30 },
];

/**
 * Starter products go only into an empty catalog. The seed runs on every deploy: once
 * OneOhm's own products are in, removed starters must not come back with made-up prices.
 */
async function seedStarterProducts(db: Database): Promise<void> {
  const [existing] = await db.select({ id: products.id }).from(products).limit(1);
  if (existing) return;
  await db.insert(products).values(
    STARTER_PRODUCTS.map((product) => ({
      sku: product.sku,
      name: product.name,
      brand: product.brand,
      category: product.category,
      unit: product.unit,
      wattageWp: 'wattageWp' in product ? product.wattageWp : null,
      ratedW: 'ratedW' in product ? product.ratedW : null,
      capacityWh: 'capacityWh' in product ? product.capacityWh : null,
      phase: 'phase' in product ? product.phase : null,
      technology: 'technology' in product ? product.technology : null,
      dcr: 'dcr' in product ? product.dcr : false,
      pricePaise: rupees(product.price),
      costPaise: rupees(product.cost),
      taxRateBp: product.tax,
    })),
  );
}

export async function seedCatalog(db: Database): Promise<void> {
  await db.insert(discoms).values(DISCOMS).onConflictDoNothing();
  await seedStarterProducts(db);

  const existingRules = await db.select({ id: subsidyRules.id }).from(subsidyRules).limit(1);
  if (existingRules.length === 0) {
    await db.insert(subsidyRules).values(
      DEFAULT_SUBSIDY_RULES.map((rule) => ({
        category: rule.category,
        validFrom: rule.validFrom,
        slabs: rule.slabs,
        capPaise: rule.capPaise,
        perHouseholdWp: rule.perHouseholdWp ?? null,
        maxEligibleWp: rule.maxEligibleWp ?? null,
      })),
    );
  }

  await db
    .insert(taskTemplates)
    .values(
      DEFAULT_TASK_LIBRARY.map((template, position) => ({
        key: template.key,
        title: template.title,
        description: template.description ?? taskDescription(template.key),
        stage: template.stage,
        roleKey: template.roleKey,
        offsetDays: template.offsetDays,
        durationDays: template.durationDays,
        dependsOn: [...template.dependsOn],
        conditions: template.when ?? null,
        waitingParty: template.waitingParty,
        customerVisible: template.customerVisible,
        notifyCustomer: template.notifyCustomer,
        approval: template.approval,
        reviewer: template.reviewer ?? 'approvers',
        evidence: [...template.evidence],
        captures: [...template.captures],
        onComplete: template.onComplete ?? null,
        confirmAssignee: template.confirmAssignee ?? false,
        escalateAfterDays: template.escalateAfterDays ?? null,
        reports: [...(template.reports ?? [])],
        // Customer-facing words and message (PRD 5.2, 6.2); internal steps have none.
        customerTitle: CUSTOMER_STEP_TITLES[template.key] ?? null,
        ...STEP_MESSAGE_DEFAULTS[template.key],
        position,
      })),
    )
    .onConflictDoNothing();

  // Owners may have changed these in Settings, so existing rows are left alone.
  await db
    .insert(messageTemplates)
    .values(
      DEFAULT_MESSAGE_TEMPLATES.map((template) => ({
        key: template.key,
        audience: template.audience,
        metaName: template.key,
        fields: [...template.fields],
        preview: template.preview,
      })),
    )
    .onConflictDoNothing();

  // The standard terms, once; owners add or change plans in Settings.
  const [plan] = await db.select({ id: paymentPlans.id }).from(paymentPlans).limit(1);
  if (!plan)
    await db.insert(paymentPlans).values({
      name: 'Standard 25 / 65 / 10',
      steps: DEFAULT_MILESTONES.map((step) => ({ ...step })),
      isDefault: true,
    });
}
