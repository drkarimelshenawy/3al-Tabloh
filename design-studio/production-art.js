/* Local candidate artwork only. Paths are selected from these fixed maps. */
(function(root) {
  'use strict';
  const cars={
    sedan:{side:'sedan-side','three-quarter':'sedan-three-quarter'},
    coupe:{side:'coupe-side','three-quarter':'coupe-three-quarter'},
    suv:{side:'suv-side','three-quarter':'suv-three-quarter'},
    pickup:{side:'pickup-side'},hatchback:{side:'hatchback-side'}
  };
  const bikes=['scooter','motorcycle','sportbike','cruiser','adventure'];
  const clockFaces={
    analog:'minimal',luxury:'luxury',retro:'retro',sport:'motorsport',future:'future',
    digital:'digital-blue',large:'digital-blue',minimal:'minimal',dual:'dual',vehicle:'digital-amber'
  };
  const materials={
    signature:['brushed-metal','cyan'],luxury:['champagne-metal','amber'],
    motorsport:['carbon-fiber','red'],future:['radial-metal','cyan'],
    minimal:['matte-graphite','steel'],retro:['walnut','amber']
  };
  const wallpapers={
    road:'night-circuit',horizon:'coastal-sunset',mountain:'mountain-sunset',
    grid:'night-city',gradient:'golden-abstract',ambient:'neon-wave'
  };
  const icons=['navigation','music','car','settings','speed','rpm','garage','customize','home','apps'];
  const source=root.document?.currentScript?.src;
  const cockpit=/\/cockpit(?:\/|$)/.test(root.location?.pathname||'');
  const url=(group,id)=>{
    const relative='production-assets/'+group+'/'+id+'.webp';
    return cockpit&&source?new URL(relative,source).href:relative;
  };
  const enabled=t=>t.artwork&&t.mode!=='amoled';
  const vehicleEnabled=t=>cockpit||enabled(t);
  const vehicleId=(key,view)=>Object.hasOwn(cars,key)?cars[key][view]:
    view==='three-quarter'&&bikes.includes(key)?key:undefined;
  const views=(key,type)=>{
    const preferred=type==='car'?['side','three-quarter']:['three-quarter'];
    const result=preferred.filter(view=>vehicleId(key,view));
    return result.length?result:['side'];
  };
  const frame=(face,t)=>{
    if(cockpit||!enabled(t)||['minimal','hud','linear'].includes(face)||t.theme==='minimal') return null;
    // The rendered scale must fit the physical opening; dark artwork is not a light-mode text background.
    if(t.mode==='light'&&face!=='retro-analog') return null;
    if(face==='retro-analog') return 'retro-brass';
    if(face==='luxury-analog') return 'luxury-gold';
    if(face==='digital') return t.theme==='future'?'future-octagon':'digital-rect';
    return t.theme==='motorsport'?'motorsport-carbon':'signature-steel';
  };
  const clock=(face,t)=>!cockpit&&enabled(t)&&face!=='minimal'&&t.theme!=='minimal'&&
    (t.mode!=='light'||face==='retro')&&Object.hasOwn(clockFaces,face)?url('clock-faces',clockFaces[face]):null;
  const cssUrl=location=>'url("'+location+'")';
  function surface(node,p,t) {
    const art=enabled(t), wall=art&&Object.hasOwn(wallpapers,p.background)?wallpapers[p.background]:null;
    const [material,trim]=materials[p.theme]||materials.signature;
    node.style.setProperty('--v3-wall',wall?cssUrl(url('wallpapers',wall)):'none');
    node.style.setProperty('--v3-dim',String(Math.min(.77,.36+(p.wallDim||0)/200)));
    node.style.setProperty('--v3-material',art?cssUrl(url('materials',material)):'none');
    node.style.setProperty('--v3-trim',art?cssUrl(url('trims',trim)):'none');
    node.dataset.v3Wall=wall||'';
    node.dataset.v3Art=String(art);
  }
  function icon(id,fallback) {
    if(!icons.includes(id)) return fallback;
    const img=document.createElement('img');
    img.className='v3-icon'; img.alt='';img.loading='lazy';img.decoding='async';
    img.width=24;img.height=24;
    img.addEventListener('error',()=>img.replaceWith(fallback),{once:true});
    img.src=url('icons',id);
    return img;
  }
  root.TablohProductionArt=Object.freeze({enabled,vehicleEnabled,url,frame,clock,vehicleId,views,surface,icon});
})(window);
