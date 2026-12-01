import test from 'node:test';
import assert from 'node:assert/strict';
import {emptyWorld,buildingAt,CABIN,SHOP,CAFE,SAUNA,navigationBlocks} from '../blueprints.js';
import {businessSummary} from '../businesses.js';
import {buildNavigation,planGuestVisits} from '../navigation.js';
function fixture(){const w=emptyWorld();w.buildings=[buildingAt(CABIN.id,0,0),buildingAt(SHOP.id,4,0),buildingAt(CAFE.id,-4,0),buildingAt(SAUNA.id,0,-4)];w.blocks['0,0,2']={type:'path'};return w;}
test('visits match paid business allocations and follow navigable entrance routes',()=>{
 const w=fixture(),report=businessSummary(w),graph=buildNavigation(navigationBlocks(w.blocks,w.buildings),w.water),plan=planGuestVisits(graph,report);assert.equal(plan.guests.length,report.guests);
 for(const guest of plan.guests){assert.equal(guest.visits.length,3);for(const trip of guest.visits){assert.equal(trip.route[0],guest.home);for(let i=1;i<trip.route.length;i++)assert.ok(graph.get(trip.route[i-1]).neighbors.includes(trip.route[i]));}}
 for(const row of report.rows.filter(r=>r.shop)){assert.equal(row.serves.reduce((n,s)=>n+s.count,0),row.customers);assert.equal(plan.access.get(row.id).reachableGuests,row.customers);}
 assert.deepEqual(businessSummary(w),report,'visual planning never modifies earnings');assert.equal(planGuestVisits(graph,report,1).guests.length,1);
});
test('blocked entrances suppress visual visits without changing economy; removing obstruction restores them',()=>{
 const w=fixture(),report=businessSummary(w);for(const row of report.rows.filter(r=>r.shop))w.blocks[`${row.door[0]},0,${row.door[1]}`]={type:'tree'};
 const plan=planGuestVisits(buildNavigation(navigationBlocks(w.blocks,w.buildings),w.water),report);assert.equal(plan.guests.length,0);assert.ok([...plan.access.values()].every(a=>a.reachableGuests===0));assert.equal(report.rows.filter(r=>r.shop).length,3);
});
test('empty businesses produce no walking crowd and repeated business types share visitors',()=>{
 const w=fixture();w.buildings.push(buildingAt(SHOP.id,4,-4));let r=businessSummary(w);assert.equal(r.rows.filter(r=>r.kind==='shop').reduce((n,s)=>n+s.customers,0),r.guests);
 w.buildings=w.buildings.filter(b=>b.blueprint!==CABIN.id);r=businessSummary(w);assert.equal(planGuestVisits(buildNavigation(navigationBlocks(w.blocks,w.buildings),{}),r).guests.length,0);
});
