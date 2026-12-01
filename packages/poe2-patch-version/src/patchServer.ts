/**
 * Asks GGG's PoE2 patch server which game version it serves right now. There is no HTTP endpoint for this, so it speaks
 * the patch server's TCP protocol: send the handshake [0x01, 0x07] and the reply embeds the CDN base URL in UTF-16LE,
 * preceded by its length in UTF-16 code units ("https://patch-poe2.poecdn.com/4.5.4.10/"). The version is that URL's last
 * path segment, the same string the CDN serves bundles under.
 */

import { connect } from 'node:net';

export interface PatchServerOptions {
  /** Defaults to `patch.pathofexile2.com`. */
  host?: string;
  /** Defaults to `13060`. */
  port?: number;
  /** Deadline for the whole exchange, connect to reply. Defaults to 8000 ms. */
  timeoutMs?: number;
}

/** The `--patch` value that means "whatever the patch server serves now". */
export const LATEST_PATCH = 'latest';

const DEFAULT_HOST = 'patch.pathofexile2.com';
const DEFAULT_PORT = 13060;
const DEFAULT_TIMEOUT_MS = 8000;
// The real reply is about a hundred bytes. Anything this long without a URL is not the patch server.
const MAX_REPLY_BYTES = 4096;
const HANDSHAKE = Uint8Array.from([0x01, 0x07]);
const URL_MARKER = Buffer.from('https://', 'utf16le');

/** The CDN base URL from a patch-server reply, or null while the URL has not fully arrived yet. */
export function readCdnUrl(reply: Buffer): string | null {
  const start = reply.indexOf(URL_MARKER);

  // The length byte sits just before the URL, so a match at offset 0 is a truncated read.
  if (start < 1) {
    return null;
  }

  const end = start + reply.readUInt8(start - 1) * 2;

  if (reply.length < end) {
    return null;
  }

  return reply.subarray(start, end).toString('utf16le');
}

/** `"https://patch-poe2.poecdn.com/4.5.4.10/"` -> `"4.5.4.10"`. Throws when the URL ends in no version. */
export function versionFromCdnUrl(url: string): string {
  const version = /\/(\d[\d.]*\d)\/?$/.exec(url)?.[1];

  if (version === undefined) {
    throw new Error(`could not parse version from "${url}"`);
  }

  return version;
}

/** The PoE2 patch version the patch server announces now, e.g. `"4.5.4.10"`. Rejects when it can't be reached or read. */
export function currentPatch(options: PatchServerOptions = {}): Promise<string> {
  const { host = DEFAULT_HOST, port = DEFAULT_PORT, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  return new Promise((resolve, reject) => {
    const socket = connect({ host, port });
    let reply = Buffer.alloc(0);
    let settled = false;

    // Exactly one outcome wins: the close that follows every destroy() must not overwrite the result.
    const finish = (result: string | Error): void => {
      if (settled) {
        return;
      }

      settled = true;
      clearTimeout(deadline);
      socket.destroy();

      if (result instanceof Error) {
        reject(result);
      } else {
        resolve(result);
      }
    };

    // A whole-exchange deadline, not an idle timeout: a peer trickling bytes would reset an idle timer forever.
    const deadline = setTimeout(() => finish(new Error(`patch server timed out after ${timeoutMs}ms`)), timeoutMs);

    socket.on('error', (error) => finish(new Error(`patch server unreachable: ${error.message}`, { cause: error })));
    socket.on('close', () => finish(new Error('patch server returned no version')));
    socket.on('connect', () => socket.write(HANDSHAKE));

    socket.on('data', (chunk: Buffer) => {
      reply = Buffer.concat([reply, chunk]);
      const url = readCdnUrl(reply);

      if (url === null) {
        if (reply.length > MAX_REPLY_BYTES) {
          finish(new Error(`patch server sent ${reply.length} bytes without a CDN URL`));
        }

        return;
      }

      try {
        finish(versionFromCdnUrl(url));
      } catch (error) {
        finish(error as Error);
      }
    });
  });
}

/** `patch` as given, or the live version from {@link currentPatch} when it is {@link LATEST_PATCH}. */
export async function resolvePatch(patch: string, options: PatchServerOptions = {}): Promise<string> {
  return patch === LATEST_PATCH ? currentPatch(options) : patch;
}
