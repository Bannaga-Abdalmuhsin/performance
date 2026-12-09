import {FIELDS,VENDOR_GROUPS,vendorGroup,siteLabelGroup,ROOT_CAUSE_GROUPS,rootCauseGroup,rootCauseDetails,ticketRootCauseGroup,matchesTicketQuery,slaOutcome,analysisRecords,num,sum,previousMonth,percentageChange,scopeFilter,summarize,groupBy,monthlyTrend,coverageFor,ticketClosedDate,ticketStatus} from './core.mjs?v=20261209ticketstatus';
import {PerformanceDatabase} from './database.mjs?v=20261209ticketstatus';
import {renderUserSettings,saveUserSettings} from './account.mjs?v=20261102sessions';
import {mountLoginHistory,createSessionTracker} from './session-history.mjs?v=20261102sessions';
import {REPORTS,dashboardDataset,weekNumber,weeksInYear,weekRange,reportScope,buildReport,latestReportDate,allWeeksSelected,allYearsSelected,validReviewDates} from './analysis.mjs?v=20261209ticketstatus';
import {renderReport} from './report.mjs?v=20261209ticketstatus';
import {createChartExport} from './charts.mjs?v=20261209ticketstatus';
import {cowPerformanceData,renderCowPerformanceTable} from './site-table.mjs?v=20261209ticketstatus';
import {openDashboardExport} from './pdf-report.mjs?v=20261209ticketstatus';

