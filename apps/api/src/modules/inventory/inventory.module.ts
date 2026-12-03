import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { ReportsModule } from '../reports/reports.module';
import { CustodyController } from './custody.controller';
import { CustodyService } from './custody.service';
import { CustodyPhotoService } from './custody-photo.service';
import { MaterialService } from './material.service';
import { ProcurementController } from './procurement.controller';
import { PurchaseOrdersService } from './purchase-orders.service';
import { ReceiptPapersController } from './receipt-papers.controller';
import { ReceiptPapersService } from './receipt-papers.service';
import { ReceivingService } from './receiving.service';
import { StockController } from './stock.controller';
import { StockService } from './stock.service';
import { StorePapersPdfService } from './store-papers-pdf.service';
import { VendorsService } from './vendors.service';

/** Inventory, procurement, vendors, dispatch and material with contractors (PRD 3.10). */
@Module({
  imports: [DocumentsModule, ReportsModule],
  controllers: [ProcurementController, StockController, CustodyController, ReceiptPapersController],
  providers: [
    VendorsService,
    PurchaseOrdersService,
    ReceivingService,
    ReceiptPapersService,
    StockService,
    MaterialService,
    CustodyService,
    CustodyPhotoService,
    StorePapersPdfService,
  ],
  exports: [VendorsService],
})
export class InventoryModule {}
