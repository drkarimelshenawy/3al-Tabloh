(function (root) {
 'use strict';
 const ORS_TURNS = [
  ['turn', 'left'], ['turn', 'right'], ['turn', 'sharp left'], ['turn', 'sharp right'],
  ['turn', 'slight left'], ['turn', 'slight right'], ['continue', 'straight'],
  ['roundabout'], ['continue', 'straight'], ['turn', 'uturn'], ['arrive'],
  ['depart'], ['fork', 'slight left'], ['fork', 'slight right']
 ];

 function orsRoutes(body) {
  return (Array.isArray(body?.features) ? body.features : []).slice(0, 4).map(feature => {
   const { geometry, properties } = feature || {};
   if (geometry?.type !== 'LineString' || !Array.isArray(geometry.coordinates)) return null;
   const segments = properties?.segments;
   if (!Array.isArray(segments)) return null;
   return {
    ...properties.summary,
    geometry,
    legs: segments.map(segment => ({
     steps: (Array.isArray(segment?.steps) ? segment.steps : []).map(step => {
      const turn = ORS_TURNS[step?.type];
      const index = step?.way_points?.[0];
      return {
       name: typeof step?.name === 'string' && step.name !== '-' ? step.name : '',
       distance: step?.distance,
       duration: step?.duration,
       maneuver: {
        type: turn?.[0],
        modifier: turn?.[1],
        location: turn && Number.isInteger(index) ? geometry.coordinates[index] : null,
        exit: step?.exit_number
       }
      };
     })
    }))
   };
  }).filter(Boolean);
 }

 function osrmRoutes(body) {
  return body?.code === 'Ok' && Array.isArray(body.routes) ? body.routes.slice(0, 4) : [];
 }

 function secureEndpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
   throw Error('invalid-routing-endpoint');
  }
  return url.href.replace(/\/$/, '');
 }

 // Native bridges and custom adapters may not honor AbortSignal. Race the
 // operation as well as supplying the signal, so a stalled response body or
 // installed graph never holds the navigation UI open indefinitely.
 function bounded(operation, signal, timeout) {
  signal?.throwIfAborted();
  const controller = new AbortController();
  const fromCaller = () => controller.abort(signal.reason);
  const timer = setTimeout(() => controller.abort(new DOMException('routing-timeout', 'AbortError')), timeout);
  signal?.addEventListener('abort', fromCaller, { once: true });
  let onAbort;
  const canceled = new Promise((_, reject) => {
   onAbort = () => reject(controller.signal.reason);
   controller.signal.addEventListener('abort', onAbort, { once: true });
  });
  const cleanup = () => {
   clearTimeout(timer);
   signal?.removeEventListener('abort', fromCaller);
   controller.signal.removeEventListener('abort', onAbort);
  };
  try { return Promise.race([operation(controller.signal), canceled]).finally(cleanup); }
  catch (error) { cleanup(); throw error; }
 }

 function createRouter({ core, valhallaEndpoint, orsEndpoint, osrmBase, local, fetcher = (...args) => fetch(...args),
  timeout = 6500, singleProviderTimeout = timeout, valhallaTimeout = 5000, localTimeout = 2500, now = Date.now }) {
  // ORS expects an authorized endpoint that holds the API key on the server.
  // An absent endpoint leaves that provider inactive.
  const providers = [];
  if (valhallaEndpoint) providers.push({
   // Use the documented OSRM-compatible GeoJSON output, already validated by
   // the shared route normalization path. No coordinates in URLs or logs.
   request: ({ from, to, alternatives }) => [
    secureEndpoint(valhallaEndpoint),
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      cache: 'no-store', referrerPolicy: 'no-referrer',
      body: JSON.stringify({
       locations: [from, to].map(([lon, lat]) => ({ lat, lon })),
       costing: 'auto', format: 'osrm', shape_format: 'geojson',
       language: 'en-US', units: 'kilometers',
       ...(alternatives ? { alternates: 2 } : {})
      }) }
   ],
   id: 'valhalla', parse: osrmRoutes
  });
  if (orsEndpoint) providers.push({
   request: ({ from, to, alternatives }) => [
    secureEndpoint(orsEndpoint),
    { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ coordinates: [from, to], language: 'en',
       ...(alternatives && core.meters(from, to) <= 90000 ? { alternative_routes: { target_count: 2 } } : {}) }) }
   ],
   id: 'ors', parse: orsRoutes
  });
  if (osrmBase) providers.push({
   request: ({ from, to, alternatives }) => [
    secureEndpoint(osrmBase) + '/route/v1/driving/' + from.join(',') + ';' + to.join(',') +
     '?overview=full&geometries=geojson&steps=true&alternatives=' + Boolean(alternatives), {}
   ],
   id: 'osrm', parse: osrmRoutes
  });
  const blockedUntil = new Map();

  function attempt(provider, query, signal) {
   const budget = providers.length > 1 ? timeout : singleProviderTimeout;
   const deadline = provider.id === 'valhalla' ? Math.min(budget, valhallaTimeout) : budget;
   return bounded(async attemptSignal => {
    const [url, options] = provider.request(query);
    const response = await fetcher(url, { ...options, signal: attemptSignal, credentials: 'omit', redirect: 'error' });
    attemptSignal.throwIfAborted();
    if (response.status === 429) {
     const retry = response.headers?.get('Retry-After');
     const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : Date.parse(retry) - now();
     blockedUntil.set(provider, now() + Math.max(60000, Number.isFinite(delay) ? delay : 0));
    }
    if (!response.ok) throw Error(response.status === 429 ? 'routing-quota' : 'routing-http-' + response.status);
    const body = await response.json();
    attemptSignal.throwIfAborted();
    const routes = provider.parse(body).flatMap(raw => {
     try {
      const route = core.route(raw);
      const points = route.geometry.coordinates;
      if (core.meters(query.from, points[0]) > 300 || core.meters(query.to, points.at(-1)) > 300) return [];
      return [{...route, provider: provider.id}];
     } catch { return []; }
    });
    if (!routes.length) throw Error('no-route');
    return routes;
   }, signal, deadline);
  }

  return async function route(query, { signal, online = true } = {}) {
   signal?.throwIfAborted();
   if (!core.valid(query.from) || !core.valid(query.to)) throw Error('invalid-route-endpoints');
   let failure = Error(online ? 'routing-provider-unavailable' : 'offline-connectivity');
   if (online) for (const provider of providers) {
    if ((blockedUntil.get(provider) || 0) > now()) continue;
    try {
     const routes = await attempt(provider, query, signal);
     signal?.throwIfAborted();
     return routes;
    } catch (error) {
     signal?.throwIfAborted();
     failure = error;
    }
   }
   let downloaded;
   if (local) try {
    downloaded = await bounded(localSignal => local(query.from, query.to, query.alternatives, localSignal), signal, localTimeout);
   } catch (error) {
    signal?.throwIfAborted();
    // Preserve the more useful explicit provider failure; only surface a
    // local timeout when this was the only path available.
    if (!online && error?.name === 'AbortError') failure = error;
   }
   signal?.throwIfAborted();
   if (Array.isArray(downloaded)) { if (downloaded.length) return downloaded; }
   else if (downloaded) return [downloaded];
   throw failure;
  };
 }

 // The renderer doesn't select the service when this Android build has an authorized
 // provider. Preserve the deployed Leaflet fallback without enabling it for MapLibre
 // in signed builds whose routing configuration is absent.
 function createMapRouter({ readProviders, legacyOsrmBase, providerConfigTimeout = 2500, ...options }) {
  const legacy = createRouter({ ...options, osrmBase: legacyOsrmBase });
  const localOnly = createRouter(options);
  let configured;
  function getConfiguredRouter() {
   if (!configured) {
    // Bound the shared read independently; a canceled request cannot kill
    // configuration for another valid destination.
    configured = bounded(() => Promise.resolve().then(readProviders), null, providerConfigTimeout).then(config => {
     const { valhallaEndpoint, orsEndpoint, osrmBase } = config || {};
     if (!valhallaEndpoint && !orsEndpoint && !osrmBase) { configured = null; return null; }
     return createRouter({ ...options, valhallaEndpoint, orsEndpoint, osrmBase });
    }).catch(() => { configured = null; return null; });
   }
   return configured;
  }
  return async function route(query, { native = false, ...request } = {}) {
   request.signal?.throwIfAborted();
   if (request.online === false) return localOnly(query, request);
   const shared = readProviders ? await bounded(getConfiguredRouter, request.signal, providerConfigTimeout + 500) : null;
   request.signal?.throwIfAborted();
   if (shared) return shared(query, request);
   if (!native) return legacy(query, request);
   try {
    return await localOnly(query, request);
   } catch (error) {
    if (error.message === 'routing-provider-unavailable') throw Error('routing-not-configured');
    throw error;
   }
  };
 }

 const api = { createRouter, createMapRouter };
 root.TablohRoutingService = api;
 if (typeof module === 'object' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
