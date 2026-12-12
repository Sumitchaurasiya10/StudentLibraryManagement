import dns from 'dns';

// Force IPv4-first resolution order in Node 18+ to eliminate slow IPv6 AAAA timeouts on Windows/Neon
if (typeof dns.setDefaultResultOrder === 'function') {
  dns.setDefaultResultOrder('ipv4first');
}

interface CacheEntry {
  address: string | dns.LookupAddress[];
  family: number;
  expiresAt: number;
}

const dnsCache = new Map<string, CacheEntry>();
const staleCache = new Map<string, CacheEntry>();
const DEFAULT_TTL_MS = 5 * 60 * 1000; // 5 minutes cache TTL

let isInitialized = false;

/**
 * Initializes in-memory DNS caching and resilient fallback for Node.js
 */
export function initDnsCache(): void {
  if (isInitialized) return;
  isInitialized = true;

  const originalLookup = dns.lookup;

  // Monkey-patch dns.lookup used by net.connect (and therefore pg / PostgreSQL client)
  function cachedLookup(
    hostname: string,
    optionsOrCallback: any,
    callbackMaybe?: any
  ): void {
    let options: any;
    let callback: (err: NodeJS.ErrnoException | null, address: any, family: any) => void;

    if (typeof optionsOrCallback === 'function') {
      callback = optionsOrCallback;
      options = {};
    } else {
      options = optionsOrCallback || {};
      callback = callbackMaybe;
    }

    // Do not cache localhost or IP addresses
    if (
      hostname === 'localhost' ||
      hostname === '127.0.0.1' ||
      hostname === '::1' ||
      netIsIP(hostname)
    ) {
      return originalLookup(hostname, options, callback);
    }

    const isAll = typeof options === 'object' && Boolean(options?.all);
    const familyOption = typeof options === 'number' ? options : (options?.family || 0);
    const cacheKey = `${hostname}:${familyOption}:${isAll ? 'all' : 'single'}`;
    const now = Date.now();

    const cached = dnsCache.get(cacheKey);
    if (cached && cached.expiresAt > now) {
      return process.nextTick(() => {
        callback(null, cached.address, cached.family);
      });
    }

    // Call native lookup
    originalLookup(hostname, options, (err, address, family) => {
      if (!err && address) {
        const entry: CacheEntry = {
          address,
          family: typeof family === 'number' ? family : 4,
          expiresAt: now + DEFAULT_TTL_MS,
        };
        dnsCache.set(cacheKey, entry);
        staleCache.set(cacheKey, entry);
        return callback(null, address, family);
      }

      // If native lookup failed (e.g. ENOTFOUND, EAI_AGAIN, ETIMEDOUT, EREFUSED), try public DNS fallback
      const publicResolver = new dns.Resolver();
      publicResolver.setServers(['8.8.8.8', '1.1.1.1', '8.8.4.4', '1.0.0.1']);

      publicResolver.resolve4(hostname, (err4, addrs4) => {
        if (!err4 && addrs4 && addrs4.length > 0) {
          console.warn(
            `\x1b[33m[DNS Resilience Fallback]\x1b[0m Resolved '${hostname}' to ${addrs4[0]} via public DNS (Native error: ${err?.code || 'unknown'})`
          );
          const resultAddress = isAll ? addrs4.map((a) => ({ address: a, family: 4 })) : addrs4[0];
          const entry: CacheEntry = {
            address: resultAddress,
            family: 4,
            expiresAt: now + DEFAULT_TTL_MS,
          };
          dnsCache.set(cacheKey, entry);
          staleCache.set(cacheKey, entry);
          return callback(null, resultAddress, 4);
        }

        // Try IPv6 fallback if IPv4 failed
        publicResolver.resolve6(hostname, (err6, addrs6) => {
          if (!err6 && addrs6 && addrs6.length > 0) {
            console.warn(
              `\x1b[33m[DNS Resilience Fallback]\x1b[0m Resolved '${hostname}' to ${addrs6[0]} via public DNS IPv6`
            );
            const resultAddress = isAll ? addrs6.map((a) => ({ address: a, family: 6 })) : addrs6[0];
            const entry: CacheEntry = {
              address: resultAddress,
              family: 6,
              expiresAt: now + DEFAULT_TTL_MS,
            };
            dnsCache.set(cacheKey, entry);
            staleCache.set(cacheKey, entry);
            return callback(null, resultAddress, 6);
          }

          // If public DNS also failed, check stale cache as last resort
          const stale = staleCache.get(cacheKey);
          if (stale) {
            console.warn(
              `\x1b[33m[DNS Resilience Fallback]\x1b[0m Resolved '${hostname}' using stale cached IP fallback`
            );
            return callback(null, stale.address, stale.family);
          }

          // Return original error if all fallbacks fail
          return callback(err || err4 || err6, address, family);
        });
      });
    });
  }

  (dns as any).lookup = cachedLookup;
  console.log('[DNS Resilience] In-memory DNS cache & IPv4 priority successfully initialized.');
}

function netIsIP(host: string): number {
  // Simple check if string is IPv4
  if (/^(\d{1,3}\.){3}\d{1,3}$/.test(host)) return 4;
  // Simple check if string contains IPv6 colons
  if (host.includes(':')) return 6;
  return 0;
}
