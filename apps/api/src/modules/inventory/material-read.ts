import type { Dispatch, MaterialRequirement, ProjectMaterial } from '@oneohm/api-contracts';
import {
  contractors,
  type DatabaseExecutor,
  dispatches,
  goodsReceiptLines,
  products,
  projects,
  purchaseOrderLines,
  purchaseOrders,
  quotationLines,
  quotations,
  stockLevels,
  stockLocations,
  stockReservations,
  stockSerials,
  users,
} from '@oneohm/database';
import { roundQuantity } from '@oneohm/domain';
import { and, asc, desc, eq, inArray, isNotNull, notInArray, type SQL } from 'drizzle-orm';
import { notFound } from '../../common/http/errors';
import { invertersOf } from '../quotations/quotation-inverters';
import { pricedLinesOnly } from '../quotations/quotation-rows';
import { dispatchWarnings } from './dispatch-checks';
import { materialFacts } from './material-facts';
import { purchaseOrderSummaries } from './purchase-order-read';
import { quotationNeeds } from './quotation-needs';
import { returnedToStore } from './reservation-helpers';

/**
 * What the accepted quotation needs from the store (PRD 3.10, C26): panels, inverter and
 * battery, plus every other priced line that names its product: cable, structure parts,
 * electrical kits and gifts. Lines naming the same product add up.
 */
export async function projectNeeds(db: DatabaseExecutor, projectId: string) {
  const [row] = await db
    .select({ project: projects, quotation: quotations })
    .from(projects)
    .innerJoin(quotations, eq(quotations.id, projects.quotationId))
    .where(eq(projects.id, projectId));
  if (!row) throw notFound('That project');
  const { project, quotation } = row;
  const stocked = await db
    .select({
      key: quotationLines.key,
      productId: quotationLines.productId,
      quantity: quotationLines.quantity,
    })
    .from(quotationLines)
    .where(
      and(
        eq(quotationLines.quotationId, quotation.id),
        isNotNull(quotationLines.productId),
        pricedLinesOnly(),
      ),
    );
  const inverters = await invertersOf(db, quotation.id);
  const needs = quotationNeeds({ ...quotation, inverters }, stocked);
  const catalog = await db
    .select()
    .from(products)
    .where(
      inArray(
        products.id,
        needs.map((need) => need.productId),
      ),
    );
  return { project, needs, catalog };
}

export async function dispatchList(db: DatabaseExecutor, where?: SQL): Promise<Dispatch[]> {
  const rows = await db
    .select({
      dispatch: dispatches,
      projectCode: projects.code,
      projectName: projects.name,
      locationName: stockLocations.name,
      contractorName: contractors.name,
      by: users.fullName,
    })
    .from(dispatches)
    .innerJoin(projects, eq(projects.id, dispatches.projectId))
    .innerJoin(stockLocations, eq(stockLocations.id, dispatches.locationId))
    .leftJoin(contractors, eq(contractors.id, dispatches.contractorId))
    .leftJoin(users, eq(users.id, dispatches.createdByUserId))
    .where(where)
    .orderBy(desc(dispatches.createdAt));
  return rows.map(({ dispatch, contractorName, ...row }) => ({
    id: dispatch.id,
    number: dispatch.number,
    projectId: dispatch.projectId,
    dispatchedOn: dispatch.dispatchedOn,
    vehicle: dispatch.vehicle,
    driverName: dispatch.driverName,
    driverPhone: dispatch.driverPhone,
    notes: dispatch.notes,
    contractor:
      dispatch.contractorId && contractorName
        ? { id: dispatch.contractorId, name: contractorName }
        : null,
    lines: dispatch.lines as Dispatch['lines'],
    ...row,
  }));
}

