import { Logger } from '@nestjs/common';
import { waMessages } from '@oneohm/database';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ObjectStorageService } from '../documents/object-storage.service';
import { ChatFileKeeper } from './chat-file-keeper';
import type { Conversation } from './chat-store';
import type { MediaGateway } from './media-gateway';
import type { Incoming } from './whatsapp-events';

afterEach(() => vi.restoreAllMocks());

describe('a file from a number with no customer and no lead', () => {
  it('is logged with the chat id, never the phone number', async () => {
    const log = vi.spyOn(Logger.prototype, 'log').mockReturnValue(undefined);
    const query = (rows: unknown[]) => {
      const q = {
        where: () => q,
        orderBy: () => q,
        limit: () => q,
        // biome-ignore lint/suspicious/noThenProperty: a drizzle query is awaited as is.
        then: (done: (rows: unknown[]) => unknown) => Promise.resolve(rows).then(done),
      };
      return q;
    };
    const db = {
      select: () => ({
        from: (table: unknown) => query(table === waMessages ? [{ documentId: null }] : []),
      }),
    };
    const keeper = new ChatFileKeeper(db as never, {} as MediaGateway, {} as ObjectStorageService);
    const chat = { id: 'chat-1', phone: '+919800000000', customerId: null } as Conversation;
    const message = { waMessageId: 'm1', media: { id: 'media-1', type: 'image' } } as Incoming;
    expect(await keeper.keep(chat, message)).toBeNull();
    expect(log.mock.calls).toEqual([
      ['WhatsApp file media-1 from chat chat-1 waits: no customer or lead.'],
    ]);
  });
});
