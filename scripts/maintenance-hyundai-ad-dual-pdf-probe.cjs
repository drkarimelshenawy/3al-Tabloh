'use strict';
// One-off source comparison of TWO official Hyundai Egypt AD FL schedule PDFs.
// Research only. Downloads remain solely in ephemeral /tmp, never in Git or Actions artifacts.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {spawnSync}=require('node:child_process');
const urls=[
'https://hyundai-egypt.net/wp-content/uploads/2021/09/Elantra-AD-FL.pdf',
'https://hyundai-egypt.net/wp-content/uploads/2021/09/Elantra-AD-FL___.pdf'
];
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'hyundai-adfl-edition-'));
const output=path.join(process.cwd(),'maintenance-review-audit','hyundai-ad-two-edition-diff.json');
fs.mkdirSync(path.dirname(output),{recursive:true});
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const call=(command,args,opts={})=>{
 const x=spawnSync(command,args,{encoding:'utf8',maxBuffer:18*1024*1024,timeout:120000,...opts});
 if(x.error||x.status!==0)throw Error(command+':'+(x.stderr||x.error?.message||'exit '+x.status).slice(0,450));
 return x.stdout||'';
};
const canonical=s=>s.normalize('NFKC').replace(/\s+/g,' ').trim();
try {
 const data=[];
 for(let i=0;i<urls.length;i++){
  const file=path.join(temp,'edition'+i+'.pdf');
  call('curl',['--fail','--silent','--show-error','--location','--connect-timeout','25',
    '--max-time','105','--retry','1','--output',file,urls[i]]);
  const bytes=fs.readFileSync(file);
  if(bytes.length<1500||bytes.length>20*1024*1024||bytes.subarray(0,4).toString()!=='%PDF')
   throw Error('Invalid downloaded source PDF '+i);
  const info=call('pdfinfo',[file],{timeout:45000});
  const raw=call('pdftotext',['-layout',file,'-'],{timeout:85000});
  const pages=Number(info.match(/^Pages:\s*(\d+)/m)?.[1]||0);
  if(!pages || !raw.trim())throw Error('PDF has no extractable text '+i);
  const pageHashes=raw.split('\f').filter(x=>x.trim()).map(p=>sha(Buffer.from(canonical(p))));
  const pdfHash=sha(bytes);
  const norm=canonical(raw);
  data.push({
   edition_id:i===0?'ELANTRA_AD_FL_SINGLE_EXTENSION':'ELANTRA_AD_FL_TRIPLE_UNDERSCORE_EXTENSION',
   source_url:urls[i],
   pdf_bytes:bytes.length,
   pdf_sha256:pdfHash,
   extracted_text_sha256:sha(Buffer.from(norm)),
   pdf_pages:pages,
   extracted_text_characters:norm.length,
   extracted_page_hashes:pageHashes,
   pdfinfo_metadata_lines:info.split('\n').filter(line=>
    /^(Title|Creator|Producer|CreationDate|ModDate|PDF version|Pages|Page size):/.test(line)).slice(0,12),
   owner_manual_NOT_proven:true,
   MY2025_CKD_revision_NOT_proven:true,
   approved_for_reminders:false
  });
 }
 const [a,b]=data;
 const pageMatch=a.extracted_page_hashes.map((h,i)=>h===b.extracted_page_hashes[i]);
 const result={
  schema:'egypt-hyundai-adfl-dual-official-schedule-pdf-comparison/1',
  observed_utc:new Date().toISOString(),
  manufacturer_host:'hyundai-egypt.net',
  analysis_scope:'PDF version identity, not exact MY2025/CKD/engine/gearbox fitment',
  editions:data,
  comparison:{
    raw_PDF_bytes_identical:a.pdf_sha256===b.pdf_sha256,
    canonical_extracted_text_identical:a.extracted_text_sha256===b.extracted_text_sha256,
    same_page_count:a.pdf_pages===b.pdf_pages,
    text_pages_compared:Math.min(a.extracted_page_hashes.length,b.extracted_page_hashes.length),
    text_page_match_by_position:pageMatch,
    differing_text_page_count:pageMatch.filter(x=>!x).length
  },
  authorization:{
   authoritative_for_egypt_MY2025_engine_gearbox_code:null,
   confirmed_latest_OEM_revision:null,
   exact_vehicle_service_approval:false,
   automatic_reminders_enabled:false,
   requires_OEM_or_dealer_revision_resolution:true
  },
  original_pdf_embedded:false, full_source_text_embedded:false, app_deployed:false,
  status:'OFFICIAL_PDF_CONTENT_COMPARED__VEHICLE_FITMENT_STILL_UNAPPROVED'
 };
 fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify({status:result.status,editions:data.map(z=>({bytes:z.pdf_bytes,sha256:z.pdf_sha256,pages:z.pdf_pages,text_sha256:z.extracted_text_sha256})),
    comparison:result.comparison}));
} finally {
 fs.rmSync(temp,{recursive:true,force:true});
}
