'use strict';
/**
 * One-off, research-only manual availability and document metadata audit.
 * Source PDF stays only in GitHub ephemeral runner /tmp; never committed or uploaded.
 * The artifact contains bounded text snippets for internal verification, no PDF pages.
 */
const fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawnSync } = require('node:child_process');
const url = 'https://hyundai-egypt.net/wp-content/uploads/2025/05/Hyundai-Elantra-AD-CBU-owners-manual-1.pdf';
const dest = path.join(os.tmpdir(), 'hyundai-ad-owner-manual-private-inspection.pdf');
const dir = path.join(process.cwd(), 'maintenance-review-audit');
fs.mkdirSync(dir, {recursive:true});
const report = {schema:'hyundai-egypt-owner-manual-inspection/1', source_url:url, examined_on_utc:new Date().toISOString(),
  no_source_pdf_redistribution:true, purpose:'Internal document provenance and fitment verification, not customer interval approval'};
function save() {
  fs.writeFileSync(path.join(dir,'hyundai-ad-owner-manual-inspection.json'), JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({status:report.status,document_bytes:report.document_bytes,pdf_pages:report.pdf_pages,
    extraction_page_count:report.extraction_page_count,keyword_hits:report.keyword_hits?.length,
    error:report.error||null}));
}
function run(cmd,args,opts={}) {
  const res=spawnSync(cmd,args,{encoding:'utf8',maxBuffer:25*1024*1024,timeout:120000,...opts});
  return {status:res.status,signal:res.signal,error:res.error?.message??null,stderr:(res.stderr||'').slice(0,900),stdout:res.stdout||''};
}
const fetch=run('curl',['--fail','--location','--silent','--show-error','--connect-timeout','20',
  '--max-time','100','--retry','1','--output',dest,url]);
if (fetch.status!==0 || !fs.existsSync(dest)) {
  report.status='OFFICIAL_PDF_DOWNLOAD_BLOCKED';
  report.error=fetch.stderr||fetch.error||'No file returned';
  save();process.exit(0);
}
const buf=fs.readFileSync(dest);
report.document_bytes=buf.length;
if(buf.length>19*1024*1024 || buf.length<1000 || buf.subarray(0,4).toString()!=='%PDF'){
  report.status='PDF_NOT_VALID_OR_OUT_OF_SIZE_BOUND';report.error='Invalid PDF signature or size';save();process.exit(0);
}
const info=run('pdfinfo',[dest],{timeout:30000});
report.pdfinfo_success=info.status===0;
report.pdfinfo_fields=(info.stdout||'').split('\n').filter(line=>/^(Title|Author|Producer|Creator|CreationDate|ModDate|Pages|Encrypted|Page size|PDF version):/.test(line));
report.pdf_pages=Number((info.stdout||'').match(/^Pages:\s*(\d+)/m)?.[1]||0);
const extracted=run('pdftotext',['-layout',dest,'-'],{timeout:100000});
if(extracted.status!==0) {
  report.status='PDF_DOWNLOADED_BUT_TEXT_EXTRACTION_UNAVAILABLE';
  report.error=extracted.stderr||extracted.error;
  save();process.exit(0);
}
const pages=extracted.stdout.split('\f').filter(x=>x.trim().length);
report.extraction_page_count=pages.length;
report.first_pages=pages.slice(0,4).map((p,i)=>({page:i+1,text_head:p.replace(/\s+/g,' ').trim().slice(0,420)}));
const expressions=[
  {id:'CBU',re:/\bCBU\b/i},{id:'CKD',re:/\bCKD\b/i},{id:'G4FG',re:/\bG4FG\b/i},
  {id:'G4FC',re:/\bG4FC\b/i},{id:'A6GF',re:/\bA6GF\w*/i},
  {id:'1_6_MPI',re:/1[.,]6\s*(?:MPI|L|litre|liter)/i},
  {id:'SEVERE',re:/severe\s*(?:usage|driving|maintenance|conditions)/i},
  {id:'NORMAL',re:/normal\s*(?:maintenance|schedule|conditions)/i},
  {id:'MAINTENANCE',re:/maintenance\s+schedule/i},{id:'ENGINE_OIL',re:/engine\s+oil/i},
  {id:'TRANSMISSION_FLUID',re:/(?:automatic\s+transaxle\s+fluid|automatic\s+transmission\s+fluid|transmission\s+oil)/i},
  {id:'EGYPT',re:/Egypt/i},{id:'MODEL_YEAR_2025',re:/2025\s*(?:model|model year)/i},
  {id:'2017_2018',re:/201[678]/i},{id:'OWNER_MANUAL',re:/owner'?s?\s+manual/i}
];
report.selected_technical_pages = [1, 459, 460, 465, 466, 467, 468, 469, 470, 546, 549, 550, 551, 552]
  .map(n => ({pdf_page_1based:n, extracted_page_characters:(pages[n-1]||'').length,
    review_text:(pages[n-1]||'').trim().slice(0,4800)}));
report.keyword_totals={};
report.keyword_hits=[];
for(const term of expressions){
 let count=0;
 for(let i=0;i<pages.length;i++){
  const page=pages[i];
  const m=term.re.exec(page);
  if(m){
   count++;
   if(report.keyword_hits.length<85){
    const context=page.slice(Math.max(0,m.index-85), Math.min(page.length,m.index+m[0].length+160));
    report.keyword_hits.push({term:term.id,page:i+1,context:context.replace(/\s+/g,' ').trim().slice(0,245)});
   }
  }
 }
 report.keyword_totals[term.id]=count;
}
report.status='PDF_DOWNLOADED_AND_TEXT_INSPECTED_NOT_VARIANT_APPROVED';
report.exact_Egypt_MY2025_CKD_1_6MPI_6AT_fitment_approved=false;
report.customer_reminders_enabled=false;
save();
