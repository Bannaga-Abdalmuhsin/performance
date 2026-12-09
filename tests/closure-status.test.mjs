import test from 'node:test';
import assert from 'node:assert/strict';
import {ticketClosedDate,ticketStatus,summarize,normalizeRecords} from '../dist/core.mjs';

test('a cleared ticket remains open without a valid Closed Date',()=>{
 const cleared={cleared_at:'2026-12-07T12:00:00+03:00',impact_finish:'2026-12-07T12:00:00+03:00',source_data:{Status:'Closed','Closed Date':null}};
 assert.equal(ticketStatus(cleared),'Open');assert.equal(ticketClosedDate(cleared),null);
 for(const value of [null,undefined,'','  ','#REF!','N/A','Closed',false,0,'2026-02-30','31/11/2026','2026-12-07T99:99:00']){
  assert.equal(ticketStatus({...cleared,source_data:{'Closed Date':value}}),'Open',String(value));
 }
});

test('closure accepts source serials and valid calendar dates with Riyadh reporting dates',()=>{
 const serial=(Date.UTC(2026,11,7)-Date.UTC(1899,11,30))/86400000;
 for(const value of [serial,serial+0.5,String(serial),'2026-12-07','07/12/2026','12/7/26']){
  assert.equal(ticketClosedDate({source_data:{'Closed Date':value}}),'2026-12-07',String(value));
  assert.equal(ticketStatus({source_data:{'Closed Date':value}}),'Closed');
 }
 assert.equal(ticketClosedDate({closed_at:'2026-12-07T22:30:00Z'}),'2026-12-08');
});

test('the fetched Closed Date projection is authoritative, including explicit blanks',()=>{
 const source={source_data:{'Closed Date':'2026-12-07'}};
 assert.equal(ticketStatus({...source,closed_date:null,performance_closed_date:'2026-12-07'}),'Open');
 assert.equal(ticketStatus({...source,performance_closed_date:''}),'Open');
 assert.equal(ticketClosedDate({...source,closed_date:'2026-12-06'}),'2026-12-06');
 assert.equal(ticketStatus({performance_closed_date:'2026-12-07'}),'Closed');
});

test('open and closed counts preserve ticket volume, recorded duration, exclusions and source data',()=>{
 const row=(ticket,extra={})=>({ticket_number:ticket,site_id:'COW001',duration_minutes:60,cleared_at:'2026-12-07T12:00:00+03:00',...extra});
 const records=[row('PR1',{closed_date:null}),row('PR2',{closed_date:'2026-12-07'}),row('PR3',{closed_date:'bad',duration_minutes:null}),row('PR4',{parent_tt:'PR1'})];
 const before=JSON.stringify(records),s=summarize(records);
 assert.equal(s.tickets,3);assert.equal(s.openTickets,2);assert.equal(s.closedTickets,1);assert.equal(s.openTickets+s.closedTickets,s.tickets);
 assert.equal(s.durationMinutes,120);assert.equal(s.mttr,60);assert.equal(s.uncleared,0);assert.equal(JSON.stringify(records),before);
});

test('normalization retains a missing closure date without inventing a restoration timestamp',()=>{
 const source={'Ticket Number':'PR123','Create Date':'07/12/2026','Cleared Date':'07/12/2026 12:00:00','Closed Date':null,Status:'Closed'};
 const result=normalizeRecords([source]);assert.equal(result.rejected.length,0);
 const record=result.records[0];assert.ok(record.cleared_at);assert.equal(record.source_data['Closed Date'],null);
 assert.equal(ticketStatus(record),'Open');assert.equal(record.duration_minutes,null);
});
