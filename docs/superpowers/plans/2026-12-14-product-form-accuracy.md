# Product Form and Rate Card Accuracy Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A wrong product or rate card value is refused or shown before it is saved, and two people never overwrite each other silently.

**Architecture:** The rules live once, in `@oneohm/domain`: which boxes a category has, what is refused, what is unusual. The API enforces the refusals and the versions. The web form uses the same functions to show the right boxes, list the problems together, and ask "Save anyway" for unusual values.

**Tech Stack:** pnpm + turbo, TypeScript, NestJS 11, Drizzle (Postgres 17), ts-rest + zod contracts, Next.js + next-intl + Radix, vitest, Biome.

**Spec:** `docs/superpowers/specs/2026-12-14-product-form-accuracy-design.md`. Read it before any task. F-numbers and D-numbers below point to it.

## Global Constraints

- Work only in `/Volumes/works-space/oneohm-official/OneOhm-product-form`, branch `fix/product-form`. One PR. The owner merges it.
- Live is read only. Never start, stop, reset or remove HelioGrid or Movo containers. Never use the `oneohm-postgres` database.
- Keep existing test files green. Change an old assertion only where this plan names it.
- Source files stay at 250 lines or fewer. 16 files on main are already over; this branch adds none. Run `pnpm check:file-size` before each commit and compare with the list of Task 0.
- **"Full checks"** below always means: `pnpm lint && pnpm typecheck && pnpm test; pnpm check:file-size`. Never use `pnpm check`: it stops at the file-size step, before types and tests.
- **No other PR may merge to `main` before this one.** Each deploy runs the seed on live, and today's seed puts 10 fake starter products back (Task 0B).
- `exactOptionalPropertyTypes` and `noUncheckedIndexedAccess` are on. Write optional inputs as `name?: T | undefined`.
- All screen words go in `apps/web/messages/en-IN/*.json`: short, plain English.
- API additions are optional fields only. Installed mobile apps and open browser tabs must keep working.
- Money is integer paise, shares are basis points, sizes are watts or watt-hours.
- After a change in `packages/*`, run `pnpm turbo run build --filter=@oneohm/api-contracts... --filter=@oneohm/database...` before tests in `apps/*`.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A live inverter, imported without a type, gets only a cost price.** It must save with no new question, because the migration filled the type. Test: Task 4, `saves only a cost on an imported inverter`.
2. **The datasheet is uploaded while the form is open, then Save is pressed.** No false "someone changed it". Test: Task 4, `a datasheet upload does not make the open form stale`.
3. **The rate card reloads in the background while a person types** (the app reloads on window focus). The typing stays, and Save reports the clash. Test: Task 10, `keeps typing when a newer card arrives`.
4. **The migration is generated again after a merge with PR 18 or 19.** Drizzle skips a migration whose `when` is older than the last applied one, and a new file loses the hand-written UPDATE; both give no error. Tests: Task 3, `migration journal`; Task 4, `the migration gives every old inverter a type`.
5. **A person types the old way, `5000`, in the new kW box.** The form must warn that 5000 kW is unusual. Test: Task 5, `warns about an inverter of 5000 kW`.

## Files

| File | Job |
|---|---|
| `packages/domain/src/pricing/product-categories.ts` (new) | Categories sold, boxes and units per category, inverter types |
| `packages/domain/src/pricing/product-fields.ts` | Clearing and refusals, now from the table above |
| `packages/domain/src/pricing/product-warnings.ts` (new) | Unusual product values |
| `packages/domain/src/pricing/card-warnings.ts` (new) | Unusual rate card values |
| `packages/domain/src/pricing/rate-product-link.ts` (new) | Which product fits which rate line |
| `packages/database/src/seed/starter-products.ts` (new) | The starter list, moved out of `catalog.seed.ts` (244 lines) |
| `packages/database/migrations/0117_product_form.sql` (new) | `capacity_wh`, two `version` columns, inverter types |
| `apps/api/src/modules/catalog/product-admin.service.ts` (new) | Product create and update, moved out of `catalog-admin.service.ts` (223 lines) |
| `apps/api/src/modules/catalog/product-use.ts` (new) | Is a product already used? |
| `apps/web/src/lib/forms/unsaved.ts`, `apps/web/src/components/leave-guard.tsx` (new) | "Leave without saving?" |
| `apps/web/src/components/save-warnings.tsx` (new) | The amber list above Save |
| `apps/web/src/features/settings/products/product-draft.ts` (new) | Draft, category change, problems, request body |
| `apps/web/src/features/settings/products/save-step.ts` (new) | Decides: show problems, show warnings, or save |
| `apps/web/src/features/settings/products/product-list.ts` (new) | Search and filters |
| `apps/web/src/features/settings/rates/use-card-draft.ts` (new) | A draft that survives a background reload |
| `apps/api/test/acceptance/scenarios/94-product-form.acceptance.ts`, `94-rate-card.acceptance.ts` (new) | The proof through the real API and database |

---

### Task 0: Ready to work

**Files:** none changed.

- [ ] **Step 1: Install and build**

Run: `pnpm install --frozen-lockfile && pnpm turbo run build --filter=@oneohm/api... --output-logs=errors-only`
Expected: no error.

- [ ] **Step 2: Local settings for the acceptance suite**

Run: `cp ../OneOhm-Official/.env .env && git check-ignore .env`
Expected: prints `.env` (git ignores it). Never print or commit this file.

- [ ] **Step 3: Start only the local test containers, then take the baseline**

Run: `docker start oneohm-pg17 oneohm-object-store oneohm-temporal`, then the full checks, then `pnpm test:acceptance`.
Expected: lint, types and unit tests pass; the file-size step lists 16 files. Save that list and the acceptance totals. The suite recreates only the database `oneohm_acceptance`. Any scenario that fails here is a known failure; list it in the PR text.

---

### Task 0B: A deploy never brings starter products back (F38)

**Files:**
- Create: `packages/database/src/seed/starter-products.ts` (`STARTER_PRODUCTS` moves here unchanged), `apps/api/test/acceptance/scenarios/94-deploy-seed.acceptance.ts`
- Modify: `packages/database/src/seed/catalog.seed.ts`

**Why:** the live `migrate` job runs `migrate.cli.js` and then `seed.cli.js` on every deploy (`infrastructure/docker/Dockerfile:54`). `seedCatalog` adds the starter products unless their SKU exists. The import removed them, so the next deploy adds 10 active products with made-up prices.

- [ ] **Step 1: Failing test** `a deploy does not bring back a starter product that was removed`: rename the SKU `PNL-DCR-580` to `KEPT-580` in the acceptance database, run `packages/database/dist/seed/seed.cli.js` with `DATABASE_URL` set to `ACCEPTANCE_DATABASE_URL` (what a deploy runs), expect 0 products with the SKU `PNL-DCR-580`, and in `finally` first delete the row with the SKU `PNL-DCR-580` that the seed added, if any, then rename `KEPT-580` back.
- [ ] **Step 2: Run** `pnpm test:acceptance 94-deploy-seed`. Expected: FAIL, 1 product.
- [ ] **Step 3: Implement.** Insert `STARTER_PRODUCTS` only when `products` is empty, like `existingRules` in the same file.
- [ ] **Step 4: Run it again.** Expected: PASS. A new, empty database still gets all 10 (the whole suite depends on them).
- [ ] **Step 5: Commit** `fix(seed): a deploy never brings removed starter products back`

---

### Task 1: Number boxes that never change a number (F1, F2, F3)

**Files:**
- Modify: `apps/web/src/features/settings/number-text.ts`, `number-text.test.ts`, `number-input.tsx`
- Modify: `apps/web/src/features/settings/rates/decimal-input.tsx`

**Interfaces:**
- Produces: `isShorthand(raw: string): boolean`; `textOnFocus(text: string, value: number | null): string`; `textAfterChange(input: { text: string; value: number | null; unit: NumberUnit; editing: boolean }): string`. `readNumberText`, `toText` keep their signatures.

- [ ] **Step 1: Write the failing tests** in `number-text.test.ts`

```ts
it('never turns a decimal into a bigger whole number', () => {
  // Key by key, as a person types: the point stays, later digits do not enter.
  const typed = (keys: string) =>
    [...keys].reduce((text, key) => readNumberText(text + key, 'whole').text, '');
  expect(typed('3.3')).toBe('3.');
  expect(readNumberText(typed('3.3'), 'whole').value).toBe(3);
  expect(readNumberText(typed('547.5'), 'whole').value).toBe(547);
  expect(readNumberText('1,00,000.50', 'whole').value).toBe(1_00_000);
});

it('empties a box that holds 0 when a person enters it, and keeps it empty while they edit', () => {
  expect(textOnFocus('0', 0)).toBe('');
  expect(textOnFocus('24', 2_400)).toBe('24');
  expect(textAfterChange({ text: '', value: 0, unit: 'paise', editing: true })).toBe('');
  expect(textAfterChange({ text: '', value: 0, unit: 'paise', editing: false })).toBe('0');
  expect(textAfterChange({ text: '12.', value: 1_200, unit: 'paise', editing: true })).toBe('12.');
  expect(textAfterChange({ text: '12', value: 50_000, unit: 'paise', editing: true })).toBe('500');
});

it('does not read "1.2 lakh" as 1.2', () => {
  for (const raw of ['1.2 lakh', '1.2lac', '1.2L', '1.2 L', '2 crore', '2 cr', '5k', '5 thousand'])
    expect(isShorthand(raw)).toBe(true);
  for (const raw of ['5 kW', '₹12,720.50', 'Rs. 2,500', '550 Wp', '12 years'])
    expect(isShorthand(raw)).toBe(false);
});
```

