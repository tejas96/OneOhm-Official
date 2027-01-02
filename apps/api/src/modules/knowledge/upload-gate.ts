import { type CanActivate, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import type { Actor } from '../../common/auth/actor';
import { unauthenticated } from '../../common/http/errors';
import { assertWriter } from './guide-access';

/** Turns readers away before a file of up to 100 MB is read into memory. */
@Injectable()
export class KnowledgeUploadGate implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const { actor } = context.switchToHttp().getRequest<Request & { actor?: Actor }>();
    if (!actor) throw unauthenticated();
    assertWriter(actor);
    return true;
  }
}
