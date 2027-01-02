import { Module } from '@nestjs/common';
import { KnowledgeController } from './knowledge.controller';

/** The Knowledge Centre: how-to guides, files and videos for OneOhm's staff. */
@Module({ controllers: [KnowledgeController] })
export class KnowledgeModule {}