In the old test `follows each unit`, change the `whole` line to `expect(readNumberText('3.5', 'whole')).toEqual({ text: '3.', value: 3 });`.

- [ ] **Step 2: Run it and see it fail**

Run: `pnpm --filter @oneohm/web exec vitest run src/features/settings/number-text.test.ts`
Expected: FAIL, `isShorthand is not a function`.

- [ ] **Step 3: Implement in `number-text.ts`**

- `cleanNumberText`: for a unit with 0 decimals keep the point and drop every digit after it.
- `isShorthand`: `/\d\s*(?:lakhs?|lacs?|l|crores?|cr|k|thousand)\b/i`.
- `textOnFocus`: `''` when `value === 0`, else the text.
- `textAfterChange`: keep the text when it already reads as `value`; keep an empty text while `editing`; else `toText(value, unit)`.

- [ ] **Step 4: Use them in `NumberInput`**

Hold `editing` in a ref. `onFocus` sets it and applies `textOnFocus`. `onBlur` clears it and shows `toText(value, unit)`. The effect uses `textAfterChange`. `onChange` returns early when `isShorthand(event.target.value)`. Call the caller's own `onFocus` and `onBlur` too.

- [ ] **Step 5: Give `DecimalInput` the same focus and blur behaviour** (a 0 empties on focus, an empty box stays empty while editing, on blur the text stays when it already reads as the stored value, else the stored value shows: a typed `2.125` must not turn into `2.13`). Its decimals already work.

- [ ] **Step 6: Run the tests**

Run: `pnpm --filter @oneohm/web exec vitest run src/features/settings && pnpm --filter @oneohm/web typecheck`
Expected: PASS.

- [ ] **Step 7: Commit** `fix(settings): number boxes keep the number a person types`

---

### Task 2: One table for categories, boxes and refusals (F4, F9, F10, F11, F12, F13, F17, F18, F23, F26)

**Files:**
- Create: `packages/domain/src/pricing/product-categories.ts`, `product-categories.test.ts`
- Modify: `packages/domain/src/pricing/product-fields.ts`, `product-fields.test.ts`, `index.ts`
- Modify: `apps/api/src/modules/catalog/product-shape.ts`, `catalog-admin.service.ts`; Create: `product-shape.test.ts`

**Interfaces:**
- Consumes: `LineCategory`, `Unit`.
- Produces:

```ts
export const PRODUCT_CATEGORIES = ['panel', 'inverter', 'battery', 'structure', 'cable', 'electrical', 'other'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];
export const isProductCategory: (value: string) => value is ProductCategory;
export const INVERTER_TYPES = ['On-grid', 'Hybrid', 'Off-grid'] as const;
export type InverterType = (typeof INVERTER_TYPES)[number];
export function inverterTypeFromName(text: string): InverterType;
export const SPEC_FIELDS: readonly ['wattageWp', 'minWattageWp', 'maxWattageWp', 'performanceWarrantyYears', 'ratedW', 'capacityWh', 'phase', 'mpptCount', 'voltage', 'technology', 'efficiencyBp', 'warrantyYears'];
export type SpecField = (typeof SPEC_FIELDS)[number];
export const CATEGORY_FIELDS: Readonly<Record<ProductCategory, readonly SpecField[]>>;
export const CATEGORY_UNITS: Readonly<Record<ProductCategory, readonly Unit[]>>; // the first is the default
export const MIN_RATED_W = 300; // inverters and batteries
export const MIN_BATTERY_WH = 100;
export function productShapeProblems(product: ProductSpecFields): Record<string, string>; // in product-fields.ts
```

`ProductSpecFields` gains optional `unit`, `ratedW`, `capacityWh`, `technology`, `efficiencyBp` and `dcr?: boolean | null | undefined` (the draft of Task 6 holds `null` until the person chooses). `withCategoryFields` keeps its signature. In the API, `offCategoryNulls` becomes `offCategoryValues(product): Record<string, null | false>`.

- [ ] **Step 1: Write the failing tests**

`product-categories.test.ts`:

```ts
it('gives each category only its own boxes (spec section 3)', () => {
  expect(CATEGORY_FIELDS.panel).toEqual(['wattageWp', 'minWattageWp', 'maxWattageWp', 'performanceWarrantyYears', 'technology', 'efficiencyBp', 'warrantyYears']);
  expect(CATEGORY_FIELDS.inverter).toEqual(['ratedW', 'phase', 'mpptCount', 'voltage', 'technology', 'efficiencyBp', 'warrantyYears']);
  expect(CATEGORY_FIELDS.battery).toEqual(['ratedW', 'capacityWh', 'technology', 'warrantyYears']);
  for (const category of ['structure', 'cable', 'electrical', 'other'] as const)
    expect(CATEGORY_FIELDS[category]).toEqual([]);
});

it('starts each category on its usual unit', () => {
  expect(CATEGORY_UNITS).toEqual({
    panel: ['nos'], inverter: ['nos'], battery: ['nos'],
    structure: ['nos', 'set', 'kg', 'm', 'kW'], cable: ['m', 'lot'],
    electrical: ['nos', 'set', 'lot'], other: ['nos', 'pair', 'set', 'm', 'kg', 'lot'],
  });
});

it('reads the inverter type from real names', () => {
  expect(inverterTypeFromName('DEYE 10KW 3-Phase Hybrid- Storage -16kwh')).toBe('Hybrid');
  expect(inverterTypeFromName('INV-HYB-5K')).toBe('Hybrid');
  expect(inverterTypeFromName('Off-grid inverter 3 kW')).toBe('Off-grid');
  expect(inverterTypeFromName('TATA -5KW')).toBe('On-grid');
});
```

`product-fields.test.ts` (add):

```ts
it('clears every box the category does not have, and DCR off panels', () => {
  const filled = { wattageWp: 550, ratedW: 5_000, technology: 'TOPCon', efficiencyBp: 2_150, warrantyYears: 12, dcr: true };
  expect(withCategoryFields({ ...filled, category: 'cable' })).toMatchObject({
    wattageWp: null, ratedW: null, technology: null, efficiencyBp: null, warrantyYears: null, dcr: false,
  });
  expect(withCategoryFields({ ...filled, category: 'transport' })).toMatchObject({ technology: null, efficiencyBp: null });
  expect(withCategoryFields({ ...filled, category: 'panel' })).toMatchObject({ wattageWp: 550, technology: 'TOPCon', dcr: true, ratedW: null });
});

it('names everything a product still needs, together', () => {
  expect(Object.keys(productShapeProblems({ category: 'inverter', unit: 'kW', ratedW: 5, technology: 'TOPCon' })).sort())
    .toEqual(['phase', 'ratedW', 'technology', 'unit']);
  expect(Object.keys(productShapeProblems({ category: 'battery', unit: 'nos' })).sort()).toEqual(['capacityWh', 'ratedW']);
  expect(productShapeProblems({ category: 'panel', unit: 'nos', wattageWp: 550, minWattageWp: 530 })).toHaveProperty('maxWattageWp');
  expect(productShapeProblems({ category: 'panel', unit: 'nos', wattageWp: 550, maxWattageWp: 560 })).toHaveProperty('minWattageWp');
  expect(productShapeProblems({ category: 'cable', unit: 'm' })).toEqual({});
  expect(productShapeProblems({ category: 'inverter', unit: 'nos', ratedW: 3_300, phase: 'single', technology: 'Hybrid' })).toEqual({});
  expect(productShapeProblems({ category: 'battery', unit: 'nos', ratedW: 5, capacityWh: 10_000 })).toHaveProperty('ratedW');
});

it('refuses an inverter type as a panel or battery technology', () => {
  expect(productShapeProblems({ category: 'panel', unit: 'nos', wattageWp: 550, technology: 'Hybrid' })).toHaveProperty('technology');
  expect(productShapeProblems({ category: 'battery', unit: 'nos', ratedW: 5_000, capacityWh: 10_000, technology: 'On-grid' })).toHaveProperty('technology');
});
```

`product-shape.test.ts`:

