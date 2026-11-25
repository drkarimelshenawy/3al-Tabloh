export async function checkAppCoreRelease(currentCode, fetchImpl = globalThis.fetch.bind(globalThis)) {
 if (!Number.isSafeInteger(currentCode) || currentCode < 0) throw new Error('Invalid version code');
 const response = await fetchImpl('https://firestore.googleapis.com/v1/projects/appcore-2026/databases/(default)/documents/publishedReleases/3al-tabloh', {credentials:'omit',redirect:'error',cache:'no-store'});
 if (response.status === 404) return null;
 if (!response.ok) throw new Error('Release lookup unavailable');
 const f = (await response.json()).fields || {};
 const code = Number(f.code?.integerValue);
 if (f.appId?.stringValue !== '3al-tabloh' || !Number.isSafeInteger(code) || code < 1 || code > 2100000000 || f.mandatory?.booleanValue !== false || typeof f.version?.stringValue !== 'string') throw new Error('Invalid release');
 const url = new URL(f.url?.stringValue);
 if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid URL');
 return code > currentCode ? {code,version:f.version.stringValue,url:url.href} : null;
}
