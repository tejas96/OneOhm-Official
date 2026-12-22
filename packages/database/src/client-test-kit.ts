import { once } from 'node:events';
import { type AddressInfo, createServer, type Socket } from 'node:net';

/** One message of the PostgreSQL protocol: a letter, the length, the body. */
function message(letter: string, body: Buffer | string): Buffer {
  const content = Buffer.from(body);
  const head = Buffer.alloc(5, letter);
  head.writeInt32BE(content.length + 4, 1);
  return Buffer.concat([head, content]);
}

/** The first whole message in what came in so far; `rest` is what follows it. */
function firstMessage(bytes: Buffer, signedIn: boolean) {
  // The very first message (user and database) has no letter in front of its length.
  const start = signedIn ? 1 : 0;
  if (bytes.length < start + 4) return null;
  const end = start + bytes.readInt32BE(start);
  if (bytes.length < end) return null;
  return {
    letter: signedIn ? bytes.toString('latin1', 0, 1) : SIGN_IN,
    text: bytes.toString('utf8', start + 4, end - 1),
    rest: bytes.subarray(end),
  };
}

const SIGN_IN = 'sign in';
const SIGNED_IN = message('R', Buffer.alloc(4));
const READY = message('Z', 'I');
const DONE = message('C', 'SELECT 0\0');
/** What a real server sends to every connection when it stops or restarts. */
const SHUTTING_DOWN = message(
  'E',
  'SFATAL\0C57P01\0Mterminating connection due to administrator command\0\0',
);

/**
 * A stand-in PostgreSQL server on a real port: it answers every query with no rows.
 * `restart()` ends every open connection the way a real restart does; new connections are
 * taken at once.
 */
export async function fakePostgres() {
  const open = new Set<Socket>();
  let holdText: string | null = null;
  let held = 0;
  let connections = 0;

  const answer = (socket: Socket, letter: string, text: string) => {
    if (letter === SIGN_IN) socket.write(Buffer.concat([SIGNED_IN, READY]));
    else if (letter === 'X') socket.end();
    else if (letter === 'Q' && text === holdText) held += 1;
    else if (letter === 'Q') socket.write(Buffer.concat([DONE, READY]));
  };

  const server = createServer((socket) => {
    connections += 1;
    open.add(socket);
    let waiting: Buffer = Buffer.alloc(0);
    let signedIn = false;
    socket.on('error', () => undefined);
    socket.on('close', () => open.delete(socket));
    socket.on('data', (chunk) => {
      waiting = Buffer.concat([waiting, chunk]);
      for (let next = firstMessage(waiting, signedIn); next; ) {
        waiting = next.rest;
        signedIn = true;
        answer(socket, next.letter, next.text);
        next = firstMessage(waiting, signedIn);
      }
    });
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;

  return {
    url: `postgres://secret-user:secret-password@127.0.0.1:${port}/secret-database`,
    /** Connections taken since the start. */
    connections: () => connections,
    /** From now on the query with this text gets no answer until the restart. */
    hold: (text: string) => {
      holdText = text;
    },
    /** How many queries wait for an answer. */
    held: () => held,
    restart: () => {
      holdText = null;
      held = 0;
      for (const socket of open) socket.end(SHUTTING_DOWN);
    },
    close: async () => {
      for (const socket of open) socket.destroy();
      server.close();
      await once(server, 'close');
    },
  };
}
