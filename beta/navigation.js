import {terrainHeight} from './terrain.js';
import {LIMIT,key,directions} from './town.js';
import {waterKey} from './water.js';
// Connections are shared by path geometry and resident routing.
export function pathLinks(blocks,x,z){
  const result=[];
  for(const [dx,dz]of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
    if(blocks[key(x+dx,0,z+dz)]?.type!=='path')continue;
    if(dx&&dz&&[[x+dx,z],[x,z+dz]].some(([a,b])=>blocks[key(a,0,b)]&&blocks[key(a,0,b)].type!=='path'))continue;
    // An existing right-angle route needs no diagonal infill triangle.
    if(dx&&dz&&(blocks[key(x+dx,0,z)]?.type==='path'||blocks[key(x,0,z+dz)]?.type==='path'))continue;
    result.push([dx,dz]);
  }
  return result;
}
export function dockOpen(blocks,x,z,dx,dz){
  if(['path','house','balcony'].includes(blocks[key(x+dx,0,z+dz)]?.type))return true;
  const links=pathLinks(blocks,x,z);
  if(links.some(([a,b])=>a&&b&&(a===dx||b===dz)))return true;
  const alongX=links.some(([a,b])=>a&&!b);
  return alongX?dz===0:dx===0;
}
export function buildNavigation(blocks,water,cycling=false,terrain={}){
  const nodes=new Map();
  for(let x=-LIMIT;x<=LIMIT;x++)for(let z=-LIMIT;z<=LIMIT;z++){
    const block=blocks[key(x,0,z)],wet=!!water[waterKey(x,z)],path=block?.type==='path';
    if((block&&!path)||(wet&&!path)||(cycling&&!path))continue;
    nodes.set(waterKey(x,z),{x,z,y:terrainHeight(terrain,x,z)+(path?.1:0),path,neighbors:[]});
  }
  function bridgeAllows(a,b){
    if(!water[waterKey(a.x,a.z)])return true;
    return dockOpen(blocks,a.x,a.z,b.x-a.x,b.z-a.z);
  }
  for(const node of nodes.values())for(const [dx,,dz]of directions){
    const id=waterKey(node.x+dx,node.z+dz),next=nodes.get(id);
    if(next&&Math.abs(next.y-node.y)<=(cycling?.26:.51)&&bridgeAllows(node,next)&&bridgeAllows(next,node))node.neighbors.push(id);
  }
  for(const node of nodes.values())if(node.path)for(const [dx,dz]of pathLinks(blocks,node.x,node.z)){
    if(!dx||!dz)continue;
    const id=waterKey(node.x+dx,node.z+dz);if(nodes.has(id)&&Math.abs(nodes.get(id).y-node.y)<=(cycling?.26:.51))node.neighbors.push(id);
  }
  return nodes;
}
export function reachable(nodes,start,maxSteps=8){
  if(!nodes.has(start))return [];
  const queue=[[start,0]],seen=new Set([start]);
  for(let i=0;i<queue.length;i++){
    const [id,steps]=queue[i];if(steps>=maxSteps)continue;
    for(const next of nodes.get(id).neighbors)if(!seen.has(next)){seen.add(next);queue.push([next,steps+1]);}
  }
  return [...seen];
}
export function findRoute(nodes,start,end){
  if(!nodes.has(start)||!nodes.has(end))return [];
  const costs=new Map([[start,0]]),previous=new Map(),open=new Set([start]);
  while(open.size){
    let best;for(const id of open)if(best===undefined||costs.get(id)<costs.get(best))best=id;
    open.delete(best);if(best===end)break;
    for(const next of nodes.get(best).neighbors){const a=nodes.get(best),b=nodes.get(next);const cost=costs.get(best)+Math.hypot(b.x-a.x,b.z-a.z)*(b.path?1:2.5);if(cost<(costs.get(next)??Infinity)){costs.set(next,cost);previous.set(next,best);open.add(next);}}
  }
  if(!costs.has(end))return [];
  const result=[end];while(result[0]!==start)result.unshift(previous.get(result[0]));return result;
}

export function pathOutline(blocks,x,z){
  const joined=(dx,dz)=>['path','house'].includes(blocks[key(x+dx,0,z+dz)]?.type);
  const points=[];
  for(let corner=0;corner<4;corner++){
    const sx=corner===0||corner===3?1:-1,sz=corner<2?1:-1;
    const radius=joined(sx,0)||joined(0,sz)?0:.12;
    for(let i=0;i<=5;i++){
      const a=corner*Math.PI/2+i/5*Math.PI/2;
      points.push([sx*(.5-radius)+Math.cos(a)*radius,sz*(.5-radius)+Math.sin(a)*radius]);
    }
  }
  return points;
}

// Visual trips mirror the existing customer allocation; they never award Gold or XP.
// Compute routes after world edits, then reuse them for repeated visits.
export function planGuestVisits(nodes,report,limit=12){
 const homes=report.rows.filter(r=>!r.shop&&r.guests>0&&r.door).sort((a,b)=>a.id.localeCompare(b.id));
 const trips=new Map(),access=new Map();
 for(const business of report.rows.filter(r=>r.shop)){
  let reachableGuests=0;const destination=business.door&&waterKey(...business.door);
  for(const source of business.serves||[]){const home=homes.find(h=>h.id===source.homeId);if(!home)continue;
   const start=waterKey(...home.door),route=findRoute(nodes,start,destination);
   if(route.length){reachableGuests+=source.count;const list=trips.get(home.id)||[];list.push({businessId:business.id,kind:business.kind,count:source.count,facing:Math.atan2(business.pos[0]-business.door[0],business.pos[1]-business.door[1]),route});trips.set(home.id,list);}
  }
  access.set(business.id,{reachableGuests,customers:business.customers});
 }
 const guests=[];
 for(let round=0;guests.length<limit&&round<Math.max(0,...homes.map(h=>h.guests));round++)for(const home of homes){
  if(guests.length>=limit)break;const start=waterKey(...home.door);
  if(round>=home.guests||!nodes.has(start))continue;
  const visits=(trips.get(home.id)||[]).filter(t=>round<t.count);
  if(visits.length)guests.push({homeId:home.id,home:start,visits});
 }
 return {guests,access};
}
