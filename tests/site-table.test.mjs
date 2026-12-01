import test from 'node:test';
import assert from 'node:assert/strict';
import {buildReport} from '../dist/analysis.mjs';
import {cowPerformanceData,renderCowPerformanceTable,cowPerformanceChart} from '../dist/site-table.mjs';
import {exportChartParts} from '../dist/charts.mjs';
import {createDashboardExport,selectExportItems,exportChartRows,createDashboardPdf} from '../dist/pdf-report.mjs';
import {PDFDocument} from '../dist/assets/vendor/pdf-lib-1.17.1.mjs';

const state={view:'sites',reportView:'weekly-sa',year:2026,week:42,period:'2026-10',scope:'all',sort:'tickets',dir:-1};
const meta={min_date:'2024-01-01',max_date:'2026-10-24'};
const row=(id,extra={})=>({id,ticket_number:id,site_id:'COW009',region:'South',district:'Najran',site_name:'Camp',created_date:'2026-10-12',root_cause:'Generator Issue',service_impact:'Outage',parent_tt:null,repair_details:'Fault repaired',duration_minutes:60,exceeded_time:'NOT EXCEED',...extra});
const records=[row('a'),row('b',{root_cause:'PMR',root_cause_details:'PMR',exceeded_time:'0.02',sla_breached:false}),row('c'),row('d',{site_id:'COW720',region:'Central',sla_breached:true}),row('e',{site_id:'COWUNKNOWN',exceeded_time:null,sla_breached:true}),row('child',{parent_tt:'PR123'}),row('fix',{repair_details:'Resolution fixation'}),row('nsa',{service_impact:'No impact'}),row('outside',{created_date:'2026-10-18'})];
const report=(source=records,id='weekly-sa',selection=state)=>buildReport(source,selection,{},meta,id);

