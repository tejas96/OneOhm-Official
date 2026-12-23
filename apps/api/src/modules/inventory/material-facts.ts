import type { products } from '@oneohm/database';

type ProductRow = typeof products.$inferSelect;

/** Report facts the store and purchasing know, keyed like the task captures. */
export function materialFacts(input: {
  readonly catalog: readonly ProductRow[];
  readonly serials: readonly {
    productId: string;
    serial: string;
    cellManufacturer: string | null;
    cellInvoiceNumber: string | null;
  }[];
  readonly latestOrder: { number: string; orderDate: string } | undefined;
}): Record<string, string> {
  const facts: Record<string, string> = {};
  if (input.latestOrder) {
    facts.purchase_order_number = input.latestOrder.number;
    facts.purchase_order_date = input.latestOrder.orderDate;
  }
  const panel = input.catalog.find((row) => row.category === 'panel');
  // A quotation may carry several inverter models: their makes and serials all count.
  const inverters = input.catalog.filter((row) => row.category === 'inverter');
  const panelSerials = input.serials.filter((row) => row.productId === panel?.id);
  const inverterSerials = input.serials.filter((row) =>
    inverters.some((inverter) => inverter.id === row.productId),
  );
  if (panel && panelSerials.length > 0) {
    facts.module_make = panel.brand;
    if (panel.wattageWp) facts.module_wattage = String(panel.wattageWp);
    facts.module_serial_numbers = panelSerials.map((row) => row.serial).join(', ');
    facts.module_count = String(panelSerials.length);
    const cells = panelSerials.find((row) => row.cellManufacturer || row.cellInvoiceNumber);
    if (cells?.cellManufacturer) facts.cell_manufacturer_name = cells.cellManufacturer;
    if (cells?.cellInvoiceNumber) facts.cell_gst_invoice_no = cells.cellInvoiceNumber;
  }
  if (inverterSerials[0]) {
    facts.inverter_make = [
      ...new Set(
        inverters
          .filter((inverter) => inverterSerials.some((row) => row.productId === inverter.id))
          .map((inverter) => inverter.brand),
      ),
    ].join(', ');
    facts.inverter_serial_number = inverterSerials.map((row) => row.serial).join(', ');
  }
  return facts;
}