```ts
it('gives only the values that must change, and never a null DCR', () => {
  expect(offCategoryValues({ category: 'cable', technology: 'TOPCon', dcr: true, warrantyYears: null })).toEqual({ technology: null, dcr: false });
  expect(offCategoryValues({ category: 'inverter', technology: 'Hybrid', dcr: false })).toEqual({});
});
```

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm --filter @oneohm/domain exec vitest run src/pricing/product-categories.test.ts src/pricing/product-fields.test.ts`
Expected: FAIL, missing exports.

- [ ] **Step 3: Implement**

- `inverterTypeFromName`: `/hyb/i` → Hybrid, `/off.?grid/i` → Off-grid, else On-grid.
- `withCategoryFields`: set every `SPEC_FIELDS` entry outside the category to `null`, and `dcr` to `false` off panels. A service category has no boxes.
- `productShapeProblems` messages, exactly:
  - `wattageWp`: `Add the panel wattage (Wp).`
  - `ratedW`: missing or under 300 W: inverter `Add the size in kW, like 3.3.`, battery `Add the power in kW, like 5.`
  - `capacityWh`: `Add the storage in kWh, like 10.` (missing or under 100)
  - `phase`: `Choose the phase.` `technology`: inverter `Choose the inverter type.`; a panel or battery that holds an inverter type `This is an inverter type. Type the technology, like TOPCon.`
  - `unit`: `Count this in pieces (nos).` for panel, inverter, battery
  - range with one side: `Add the highest wattage too.` / `Add the lowest wattage too.`
  - then everything `productFieldProblems` finds.
- Remove `PANEL_ONLY_FIELDS` and `INVERTER_ONLY_FIELDS`; nothing outside this file uses them.
- `offCategoryValues`: the entries of `withCategoryFields({ category })` that differ from what the product holds. It ships in this commit, because the old code would write `dcr: null` into a NOT NULL column.

- [ ] **Step 4: Run the tests** (same command as step 2, then `pnpm turbo run test typecheck --filter=@oneohm/domain --filter=@oneohm/api`). Expected: PASS.

- [ ] **Step 5: Commit** `feat(domain): one table of product boxes, units and refusals per category`

---

### Task 3: Database: storage, versions, inverter types (F13, F17, D4, D6)

**Files:**
- Modify: `packages/database/src/schema/catalog.schema.ts`, the file that holds `rateCards`, `packages/database/src/seed/starter-products.ts`, `apps/api/src/modules/catalog/catalog-admin.service.ts`
- Create: `packages/database/migrations/0117_product_form.sql` (with its snapshot and journal entry), `packages/database/src/migration-journal.test.ts`
- Modify: `packages/api-contracts/src/schemas/{catalog,settings,product-fields}.schema.ts`
- Modify: `apps/api/src/modules/reports/{quotation-document,quotation-pdf.service}.ts`; Create: `apps/api/src/modules/reports/quotation-product-line.test.ts`

**Interfaces:**
- Produces: `products.capacityWh: integer | null`, `products.version`, `rateCards.version` (both `version()` from `columns.ts`); `productSchema` gains `capacityWh: z.number().int().nullable().optional()` and `version: z.number().int().optional()`; `productSpecShape` gains `capacityWh` (int, positive, max 5 000 000, nullable, optional); `rateCardSettingsSchema` gains `version: z.number().int()`; `productLine` exported from `quotation-document.ts`.

- [ ] **Step 1: Write the failing tests**

`migration-journal.test.ts` reads `../migrations/meta/_journal.json`:

```ts
describe('migration journal', () => {
  it('runs every migration: numbers have no gap and each date is later than the one before', () => {
    entries.forEach((entry, index) => {
      expect(entry.idx).toBe(index);
      expect(entry.tag.startsWith(String(index).padStart(4, '0'))).toBe(true);
      if (index > 0) expect(entry.when, entry.tag).toBeGreaterThan(entries[index - 1]?.when ?? 0);
    });
  });
  it('has one SQL file for each entry', () => {
    expect(sqlFiles).toEqual(entries.map((entry) => `${entry.tag}.sql`));
  });
});
```

`quotation-product-line.test.ts`:

```ts
it('prints the storage of a battery, and the size of an inverter as before', () => {
  const plain = { wattageWp: null, ratedW: 5_000, dcr: false };
  expect(productLine({ ...plain, name: 'LFP pack', capacityWh: 10_000 })).toBe('LFP pack · 10 kWh');
  expect(productLine({ ...plain, name: 'LFP pack 10 kWh', capacityWh: 10_000 })).toBe('LFP pack 10 kWh');
  expect(productLine({ ...plain, name: 'String inverter' })).toBe('String inverter · 5 kW');
});
```

- [ ] **Step 2: Run them.** `pnpm --filter @oneohm/database exec vitest run src/migration-journal.test.ts` passes today (117 entries, all in order): it is a guard. The PDF test FAILS: `productLine` is not exported.

- [ ] **Step 3: Change the schema, then generate**

Run: `pnpm --filter @oneohm/database exec drizzle-kit generate --name product_form`
Expected: `0117_product_form.sql` with exactly three `ADD COLUMN`s: `products.capacity_wh`, `products.version`, `rate_cards.version`. Then append:

```sql
--> statement-breakpoint
-- The type the quotation builder read from the name until now, written down (spec D6).
UPDATE "products" SET "technology" = CASE
  WHEN lower(btrim(coalesce("technology", ''))) = 'on-grid' THEN 'On-grid'
  WHEN lower(btrim(coalesce("technology", ''))) = 'hybrid' THEN 'Hybrid'
  WHEN lower(btrim(coalesce("technology", ''))) = 'off-grid' THEN 'Off-grid'
  WHEN "sku" || ' ' || "name" ~* 'hyb' THEN 'Hybrid'
  WHEN "sku" || ' ' || "name" ~* 'off.?grid' THEN 'Off-grid'
  ELSE 'On-grid' END
