const productionOrigin='https://al-tabloh.web.app';
export function previewWeb({native=globalThis.Capacitor?.isNativePlatform?.()===true,origin=globalThis.location?.origin}={}){return !native&&typeof origin==='string'&&origin!==productionOrigin}
export function controlScope({native=globalThis.Capacitor?.isNativePlatform?.()===true,origin=globalThis.location?.origin,storage}={}){
 if(previewWeb({native,origin}))return 'pilot';
 if(native){try{if(/^[a-f0-9]{64}$/.test((storage??globalThis.localStorage).getItem('appcore:pilot:token')||''))return 'pilot'}catch{}}
 return 'production';
}