export async function projectMaterial(
  db: DatabaseExecutor,
  projectId: string,
): Promise<ProjectMaterial> {
  const { project, needs, catalog } = await projectNeeds(db, projectId);
  const ids = needs.map((need) => need.productId);
  const orders = await purchaseOrderSummaries(db, eq(purchaseOrders.projectId, projectId));
  const orderedLines = await db
    .select({ productId: purchaseOrderLines.productId, quantity: purchaseOrderLines.quantity })
    .from(purchaseOrderLines)
    .innerJoin(purchaseOrders, eq(purchaseOrders.id, purchaseOrderLines.purchaseOrderId))
    .where(
      and(
        eq(purchaseOrders.projectId, projectId),
        notInArray(purchaseOrders.status, ['draft', 'cancelled']),
      ),
    );
  const reservations = await db
    .select()
    .from(stockReservations)
    .where(eq(stockReservations.projectId, projectId));
  const levels = await db.select().from(stockLevels).where(inArray(stockLevels.productId, ids));
  const serials = await db
    .select({
      productId: stockSerials.productId,
      productName: products.name,
      serial: stockSerials.serial,
      status: stockSerials.status,
      cellManufacturer: goodsReceiptLines.cellManufacturer,
      cellInvoiceNumber: goodsReceiptLines.cellInvoiceNumber,
    })
    .from(stockSerials)
    .innerJoin(products, eq(products.id, stockSerials.productId))
    .leftJoin(goodsReceiptLines, eq(goodsReceiptLines.id, stockSerials.receiptLineId))
    .where(eq(stockSerials.projectId, projectId))
    .orderBy(asc(products.name), asc(stockSerials.serial));

  const sum = (rows: readonly { quantity: number }[]) =>
    roundQuantity(rows.reduce((total, row) => total + row.quantity, 0));
  // Units back in the store are no longer out at the site: from issued first, then dispatched.
  const returned = await returnedToStore(db, projectId);
  const atSite = (productId: string, issued: number, dispatched: number) => {
    const back = returned.get(productId) ?? 0;
    const fromIssued = Math.min(issued, back);
    return {
      issued: roundQuantity(issued - fromIssued),
      dispatched: roundQuantity(Math.max(0, dispatched - (back - fromIssued))),
    };
  };
  const requirements: MaterialRequirement[] = needs.flatMap((need) => {
    const product = catalog.find((row) => row.id === need.productId);
    if (!product) return [];
    const mine = reservations.filter((row) => row.productId === need.productId);
    return [
      {
        productId: product.id,
        name: product.name,
        brand: product.brand,
        category: product.category,
        unit: product.unit,
        ratePaise: product.costPaise,
        taxRateBp: product.taxRateBp,
        needed: need.quantity,
        ordered: sum(orderedLines.filter((row) => row.productId === need.productId)),
        reserved: sum(mine.filter((row) => row.status === 'active')),
        ...atSite(
          product.id,
          sum(mine.filter((row) => row.status === 'issued')),
          sum(mine.filter((row) => row.status === 'dispatched')),
        ),
        freeInStore: roundQuantity(
          levels
            .filter((row) => row.productId === need.productId)
            .reduce((total, row) => total + Math.max(0, row.onHand - row.reserved), 0),
        ),
      },
    ];
  });

  const sent = orders.filter((order) => order.status !== 'draft' && order.status !== 'cancelled');
  const covered = (row: MaterialRequirement, count: number) => count >= row.needed - 0.0005;
  const sentOut = (row: MaterialRequirement) => row.dispatched + row.issued;
  const stage = requirements.every((row) => covered(row, sentOut(row)))
    ? 'dispatched'
    : requirements.every((row) => covered(row, row.reserved + sentOut(row)))
      ? 'reserved'
      : sent.length > 0
        ? 'ordered'
        : 'to_order';

  return {
    projectId,
    projectCode: project.code,
    projectName: project.name,
    stage,
    dispatchWarnings: await dispatchWarnings(db, projectId),
    requirements,
    purchaseOrders: orders,
    serials: serials.map(({ productName, serial, status }) => ({ productName, serial, status })),
    dispatches: await dispatchList(db, eq(dispatches.projectId, projectId)),
    facts: materialFacts({ catalog, serials, latestOrder: sent[0] }),
  };
}