WHERE "category" = 'inverter';
```

- [ ] **Step 4: Seeds.** Starter inverters get `technology` from `inverterTypeFromName(sku + ' ' + name)` and `phase` (`three` for 10 kW and above, else `single`). The starter battery gets `capacityWh: 5_000`.

- [ ] **Step 5: Contracts and PDF.** Add the fields named above. `rateCard()` in `catalog-admin.service.ts` also returns `version: row.version`; the API validates its answers, so a missing value is a 500. `productLine` uses `capacityWh` as the rating when it is set (`10 kWh`), else today's rule. Pass `capacityWh` through `quotation-pdf.service.ts`.

- [ ] **Step 6: Prove the migration on real data, on a copy**

```bash
docker start oneohm-new-practice
docker exec oneohm-new-practice createdb -U oneohm -T oneohm oneohm_form
```

Run the migrations with `DATABASE_URL` pointing at `oneohm_form` (host and password from `../qa-backups/practice.env`, never printed), then count `technology` for inverters.
Expected: `On-grid 64`, `Hybrid 13`, all versions 1, `products` 104. Then run the built `seed/seed.cli.js` on the same copy, as a deploy does: still 104 products, 0 of brand `Starter catalog`. Run both again: nothing changes. Keep `oneohm_form` for Task 11.

- [ ] **Step 7: Run** `pnpm turbo run test typecheck --filter=@oneohm/database --filter=@oneohm/api-contracts --filter=@oneohm/api`. Expected: PASS. **Commit** `feat(catalog): battery storage, versions, and a type on every inverter`

---

### Task 4: The API refuses what is wrong, and never overwrites silently (F10, F11, F14, F17, F24, F27, F28)

**Files:**
- Create: `apps/api/src/modules/catalog/product-admin.service.ts`, `product-use.ts`, `apps/api/test/acceptance/scenarios/94-product-form.acceptance.ts`, `94-rate-card.acceptance.ts`
- Modify: `catalog-admin.service.ts` (product methods move out), `catalog.controller.ts`, `catalog.module.ts`, `product-shape.ts`, `packages/api-contracts/src/contracts/catalog.contract.ts`, `packages/api-contracts/src/schemas/settings.schema.ts`

**Interfaces:**
- Consumes: `productShapeProblems`, `withCategoryFields` (Task 2); the version columns (Task 3).
- Produces:
  - `ProductAdminService.allProducts()`, `.createProduct(actor, input)`, `.updateProduct(actor, id, patch)`; `patch.version` is checked and never stored from the request.
  - `PATCH /catalog/products/:id` body gains `version: z.number().int().positive().optional()`.
  - `PUT /settings/rate-card` gains the query `cardVersion: z.coerce.number().int().positive().optional()`. It must be `coerce`: query values arrive as text. The body already has its own `version: 2`. `CatalogAdminService.updateRateCard(actor, rates, cardVersion?)`.
  - Both answer **409**, code `stale`, when the version is old, and raise the version by 1 on every save.
  - `productInUse(db: DatabaseExecutor, id: string): Promise<boolean>`.

- [ ] **Step 1: Write the failing scenarios.** Rows that save the rate card go in `94-rate-card.acceptance.ts`, all others in `94-product-form.acceptance.ts` (one file would pass 250 lines). Use `Session.admin()`, `raw` for refusals, and a `product(overrides)` helper that posts a valid inverter with a unique SKU. One `it` each:

| Test name | Do | Expect |
|---|---|---|
| `clears the boxes of the old category` | PATCH an unused panel to `{category:'cable', unit:'m'}` | 200; wattage, range, technology, efficiency, both warranties null; `dcr` false |
| `refuses a panel technology as an inverter type` | POST an inverter with `technology:'TOPCon'` | 400, `fieldErrors.technology` |
| `clears shared boxes when the category changes` | PATCH an unused inverter (Hybrid, 98%, 8 years) to `{category:'panel', wattageWp:550, dcr:false}` | 200; technology, efficiency and warranty null |
| `names every missing box together` | POST an inverter with `ratedW: null` and no phase or type | 400 with `ratedW`, `phase`, `technology` |
| `the migration gives every old inverter a type` | `migrateOverOldRows` (`support/migration-check.ts`) with the journal tag that ends in `_product_form`; seed old inverters `INV-HYB-5K`, `TATA -5KW`, `Off-grid 3 kW` and one with `technology = 'hybrid'`, all else null | Hybrid, On-grid, Off-grid, Hybrid; versions 1 |
| `saves only a cost on an imported inverter` | an inverter with type and phase and all other boxes null; PATCH `{costPaise, version}` | 200 |
| `refuses a warranty of 0 years` | POST with `warrantyYears: 0` | 400 |
| `the second save of the same product is refused` | two PATCHes with the same `version`, prices 11 111 and 12 720 | 200 then 409 `stale`; the price is still 11 111 |
| `an old tab still saves, and keeps the type` | PATCH an inverter with the full old body: every field, `technology: null`, no `version` | 200; the type is kept |
| `an incomplete product can still be archived` | an inverter without type or phase (SQL); PATCH `{active:false}`, then `{active:true}` | 200, then 400 |
| `an archived panel cannot lose its wattage` | PATCH `{active:false, wattageWp:null}` on a complete panel | 400 `fieldErrors.wattageWp` |
| `a datasheet upload does not make the open form stale` | read, upload a datasheet, PATCH with the first `version` | 200 |
| `the second save of the rate card is refused` | two PUTs with the same `cardVersion`, one changes installation, one changes travel | 200 then 409 `stale`; the first answer has the new price and `version` = sent + 1; installation keeps the first person's price |
| `an old card reads as stale, not as another error` | A adds a structure kind; B saves the card from before | 409 `stale` |
| `a used product keeps its category` | quote with a panel, PATCH it to `category:'cable'`; repeat with a product that only has a stock movement, and one only on a purchase order | 400, `fieldErrors.category` each time |
| `an unused product can change its category` | PATCH | 200 |

Clean-up, because other scenarios pick the cheapest active panel and inverter and the files run in no fixed order:
- Each file's `afterAll` sets every product it made to `active = false`, by SQL.
- `94-rate-card`: `beforeAll` reads `id`, `name` and `rates` of the card by SQL. `afterAll` writes `name` and `rates` back by SQL **before** it switches its products off. Through the API this is refused: an added structure kind can only be archived (`structure-kinds.ts:15`). Each test reads the card fresh before it changes it.

- [ ] **Step 2: Run them and see them fail**

Run: `pnpm test:acceptance 94-`
Expected: FAIL in most rows (values kept, second save wins).

- [ ] **Step 3: Implement**

- `assertProductShape` throws `invalid('Check the product.', productShapeProblems(product))` when there is any problem. For an inactive product, an update refuses only a problem that the saved product did not already have, and a new one may be incomplete. Switching it on runs the whole check. Reason: a survey revision still prices archived products, so they must not lose their size.
- `updateProduct` is one transaction, in this order: read the row with `.for('update')`; unknown → 404; `version` sent and different → `stale`; SKU free; merge; **no `version` sent and `technology: null` on an inverter → keep the saved type** (a tab opened before the deploy); **category changed → `technology`, `efficiencyBp`, `warrantyYears` and `ratedW` become null unless the patch sends them**; clear with `offCategoryValues`; category changed and `productInUse` → `invalid('This product is already used in quotes, orders or stock, so its category cannot change. Add a new product instead.', { category: 'Already used. Add a new product instead.' })`; shape; rate card link (archive, as today); update with `version + 1`; audit. All reads use the transaction. Because of the row lock, a quotation that is already being inserted is waited for and seen. One priced just before the change and inserted just after it is not seen; we accept these few milliseconds.
- `stale` message for products: `Someone else changed this product. Reload and try again.` For the card: `Someone else changed the rate card. Reload and try again.`
- `productInUse` is one SQL `select exists(…) or exists(…)` over: `quotations` (panel, inverter, battery), `quotation_lines`, `quotation_inverters`, `purchase_order_lines`, `purchase_request_lines`, `stock_movements`, `stock_serials`, `material_slip_lines`, `installed_assets`.
- `updateRateCard`, one transaction: read `id` and `version` with `.for('update')`; compare `cardVersion` **first**; then today's checks; then update with `version + 1`; audit. Return `this.rateCard()` only **after** the transaction has finished: it reads on another connection, so inside the transaction it would answer with the old card and the old version.
- The datasheet service stays as it is: it does not raise `version`.
- `warrantyYears`: `.min(1, 'Use at least 1 year, or leave it empty.')`.

- [ ] **Step 4: Run** `pnpm test:acceptance 94-`, `pnpm turbo run test typecheck --filter=@oneohm/api` and `pnpm check:file-size`. Expected: PASS, no new file over the limit.

- [ ] **Step 5: Commit** `feat(catalog): refuse wrong product shapes and silent overwrites`

---

### Task 5: Warnings for unusual products (F5, F7, F18, F19, F20, F21, F22, F25)

**Files:**
- Create: `packages/domain/src/pricing/product-warnings.ts`, `product-warnings.test.ts`
- Modify: `packages/domain/src/pricing/index.ts`

**Interfaces:**
- Consumes: `InverterType`, `inverterTypeFromName` (Task 2).
- Produces:

```ts
export type ProductWarningCode =
  | 'panel_price' | 'inverter_price' | 'inverter_size' | 'single_phase_size' | 'battery_size' | 'battery_power'
  | 'efficiency' | 'cost_above_price' | 'gst_zero' | 'duplicate'
  | 'name_size' | 'name_dcr' | 'name_phase' | 'name_type' | 'name_technology';
export interface ProductWarning {
  readonly code: ProductWarningCode;
  readonly values: Readonly<Record<string, string>>; // what the sentence shows, already rounded
}
export function productWarnings(product: WarnedProduct, others: readonly WarnedProduct[]): ProductWarning[];
export const PRODUCT_LIMITS: { … }; // the numbers of spec section 4
```

`WarnedProduct` has optional `id` plus `sku, name, brand, modelNumber, category, wattageWp, minWattageWp, maxWattageWp, ratedW, capacityWh, phase, technology, efficiencyBp, dcr, pricePaise, costPaise, taxRateBp`; every one typed `T | null | undefined` (and `id?: string | undefined`), because a half-filled draft is checked too. `category` is `LineCategory`; `phase` is `ElectricPhase`.

`values` per code. Numbers have at most 2 decimals and no trailing zeros; `perWatt` always has 2.

| Code | Values |
|---|---|
| panel_price | `perWatt`, in rupees, like `24.00` |
| inverter_price, inverter_size, single_phase_size, battery_power | `kw` |
| battery_size | `kwh` |
| efficiency | `percent` |
| duplicate | `sku` |
| name_size | `named`, `size`, both with their unit: `5 kW`, `3 kW`; `700 Wp`, `610–620 Wp`; `10 kWh` |
| name_type | `named`, `type` |
| name_technology | `named` (`PERC`, `TOPCon`, `HJT`), `technology` |
| cost_above_price, gst_zero, name_dcr, name_phase | none |

- [ ] **Step 1: Write the failing tests.** `codes(product, others = [])` returns the codes.

```ts
const panel: WarnedProduct = { sku: 'P1', name: 'Waaree TOPCon DCR 600-620Wp', brand: 'Waaree', category: 'panel', wattageWp: 610, minWattageWp: 610, maxWattageWp: 620, technology: 'TOPCon', efficiencyBp: 2_230, dcr: true, pricePaise: 15_250_00, costPaise: 0, taxRateBp: 500 };
const inverter: WarnedProduct = { sku: 'I1', name: 'Goodwe 5KW 1-Phase On-Grid Inverter', brand: 'Goodwe', category: 'inverter', ratedW: 5_000, phase: 'single', technology: 'On-grid', pricePaise: 31_800_00, costPaise: 0, taxRateBp: 500 };
const battery: WarnedProduct = { sku: 'B1', name: 'LFP pack 10 kWh', brand: 'Any', category: 'battery', ratedW: 5_000, capacityWh: 10_000, pricePaise: 2_00_000_00, costPaise: 0, taxRateBp: 1_800 };