const $=(s)=>document.querySelector(s);
const menuViewport=window.matchMedia?.('(max-width: 720px)');
let desktopMenuOpen=true;
function syncMenu(){
  const sidebar=$('#sidebar'),toggle=$('#menu-toggle'),mobile=menuViewport?.matches===true;
  const expanded=mobile?sidebar.classList.contains('open'):desktopMenuOpen;
  sidebar.classList.toggle('is-collapsed',!mobile&&!expanded);
  sidebar.inert=!expanded;
  toggle.setAttribute('aria-expanded',String(expanded));
  toggle.hidden=expanded;
}
function setMenuOpen(open,moveFocus=false){
  if(menuViewport?.matches)$('#sidebar').classList.toggle('open',open);
  else desktopMenuOpen=open;
  syncMenu();
  if(moveFocus)$(open?'#menu-hide':'#menu-toggle').focus?.({preventScroll:true});
}
function closeMobileMenu(){
  const sidebar=$('#sidebar');
  if(sidebar.classList.contains('open'))setMenuOpen(false,sidebar.contains?.(document.activeElement));
}
menuViewport?.addEventListener?.('change',()=>{
  const sidebar=$('#sidebar'),toggle=$('#menu-toggle'),focused=document.activeElement;
  sidebar.classList.remove('open');
  syncMenu();
  if(sidebar.inert&&sidebar.contains?.(focused))toggle.focus?.({preventScroll:true});
  else if(toggle.hidden&&focused===toggle)$('#menu-hide').focus?.({preventScroll:true});
});
document.addEventListener('keydown',event=>{
  if(event.key==='Escape')closeMobileMenu();
});
const config=window.PERFORMANCE_CONFIG||{};
const icons={
  activity:'<path d="M3 12h4l3-8 4 16 3-8h4"/>',layout:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',layers:'<path d="m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5"/>',tower:'<path d="m8 21 4-17 4 17M6 21h12M9 16h6M10 11h4M7 4a7 7 0 0 0 0 8M17 4a7 7 0 0 1 0 8"/>',ticket:'<path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4zM15 5v2m0 3v2m0 3v4"/>',note:'<path d="M14 3H5v18h14V8zM14 3v5h5M8 12h8M8 16h6"/>',settings:'<path d="m10 3-.7 2.3-2 .9-2.2-.7-2 3.4 1.6 1.7v2.5L3 14.8l2 3.4 2.3-.6 2 1  .7 2.4h4l.7-2.4 2-1 2.3.6 2-3.4-1.7-1.7v-2.5L21 8.9l-2-3.4-2.3.7-2-.9L14 3z"/><circle cx="12" cy="12" r="3"/>',user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',chevron:'<path d="m6 9 6 6 6-6"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',file:'<path d="M14 3H5v18h14V8zM14 3v5h5M8 13h8M8 17h5"/>',filter:'<path d="M3 5h18M6 12h12M10 19h4"/>',info:'<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v1"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',menu:'<path d="M3 6h18M3 12h18M3 18h18"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',check:'<path d="m5 12 4 4L19 6"/>',up:'<path d="m6 15 6-6 6 6"/>',down:'<path d="m6 9 6 6 6-6"/>',search:'<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',sort:'<path d="m8 9 4-4 4 4m-8 6 4 4 4-4"/>',database:'<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 4 18 4 18 0V5M3 12c0 4 18 4 18 0"/>',arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',repeat:'<path d="M4 8h14l-3-3m5 11H6l3 3M18 8a7 7 0 0 1 2 5M6 16a7 7 0 0 1-2-5"/>',alert:'<path d="m12 3 10 18H2zM12 9v5m0 3v1"/>',lock:'<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 17v4h16v-4"/>'
};
const icon=(name)=>`<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]||icons.activity}</svg>`;
const fillIcons=(root=document)=>root.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const e=(v)=>String(v??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const number=(v,dec=0)=>num(v)?v.toLocaleString('en-US',{minimumFractionDigits:dec,maximumFractionDigits:dec}):'—';
const hours=(v)=>num(v)?number(v/60,1):'—';
const monthName=(m,short=false)=>m?new Date(m+'-15T12:00:00Z').toLocaleDateString('en-GB',{month:short?'short':'long',year:'numeric',timeZone:'Asia/Riyadh'}):'—';
const dateName=(s)=>s?new Date(s.length===10?s+'T12:00:00+03:00':s).toLocaleDateString('en-GB',{day:'2-digit',month:'short',year:'numeric',timeZone:'Asia/Riyadh'}):'—';
const stamp=(s)=>s?new Date(s).toLocaleString('en-GB',{day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Riyadh'}):'—';
const titles={overview:['Monthly performance','COW passive infrastructure performance, in focus.'],causes:['Root cause analysis','Understand what drives faults and restoration time.'],sites:['Site performance','Prioritize recurring faults and sites with the greatest restoration time.'],tickets:['Ticket register','Trace monthly results to individual source records.'],settings:['User settings','Manage your account, profile and password.']};
for(const [id,r]of Object.entries(REPORTS))titles[id]=[r.title,({SA:'Services affected',NSA:'Non-service affected'})[r.impact]+' · COW performance for stc.'];
const state={view:'overview',reportView:'overview',year:0,week:1,followLatest:true,duration_bucket:'all',period:'',region:'all',district:'all',service_impact:'Outage',scope:'all',vendor:'all',severity:'all',site_label:'all',root_cause:'all',site_id:'all',query:'',page:0,sort:'created_at',dir:-1,chart:'both',reviewRanges:{},allYears:false,siteMinTickets:0};
let profiles={},reportDates={},refreshTimer=null,refreshBusy=false;
let connectionError='',accountEmail='',authBusy=false;
const sessionTracker=createSessionTracker({getDatabase:()=>db,canTrack:()=>!!member?.active});
let data=null,profile={},db=null,member=null,source='none',recordsById=new Map(),toastTimer;
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,6000);}
function notice(message,type=''){const el=$('#source-notice');el.innerHTML=message;el.className='source-notice '+type;el.hidden=!message;const status=$('#login-status'),show=authBusy&&!connectionError&&!$('#login-screen').hidden;status.innerHTML=show?message:'';status.className='auth-status '+type;status.hidden=!show;}
function dashboardAccessible(){return !!data&&!!((db?.session&&member?.active)||config.privateSnapshot);}
function options(selector,values,allLabel){const el=$(selector),prior=el.value;el.innerHTML=`<option value="all">${allLabel}</option>`+values.map(v=>`<option value="${e(v)}">${e(v)}</option>`).join('');el.value=values.includes(prior)?prior:'all';}
function activeReportId(){return REPORTS[state.view]?state.view:state.reportView;}
function activeModel(){return buildReport(data?.records||[],state,profiles,data?.meta||{},activeReportId());}
function selectLatestPeriod(){if(!data)return;state.allYears=false;const date=reportDates[activeReportId()]||analysisRecords(data.records).reduce((latest,r)=>r.created_date&&(!latest||r.created_date>latest)?r.created_date:latest,null)||data.meta.max_date;state.period=date.slice(0,7);state.year=Number(date.slice(0,4));state.week=weekNumber(date);}
function fillFilters(){
  const records=analysisRecords(data?.records||[]);const unique=(field,rows=records)=>[...new Set(rows.map(r=>r[field]).filter(Boolean))].sort();
  options('#region-filter',unique('region'),'All regions');$('#region-filter').value=state.region;
  const districtRows=state.region==='all'?records:records.filter(r=>r.region===state.region);
  options('#district-filter',unique('district',districtRows),'All districts');if(!unique('district',districtRows).includes(state.district))state.district='all';$('#district-filter').value=state.district;
  if(state.site_label!=='all')state.site_label=siteLabelGroup(state.site_label);
  for(const [id,key,label]of [['#severity-filter','severity','All severities'],['#label-filter','site_label','All labels']]){options(id,unique(key),label);$(id).value=state[key];}
  if(state.root_cause!=='all')state.root_cause=rootCauseGroup(state.root_cause);options('#cause-filter',ROOT_CAUSE_GROUPS,'All causes');$('#cause-filter').value=state.root_cause;
  if(state.vendor!=='all')state.vendor=vendorGroup(state.vendor);options('#vendor-filter',VENDOR_GROUPS,'All vendors');$('#vendor-filter').value=state.vendor;
  $('#period-filter').value=state.period;$('#impact-filter').value=state.service_impact;
  if(data){$('#period-filter').min=data.meta.min_date.slice(0,7);$('#period-filter').max=data.meta.max_date.slice(0,7);}
  const definition=REPORTS[activeReportId()],weekly=definition?.mode.includes('week');
  $('#period-field').hidden=true;$('#review-range-field').hidden=!!weekly;$('#week-field').hidden=!weekly;$('#year-field').hidden=!weekly;$('#latest-period').hidden=!weekly;
  $('#period-label').textContent=definition?.mode==='year'?'Review through':'Review month';
  $('#review-range-label').textContent=definition?.mode==='year'?'Review year':'Review month';
  if(!weekly){const range=data?activeModel().now.range:null;$('#review-from').value=range?.start||'';$('#review-to').value=range?.end||'';$('#review-from').max=range?.end||'';$('#review-to').min=range?.start||'';if(data){$('#review-from').min=data.meta.min_date;$('#review-to').max=data.meta.max_date.slice(0,4)+'-12-31';}}
  $('#reset-review-range').hidden=!state.reviewRanges?.[activeReportId()];
  $('#impact-filter').value=definition?.impact==='NSA'?'NSA':'Outage';$('#impact-filter').disabled=true;
  if(data){const first=Number(data.meta.min_date.slice(0,4)),last=Number(data.meta.max_date.slice(0,4));$('#year-filter').innerHTML='<option value="all">All</option>'+Array.from({length:last-first+1},(_,i)=>`<option value="${first+i}">${first+i}</option>`).join('');$('#year-filter').value=allYearsSelected(activeReportId(),state)?'all':String(state.year);}
  const weekYear=state.year||2026,reviewYears=data?Array.from({length:Number(data.meta.max_date.slice(0,4))-Number(data.meta.min_date.slice(0,4))+1},(_,i)=>Number(data.meta.min_date.slice(0,4))+i):[weekYear],weekCount=allYearsSelected(activeReportId(),state)?Math.max(...reviewYears.map(weeksInYear)):weeksInYear(weekYear);
  $('#week-filter').innerHTML='<option value="all">All weeks (full year)</option>'+Array.from({length:weekCount},(_,i)=>{const r=weekRange(weekYear,i+1)||reviewYears.map(year=>weekRange(year,i+1)).find(Boolean);return `<option value="${i+1}">W${String(i+1).padStart(2,'0')} · ${r.start.slice(5)} – ${r.end.slice(5)}</option>`;}).join('');$('#week-filter').value=String(state.week);
}
function setData(dataset,origin){
  if(!(db?.session&&member?.active)&&!(origin==='snapshot'&&config.privateSnapshot))throw new Error('Sign in with an approved performance account before opening the dashboard.');
  if(!dataset?.records?.length||!dataset.meta?.min_date||!dataset.meta?.max_date)throw new Error('The dataset has no valid dated records.');
  dataset=dashboardDataset(dataset);
  if(!dataset.records.length)throw new Error('No ticket records from January 2025 onward are available.');
  const wasLatest=state.followLatest||state.year<Number(dataset.meta.min_date.slice(0,4));
  data={...dataset,records:dataset.records.map(row=>({...row,vendor:vendorGroup(row.vendor),site_label:siteLabelGroup(row.site_label)}))};source=origin;profile=dataset.meta.profile||profile;
  reportDates=Object.fromEntries(Object.keys(REPORTS).map(id=>[id,latestReportDate(data.records,profiles,data.meta,id)]));
  if(wasLatest||!state.year)selectLatestPeriod();recordsById=new Map(analysisRecords(data.records).map(r=>[r.id,r]));
  if(!coverageFor(data.meta,state.period))state.period=data.meta.max_date.slice(0,7);
  state.page=0;fillFilters();$('#nav-count').textContent=number(analysisRecords(data.records).length);
  $('#sidebar-source').textContent='';$('#sidebar-dot').classList.toggle('live',origin==='database');
  $('#footer-source').textContent=`Source records: ${dateName(data.meta.min_date)} – ${dateName(data.meta.max_date)}`;
  notice('');
  $('#export-pdf').disabled=false;render();if(origin==='database')startAutoRefresh();
}
function baseRecords(){return data?reportScope(data.records,state,profiles,activeReportId()):[];}
function periodRecords(period=state.period){return !data?[]:period===state.period?activeModel().now.rows:baseRecords().filter(r=>r.created_date?.slice(0,7)===period);}
function current(){return summarize(periodRecords());}
function compare(){return data?activeModel().prev.summary:null;}
function delta(a,b,higherBetter=false,pp=false){
  const d=pp?(num(a)&&num(b)?a-b:null):percentageChange(a,b);if(d===null)return '<span class="delta">No comparison</span>';
  const good=d===0?'':(higherBetter?d>0:d<0)?'good':'bad';return `<span class="delta ${good}">${d===0?'':icon(d>0?'up':'down')}${number(Math.abs(d),1)}${pp?' pp':'%'}</span>`;
}
function kpi(label,value,unit,graphic,featured=false){return `<article class="kpi ${featured?'featured':''}"><div class="kpi-top"><span class="kpi-label">${label}</span><span class="kpi-icon">${icon(graphic)}</span></div><div class="kpi-value">${value}${unit?`<small>${unit}</small>`:''}</div></article>`;}
function kpis(s,p){return `<div class="kpis">${kpi('Total tickets',number(s.tickets),'','ticket',true)}${kpi('Recorded restoration',hours(s.durationMinutes),'hrs','clock')}${kpi('MTTR',hours(s.mttr),'hrs','activity')}${kpi('Repeat rate (3+ TTs)',number(s.repeatRate,1),'%','repeat')}</div>`;}
function metricStrip(s){return `<div class="mini-metrics"><div><b>${number(s.sites)}</b><span>Sites with tickets</span></div><div><b>${number(s.repeatSites)}</b><span>Sites with 3+ TTs</span></div><div><b>${number(s.openTickets)}</b><span>Open tickets</span></div><div><b>${hours(s.impactMinutes)} <small>hrs</small></b><span>Service interruption · ${number(s.impactCount)} intervals</span></div></div>`;}
function trendPanel(){
  const trend=monthlyTrend(baseRecords(),state.period,data.meta),w=760,h=230,left=40,right=55,top=18,bottom=37,plotH=h-top-bottom,plotW=w-left-right;
  const maxTickets=Math.max(1,...trend.map(t=>t.tickets||0)),maxHours=Math.max(1,...trend.map(t=>(t.durationMinutes||0)/60));
  const nice=(n)=>{const p=10**Math.floor(Math.log10(n));return Math.ceil(n/p/2)*p*2;};
  const yMax=nice(maxTickets),hMax=nice(maxHours),gap=plotW/12,bw=gap*.42;
  let svg=`<svg class="trend-svg" viewBox="0 0 ${w} ${h}" role="img" aria-label="Monthly tickets as purple columns and recorded restoration hours as a pink line. Left axis: tickets. Right axis: hours."><text x="${left}" y="8">Tickets</text><text x="${w-right+8}" y="8">Hours</text>`;
  for(let i=0;i<5;i++){const y=top+plotH-i*plotH/4;svg+=`<line x1="${left}" y1="${y}" x2="${w-right}" y2="${y}" stroke="#f0ecf5" ${i?'stroke-dasharray="3 4"':''}/><text x="${left-9}" y="${y+3}" text-anchor="end">${number(yMax*i/4)}</text><text x="${w-right+12}" y="${y+3}">${number(hMax*i/4)}</text>`;}
  let segment=[];const segments=[];
  trend.forEach((t,i)=>{const x=left+gap*i+gap/2,active=t.month===state.period,bh=(t.tickets||0)/yMax*plotH;
    svg+=`<rect x="${x-bw/2}" y="${top+plotH-bh}" width="${bw}" height="${bh}" rx="3" fill="${active?'#4f008c':'#dfcdeb'}" tabindex="0" role="button" data-month="${t.month}" aria-label="${monthName(t.month)}: ${t.covered?number(t.tickets)+' tickets':'outside source coverage'}"><title>${monthName(t.month)}: ${t.covered?number(t.tickets)+' tickets · '+hours(t.durationMinutes)+' restoration hours':'outside source coverage'}</title></rect>`;
    svg+=`<text x="${x}" y="${h-17}" text-anchor="middle" class="${active?'active-label':''}">${new Date(t.month+'-15').toLocaleDateString('en-GB',{month:'short',timeZone:'UTC'})}</text><text x="${x}" y="${h-3}" text-anchor="middle" style="font-size:7px">${t.month.slice(0,4)}</text>`;
    if(num(t.durationMinutes)){segment.push({x,y:top+plotH-t.durationMinutes/60/hMax*plotH,value:t.durationMinutes,month:t.month});}else if(segment.length){segments.push(segment);segment=[];}
  });if(segment.length)segments.push(segment);
  for(const points of segments){svg+=`<polyline points="${points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="#ff375e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`;for(const p of points)svg+=`<circle cx="${p.x}" cy="${p.y}" r="3" fill="white" stroke="#ff375e" stroke-width="1.8"><title>${monthName(p.month)}: ${hours(p.value)} recorded hours</title></circle>`;}
  svg+='</svg>';
  const priorYear=previousMonth(state.period,-12),s=current(),yoy=coverageFor(data.meta,priorYear)?summarize(periodRecords(priorYear)):null;
  return `<section class="panel"><div class="panel-title"><div><h2>Performance over time</h2></div><div class="legend"><span><i></i>Tickets</span><span><i class="line"></i>Restoration hrs</span></div></div>${svg}<div class="chart-caption"><span>${monthName(previousMonth(state.period,-11),true)} – ${monthName(state.period,true)}</span><span>Tickets vs ${monthName(priorYear,true)} &nbsp;${delta(s.tickets,yoy?.tickets)}</span></div><details class="chart-data print-hide"><summary>View monthly values</summary><div class="data-table-wrap"><table class="data-table"><thead><tr><th>Month</th><th>Tickets</th><th>Restoration hrs</th><th>MTTR (hrs)</th></tr></thead><tbody>${trend.map(t=>`<tr><td>${monthName(t.month,true)}</td><td>${number(t.tickets)}</td><td>${hours(t.durationMinutes)}</td><td>${hours(t.mttr)}</td></tr>`).join('')}</tbody></table></div></details></section>`;
}
function focusPanel(records){
  const s=summarize(records),causes=groupBy(records,'root_cause'),regions=groupBy(records,'region'),sites=groupBy(records,'site_id').filter(g=>g.name!=='Unknown'&&g.tickets>=3),dominant=causes[0],region=regions[0],repeat=sites[0];
  const items=[
    {title:dominant?dominant.name:'No root cause data',body:dominant?`${number(dominant.tickets)} tickets, ${number(dominant.tickets/Math.max(s.tickets,1)*100,1)}% of this month’s volume. Recorded restoration: ${hours(dominant.durationMinutes)} hrs.`:'No tickets match the selected filters.'},
    {title:region?`${region.name} region`:'Regional view',body:region?`${number(region.tickets)} tickets and ${hours(region.durationMinutes)} restoration hrs. ${number(region.breached)} recorded SLA breaches.`:'Select another period or scope to review regional performance.'},
    {title:repeat?`${repeat.name} · recurring faults`:'Recurring faults',body:repeat?`${number(repeat.tickets)} tickets this month. ${number(s.repeatSites)} sites have three or more tickets under the selected filters.`:`${number(s.repeatSites)} sites have three or more tickets under the selected filters.`}
  ];return `<section class="panel focus-panel"><div class="panel-title"><div><h2>This month’s focus</h2><p>Priorities from the selected records</p></div><span class="focus-marker"></span></div><div class="focus-items">${items.map((v,i)=>`<div class="focus-item"><span class="focus-number">0${i+1}</span><div><h3>${e(v.title)}</h3><p>${e(v.body)}</p></div></div>`).join('')}</div></section>`;
}
function regionPanel(records){const groups=groupBy(records,'region'),prev=compare(),prevGroups=new Map(groupBy(periodRecords(previousMonth(state.period)),'region').map(g=>[g.name,g]));return `<section class="panel"><div class="panel-title"><div><h2>Regional performance</h2><p>Click a region to focus the analysis</p></div><span class="section-count">${groups.length} regions</span></div><div class="data-table-wrap"><table class="region-table"><thead><tr><th>Region</th><th class="right">Tickets</th><th class="right">MoM</th><th class="right">Restore hrs</th></tr></thead><tbody>${groups.map(g=>`<tr><td><span class="region-name"><i class="region-dot"></i><button class="table-link" data-region="${e(g.name)}">${e(g.name)}</button></span></td><td class="right">${number(g.tickets)}</td><td class="right">${delta(g.tickets,prev?(prevGroups.get(g.name)?.tickets||0):null)}</td><td class="right">${hours(g.durationMinutes)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">No matching regional records.</td></tr>'}</tbody></table></div></section>`;}
function barsPanel(records,field,title,subtitle,limit=5){const groups=groupBy(records,field).slice(0,limit),total=summarize(records).tickets,max=Math.max(1,...groups.map(g=>g.tickets));return `<section class="panel"><div class="panel-title"><div><h2>${title}</h2></div><span class="section-count">By tickets</span></div><div class="bars">${groups.map(g=>`<div><div class="bar-label"><button class="table-link" data-${field==='root_cause'?'cause':field==='district'?'district':'priority'}="${e(g.name)}">${e(g.name)}</button><span><b>${number(g.tickets)}</b> <span class="muted">${number(g.tickets/Math.max(total,1)*100,1)}%</span></span></div><div class="bar-track"><div class="bar-fill" style="width:${g.tickets/max*100}%"></div></div></div>`).join('')||'<div class="empty">No matching records.</div>'}</div></section>`;}
function overview(){const rows=periodRecords(),s=summarize(rows),p=compare();return `<div class="section-heading"><div><h2>${e(monthName(state.period))} overview</h2><p>${e(state.region==='all'?'National network':state.region+' region')}${state.district!=='all'?' · '+e(state.district):''} · ${e(state.service_impact==='all'?'All service impacts':state.service_impact+' tickets')}</p></div><span class="period-badge">${icon('calendar')}<span>${e(monthName(state.period,true))}</span></span></div>${kpis(s,p)}<div class="dashboard-grid">${trendPanel()}${focusPanel(rows)}</div><div class="section-grid">${regionPanel(rows)}${barsPanel(rows,'root_cause','Top root causes','Highest ticket contribution in the selected month')}</div>${metricStrip(s)}${siteTable(rows,true)}`;}
function causeView(){const rows=periodRecords(),groups=groupBy(rows,'root_cause'),s=summarize(rows);return `${kpis(s,compare())}<div class="section-grid">${barsPanel(rows,'root_cause','Root cause contribution','Root cause categories',14)}${barsPanel(rows,'district','District contribution','Top 8 districts by ticket volume',8)}</div><section class="panel"><div class="panel-title"><div><h2>Root cause detail</h2><p>Ranked by recorded restoration hours</p></div><span class="section-count">${number(groups.length)} causes</span></div><div class="data-table-wrap"><table class="data-table"><thead><tr><th>Root cause</th><th class="right">Tickets</th><th class="right">Share</th><th class="right">Restore hrs</th><th class="right">MTTR (hrs)</th><th class="right">Breaches</th></tr></thead><tbody>${groups.sort((a,b)=>(b.durationMinutes||0)-(a.durationMinutes||0)).map(g=>`<tr><td><button class="table-link" data-cause="${e(g.name)}">${e(g.name)}</button></td><td class="right">${number(g.tickets)}</td><td class="right">${number(g.tickets/Math.max(s.tickets,1)*100,1)}%</td><td class="right">${hours(g.durationMinutes)}</td><td class="right">${hours(g.mttr)}</td><td class="right">${number(g.breached)}</td></tr>`).join('')||'<tr><td colspan="6" class="empty">No matching causes.</td></tr>'}</tbody></table></div></section>`;}
function sortHeader(label,key){return `<button data-sort="${key}">${label}${icon(state.sort===key?(state.dir>0?'up':'down'):'sort')}</button>`;}
function sorted(rows){return [...rows].sort((a,b)=>{const x=a[state.sort],y=b[state.sort];if(x===null||x===undefined)return y===null||y===undefined?0:1;if(y===null||y===undefined)return -1;return (typeof x==='number'?x-y:String(x).localeCompare(String(y)))*state.dir;});}
function pager(total,size=25){const max=Math.max(1,Math.ceil(total/size));state.page=Math.min(state.page,max-1);return `<div class="pagination"><span>${total?number(state.page*size+1)+'–'+number(Math.min((state.page+1)*size,total)):'0'} of ${number(total)} ${state.view==='sites'?'sites':'records'}</span><div><button data-page="prev" ${!state.page?'disabled':''} aria-label="Previous page">Previous</button><span>Page ${state.page+1} / ${max}</span><button data-page="next" ${state.page>=max-1?'disabled':''} aria-label="Next page">Next</button></div></div>`;}
function siteTable(records,compact=false){
  const report=activeModel(),table=cowPerformanceData(report,{records,query:compact?'':state.query,sort:compact?'tickets':state.sort,dir:compact?-1:state.dir,minTickets:compact?0:state.siteMinTickets}),filteredTotal=table.rows.length;
  if(compact)table.rows=table.rows.slice(0,5);
  else{state.page=Math.min(state.page,Math.max(0,Math.ceil(filteredTotal/25)-1));table.rows=table.rows.slice(state.page*25,state.page*25+25);}
  return `<section class="panel cow-performance-panel"><div class="panel-title"><div><h2>${compact?'Sites to review':'Site performance detail'}</h2></div>${compact?'<button class="text-button" data-go="sites">View all sites '+icon('arrow')+'</button>':`<span class="section-count">${number(filteredTotal)} COWs</span>`}</div>${compact?'':`<div class="table-tools"><label class="search">${icon('search')}<input id="table-query" type="search" placeholder="Search COW, location, region or root cause" value="${e(state.query)}" aria-label="Search sites"></label><label class="cow-count-filter">${report.definition.impact==='NSA'?'Ticket count':'Outage count'}<select id="site-count-filter" aria-label="COW count filter"><option value="0" ${Number(state.siteMinTickets)!==3?'selected':''}>All COWs</option><option value="3" ${Number(state.siteMinTickets)===3?'selected':''}>3+ ${report.definition.impact==='NSA'?'tickets':'outages'}</option></select></label></div>`}${renderCowPerformanceTable(table,compact?{}:{sortHeader,sort:state.sort,dir:state.dir})}${compact?'':pager(filteredTotal)}</section>`;
}
function sitesView(){const rows=periodRecords();return `${metricStrip(summarize(rows))}${siteTable(rows)}`;}
function ticketView(){const all=periodRecords(),rows=sorted(all.filter(r=>matchesTicketQuery(r,state.query)));state.page=Math.min(state.page,Math.max(0,Math.ceil(rows.length/25)-1));const visible=rows.slice(state.page*25,state.page*25+25);return `<section class="panel"><div class="panel-title"><div><h2>Ticket register</h2><p>${number(all.length)} records in ${e(activeModel().now.range?.label||monthName(state.period))}${state.site_id!=='all'?' · '+e(state.site_id):''}</p></div></div><div class="table-tools"><label class="search">${icon('search')}<input id="table-query" type="search" placeholder="Search TT, COW, root cause or repair" aria-label="Search tickets" value="${e(state.query)}"></label><span class="section-count">All timestamps use Saudi Arabia time</span></div><div class="data-table-wrap"><table class="data-table"><thead><tr><th>${sortHeader('Ticket / COW','ticket_number')}</th><th>${sortHeader('Created','created_at')}</th><th>Region / district</th><th>Impact</th><th>Status</th><th>Root cause</th><th class="right">${sortHeader('Restore hrs','duration_minutes')}</th><th>SLA outcome</th></tr></thead><tbody>${visible.map(r=>`<tr><td><button class="table-link" data-ticket="${e(r.id)}">${e(r.ticket_number)}</button><span class="subline">${e(r.site_id||'Unknown')} &nbsp;<span class="priority ${r.site_label?.includes('VIP')?'vip':''}">${e(r.site_label)}</span></span></td><td>${e(dateName(r.created_date))}<span class="subline">${e(stamp(r.created_at).split(', ')[1]||'')}</span></td><td>${e(r.region)}<span class="subline">${e(r.district)}</span></td><td><span class="impact ${r.service_impact==='No impact'?'no':''}">${e(r.service_impact)}</span><span class="subline">${e(r.severity)}</span></td><td><span class="rate ${ticketStatus(r)==='Open'?'bad':'good'}">${ticketStatus(r)}</span></td><td>${e(ticketRootCauseGroup(r))}${r.quality_flags?.length?'<span class="ticket-alert" title="Source data check">△</span>':''}</td><td class="right">${hours(r.duration_minutes)}</td><td>${slaOutcome(r)==='exceeded'?'<span class="rate bad">Exceeded SLA</span>':slaOutcome(r)==='within'?'<span class="rate good">Within SLA</span>':'<span class="muted">Unrecorded</span>'}</td></tr>`).join('')||'<tr><td colspan="8" class="empty">No tickets match these filters.</td></tr>'}</tbody></table></div>${pager(rows.length)}</section>`;}
function configuredConnection(){return {url:config.projectUrl||localStorage.getItem('performance-project-url')||'',key:config.publishableKey||localStorage.getItem('performance-project-key')||''};}
function connectionPanel(){
  const defaults=configuredConnection(),url=db?.url||defaults.url,key=db?.key||defaults.key,signedIn=!!db?.session,disabled=authBusy?'disabled':'';
  if(!url||!key)return '<section class="panel"><h2>Account sign-in is unavailable</h2><p>Contact your administrator to restore sign-in.</p></section>';
  return `<section class="panel connection-panel"><div class="panel-title"><div><h2>${signedIn?'Performance access':'Sign in to performance'}</h2><p>${signedIn?'Sign-in succeeded. Dashboard access requires an assigned performance role.':'Use your existing Supabase user email and password.'}</p></div></div><form class="form-grid" id="connection-form" aria-busy="${authBusy}">${connectionError?`<div class="warning-inline" role="alert">${e(connectionError)}</div>`:''}${signedIn?`<p class="status-line">Signed in as <strong>${e(db.session.user?.email||'Your account')}</strong></p><div class="connection-actions"><button class="button primary" type="submit" ${disabled}>Check access & open dashboard</button><button type="button" class="button secondary" id="logout-db" ${disabled}>Sign out</button><button type="button" class="button secondary" id="open-user-settings" ${disabled}>User settings</button></div>`:`<label>Work email<input id="db-email" type="email" autocomplete="username" required value="${e(accountEmail)}" placeholder="you@company.com" ${disabled}></label><label>Password<input id="db-password" type="password" autocomplete="current-password" required ${disabled}></label><button class="button primary" type="submit" ${disabled}>${icon('lock')}${authBusy?'Signing in…':'Sign in & open dashboard'}</button>`}<input type="hidden" id="project-url" value="${e(url)}"><input type="hidden" id="project-key" value="${e(key)}"></form></section>`;
}
function settingsView(){return db?.session?renderUserSettings(db.session.user,member):`<div class="user-settings-signin">${connectionPanel()}</div>`;}
let choosingPerformance=false;
function showPerformanceSelector(){
  choosingPerformance=true;
  connectionError='';
  history.replaceState(null,'','#selector');
}
async function openCmr(){
  if(authBusy||!choosingPerformance)return;
  authBusy=true;connectionError='';render();
  try{
    await loadDatabase();
    choosingPerformance=false;
    navigate('overview');
  }catch(error){
    connectionError=error.message;
    render();
  }finally{
    authBusy=false;
    render();
  }
}
function render(){
  if(choosingPerformance&&db?.session){
    const dashboard=$('#dashboard-shell'),login=$('#login-screen');
    dashboard.hidden=dashboard.inert=true;
    login.hidden=login.inert=false;
    document.title='Select performance · stc COW';
    $('#login-status').hidden=true;
    $('#login-content').innerHTML=`<section class="panel connection-panel performance-selector" aria-labelledby="selector-title">
      <h2 id="selector-title">Select performance</h2>
      <p>Choose a dashboard to open with your account.</p>
      <div class="performance-options">
        <button type="button" id="open-cmr" ${authBusy?'disabled':''}><strong>CMR Performance</strong><span>Service performance and incident analysis</span></button>
        <a href="/pmr/" ${authBusy?'inert':''}><strong>PMR Performance</strong><span>Maintenance results, equipment findings and audit compliance</span></a>
      </div>
      ${authBusy?'<p role="status">Loading CMR Performance…</p>':''}
      ${connectionError?`<p class="source-notice warn" role="alert">${e(connectionError)}</p>`:''}
      <button type="button" class="text-button" id="logout-db" ${authBusy?'disabled':''}>Sign out</button>
    </section>`;
    return;
  }
  const unlocked=dashboardAccessible();$('#dashboard-shell').hidden=!unlocked;$('#dashboard-shell').inert=!unlocked;$('#login-screen').hidden=unlocked;$('#login-screen').inert=unlocked;
  if(!unlocked){const account=!!db?.session&&state.view==='settings';document.title=account?'User settings · stc COW':'Sign in · stc COW';$('#content').innerHTML='';$('#login-content').innerHTML=account?`<button type="button" class="text-button account-back" id="return-to-sign-in">← Back to sign-in</button>${settingsView()}`:connectionPanel();$('#login-status').hidden=!authBusy||!!connectionError;fillIcons($('#login-content'));history.replaceState(null,'',account?'#settings':'#login');return;}
  $('#login-content').innerHTML='';$('#login-status').innerHTML='';$('#login-status').hidden=true;
  const [title,subtitle]=titles[state.view];$('#page-title').textContent=title;$('#page-subtitle').textContent=subtitle+(state.view==='weekly-nsa'?(reportDates['weekly-nsa']?' · Latest NSA records: '+dateName(reportDates['weekly-nsa']):' · No NSA records in the uploaded data.'):'');
  document.title=`${title} · stc COW`;document.querySelectorAll('[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===state.view));
  $('#export-pdf').hidden=state.view==='settings';$('.filters').hidden=!data||state.view==='settings';$('.scope-caption').hidden=!data||state.view==='settings';if(state.view==='settings')$('#extra-filters').hidden=true;
  const labels=[];if(state.site_id!=='all')labels.push(state.site_id);if(state.root_cause!=='all')labels.push(state.root_cause);if(state.duration_bucket!=='all')labels.push(state.duration_bucket);
  $('#scope-description').innerHTML=labels.length?e('Filtered to '+labels.join(' · '))+' <button class="text-button" data-action="clear-drill">Clear selection</button>':'';$('.scope-caption').hidden=!labels.length||state.view==='settings';

  $('#content').innerHTML=REPORTS[state.view]?renderReport(activeModel(),state,data.meta):({causes:causeView,sites:sitesView,tickets:ticketView,settings:settingsView})[state.view]();
  fillIcons($('#content'));
  if(state.view==='settings')mountLoginHistory($('#content'),db,member);
}
function navigate(view){if(!titles[view])return;if(!dashboardAccessible()){if(view==='settings'&&db?.session){state.view='settings';render();}return;}state.view=view;if(REPORTS[view]){state.reportView=view;state.duration_bucket='all';if(state.followLatest)selectLatestPeriod();}state.page=0;state.query='';state.sort=view==='sites'?'tickets':'created_at';state.dir=-1;closeMobileMenu();fillFilters();render();history.replaceState(null,'','#'+view);}
function showDetail(id){const r=recordsById.get(id);if(!r)return;const details=rootCauseDetails(r),cause=ticketRootCauseGroup(r);const fields=[['Root cause category',cause],['Root cause details',details||null],...(r.root_cause&&r.root_cause!==details?[['Recorded root cause',r.root_cause]]:[]),['COW',r.site_id],['Region / district',r.region+' / '+r.district],['Location',r.site_name],['Service impact',r.service_impact],['Severity / vendor',r.severity+' / '+r.vendor],['Sites Label',r.site_label],['Created',stamp(r.created_at)],['Status',ticketStatus(r)],['Closed date',ticketClosedDate(r)?dateName(ticketClosedDate(r)):null],['Cleared',stamp(r.cleared_at)],['Referred to ACES',stamp(r.referred_at)],['Recorded restoration',hours(r.duration_minutes)+' hrs'],['Source SLA allowance',hours(r.sla_minutes)+' hrs'],['Record key',r.source_key||r.id],['Parent TT',r.parent_tt||'Blank'],['Impact start',stamp(r.impact_start)],['Impact finish',stamp(r.impact_finish)],['Decoded / source row',r.source_row]];
  $('#detail-content').innerHTML=`<div class="detail-heading"><div><h2>${e(r.ticket_number)}</h2><span class="muted" style="font-size:11px">${e(r.site_id)} · ${e(cause)}</span></div><span class="impact ${r.service_impact==='No impact'?'no':''}">${e(r.service_impact)}</span></div><dl class="detail-grid">${fields.map(([k,v])=>`<div><dt>${k}</dt><dd>${e(v??'—')}</dd></div>`).join('')}</dl><div class="detail-block"><h3>Repair details</h3><p>${e(r.repair_details||'No repair details recorded.')}</p></div><div class="detail-block"><h3>SLA outcome</h3><p>${slaOutcome(r)==='exceeded'?'Exceeded SLA':slaOutcome(r)==='within'?'Within SLA':'No Exceeded TIME outcome recorded'}${r.exclusion_reason?' · '+e(r.exclusion_reason):''}</p></div>${r.quality_flags?.length?`<div class="detail-block warn"><h3>Source data checks</h3><p>${r.quality_flags.map(e).join('<br>')}</p></div>`:''}`;$('#detail-dialog').showModal();
}
function download(text,name,type='text/csv;charset=utf-8'){const url=URL.createObjectURL(new Blob([text],{type})),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportDashboard(){
  if(!data||state.view==='settings'||$('#export-pdf').disabled)return;
  const button=$('#export-pdf'),selection={...state},dataset=data;
  button.disabled=true;
  try{const result=await openDashboardExport({records:dataset.records,state:selection,meta:dataset.meta,profiles});if(result)toast('PDF downloaded.');}
  catch(error){toast(error.message);}
  finally{button.disabled=false;}
}
function databaseNotice(){notice('');}
function startAutoRefresh(){if(refreshTimer)clearInterval(refreshTimer);refreshTimer=setInterval(()=>checkForUpdates(),30000);refreshTimer?.unref?.();}
async function refreshAvailabilityInputs(){
  if(data?.meta.availability_fields_loaded===false)return;
  const revision=await db.availabilityInputs({revisionOnly:true}).catch(()=>null);
  if(revision===null||revision===data?.meta.availability_revision)return;
  const next=await db.availabilityInputs().catch(()=>null);
  if(next&&data&&source==='database'){data.meta.availability=next.inputs;data.meta.availability_revision=next.revision;if(REPORTS[state.view])render();}
}
async function checkForUpdates(force=false){
  if(refreshBusy||source!=='database'||!db?.session||document.visibilityState==='hidden')return;
  refreshBusy=true;
  try{
    const latest=await db.latest();
    if(!latest)throw new Error('No completed snapshot is visible. Verify your performance access.');
    if(latest.id!==data?.meta.import_id){await loadDatabase();toast('New completed Supabase snapshot loaded across all dashboards.');}
    else {await refreshAvailabilityInputs();databaseNotice();if(force)toast('All dashboards use the latest completed Supabase snapshot.');}
  }catch(err){notice(`${icon('alert')}<span>Live refresh paused: ${e(err.message)} Displaying the last verified snapshot.</span><button class="text-button" id="refresh-now">Retry refresh</button>`,'warn');}
  finally{refreshBusy=false;}
}
async function loadDatabase(){
  await db.getUser();notice(`<span class="spinner"></span><span>Verifying performance access…</span>`);
  member=await db.member();sessionTracker.start();$('#account-name').textContent=db.session.user?.email||'Database account';
  notice(`<span class="spinner"></span><span>Loading performance records…</span>`);
  const [dataset,availability]=await Promise.all([
    db.load(n=>notice(`<span class="spinner"></span><span>Loading performance records… ${number(n)} read</span>`)),
    db.availabilityInputs().catch(()=>null)
  ]);
  const verified=dataset.meta.availability_fields_loaded!==false?availability:null;
  dataset.meta.availability=verified?.inputs??null;dataset.meta.availability_revision=verified?.revision??null;
  connectionError='';setData(dataset,'database');
}
async function connect(form){
  if(authBusy)return;const button=form.querySelector('[type="submit"]'),url=$('#project-url').value.trim(),key=$('#project-key').value.trim(),password=$('#db-password')?.value||'';
  accountEmail=$('#db-email')?.value?.trim()||db?.session?.user?.email||accountEmail;if($('#db-password'))$('#db-password').value='';button.disabled=true;connectionError='';authBusy=true;notice(`<span class="spinner"></span><span>Signing in to your performance workspace…</span>`);render();
  try{if(!db||db.url!==url||db.key!==key){member=null;db=new PerformanceDatabase(url,key);}localStorage.setItem('performance-project-url',url);localStorage.setItem('performance-project-key',key);if(!db.session)await db.login(accountEmail,password);await db.getUser();showPerformanceSelector();}
  catch(err){connectionError=err.message;toast(err.message);notice(`${icon('alert')}<span>${e(err.message)}${data?' The previously loaded source remains in view.':''}</span>`,'warn');}
  finally{authBusy=false;button.disabled=false;render();}
}
async function signOut(){
  choosingPerformance=false;
  sessionTracker.stop();
  clearInterval(refreshTimer);refreshTimer=null;authBusy=true;accountEmail=db?.session?.user?.email||accountEmail;member=null;data=null;state.view='settings';recordsById.clear();source='none';
  for(const id of ['detail-dialog','chart-dialog']){const dialog=$('#'+id);if(dialog.open)dialog.close();}
  for(const id of ['content','detail-content','chart-dialog-content'])$('#'+id).innerHTML='';$('#chart-tooltip').hidden=true;$('#account-name').textContent='Review workspace';$('#sidebar-source').textContent='Database signed out';$('#sidebar-dot').classList.remove('live');$('#nav-count').textContent='—';$('#export-pdf').disabled=true;connectionError='';notice(`<span class="spinner"></span><span>Signing out…</span>`);render();
  try{await db.logout();toast('Signed out of your performance workspace.');}catch{toast('Signed out on this device.');}finally{authBusy=false;render();$('#db-email')?.focus();}
}
document.addEventListener('click',async(ev)=>{
  const b=ev.target.closest('button,a');if(!b)return;if(b.closest?.('.bi-chart-row,.bi-kpis,.bi-chart-dialog'))ev.preventDefault();
  if(b.id==='open-cmr'){await openCmr();return;}
  if(!dashboardAccessible()&&!['logout-db','open-user-settings','return-to-sign-in'].includes(b.id))return;
  try{
    if(b.id==='open-user-settings'){navigate('settings');return;}
    if(b.id==='return-to-sign-in'){state.view='overview';render();return;}
    if(b.dataset.action==='chart-download'){const panel=b.closest('.bi-panel'),svg=panel?.querySelector('.bi-scroll > svg');if(svg){const keys=[...panel.querySelectorAll('.bi-legend>span')].map(el=>{const marker=el.querySelector('i');return {name:el.textContent.trim(),color:marker?.style.getPropertyValue('--legend-color')||marker?.style.backgroundColor||'#4f008c',line:marker?.classList.contains('line'),dashed:marker?.classList.contains('dashed')};});download(createChartExport(svg.outerHTML,panel.querySelector('h2')?.textContent||'Performance chart',keys),'stc-COW-'+panel.dataset.chartId+'-'+state.period+'.svg','image/svg+xml;charset=utf-8');}return;}
    if(b.dataset.action==='chart-expand'){const panel=b.closest('.bi-panel'),svg=panel?.querySelector('.bi-scroll > svg');if(svg){const heading=panel.querySelector('h2')?.textContent||'Performance chart',legend=panel.querySelector('.bi-legend')?.outerHTML||'';$('#chart-dialog-content').innerHTML=`<h2>${e(heading)}</h2>${legend}<div class="bi-scroll bi-expanded-scroll">${svg.outerHTML}</div>`;$('#chart-dialog').showModal();}return;}
    if(b.dataset.view){navigate(b.dataset.view);return;}if(b.dataset.go){navigate(b.dataset.go);return;}
    if(b.classList.contains('close-dialog')){b.closest('dialog').close();return;}
    if(b.dataset.ticket){showDetail(b.dataset.ticket);return;}
    if(b.dataset.region){state.region=b.dataset.region;state.district='all';state.site_id='all';fillFilters();render();return;}
    if(b.dataset.cause){state.root_cause=b.dataset.cause;fillFilters();$('#extra-filters').hidden=false;$('#more-filters').setAttribute('aria-expanded','true');navigate('tickets');return;}
    if(b.dataset.district){state.district=b.dataset.district;fillFilters();navigate('tickets');return;}
    if(b.dataset.site){state.site_id=b.dataset.site;navigate('tickets');return;}
    if(b.dataset.severity){state.severity=b.dataset.severity;fillFilters();navigate('tickets');return;}
    if(b.dataset.duration){state.duration_bucket=b.dataset.duration;navigate('tickets');return;}
    if(b.id==='latest-period'){state.followLatest=true;selectLatestPeriod();state.page=0;fillFilters();render();return;}
    if(b.id==='reset-review-range'){delete state.reviewRanges[activeReportId()];state.followLatest=true;selectLatestPeriod();state.page=0;fillFilters();render();return;}
    if(b.id==='refresh-now'){await checkForUpdates(true);return;}
    if(b.dataset.priority){state.site_label=b.dataset.priority;fillFilters();navigate('tickets');return;}
    if(b.dataset.sort){if(state.sort===b.dataset.sort)state.dir*=-1;else{state.sort=b.dataset.sort;state.dir=-1;}render();return;}
    if(b.dataset.page){state.page+=b.dataset.page==='next'?1:-1;render();return;}
    if(b.dataset.action==='clear-drill'){state.site_id='all';state.root_cause='all';state.duration_bucket='all';fillFilters();render();return;}
    if(b.id==='export-pdf'||b.dataset.action==='export-pdf'){await exportDashboard();return;}
    if(b.id==='more-filters'){const el=$('#extra-filters');el.hidden=!el.hidden;b.setAttribute('aria-expanded',String(!el.hidden));return;}
    if(b.id==='menu-toggle'){setMenuOpen(true,true);return;}
    if(b.id==='menu-hide'){setMenuOpen(false,true);return;}
    if(b.id==='account-button'){navigate('settings');return;}
    if(b.id==='reset-filters'){Object.assign(state,{region:'all',district:'all',vendor:'all',severity:'all',site_label:'all',root_cause:'all',site_id:'all',scope:'all',service_impact:'Outage',duration_bucket:'all',siteMinTickets:0,page:0});fillFilters();render();return;}
    if(b.id==='logout-db'){await signOut();return;}
  }catch(err){toast(err.message);b.disabled=false;}
});
// The chart itself is SVG, so it has its own accessible selection handler.
document.addEventListener('click',ev=>{const target=ev.target.closest('[data-month]');if(target&&dashboardAccessible()){state.period=target.dataset.month;state.year=Number(state.period.slice(0,4));state.followLatest=false;state.page=0;fillFilters();render();}});
document.addEventListener('keydown',ev=>{if((ev.key==='Enter'||ev.key===' ')&&ev.target.matches('[data-month]')){ev.preventDefault();ev.target.dispatchEvent(new MouseEvent('click',{bubbles:true}));}});
for(const [id,key]of [['period-filter','period'],['region-filter','region'],['district-filter','district'],['impact-filter','service_impact'],['vendor-filter','vendor'],['severity-filter','severity'],['label-filter','site_label'],['cause-filter','root_cause'],['year-filter','year'],['week-filter','week']])$('#'+id).addEventListener('change',ev=>{if(key==='period'&&(!ev.target.value||!coverageFor(data?.meta||{},ev.target.value))){ev.target.value=state.period;toast('Choose a month within the loaded source coverage.');return;}if(key==='year'){state.allYears=ev.target.value==='all';if(!state.allYears)state.year=Number(ev.target.value);}else state[key]=key==='week'&&ev.target.value!=='all'?Number(ev.target.value):ev.target.value;if(['period','year','week'].includes(key)){state.followLatest=false;if(key==='period'){state.year=Number(state.period.slice(0,4));delete state.reviewRanges[activeReportId()];}if(key==='year'&&!state.allYears){state.period=String(state.year)+state.period.slice(4);if(state.week!=='all')state.week=Math.min(state.week,weeksInYear(state.year));}}state.site_id='all';state.page=0;if(key==='region')state.district='all';fillFilters();render();});
for(const id of ['review-from','review-to'])$('#'+id).addEventListener('change',()=>{
  const reportId=activeReportId();if(REPORTS[reportId]?.mode.includes('week'))return;
  const from=$('#review-from').value,to=$('#review-to').value;
  if(!validReviewDates(from,to)){toast('Choose valid dates, with From on or before To.');fillFilters();return;}
  if(data&&(from<data.meta.min_date||to>data.meta.max_date.slice(0,4)+'-12-31')){toast('Choose dates within the source years.');fillFilters();return;}
  state.allYears=false;state.reviewRanges={...state.reviewRanges,[reportId]:{from,to}};state.period=to.slice(0,7);state.year=Number(to.slice(0,4));state.followLatest=false;state.page=0;fillFilters();render();
});
document.addEventListener('change',ev=>{
  if(ev.target.id==='site-count-filter'&&dashboardAccessible()&&state.view==='sites'){state.siteMinTickets=Number(ev.target.value)===3?3:0;state.page=0;render();}
});
document.addEventListener('input',ev=>{
  if(ev.target.id==='table-query'){const value=ev.target.value,position=ev.target.selectionStart;state.query=value;state.page=0;render();const input=$('#table-query');input.focus();try{input.setSelectionRange(position,position);}catch{}}
});
document.addEventListener('submit',async ev=>{ev.preventDefault();if(['profile-form','password-form'].includes(ev.target.id)){try{const result=await saveUserSettings(ev.target,db);$('#account-name').textContent=result.user.user_metadata?.display_name||result.user.email;const initial=$('.user-initial');if(initial)initial.textContent=(result.user.user_metadata?.display_name||result.user.email||'U').slice(0,1).toUpperCase();toast(result.message);}catch(err){toast(err.message);}return;}if(ev.target.id==='connection-form'){await connect(ev.target);return;}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')checkForUpdates();});
function showChartTip(ev){const item=ev.target.closest?.('[data-tip]'),tip=$('#chart-tooltip');if(!item){tip.hidden=true;return;}tip.textContent=item.dataset.tip;tip.hidden=false;const rect=item.getBoundingClientRect?.(),x=ev.clientX??rect?.x??0,y=ev.clientY??rect?.y??0;tip.style.left=Math.max(10,Math.min(x+16,(window.innerWidth||1200)-320))+'px';tip.style.top=Math.max(10,Math.min(y+14,(window.innerHeight||900)-230))+'px';}
document.addEventListener('pointermove',showChartTip);
document.addEventListener('focusin',showChartTip);
document.addEventListener('pointerout',ev=>{if(!ev.relatedTarget?.closest?.('[data-tip]'))$('#chart-tooltip').hidden=true;});
document.addEventListener('focusout',()=>$('#chart-tooltip').hidden=true);
document.addEventListener('click',()=>$('#chart-tooltip').hidden=true);
async function startup(){
  fillIcons();syncMenu();$('#export-pdf').disabled=true;
  if(titles[location.hash.slice(1)]){state.view=location.hash.slice(1);if(REPORTS[state.view])state.reportView=state.view;}
  const {key,url}=configuredConnection();
  if(key){try{db=new PerformanceDatabase(url,key);if(db.session){authBusy=true;notice(`<span class="spinner"></span><span>Restoring your performance session…</span>`);const requested=location.hash.slice(1);render();if(titles[requested]){await loadDatabase();history.replaceState(null,'','#'+state.view);}else{await db.getUser();showPerformanceSelector();}return;}}catch(err){connectionError=err.message;notice(`${icon('alert')}<span>${e(err.message)}</span>`,'warn');toast(err.message);}finally{authBusy=false;render();}}
  if(config.privateSnapshot){try{const r=await fetch(config.privateSnapshot);if(!r.ok)throw new Error('The private source snapshot could not be loaded.');const blob=await r.blob(),head=new Uint8Array(await blob.slice(0,2).arrayBuffer());const text=head[0]===31&&head[1]===139?await new Response(blob.stream().pipeThrough(new DecompressionStream('gzip'))).text():await blob.text();setData(JSON.parse(text),'snapshot');return;}catch(err){toast(err.message);}}
  notice(`${icon('lock')}<span>${e(connectionError||(key?'Sign in to load the latest performance data.':'Connect your PostgreSQL project to load performance records.'))}</span>`,connectionError?'warn':'');render();
}
export const ready=startup();
export {state,setData,render,navigate};

