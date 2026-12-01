/** Unit coverage for the patch-server client, against a fake server on localhost (never the real one). */

import { createServer } from 'node:net';
import type { AddressInfo, Server, Socket } from 'node:net';
import { afterEach, describe, expect, it } from 'vitest';

import { currentPatch, readCdnUrl, resolvePatch, versionFromCdnUrl } from '../../src/patchServer';

const CDN_URL = 'https://patch-poe2.poecdn.com/4.5.4.10/';

/** A reply shaped like the real one: a tag byte, 33 ignored bytes, the URL length in UTF-16 code units, the URL. */
function packet(url: string): Buffer {
  return Buffer.concat([Buffer.from([0x02]), Buffer.alloc(33), Buffer.from([url.length]), Buffer.from(url, 'utf16le')]);
}

let server: Server | undefined;
const connections = new Set<Socket>();

/** Starts a fake patch server that hands each connection to `onConnection`, and returns its port. */
async function fakeServer(onConnection: (socket: Socket) => void): Promise<number> {
  server = createServer((socket) => {
    connections.add(socket);
    onConnection(socket);
  });
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));

  return (server.address() as AddressInfo).port;
}

/** Answers the handshake with `reply`, split into the given chunk sizes when asked. */
function answering(reply: Buffer, chunkSizes: number[] = []): (socket: Socket) => void {
  return (socket) => {
    socket.once('data', (handshake) => {
      expect([...handshake]).toEqual([0x01, 0x07]);

      let offset = 0;

      for (const size of chunkSizes) {
        socket.write(reply.subarray(offset, offset + size));
        offset += size;
      }

      socket.write(reply.subarray(offset));
    });
  };
}

afterEach(async () => {
  // A silent fake never reads, so it would not notice the client hanging up and close() would wait on it forever.
  connections.forEach((socket) => socket.destroy());
  connections.clear();
  await new Promise<void>((resolve) => (server ? server.close(() => resolve()) : resolve()));
  server = undefined;
});

describe('readCdnUrl', () => {
  it('reads the URL out of a full reply', () => {
    expect(readCdnUrl(packet(CDN_URL))).toBe(CDN_URL);
  });

  it('is null until the whole URL has arrived', () => {
    const reply = packet(CDN_URL);

    expect(readCdnUrl(reply.subarray(0, 20))).toBeNull();
    expect(readCdnUrl(reply.subarray(0, reply.length - 1))).toBeNull();
  });

  it('is null when the URL starts at offset 0, with no length byte before it', () => {
    expect(readCdnUrl(Buffer.from(CDN_URL, 'utf16le'))).toBeNull();
  });
});

describe('versionFromCdnUrl', () => {
  it('takes the last path segment, with or without a trailing slash', () => {
    expect(versionFromCdnUrl(CDN_URL)).toBe('4.5.4.10');
    expect(versionFromCdnUrl('https://patch-poe2.poecdn.com/4.5.3.1.7')).toBe('4.5.3.1.7');
  });

  it('throws when the URL ends in no version', () => {
    expect(() => versionFromCdnUrl('https://patch-poe2.poecdn.com/')).toThrow(
      'could not parse version from "https://patch-poe2.poecdn.com/"',
    );
  });
});

describe('currentPatch', () => {
  it('returns the version the server announces', async () => {
    const port = await fakeServer(answering(packet(CDN_URL)));

    await expect(currentPatch({ host: '127.0.0.1', port })).resolves.toBe('4.5.4.10');
  });

  it('waits for a reply split across several chunks', async () => {
    const port = await fakeServer(answering(packet(CDN_URL), [10, 30, 7]));

    await expect(currentPatch({ host: '127.0.0.1', port })).resolves.toBe('4.5.4.10');
  });

  it('rejects a URL with no version in it', async () => {
    const port = await fakeServer(answering(packet('https://patch-poe2.poecdn.com/')));

    await expect(currentPatch({ host: '127.0.0.1', port })).rejects.toThrow('could not parse version');
  });

  it('rejects when the server hangs up without a version', async () => {
    const port = await fakeServer((socket) => socket.once('data', () => socket.end()));

    await expect(currentPatch({ host: '127.0.0.1', port })).rejects.toThrow('patch server returned no version');
  });

  it('rejects when the server stays silent past the timeout', async () => {
    const port = await fakeServer(() => {});

    await expect(currentPatch({ host: '127.0.0.1', port, timeoutMs: 50 })).rejects.toThrow(
      'patch server timed out after 50ms',
    );
  });

  it('rejects a peer that trickles bytes past the deadline', async () => {
    const port = await fakeServer((socket) => {
      const drip = setInterval(() => socket.write(Buffer.from([0])), 10);
      socket.on('close', () => clearInterval(drip));
    });

    await expect(currentPatch({ host: '127.0.0.1', port, timeoutMs: 100 })).rejects.toThrow(
      'patch server timed out after 100ms',
    );
  });

  it('rejects a long reply with no CDN URL in it', async () => {
    const port = await fakeServer(answering(Buffer.alloc(5000)));

    await expect(currentPatch({ host: '127.0.0.1', port })).rejects.toThrow('bytes without a CDN URL');
  });

  it('rejects when nothing listens on the port', async () => {
    const port = await fakeServer(() => {});
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    server = undefined;

    await expect(currentPatch({ host: '127.0.0.1', port })).rejects.toThrow('patch server unreachable');
  });
});

describe('resolvePatch', () => {
  it('passes a literal version through without asking the server', async () => {
    await expect(resolvePatch('4.5.4.1', { host: '127.0.0.1', port: 1 })).resolves.toBe('4.5.4.1');
  });

  it('asks the server for "latest"', async () => {
    const port = await fakeServer(answering(packet(CDN_URL)));

    await expect(resolvePatch('latest', { host: '127.0.0.1', port })).resolves.toBe('4.5.4.10');
  });
});