it('says nothing about real products', () => {
  expect(codes(panel)).toEqual([]);
  expect(codes(inverter)).toEqual([]);
  expect(codes(battery)).toEqual([]);
  expect(codes({ ...inverter, name: 'DEYE 10KW 3-Phase Hybrid- Storage -16kwh', ratedW: 10_000, phase: 'three', technology: 'Hybrid', pricePaise: 4_08_000_00 })).toEqual([]);
  expect(codes({ ...panel, name: 'Waaree Solar Panel TOPCon Non-DCR -585Wp', dcr: false, wattageWp: 575, minWattageWp: 575, maxWattageWp: 590, pricePaise: 9_200_00 })).toEqual([]);
});
it('warns about a price per watt typed for a panel', () => expect(codes({ ...panel, pricePaise: 24_00 })).toEqual(['panel_price']));
it('warns about one digit too many', () => expect(codes({ ...panel, pricePaise: 1_52_500_00 })).toEqual(['panel_price']));
it('warns about an inverter of 5000 kW', () => expect(codes({ ...inverter, ratedW: 5_000_000 })).toEqual(expect.arrayContaining(['inverter_size', 'name_size'])));
it('warns about a big single-phase inverter', () => expect(codes({ ...inverter, name: 'X', ratedW: 100_000, pricePaise: 2_60_000_00 })).toEqual(['single_phase_size']));
it('warns about a battery typed in watts', () => {
  expect(codes({ ...battery, ratedW: 5_000_000 })).toEqual(['battery_power']);
  expect(codes({ ...battery, name: 'LFP pack', capacityWh: 10_000_000 })).toEqual(['battery_size']);
});
it('rounds what the sentence shows', () => {
  expect(productWarnings({ ...panel, pricePaise: 24_00 }, [])).toEqual([{ code: 'panel_price', values: { perWatt: '0.04' } }]);
  expect(productWarnings({ ...inverter, ratedW: 3_000 }, [])).toContainEqual({ code: 'name_size', values: { named: '5 kW', size: '3 kW' } });
});
it('warns when the name disagrees', () => {
  expect(codes({ ...inverter, name: 'Deye 5KW Hybrid Inverter', technology: 'Hybrid', ratedW: 50_000, phase: 'three', pricePaise: 8_00_000_00 })).toEqual(['name_size']);
  expect(codes({ ...battery, capacityWh: 5_000 })).toEqual(['name_size']);
  expect(codes({ ...battery, name: 'LFP pack 5 kWh', capacityWh: 5_120 })).toEqual([]);
  expect(codes({ ...inverter, ratedW: 3_000 })).toContain('name_size');
  expect(codes({ ...panel, name: 'Waaree Non-DCR 620Wp' })).toContain('name_dcr');
  expect(codes({ ...inverter, phase: 'three' })).toContain('name_phase');
  expect(codes({ ...inverter, technology: 'Hybrid', pricePaise: 80_000_00 })).toContain('name_type');
  expect(codes({ ...panel, name: 'Tata PERC 610Wp' })).toContain('name_technology');
});
it('warns about efficiency, cost, GST', () => {
  expect(codes({ ...panel, efficiencyBp: 215 })).toEqual(['efficiency']);
  expect(codes({ ...inverter, efficiencyBp: 5_000 })).toEqual(['efficiency']);
  expect(codes({ ...panel, costPaise: 16_000_00 })).toEqual(['cost_above_price']);
  expect(codes({ ...panel, taxRateBp: 0 })).toEqual(['gst_zero']);
});
it('warns about the same product under another SKU, never about itself', () => {
  const twin = { ...panel, id: 'b', sku: 'P2', name: 'waaree  topcon dcr 600-620wp' };
  expect(productWarnings({ ...panel, id: 'a' }, [twin])).toEqual([{ code: 'duplicate', values: { sku: 'P2' } }]);
  expect(productWarnings({ ...panel, id: 'a' }, [{ ...panel, id: 'a' }])).toEqual([]);
  expect(codes({ ...panel, modelNumber: 'WS-610' }, [{ ...twin, name: 'Other', modelNumber: 'ws 610' }])).toEqual(['duplicate']);
  // The same name in another size, phase or DCR is another product ("Mono PERC module" 545 and 550).
  expect(productWarnings({ ...panel, id: 'a' }, [{ ...twin, wattageWp: 580 }])).toEqual([]);
  expect(productWarnings({ ...panel, id: 'a' }, [{ ...twin, dcr: false }])).toEqual([]);
});
it('stays quiet while the form is half filled', () => expect(codes({ ...panel, name: '', wattageWp: null, minWattageWp: null, maxWattageWp: null, pricePaise: null })).toEqual([]));
```

- [ ] **Step 2: Run and see it fail.** `pnpm --filter @oneohm/domain exec vitest run src/pricing/product-warnings.test.ts`

- [ ] **Step 3: Implement.** These patterns were run on all 104 real products and gave exactly the 2 real problems of spec section 4; use them as they are:

```ts
const WP = /(\d{3})(?:\s*-\s*(\d{3}))?\s*w(?:p|\b)/gi;        // warn when no number lies in the range
const KW = /(\d+(?:\.\d+)?)\s*kw(?!\s*h(?:\b|r)|p)/gi;       // warn when no number is within 1% of the size; "16kwh" is storage, "5KW Hybrid" is not
const KWH = /(\d+(?:\.\d+)?)\s*kwh/gi;                       // batteries: no number within 5% of the storage (a 5.12 kWh pack is sold as "5 kWh")
const NON_DCR = /non[\s-]*dcr/i;                              // else /dcr/i means DCR
const ONE_PHASE = /(?:^|\D)1\s*-?\s*ph|single\s*-?\s*ph/i;
const THREE_PHASE = /(?:^|\D)3\s*-?\s*ph|three\s*-?\s*ph/i;
const TYPES = [['Hybrid', /hyb/i], ['Off-grid', /off.?grid/i], ['On-grid', /on.?grid/i]] as const; // first match wins
const PANEL_TECH = [/perc/i, /top\s*-?con/i, /hjt/i];         // the one in the name must also be in `technology`
const same = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
```

Price checks run only when the price is above 0 and the size is known. An inverter with no type uses `inverterTypeFromName`. A duplicate is the same category and brand, the same size, phase and DCR, and the same name or the same non-empty model number.

- [ ] **Step 4: Run the test, then** `pnpm turbo run test typecheck --filter=@oneohm/domain`. Expected: PASS.

- [ ] **Step 5: Commit** `feat(domain): warnings for unusual product values`

---

### Task 6: The product draft (F4, F6, F7, F8, F10, F11, F12, F15, F16)

**Files:**
- Create: `apps/web/src/features/settings/products/product-draft.ts`, `product-draft.test.ts`
- Modify: `packages/api-contracts/src/schemas/settings.schema.ts` (and `product-fields.schema.test.ts`), `products/product-dialog.tsx`, `product-specs.tsx`, `product-category-fields.tsx` (types only)

**Interfaces:**
- Consumes: Task 2 tables; `version` from Task 4.
- Produces:

```ts
export type ProductDraft = Omit<ProductInput, 'category' | 'dcr' | 'pricePaise' | 'costPaise' | 'taxRateBp'> & {
  readonly category: LineCategory; // a service product that already exists keeps its category
  readonly dcr: boolean | null;
  readonly pricePaise: number | null;
  readonly costPaise: number | null;
  readonly taxRateBp: number | null;
};
export const BLANK_DRAFT: ProductDraft;
export function draftFrom(product: Product): ProductDraft;
/** `saved`: the product being edited; back on its own category, its boxes, unit and GST return. */
export function changeCategory(draft: ProductDraft, category: ProductCategory, saved?: Product | null): ProductDraft;
export function draftProblems(draft: ProductDraft): Record<string, string>;
export function createBody(draft: ProductDraft): ProductInput;
export function updateBody(draft: ProductDraft, product: Product): Partial<ProductInput> & { version?: number | undefined };
export function warnedDraft(draft: ProductDraft, product: Product | null): WarnedProduct; // carries the product's id
```

`productInputSchema.category` becomes `z.enum(PRODUCT_CATEGORIES)` with the message `Set this price in Rate card, not here.`

- [ ] **Step 1: Write the failing tests**

```ts
it('starts empty, so nothing is saved by accident', () => {
  expect(BLANK_DRAFT).toMatchObject({ category: 'panel', unit: 'nos', dcr: null, pricePaise: null, costPaise: null, taxRateBp: 500 });
});
it('changing the category clears the old values and sets unit and GST', () => {
  const panel = { ...BLANK_DRAFT, name: 'A', brand: 'B', sku: 'C', pricePaise: 100, wattageWp: 550, dcr: true, technology: 'TOPCon', efficiencyBp: 2_150, warrantyYears: 12 };
  expect(changeCategory(panel, 'cable')).toMatchObject({ name: 'A', brand: 'B', sku: 'C', pricePaise: 100, unit: 'm', taxRateBp: null, wattageWp: null, technology: null, efficiencyBp: null, warrantyYears: null });
  // Also between categories that share a box: a panel technology is not an inverter type.
  expect(changeCategory(panel, 'inverter')).toMatchObject({ technology: null, efficiencyBp: null, warrantyYears: null, taxRateBp: 500 });
  expect(changeCategory(changeCategory(panel, 'cable'), 'panel').dcr).toBeNull();
  expect(changeCategory(panel, 'panel')).toBe(panel);
});
it('gives a saved product its details back when the category was changed by mistake', () => {
  const away = changeCategory(draftFrom(saved), 'cable', saved);
  expect(away.technology).toBeNull();
  expect(changeCategory(away, 'panel', saved)).toEqual(draftFrom(saved));
});
it('never calls a product a copy of itself', () => {
  expect(productWarnings(warnedDraft(draftFrom(saved), saved), [saved])).toEqual([]);
});
it('names every problem at once', () => {
  expect(Object.keys(draftProblems(BLANK_DRAFT)).sort()).toEqual(['brand', 'dcr', 'name', 'pricePaise', 'sku', 'wattageWp']);
  expect(draftProblems({ ...BLANK_DRAFT, taxRateBp: null })).toHaveProperty('taxRateBp');
  // Not for quotations: no price and no size needed, so an old product can be archived.
  expect(Object.keys(draftProblems({ ...BLANK_DRAFT, active: false })).sort()).toEqual(['brand', 'dcr', 'name', 'sku']);
});
it('shows a cost that was never set as empty, and stores it as 0', () => {
  expect(draftFrom({ ...saved, costPaise: 0 }).costPaise).toBeNull();
  expect(updateBody(draftFrom({ ...saved, costPaise: 0 }), saved)).toMatchObject({ costPaise: 0, version: saved.version });
});
it('sends the category only when it changed, so an old service product can still be archived', () => {
  const transport = { ...saved, category: 'transport' as const };
  expect(updateBody({ ...draftFrom(transport), active: false }, transport)).not.toHaveProperty('category');
  expect(updateBody(changeCategory(draftFrom(saved), 'cable'), saved)).toHaveProperty('category', 'cable');
});
```

Contract test (add): a create with `category: 'transport'` is refused with an issue on `category`.

- [ ] **Step 2: Run and see it fail.** `pnpm --filter @oneohm/web exec vitest run src/features/settings/products`

- [ ] **Step 3: Implement.** Words: `name` `Add the name.`, `brand` `Add the brand.`, `sku` `Add a SKU.`, `pricePaise` `Add the selling price.` (missing or 0 while active), `dcr` `Choose DCR or Non-DCR.` (panels), `taxRateBp` `Choose the GST.`; then `productShapeProblems`, for an active product only. `saved` in the tests is a complete active panel with a version. Default GST 500 for panel and inverter, `null` for the rest. `createBody` and `updateBody` run `withCategoryFields`; an inactive product with no price stores 0. `createBody` throws for a category outside `isProductCategory`; `updateBody` leaves the category out unless it changed.

- [ ] **Step 4: Keep the old dialog compiling in this commit:** category options from `PRODUCT_CATEGORIES`, body from `createBody` / `updateBody`. Task 7 replaces the rest.

- [ ] **Step 5: Run** `pnpm turbo run test typecheck --filter=@oneohm/web --filter=@oneohm/api-contracts`. Expected: PASS. Add one row to `94-product-form`: POST with `category: 'transport'` → 400 `fieldErrors.category`. **Commit** `feat(products): a draft that cannot carry values across categories`

---

### Task 7: The product form (F4–F9, F13, F15, F27, F36)

**Files:**
- Create: `apps/web/src/lib/forms/unsaved.ts` (`hasUnsaved` moves here from `rates/card-draft.ts`, with its test), `apps/web/src/components/leave-guard.tsx`, `apps/web/src/components/save-warnings.tsx`, `products/product-price-fields.tsx`, `products/product-warning-text.ts`, `products/save-step.ts`, and a test for each `.ts` file
- Modify: `products/product-dialog.tsx`, `product-category-fields.tsx`, `product-specs.tsx`, `lib/forms/use-api-form.ts`, `quotations/inverter-rows-state.ts`, `quotations/builder/system-fields.tsx`, `project-changes/change-form-fields.tsx`, `components/product-search.ts`, `rates/{pricing-rules-view,job-travel-view}.tsx` (import of `hasUnsaved`), `messages/en-IN/{settings,common}.json`

**Interfaces:**
- Consumes: Task 5 `productWarnings`, Task 6 draft functions.
- Produces:
  - `useLeaveGuard(input: { dirty: boolean; busy: boolean; open: boolean; onClose: () => void }): { readonly requestClose: () => void; readonly guard: ReactNode }`. While `busy`, `requestClose` does nothing. The question closes on Stay, on Leave, and when `open` changes.
  - `saveStep(input: { problems: number; warnings: string; shown: string | null; shownAt: number; now: number }): 'problems' | 'warn' | 'wait' | 'save'`; `warnings` and `shown` are `JSON.stringify` of the warnings (`''` for none)
  - `SaveWarnings({ messages }: { readonly messages: readonly string[] })`: amber list, `role="alert"`, scrolls into view when it appears
  - `useApiForm()` also returns `code: string | null` (the API error code)

- [ ] **Step 1: Failing unit tests** for `hasUnsaved` (moved) and `warningMessages(warnings, t)` in `product-warning-text.ts`: run the real output of `productWarnings` for each of the 15 codes through a next-intl translator with the real `settings.json` and `onError` set to throw; compare the whole sentence, for example `₹0.04 per watt is unusual for a panel (usual: ₹10 to ₹45). Type the price of 1 panel.` (Without `onError`, next-intl hides a missing value and returns the key.)

`save-step.test.ts`:

```ts
const base = { problems: 0, warnings: '', shown: null, shownAt: 0, now: 10_000 };
it('decides one thing for each press of Save', () => {
  expect(saveStep({ ...base, problems: 2, warnings: 'a' })).toBe('problems');
  expect(saveStep(base)).toBe('save');
  expect(saveStep({ ...base, warnings: 'a' })).toBe('warn');
  expect(saveStep({ ...base, warnings: 'a', shown: 'a', shownAt: 9_500 })).toBe('wait'); // a double click
  expect(saveStep({ ...base, warnings: 'a', shown: 'a', shownAt: 8_000 })).toBe('save');
  expect(saveStep({ ...base, warnings: 'b', shown: 'a', shownAt: 1_000 })).toBe('warn');
});
```

- [ ] **Step 2: The form, top to bottom**

1. **Category** first. Under it: `Installation, transport and DISCOM work are priced in Rate card.` with a link to `/settings?tab=rates` in a new tab (`target="_blank"`), so typing here is not lost. `onValueChange` calls `changeCategory(draft, next, product)`. An existing service product shows its category and unit, both disabled, and no category boxes.
2. Name, model number, description, brand, SKU (as today).
3. Category boxes, from `CATEGORY_FIELDS`:
   - Panel: wattage, lowest, highest, **DCR / Non-DCR** as two buttons with nothing chosen at first, technology, efficiency, warranty, performance warranty.
   - Inverter: **Size (kW)** with `unit="watts"`, type, phase, MPPT, voltage, efficiency, warranty.
   - Battery: **Power (kW)** and **Storage (kWh)**, both `unit="watts"`, battery type (hint `For example LiFePO4.`), warranty.
   - Others: none.
4. Unit: hidden when the category has one unit and the draft has that unit. Else a list of that category's units, plus the saved unit when it is not one of them and the product is still on its saved category, so its error has a box to show in.
5. Price. Label: `Price of 1 panel`, `Price of 1 inverter`, `Price of 1 battery`, `Price of 1 piece` for other products in `nos`, else `Price per {unit}` with the plain unit, each with `(₹, before tax)`. Under a panel or inverter price, live: `= ₹25.00 per watt`. Cost: same shape, hint `Leave empty if you do not know it yet.` GST: a list of `GST_RATES_BP`, no free typing.
6. HSN/SAC, datasheet, available.

**Empty lists:** every `Select` and `SegmentedControl` in this form gets `''` when nothing is chosen, never `undefined`, and stores `value || null`. With `undefined`, Radix keeps showing the last choice, and choosing it again does nothing (tested: 18% → other category → box still shows 18%, draft is empty).

- [ ] **Step 3: Saving**

- Submit first shows all `draftProblems` in their boxes and sends nothing. A box clears its problem when it changes. Each box shows its local problem, else the API's message for it from `form.fieldErrors`. Only the local problems count for `saveStep`, so an API refusal never blocks the next Save.
- Then `productWarnings(warnedDraft(draft, product), all products)` and `saveStep`. On `warn`: show `SaveWarnings` and send nothing. On `wait` (under 1 second since they appeared, so a double click): do nothing. The amber list and the button **Save anyway** show only while the current warnings equal `shown`; else the button reads Save again.
- The dialog stays mounted between products. The effect that sets the draft when the form opens, or when another product opens, also sets `shown` to `null`, `shownAt` to 0 and empties the local problems. Without this, the next product with the same warning is saved with no question.
- After a save, first put the returned product into the `SETTINGS_KEYS.products` cache, then refresh the lists. If the refresh fails, reopening the product must not report a clash with your own save.
- On code `stale`: show `Someone else changed this product while you had it open. Your change is not saved. Close this form, open the product again and enter it again.` and refresh the product lists.
- Escape, the X and a click outside go through `requestClose`. With unsaved typing it asks `Leave without saving?` with **Stay** and **Leave without saving**. After a save the form closes with no question.

- [ ] **Step 4: Words for the warnings** (`settings.products.dialog.warnings.*`)

| Code | Sentence |
|---|---|
| panel_price | `₹{perWatt} per watt is unusual for a panel (usual: ₹10 to ₹45). Type the price of 1 panel.` |
| inverter_price | `This price is unusual for a {kw} kW inverter. Type the price of 1 inverter.` |
| inverter_size | `{kw} kW is unusual for one inverter. Type the size in kW.` |
| single_phase_size | `A single-phase inverter of {kw} kW is unusual.` |
| battery_size | `{kwh} kWh is unusual for one battery. Type the storage in kWh.` |
| battery_power | `{kw} kW is unusual for one battery. Type the power in kW.` |
| efficiency | `{percent}% efficiency is unusual.` |
| cost_above_price | `The cost is above the selling price. Each sale loses money.` |
| gst_zero | `GST is 0%.` |
| duplicate | `This looks the same as the product with SKU {sku}.` |
| name_size | `The name says {named}, but the size is {size}.` |
| name_dcr | `The name and the DCR choice do not agree.` |
| name_phase | `The name and the phase do not agree.` |
| name_type | `The name says {named}, but the type is {type}.` |
| name_technology | `The name says {named}, but the technology is {technology}.` |

- [ ] **Step 5: The quotation builder.** `inverterKind` uses `INVERTER_TYPES` and `inverterTypeFromName` from the domain; its existing tests stay green. Both battery pickers (`system-fields.tsx`, `change-form-fields.tsx:182`) show `5 kW · 10 kWh` under the name, from one helper `batteryLine(product)` in `components/product-search.ts`.

- [ ] **Step 6: Run** `pnpm turbo run test typecheck --filter=@oneohm/web && pnpm lint; pnpm check:file-size`. Expected: PASS, no new file over the limit. **Commit** `feat(products): a form that asks only what the category needs`

---

### Task 8: Find a product, find a missing cost (F8, F37)

**Files:**
- Create: `products/product-list.ts`, `product-list.test.ts`
- Modify: `products/products-panel.tsx`, `messages/en-IN/settings.json`

**Interfaces:**
- Produces: `filterProducts(products: readonly Product[], filter: { text: string; category: LineCategory | 'all'; archived: boolean; costMissing: boolean }): Product[]`; `productRating(product: Product, phase: (value: ElectricPhase) => string): string` (today's `rating`, plus `batteryLine` of Task 7 for a battery).

- [ ] **Step 1: Failing tests:** text matches name, brand, SKU and model in any case and word order (`matchesSearch` from `lib/use-search-param`); `costMissing` keeps only `costPaise === 0`; archived ones stay hidden unless asked; filters combine; battery rating reads `5 kW · 10 kWh`.
- [ ] **Step 2: Implement.** A search box (`Search name, brand, SKU or model`), a switch `Cost not set ({count})`, and an empty state `No product matches.` The count ignores archived products.
- [ ] **Step 3: Run** `pnpm --filter @oneohm/web exec vitest run src/features/settings/products`. Expected: PASS. **Commit** `feat(products): search and a cost-not-set filter`

---

### Task 9: A rate line takes only a fitting product (F35)

**Files:**
- Create: `packages/domain/src/pricing/rate-product-link.ts`, `rate-product-link.test.ts`, `apps/web/src/features/settings/rates/rate-line-price.tsx` (product, price and cost boxes move out of `rate-line-sheet.tsx`, 231 lines)
- Modify: `apps/api/src/modules/catalog/{rate-products,rate-products.test,catalog-admin.service,product-admin.service}.ts`, `apps/web/src/features/settings/rates/rate-line-sheet.tsx`, `94-rate-card.acceptance.ts`

**Interfaces:**
- Produces: `productFitsRate(line: { kind: RateKind; unit: string }, product: { category: LineCategory; unit: string }): 'ok' | 'category' | 'unit'`. `rateProductProblem(lines, found)` returns `{ index: number; reason: 'missing' | 'archived' | 'category' | 'unit' } | null`.

- [ ] **Step 1: Failing tests.** Kinds: structure ← structure; cable ← cable; routing ← cable, electrical, other; electrical ← electrical; every other kind → `category`. Same unit needed, else `unit`. In `rate-products.test.ts` declare the old `lines` with `as const`, and give them `kind` and `unit` (the cables `cable` and `m`, Labour `labour` and `day`); give the old products `category: 'cable'` and `unit: 'm'`; change the two assertions from `archived: false/true` to `reason: 'missing'/'archived'`. `94-rate-card` gains: link a cable line to an `electrical` product → 400 on `rateLines.N.productId`; link a cable product in `lot` to a line in `m` → 400; a fitting product → 200; then changing that product's unit or archiving it → 409 `product_on_rate_card`.
- [ ] **Step 2: Implement.** `assertRateProducts` also selects `category` and `unit`. Messages: `Pick a product of the same kind.` and `The product is counted in {unit}. Use the same unit.` `updateProduct` refuses a new unit or category, and archiving, while a rate line uses the product: `This product is linked to the rate card ({lines}). Unlink it there first.` The picker in the sheet lists only fitting products, and changing kind or unit drops a link that no longer fits.
- [ ] **Step 3: Run** `pnpm turbo run test typecheck --filter=@oneohm/domain --filter=@oneohm/api --filter=@oneohm/web`, `pnpm test:acceptance 94-` and `pnpm check:file-size`. Expected: PASS. **Commit** `feat(rates): a rate line links only to a fitting product`

---

### Task 10: The rate card: warnings, clashes, unsaved typing (F28–F34, F36)

**Files:**
- Create: `packages/domain/src/pricing/card-warnings.ts`, `card-warnings.test.ts`; `rates/use-card-draft.ts`, `rates/card-save-dialog.tsx`, `rates/card-warning-text.ts` with its test, `rates/site-type-structure.tsx` (the structure part moves out of `site-type-sheet.tsx`, 224 lines)
- Modify: `rates/{card-draft,card-draft.test}.ts`, `rates/use-card-saver.ts`, `rates/{rates-panel,rate-lines-view,rate-line-sheet,site-types-view,site-type-sheet,structure-kind-add,job-travel-view,pricing-rules-view,save-bar,rate-line-price,base-location}.tsx`, `messages/en-IN/costing.json`

**Interfaces:**

```ts
export type CardWarningCode = 'zero_price' | 'zero_structure' | 'below_cost' | 'double_labour' | 'margin_no_cost' | 'margin_products' | 'duplicate_name' | 'discount_limit' | 'zero_gst';
/** `basis`: the numbers behind it, like `450/500`, so a worse price asks again. */
export interface CardWarning { readonly code: CardWarningCode; readonly label: string; readonly basis: string }
export interface CardFacts { readonly productsWithoutCost: number } // active panels, inverters and batteries with cost 0
export function cardWarnings(card: CostingCard, facts: CardFacts): CardWarning[];
export function newCardWarnings(next: CostingCard, before: CostingCard, facts: CardFacts): CardWarning[]; // by code + label + basis

