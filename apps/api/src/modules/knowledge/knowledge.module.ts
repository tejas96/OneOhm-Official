import { Module } from '@nestjs/common';
import { DocumentsModule } from '../documents/documents.module';
import { KnowledgeController } from './knowledge.controller';
import { KnowledgeFilesController } from './knowledge-files.controller';

/** The Knowledge Centre: how-to guides, files and videos for OneOhm's staff. */
@Module({
  imports: [DocumentsModule],
  controllers: [KnowledgeController, KnowledgeFilesController],
})
export class KnowledgeModule {}