test('COW table uses the selected period, actual fault counts, canonical causes and Exceeded TIME',()=>{
 const data=cowPerformanceData(report());
 assert.match(data.title,/Outages Week #42/);assert.match(data.title,/11 Oct 2026/);assert.match(data.title,/17 Oct 2026/);
 assert.deepEqual(data.columns.map(c=>c[0]),['COW ID','Region','Outages Counts','Root Cause','Breaches SLA','Last reported date']);
 assert.equal(data.rows.reduce((sum,r)=>sum+r.tickets,0),5);assert.equal(data.rows[0].name,'COW009');assert.equal(data.rows[0].tickets,3);
 assert.equal(data.rows[0].region,'SR');assert.equal(data.rows[0].rootCause,'Generator / PMR');assert.equal(data.rows[0].breachOutcome,'Yes');
 assert.equal(data.rows.find(r=>r.name==='COW720').breachOutcome,'No');assert.equal(data.rows.find(r=>r.name==='COWUNKNOWN').breachOutcome,'Unrecorded');
});
test('NSA table labels and counts remain separate from outages and follow the selected year',()=>{
 const data=cowPerformanceData(report(records,'weekly-nsa'));
 assert.match(data.title,/NSA tickets Week #42/);assert.equal(data.columns[2][0],'Tickets Counts');assert.equal(data.rows[0].tickets,1);
 const annual=cowPerformanceData(report(records,'weekly-sa',{...state,week:'all'}));assert.match(annual.title,/2026 · All weeks/);assert.equal(annual.rows.reduce((sum,r)=>sum+r.tickets,0),6);
 const monthly=cowPerformanceData(report(records,'overview'));assert.match(monthly.title,/Oct 2026/);assert.ok(!monthly.title.includes('Week #'));
});
test('a mixture of known and missing SLA outcomes never reports a false No',()=>{
 const data=cowPerformanceData(report([row('within'),row('missing',{exceeded_time:'NA'})]));assert.equal(data.rows[0].breachOutcome,'Unrecorded');
 const exceeded=cowPerformanceData(report([row('missing',{exceeded_time:null}),row('late',{exceeded_time:'01:30:00'})]));assert.equal(exceeded.rows[0].breachOutcome,'Yes');
});
test('COW search, column sorting and source data are preserved',()=>{
 const before=JSON.stringify(records),source=report();
 assert.deepEqual(cowPerformanceData(source,{query:'central'}).labels,['COW720']);assert.deepEqual(cowPerformanceData(source,{query:'PMR'}).labels,['COW009']);assert.equal(cowPerformanceData(source,{query:'camp'}).rows.length,3);
 assert.deepEqual(cowPerformanceData(source,{sort:'name',dir:1}).labels,['COW009','COW720','COWUNKNOWN']);assert.deepEqual(cowPerformanceData(source,{sort:'breached',dir:-1}).labels,['COW009','COW720','COWUNKNOWN']);
 assert.equal(JSON.stringify(records),before);
});
test('HTML and exported SVG escape source text and display the compact six-column table',()=>{
 const chart=cowPerformanceChart(report([row('html',{site_id:'<COW>&"',region:'<Region>&'})])),html=renderCowPerformanceTable(chart.data);
 assert.match(html,/<caption>Outages Week #42/);assert.match(html,/scope="col"/);assert.match(html,/data-site="&lt;COW&gt;&amp;&quot;"/);assert.ok(!html.includes('<COW>'));assert.ok(!html.includes('Restore hrs'));assert.ok(!html.includes('Recurring'));
 assert.match(chart.svg,/&lt;Region&gt;&amp;/);assert.ok(!/NaN|undefined|Infinity/.test(chart.svg));
});
test('site PDF exports every matching COW with repeated table headers beyond screen pagination',async()=>{
 const source=Array.from({length:31},(_,i)=>row('pr'+i,{site_id:'COW'+String(i).padStart(3,'0'),root_cause:'Generator Issue',root_cause_details:i%2?'PMR':'Generator Issue'})),manifest=createDashboardExport({records:source,state,meta});
 const chart=manifest.items.find(i=>i.chart?.kind==='table').chart,chosen=selectExportItems(manifest,[chart.id]),parts=exportChartRows(chosen).flatMap(r=>r.charts);
 assert.equal(chart.data.rows.length,31);assert.deepEqual(parts.flatMap(p=>p.data.labels),chart.data.labels);assert.equal(parts.length,3);assert.equal(exportChartParts(chart).length,3);
 for(const part of parts){assert.match(part.svg,/Breaches SLA/);assert.match(part.svg,/Outages Week #42/);assert.equal(part.partCount,3);assert.ok(Number(part.svg.match(/viewBox="0 0 1100 (\d+)"/)[1])<=600);}
 const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIW2P4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==','base64')),rendered=[];
 const result=await createDashboardPdf(chosen,{rasterize:async svg=>{rendered.push(svg);return png;},assetLoader:async()=>png});
 assert.equal(result.chartPartCount,3);assert.equal((await PDFDocument.load(result.bytes)).getPageCount(),result.pageCount);assert.ok(rendered.some(svg=>svg.includes('COW030')));
 const filtered=createDashboardExport({records:source,state:{...state,query:'COW030',page:99},meta});assert.deepEqual(filtered.items.find(i=>i.chart?.kind==='table').chart.data.labels,['COW030']);assert.deepEqual(filtered.selectedFilters,['Search: COW030']);
});
test('empty site tables render and export a clear empty state',()=>{
 const chart=cowPerformanceChart(report([]));assert.match(renderCowPerformanceTable(chart.data),/No matching COWs/);assert.match(chart.svg,/No matching COWs/);assert.equal(exportChartParts(chart).length,1);
});
test('3+ outages includes the threshold, excludes ineligible faults, and combines with table search',()=>{
 const extra=[row('two-a',{site_id:'COW002'}),row('two-b',{site_id:'COW002'}),row('two-child',{site_id:'COW002',parent_tt:'PR123'}),row('two-resolution',{site_id:'COW002',repair_details:'Resolution fixation'}),row('two-duplicate',{site_id:'COW002',repair_details:'Duplicate TT'}),row('two-outside',{site_id:'COW002',created_date:'2026-10-18'}),...Array.from({length:4},(_,i)=>row('four-'+i,{site_id:'COW004'}))];
 const source=[...records,...extra],before=JSON.stringify(source),model=report(source),data=cowPerformanceData(model,{minTickets:3});
 assert.deepEqual(data.labels,['COW004','COW009']);assert.equal(data.total,2);assert.equal(data.rows.find(r=>r.name==='COW009').tickets,3);assert.equal(data.rows.find(r=>r.name==='COW009').breached,1);assert.equal(data.rows.find(r=>r.name==='COW004').breached,0);
 assert.match(data.title,/3\+ outages/);assert.deepEqual(cowPerformanceData(model,{minTickets:3,query:'PMR'}).labels,['COW009']);assert.equal(cowPerformanceData(model,{minTickets:3,query:'COW002'}).rows.length,0);
 assert(cowPerformanceData(model,{minTickets:0}).labels.includes('COW002'));assert.equal(JSON.stringify(source),before);
 const nsa=cowPerformanceData(report([...records,...Array.from({length:3},(_,i)=>row('nsa-'+i,{site_id:'COWNSA',service_impact:'No impact'}))],'weekly-nsa'),{minTickets:3});assert.deepEqual(nsa.labels,['COWNSA']);assert.match(nsa.title,/3\+ tickets/);
});
test('3+ outage PDF table exports all qualifying COWs beyond pagination and ignores the table filter on other reports',()=>{
 const source=[...Array.from({length:31},(_,i)=>Array.from({length:3},(_,j)=>row('repeat-'+i+'-'+j,{site_id:'COW'+String(i).padStart(3,'0')}))).flat(),row('low-a',{site_id:'LOW'}),row('low-b',{site_id:'LOW'})],selected={...state,siteMinTickets:3,page:99},manifest=createDashboardExport({records:source,state:selected,meta}),chart=manifest.items.find(i=>i.chart?.kind==='table').chart;
 assert.equal(chart.data.rows.length,31);assert(chart.data.rows.every(r=>r.tickets>=3));assert(!chart.data.labels.includes('LOW'));assert.deepEqual(manifest.selectedFilters,['COW table: 3+ outages']);
 const parts=exportChartRows(selectExportItems(manifest,[chart.id])).flatMap(r=>r.charts);assert.deepEqual(parts.flatMap(p=>p.data.labels),chart.data.labels);assert.equal(parts.length,3);assert(parts.every(p=>p.svg.includes('3+ outages')));
 const searched=createDashboardExport({records:source,state:{...selected,query:'COW030'},meta});assert.deepEqual(searched.items.find(i=>i.chart?.kind==='table').chart.data.labels,['COW030']);assert.deepEqual(searched.selectedFilters,['COW table: 3+ outages','Search: COW030']);
 const normal=createDashboardExport({records:source,state:{...selected,view:'weekly-sa'},meta});assert.deepEqual(normal.selectedFilters,[]);assert.equal(normal.report.now.summary.tickets,95);
});

test('last reported date uses the latest source reporting date per COW within the selected scope',()=>{
 const serial=(date)=>(Date.parse(date+'T00:00:00Z')-Date.UTC(1899,11,30))/86400000;
 const source=[
  row('first',{reported_date:String(serial('2026-10-11')+.5)}),
  row('second',{reported_date:String(serial('2026-10-15'))}),
  row('late-parent',{reported_date:String(serial('2026-10-16')),parent_tt:'PR0001'}),
  row('other-period',{created_date:'2026-10-25',reported_date:String(serial('2026-10-25'))}),
  row('source-json',{site_id:'COWOTHER',source_data:{'Reported Date':serial('2026-10-13')}}),
  row('missing',{site_id:'COWNODATE',reported_date:null}),
  row('invalid',{site_id:'COWNODATE',reported_date:'2026-02-30'}),
  row('offset',{site_id:'COWTIME',reported_date:'2026-10-12T22:30:00Z'}),
 ];
 const data=cowPerformanceData(report(source)),bySite=new Map(data.rows.map(row=>[row.name,row]));
 assert.equal(bySite.get('COW009').lastReportedDate,'2026-10-15');
 assert.equal(bySite.get('COWOTHER').lastReportedDate,'2026-10-13');
 assert.equal(bySite.get('COWTIME').lastReportedDate,'2026-10-13');
 assert.equal(bySite.get('COWNODATE').lastReportedDate,null);
 for(const dir of [1,-1])assert.equal(cowPerformanceData(report(source),{sort:'lastReportedDate',dir}).rows.at(-1).name,'COWNODATE');
 assert.deepEqual(cowPerformanceData(report(source),{sort:'lastReportedDate',dir:-1}).labels,['COW009','COWOTHER','COWTIME','COWNODATE']);
 const html=renderCowPerformanceTable(data);assert.match(html,/Last reported date/);assert.match(html,/<time datetime="2026-10-15">15 Oct 2026<\/time>/);assert.ok(!html.includes('Invalid Date'));
 const filtered=cowPerformanceData(buildReport(source,{...state,site_id:'COW009'}, {},meta,'weekly-sa'));assert.deepEqual(filtered.labels,['COW009']);assert.equal(filtered.rows[0].lastReportedDate,'2026-10-15');
 const manifest=createDashboardExport({records:source,state,meta}),chart=manifest.items.find(item=>item.chart?.kind==='table').chart;
 assert.equal(chart.data.columns.at(-1)[0],'Last reported date');assert.equal(chart.data.rows.find(row=>row.name==='COW009').lastReportedDate,'2026-10-15');assert.match(chart.svg,/15 Oct 2026/);
});