export function keepDraft<T>(current: { draft: T; base: T }, incoming: T): { draft: T; base: T }; // card-draft.ts
/** Used by `rebase`: after a save, the saved card is the base; typing done while it ran stays. */
export function rebaseDraft<T>(current: { draft: T; base: T }, sent: T, saved: T): { draft: T; base: T }; // card-draft.ts
export function useCardDraft(settings: RateCardSettings): {
  readonly draft: RateCardValues;
  readonly setDraft: Dispatch<SetStateAction<RateCardValues>>;
  readonly base: RateCardSettings;
  readonly rebase: (saved: RateCardSettings, sent: RateCardValues) => void; // keeps what was typed while the save ran
};
export function useCardSaver(): {
  readonly save: (next: RateCardValues, base: RateCardSettings) => Promise<RateCardSettings | undefined>;
  readonly form: ApiFormState;
  readonly dialog: ReactNode; // each sheet or form renders it once, inside itself
};
```

- [ ] **Step 1: Failing domain tests**, with `card` from `costing.fixtures.ts` made clean first (`expect(cardWarnings(clean, { productsWithoutCost: 0 })).toEqual([])`):
  - used line at ₹0 → `zero_price` with its label; an unused line at ₹0 → nothing. **Used** means: a job item, the extra floor, or a site type that is not archived (`rateUses` also counts archived ones, so filter them)
  - **a linked line is judged by its product**: the card goes through `withCatalogPrices` first. A line that stores ₹0, linked to a product with price and cost → nothing; linked to a product with cost 0 in margin mode → `margin_no_cost`
  - offered site type with no parts and ₹0 per kW → `zero_structure`; archived → nothing
  - cost above price on a line or a per-kW structure → `below_cost`; not in margin mode
  - crew on an offered site type while a labour rate is a job item per kW → `double_labour`
  - margin mode and a used line or per-kW structure without cost → `margin_no_cost`; a ₹0 trip (`flatPaise` 0) with visits above 0 → `margin_no_cost` with the travel label; no `zero_price` in margin mode
  - margin mode and `productsWithoutCost: 104` → `margin_products` with label `104`; in rates mode → nothing
  - two labels equal after trimming and lower case → one `duplicate_name`
  - discount limit 2 001 bp → `discount_limit`; 2 000 → nothing; goods or service GST 0 → `zero_gst`
  - a site type with no `name` uses its `label`, never its key
  - `newCardWarnings` leaves out what the saved card already had; a cable at ₹45 with cost ₹50 that becomes ₹4.50 is new again

- [ ] **Step 2: Failing web tests** for `keepDraft`: `takes a newer card when nothing is typed`; `keeps typing when a newer card arrives` (draft and base both stay, so the save carries the old version and is refused). For `rebaseDraft`: `a draft equal to what was sent becomes the saved card`; `keeps what was typed while a save ran` (the draft stays, the base is the saved card, so the next save is not refused). And for `card-warning-text.ts`: each of the 9 codes gives its whole sentence from the real `costing.json`, with `onError` set to throw.

- [ ] **Step 3: Implement the saving path**

- `RatesPanel` passes the whole `settings` (card and version), not only `settings.rates`.
- **Each sheet holds the settings it was opened with**: `editing` becomes `{ line, settings }` and `{ type, settings }`. `AddStructureKind.onAdded(key, saved)` opens the new kind with the settings the save returned. Reason: the query reloads on window focus, so reading the version at save time would hide a clash.
- `JobTravelView` and `PricingRulesView` use `useCardDraft`, and call `rebase(saved, sent)` after a save.
- `JobTravelView` saves the card first, and only when the card changed; then the base location. So a cancelled warning leaves nothing half saved, and a new base location alone does not raise the card version. When only the base location was saved, show the same `Saved` message; today that message comes from the card save.
- `save` puts both cards through `withCatalogPrices(card, products)` and works out `newCardWarnings(next, base.rates, facts)`. Products come from `useAllProducts()`; when they are not loaded yet, it waits for them, and a failed load stops the save with the error. If there are warnings, it opens `CardSaveDialog` with the sentences and the buttons **Go back** and **Save anyway**, and waits. Go back, Escape, X and a click outside all answer "not saved". While it waits, another save is ignored.
- It sends `cardVersion: base.version`. On `stale`: refresh the card query and show `Someone else changed the rate card while you had it open. Your change is not saved.` Sheets add `Close this and open it again.` The two page views show a button **Load the latest prices**, which drops the draft and clears the message (`form.reset()`).

- [ ] **Step 4: Form details.** `RateLineSheet`: price and cost start empty for a new rate; with no product linked, an empty price shows `Add a price.`; an empty cost is stored as 0. With a product linked the two boxes are hidden, so an empty price and cost are both stored as 0 and never block. `RateLineSheet`, `SiteTypeSheet` and `AddStructureKind` use `useLeaveGuard`. **Archive** in `SiteTypeSheet` is disabled while there is unsaved typing.

- [ ] **Step 5: Words** (`costing.warnings.*`, `{label}` is the rate or site type)

| Code | Sentence |
|---|---|
| zero_price | `{label} is ₹0. Quotations will not charge for it.` |
| zero_structure | `The structure for {label} is ₹0 per kW.` |
| below_cost | `{label} sells below its cost.` |
| double_labour | `{label} has a crew, and installation is also charged per kW. Labour is counted twice.` |
| margin_no_cost | `{label} has no cost. With "cost plus margin", quotations will be refused.` |
| margin_products | `{label} products have no cost. With "cost plus margin", quotations that use them will be refused.` |
| duplicate_name | `Two rates have the name {label}.` |
| discount_limit | `A discount up to {label} needs no approval.` |
| zero_gst | `GST is 0% for {label}.` |

- [ ] **Step 6: Run** `pnpm turbo run test typecheck --filter=@oneohm/domain --filter=@oneohm/web && pnpm lint; pnpm check:file-size`. Expected: PASS, no new file over the limit. **Commit** `feat(rates): warn before odd prices and never overwrite silently`

---

### Task 11: Prove it in the real app

**Files:** none, except fixes. Uses the copy `oneohm_form` from Task 3 (real catalog, no customers).

- [ ] **Step 1: Start it.** API on 4210 with `practice.env` and `DATABASE_URL` set to `oneohm_form`, `STAFF_INVITES=off`, all deliveries `log`. Web on 3210 from this folder: add a `form-web` entry to `/Volumes/works-space/oneohm-official/.claude/launch.json`, shaped like `practice-web`. Start `oneohm-practice-rustfs` for the datasheet upload.

- [ ] **Step 2: Repeat every finding by hand in the browser.** One line each in the PR text, with the result:

| Do | Must happen |
|---|---|
| Type `3.3` key by key in Size (kW) | 3.3 kW saved |
| Type `547.5` in panel wattage | 547, never 5475 |
| Click a price box, type `24` | ₹24, never ₹240 |
| Paste `1.2 lakh` in price | the box stays empty |
| Panel at ₹24, double-click Save | the warning shows and nothing is saved; a later **Save anyway** saves |
| Two products with cost above price, one after the other | each one asks |
| Cables, pick GST 18%, change to Electrical | the GST box is empty, and 18% can be chosen again |
| Saved panel → Cables → Panels | all its details are back |
| Press Escape while a save runs | no question is left on the screen |
| Archive an old product | saved |
| New panel, do not choose DCR | refused, box marked |
| Walk through all 7 categories | only the boxes of spec section 3 |
| Panel with TOPCon → Transport is not offered; → Cables → save | no technology in the database |
| Panel with TOPCon → Inverter | type empty and required |
| Edit only the cost of 5 imported inverters | saved, no question |
| Open all 104 products and press Save | only the 2 named products warn |
| Same product open in two tabs, save both | the second is refused with the message |
| Rate card: open a rate, let another tab save, focus the window, save | refused, typing still there |
| Upload a datasheet, then Save | saved |
| Escape after typing | the question appears; **Stay** keeps the typing |
| Add a crew to a site type | the double-labour question |
| Rate line of kind cable | only cable products in the list |
| New rate with a linked product, no price typed | saved, priced from the product |
| Choose "cost plus margin" while costs are missing | the question names the number of products |
| Search `waaree dcr`, switch on `Cost not set` | correct rows |
| A 5 kW quotation before and after this branch | the same total |
| Hybrid quotation with a battery, PDF | prints the storage |
| Phone width (375) and light theme | form is usable |

- [ ] **Step 3: Full checks.** The full checks, then `pnpm test:acceptance`. Expected: nothing fails that did not fail in Task 0, and the file-size list has no new file.

- [ ] **Step 4: Independent review of the whole branch** (correctness, the spec, missed callers). Fix what is real, add a test for each fix, and run step 3 again.

- [ ] **Step 5: Clean up.** Stop the servers, `dropdb oneohm_form`, stop the containers that were stopped before, remove the `form-web` entry, delete `.env` from this folder.

- [ ] **Step 6: PR** to `main`: what changed, the table above with results, the known failures of Task 0, and the migration note of Task 12. Do not merge.

---

### Task 12: Going live

- [ ] **Step 1: Merge order.** This PR merges before every other PR, because of the seed (Task 0B). PR 18 and PR 19 also have a `0117`: after this one is merged they must merge `main`, delete their own `0117` files and generate again, so the number is `0118` and the `when` is later. If another PR was merged first after all, do the same here **and append the UPDATE block of Task 3 again**; the test `the migration gives every old inverter a type` fails without it. Drizzle skips an older `when` with no error.
- [ ] **Step 2: Backup.** Ask the owner for a yes, then take one live backup before the admin starts to change prices.
- [ ] **Step 3: Check live, read only, after the deploy:** health 200; the last applied migration is ours; 104 products, 0 of brand `Starter catalog`; inverter types 64 and 13; every version 1; no log errors; prices, costs and rate card the same as before the deploy. A rollback to an older release, or another PR deployed first, runs the old seed: check for `Starter catalog` products again. If there are any, show the owner the list and archive them after a yes.
- [ ] **Step 4: Tell the owner** to send the WhatsApp messages to the admin, with two extra points: fill the cost prices with the `Cost not set` filter, and decide PERC or TOPCon for the 2 named panels.
- [ ] **Step 5: Keep the import in step.** On `feat/legacy-import` (PR 17), after it has this change: `catalog-map.ts` sets `technology` for inverters with `inverterTypeFromName`, so a new practice import equals live.
