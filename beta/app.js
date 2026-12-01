import {LODGE_COST,freeformLodges,selectedLodge,lodgeOpeningError,openLodge,reconcileLodges,setLodgeLevel} from './freeform.js';
import {developmentXP,hospitalityXP,levelGains,unlocked,skillLevel} from './skills.js?v=guest-visits-1';
import {createSkillsView} from './skills-view.js';
import {businessSummary,upgradeQuote,upgradeBusiness,upgradeError,businessTier,settleIncome} from './businesses.js?v=guest-visits-1';
import {ECONOMY,transactGold,removalRefund,renovationCost,advanceIncome} from './economy.js';
import {renovateCabin,emptyWorld,validateWorld,buildingAt,BLUEPRINTS,CABIN,GUEST_WING,withGuestWing,additionQuote,withCabinAddition,SHOP,CAFE,SAUNA,placementError,cabinOccupancy,navigationBlocks,footprint,localCell} from './blueprints.js?v=guest-visits-1';
import {createCabinView} from './cabin-view.js?v=guest-visits-1';
import {createAccounts} from './accounts.js';
import {createCloudSync,supabaseRemote} from './cloud-sync.js';
import {createVillageStore} from './village-store.js';
import {createAudio,editSound} from './audio.js?v=crossfade-1';
import {terrainHeight,terrainLevel,levelSite,editTerrain,TERRAIN_STEP,borderHeight} from './terrain.js';
import * as THREE from 'three';
import {OrbitControls} from './vendor/OrbitControls.js';
import {waterKey,waterEdit} from './water.js';
import {createWaterView} from './water-view.js';
import {pathLinks,dockOpen,pathOutline} from './navigation.js';
import {createVillagers} from './villagers.js?v=guest-visits-1';
import {LIMIT, key, directions, normalize, cottageCount, canPlace, removeBlock, archAxis, roofPlan, architecturePlan, assignRole, upgradeCamp, campsitePlan, lookoutPlan, entrancePlan, joinedRoofHeight, deckCoverPlan, porchFinishPlan, campFacing} from './town.js?v=freeform-lodge-1';

const $=s=>document.querySelector(s);
const canvas=$('#world');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,matchMedia('(pointer: coarse)').matches?1.5:2));
renderer.shadowMap.enabled=true;
renderer.shadowMap.autoUpdate=false;
renderer.shadowMap.type=THREE.PCFSoftShadowMap;
renderer.setClearColor('#dce6d7');
renderer.toneMapping=THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure=1.12;
const scene=new THREE.Scene();
scene.fog=new THREE.Fog('#dce6d7',38,85);
const camera=new THREE.PerspectiveCamera(38,1,.1,140);
const controls=new OrbitControls(camera,canvas);
controls.enableDamping=true;
controls.minDistance=5;controls.maxDistance=48;
controls.minPolarAngle=.06;controls.maxPolarAngle=1.48;
controls.screenSpacePanning=false; // Two-finger drags follow the ground plane.
// Blender-style camera gestures; left/right buttons are reserved for edits.
controls.mouseButtons={LEFT:null,MIDDLE:THREE.MOUSE.ROTATE,RIGHT:null};
controls.touches={ONE:THREE.TOUCH.ROTATE,TWO:THREE.TOUCH.DOLLY_PAN};
function recenter(){camera.position.set(19,20,25);controls.target.set(0,0,0);controls.update();}
recenter();
const sound=createAudio({storageKey:'stillwater-beta-v2-audio',getListener:()=>camera.position,onStatus:message=>{$('#audio-status').textContent=message;},onMusicChange:updateMusicControls});
scene.add(new THREE.HemisphereLight('#dcecf1','#829273',1.65));
const sunlight=new THREE.DirectionalLight('#fff0d6',2.7);
sunlight.position.set(-12,25,12);sunlight.castShadow=true;
sunlight.shadow.mapSize.set(2048,2048);
Object.assign(sunlight.shadow.camera,{left:-23,right:23,top:23,bottom:-23,near:.1,far:65});
sunlight.shadow.normalBias=.025;sunlight.shadow.bias=-.00015;scene.add(sunlight);
const materials=new Map();
function material(color){if(!materials.has(color))materials.set(color,new THREE.MeshStandardMaterial({color,roughness:.94}));return materials.get(color);}
function box(parent,w,h,d,x,y,z,color){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material(color));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function clear(group){group.traverse(o=>{if(o.isMesh)o.geometry.dispose();});group.clear();}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(170,170),material('#b9cba6'));
ground.rotation.x=-Math.PI/2;ground.position.y=-.055;ground.receiveShadow=true;scene.add(ground);
const clearing=new THREE.Group();scene.add(clearing);
const rand=(x,z)=>(Math.sin(x*127.1+z*311.7)*43758.5453)%1/2+.5;
const treeHeights={pine:2.5,larch:2.7,birch:2.35,redwood:3.8};
function tree(parent,x,z,scale=1,species='pine'){
  const g=new THREE.Group();g.name=`tree-${species}`;g.position.set(x,0,z);g.scale.setScalar(scale);parent.add(g);
  const redwood=species==='redwood',birch=species==='birch',larch=species==='larch';
  const trunk=redwood?.3:birch?.095:.14,height=redwood?2.7:birch?1.8:1.3;
  box(g,trunk,height,trunk,0,height/2,0,birch?'#e6e1cb':redwood?'#94573f':'#776748');
  if(birch){
    for(let i=0;i<7;i++)box(g,.1,.025,.105,0,.18+i*.21,0,'#6f7162');
    for(const [xx,yy,zz,r]of [[-.25,1.55,0,.45],[.26,1.8,.08,.46],[0,2.02,-.12,.36]]){
      const leaves=new THREE.Mesh(new THREE.IcosahedronGeometry(r,1),material('#9eaf68'));leaves.position.set(xx,yy,zz);leaves.scale.y=.85;leaves.castShadow=true;g.add(leaves);
    }
  }else{
    const layers=redwood?4:larch?5:3;
    for(let i=0;i<layers;i++){
      const radius=redwood?.64-i*.1:larch?.57-i*.09:.64-i*.12;
      const m=new THREE.Mesh(new THREE.ConeGeometry(radius,redwood?1.3:larch?.75:1.25,larch?9:7),material(larch?['#a7ac59','#b3b866','#bec276'][i%3]:redwood?['#49694d','#557652','#65825c'][i%3]:['#59754e','#668357','#789361'][i%3]));
      m.position.y=redwood?1.5+i*.55:larch?.8+i*.38:1+i*.43;m.castShadow=true;g.add(m);
    }
  }
  return g;
}
const forest=new THREE.Group();forest.name='border-landscape';scene.add(forest);
const borderGeometry=new THREE.PlaneGeometry(54,54,108,108);borderGeometry.rotateX(-Math.PI/2);
const borderPositions=borderGeometry.attributes.position,borderColors=[];
for(let i=0;i<borderPositions.count;i++){
 const x=borderPositions.getX(i),z=borderPositions.getZ(i),h=borderHeight(x,z);
 borderPositions.setY(i,h-.035);
 const slope=Math.hypot(borderHeight(x+.1,z)-borderHeight(x-.1,z),borderHeight(x,z+.1)-borderHeight(x,z-.1))/.2;
 const tint=new THREE.Color('#a9bc94').lerp(new THREE.Color('#969789'),Math.min(1,Math.max(0,(h-2.2)*.5,slope-.5)));
 borderColors.push(tint.r,tint.g,tint.b);
}
borderGeometry.setAttribute('color',new THREE.Float32BufferAttribute(borderColors,3));borderGeometry.computeVertexNormals();
const borderLand=new THREE.Mesh(borderGeometry,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));borderLand.name='border-hills';borderLand.receiveShadow=true;forest.add(borderLand);
for(let x=-18;x<=18;x++)for(let z=-18;z<=18;z++){
 if(Math.max(Math.abs(x),Math.abs(z))<=10||rand(x,z)<=.64)continue;
 const h=borderHeight(x,z);if(h>2.8&&rand(x+9,z)<.7)continue;
 const plant=tree(forest,x,z,.7+rand(z,x)*.4,['pine','larch','birch','redwood'][Math.min(3,Math.floor(rand(x+33,z-19)*4))]);plant.position.y=h;
}
// Shared rock geometry keeps the scenery inexpensive on phones.
const borderRockGeometry=new THREE.DodecahedronGeometry(1,0);
for(let x=-22;x<=22;x+=2)for(let z=-22;z<=22;z+=2){
 if(Math.max(Math.abs(x),Math.abs(z))<12||rand(x+7,z-11)<.79)continue;
 const xx=x+(rand(z,x)-.5)*.7,zz=z+(rand(x,z)-.5)*.7,h=borderHeight(xx,zz),size=.2+rand(x+2,z)*.55;
 const rock=new THREE.Mesh(borderRockGeometry,material(h>2?'#929589':'#9da28c'));rock.name='border-boulder';
 rock.position.set(xx,h+size*.3,zz);rock.scale.set(size*1.25,size*.8,size);rock.rotation.set(.15,rand(z+3,x)*Math.PI,.12);rock.castShadow=true;rock.receiveShadow=true;forest.add(rock);
}
// Batch immutable scenery by material and spatial cell; preserve normals, UVs and vertex colors.
function batchStatic(root,chunkSize=Infinity){
 root.updateMatrixWorld(true);const inverse=root.matrixWorld.clone().invert(),buckets=new Map(),old=new Set();
 root.traverse(mesh=>{if(!mesh.isMesh)return;const p=mesh.getWorldPosition(new THREE.Vector3()),cell=Number.isFinite(chunkSize)?`${Math.floor(p.x/chunkSize)},${Math.floor(p.z/chunkSize)}`:'all';
 const key=`${mesh.material.uuid}/${mesh.castShadow}/${mesh.receiveShadow}/${cell}`;const list=buckets.get(key)||[];list.push(mesh);buckets.set(key,list);});
 const merged=[];
 for(const meshes of buckets.values()){
  const attributes={};for(const mesh of meshes){const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone();geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse,mesh.matrixWorld));
   for(const [name,a]of Object.entries(geo.attributes)){const target=attributes[name]||(attributes[name]={size:a.itemSize,values:[]});for(const value of a.array)target.values.push(value);}geo.dispose();old.add(mesh.geometry);}
  const geo=new THREE.BufferGeometry();for(const [name,a]of Object.entries(attributes))geo.setAttribute(name,new THREE.Float32BufferAttribute(a.values,a.size));geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,meshes[0].material);mesh.castShadow=meshes[0].castShadow;mesh.receiveShadow=meshes[0].receiveShadow;mesh.userData={...meshes[0].userData};merged.push(mesh);
 }
 root.clear();for(const mesh of merged)root.add(mesh);for(const geo of old)geo.dispose();
}
batchStatic(forest,8);
const villageStorage={getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)};
const saveNamespace='stillwater-2-beta-v1';
const worldStoreOptions={validate:validateWorld,empty:emptyWorld,migrate:false};
let guestVillages=createVillageStore({storage:villageStorage,namespace:saveNamespace,...worldStoreOptions});
let villages=guestVillages,cloud=null,accountUser=null,accounts=null,accountBusy=false,deletionBusy=false;
let state=villages.active?.data||emptyWorld();
let skillProgress=state.skills;
const skillView=createSkillsView($('#skills-list'));let lastSkillsView=null;
let economy=state.economy,incomeBlocked=false;
let water=state.water,terrain=state.terrain||{},levelTarget=null;
const waterView=createWaterView(scene,material,box);
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
let waterAnalysis;
let cabins=state.buildings,selectedCabin=null,selectedFreeform=null,inspectFreeform=false,cabinRotation=0,pendingCabin=null,renovationDraft=null,extensionPreview=null;
let blocks=state.blocks,peak=state.peak,history=[],tool='house',pointerDown=null,hoverHit=null;
const buildings=new THREE.Group();scene.add(buildings);
const villagers=createVillagers(scene,material);
let targets=[],pickTargets=[];
const milestones=[{n:3,name:'The first neighbors',text:'Villagers have found their way to Stillwater.'},{n:6,name:'A lighter touch',text:'Silver birch timber unlocked.'},{n:9,name:'Earth & ember',text:'Rust red roof color unlocked.'},{n:12,name:'A town of your own',text:'Red cedar timber and slate blue roof color unlocked.'}];
function notify(message){$('#toast').textContent=message;$('#toast').classList.add('show');clearTimeout(notify.timer);notify.timer=setTimeout(()=>$('#toast').classList.remove('show'),4200);}
function fundsError(cost){return economy.gold<cost?`Need ${cost} Gold · you have ${economy.gold}`:null;}
function goldFeedback(delta){
 if(!delta)return;const output=$('#gold-feedback');output.textContent=`${delta>0?'+':''}${delta}`;output.className=delta>0?'gain':'spent';
 clearTimeout(goldFeedback.timer);goldFeedback.timer=setTimeout(()=>{output.textContent='';},2200);
}
let businessCache;
function currentBusiness(){
 if(!businessCache||businessCache.blocks!==blocks||businessCache.water!==water||businessCache.cabins!==cabins)businessCache={blocks,water,cabins,result:businessSummary(currentVillageData())};
 return businessCache.result;
}
function placementBlueprint(){return {shop:SHOP.id,cafe:CAFE.id,sauna:SAUNA.id}[$('#building-mode').value]||CABIN.id;}
function selectedBuildingAt(x,z,id){return renovateCabin(buildingAt(placementBlueprint(),x,z,cabinRotation,undefined,id),cabinChoices());}
function updateEconomyUI(){
 const report=currentBusiness(),{appeal,income}=report,perMinute=60000/ECONOMY.intervalMs;
 $('#gold-balance').textContent=economy.gold.toLocaleString();
 $('#appeal-summary').textContent=`Appeal ${appeal.score} · +${income*60000/ECONOMY.intervalMs}/min`;
 $('#appeal-breakdown').replaceChildren(...Object.entries(appeal.parts).map(([label,value])=>{const row=document.createElement('div');row.textContent=`${label}: ${value}`;return row;}));
 $('#business-overview').textContent=`${report.guests} guests staying · demand for ${report.demand}. Baseline: +${report.baseline*perMinute} Gold/min; businesses: +${(income-report.baseline)*perMinute} Gold/min.`;
 const original=cabins.find(b=>b.id===selectedCabin)||selectedLodge(blocks,selectedFreeform,water),cost=original&&renovationDraft?(extensionPreview?additionQuote(original,extensionPreview).cost:renovationCost(original,renovationDraft)):0,definition=BLUEPRINTS[original?.blueprint]||BLUEPRINTS[placementBlueprint()];
 $('#cabin-price').textContent=original?`Design change: ${ECONOMY.renovationCost} Gold`:`${definition.cost} Gold · 2 × 2`;
 $('#renovation-confirm').textContent=cost?`Confirm · ${cost} Gold`:'Confirm · Free';$('#renovation-confirm').disabled=!renovationDraft||!!fundsError(cost);
 $('#renovation-funds').textContent=renovationDraft?(fundsError(cost)||''):'';
 $('#cabin-place').textContent=`Place · ${definition.cost} Gold`;
 $('#business-summary').hidden=!original;$('#business-toggle').hidden=!original;$('#cabin-price').hidden=!!original;$('#renovation-price').hidden=!original;
 $('#renovation-price').textContent=original?`Design ${ECONOMY.renovationCost} Gold · finishes free · removal refund ${removalRefund(original)} Gold`:'';
 if(!original)setBuildingDetail($('#appearance-panel').hidden?null:'appearance');
 if(original){
  const row=report.rows.find(r=>r.id===original.id),quote=upgradeQuote(original);
  $('#business-summary').textContent=`Tier ${row.level}/${row.kind==='sauna'?5:3} · ${row.shop?'Customers':'Guests'} ${row.shop?row.customers:row.guests}/${row.capacity} · +${row.income*perMinute} Gold/min`;
  $('#business-description').textContent=row.shop?`Serving ${row.lodgings} nearby lodging${row.lodgings===1?'':'s'}. Each guest can visit one shop, one café and one sauna.`:`${row.guests} guests staying in ${row.capacity} beds. Settlement demand: ${report.demand}.`;
  const access=villagers.visitAccess.get(row.id);
  $('#business-hint').textContent=row.shop?(row.customers===0?'No guests yet. Add occupied lodging within 6 tiles.':`Serving ${row.customers} guest${row.customers===1?'':'s'}. ${access&&access.reachableGuests<row.customers?'Some entrances have no walking route. Clear obstacles or connect paths to see visits; earnings are unchanged.':row.customers>=row.capacity?'At capacity — upgrade to welcome more guests.':'More occupied lodging nearby can bring additional guests.'}`):row.hint;
  $('#business-upgrade').textContent=!quote?'Fully upgraded':`${quote.name} · ${quote.cost} Gold`;
  $('#business-upgrade').disabled=!quote||!!renovationDraft||!!upgradeError(original,skillProgress)||!!fundsError(quote.cost);
  $('#business-upgrade-note').textContent=!quote?'Fully upgraded. Appearance renovations keep every functional benefit.':renovationDraft?'Confirm or cancel the renovation first.':`${upgradeError(original,skillProgress)||fundsError(quote.cost)||'Ready to upgrade.'} ${quote.visual} Capacity ${row.capacity} → ${quote.capacity} · ${businessTier(original).rate*perMinute} → ${quote.rate*perMinute} Gold/min per ${row.shop?'customer':'guest'}. Demand still applies.`;
 }
 const eligible=original?.blueprint===CABIN.id;
 $('#wing-controls').hidden=!eligible;
 if(eligible){
  for(const [kind,id]of [['guestWing','wing-preview'],['frontPorch','porch-preview'],['loft','loft-preview'],['secondStory','story-preview'],['premiumSuite','suite-preview'],['fireplace','fireplace-preview'],['luxury','luxury-preview'],['premiumLighting','lighting-preview']]){
   const quote=additionQuote(original,kind),button=$('#'+id);button.hidden=quote.installed||!!extensionPreview;button.disabled=!!renovationDraft||!!quote.reason;button.title=quote.reason||'';
   button.textContent=`Preview ${quote.name.toLowerCase()} · ${quote.cost?quote.cost+' Gold':'Included'}`;
  }
  const quote=extensionPreview?additionQuote(original,extensionPreview):null;
  const blocked=quote?(placementError(withCabinAddition(original,extensionPreview),currentVillageData())|| (skillLevel(skillProgress.xp.hospitality)<quote.hospitality?`Requires Hospitality level ${quote.hospitality}.`:null)||fundsError(quote.cost)):null;
  $('#wing-confirm').hidden=!extensionPreview;$('#wing-cancel').hidden=!extensionPreview;$('#wing-confirm').disabled=!!blocked;
  $('#wing-confirm').textContent=quote?`Build · ${quote.cost?quote.cost+' Gold':'Included'}`:'Build';
  $('#wing-status').textContent=blocked|| (quote?`${quote.name} preview · ${extensionPreview==='secondStory'?'Loft credit included where applicable; +2 beds beyond the loft.':extensionPreview==='premiumSuite'?'Premium earnings per occupied bed.':extensionPreview==='fireplace'?'Stone chimney and warm windows; improves comfort.':extensionPreview==='luxury'?'Luxury finishes; +3 Gold/min per occupied bed.':extensionPreview==='premiumLighting'?'Warm wall sconces, eave accents and lights on full-width porch posts; improves comfort.':''} Confirm to keep.`:`${original.gameplay.guestWing?'Guest wing installed · ':''}${original.gameplay.frontPorch?'Full porch installed · ':''}${additionQuote(original,'loft').installed?'Loft converted · ':''}${original.gameplay.secondStory?'Second story installed · ':''}${additionQuote(original,'premiumSuite').installed?'Premium suite included · ':''}${additionQuote(original,'fireplace').installed?'Fireplace included · ':''}${original.gameplay.luxury?'Luxury renovation installed · ':''}${original.gameplay.premiumLighting?'Premium lighting installed · ':''}Prior purchases are credited. The premium suite requires a loft. Demand still applies.`);

 }
 if(pendingCabin)showCabinGhost(pendingCabin);
}
function updateSkillsUI(){
 const cafeOption=$('#building-mode option[value=cafe]'),cafeAvailable=unlocked(skillProgress,'woodland-cafe');cafeOption.disabled=!cafeAvailable&&!cabins.some(b=>b.id===selectedCabin&&b.blueprint===CAFE.id);cafeOption.textContent=cafeAvailable?'Woodland Café':'Woodland Café · Hospitality 2';
 if(lastSkillsView!==skillProgress){$('#skill-unlocks').textContent=skillView.update(skillProgress);lastSkillsView=skillProgress;}
 const option=$('#cabin-exterior option[value="cedar"]'),available=unlocked(skillProgress,'cedar-exterior');
 option.disabled=!available&&cabins.find(b=>b.id===selectedCabin)?.appearance.exterior!=='cedar';option.textContent=available?'Warm cedar':'Warm cedar · Construction 3';
}
function finishError(building,original=null){if(!original&&building.blueprint===CAFE.id&&!unlocked(skillProgress,'woodland-cafe'))return 'Woodland Café unlocks at Hospitality level 2.';return building.appearance.exterior==='cedar'&&!unlocked(skillProgress,'cedar-exterior')&&original?.appearance.exterior!=='cedar'?'Warm cedar unlocks at Construction level 3.':null;}
function presentLevelGains(before,after){
 const gains=levelGains(before,after);if(!gains.length)return;
 const message=gains.map(g=>`${g.name} · Level ${g.level}${g.unlocks.length?' — '+g.unlocks.map(u=>u.name).join(', ')+' unlocked':''}`).join(' · ');
 const toast=$('#skill-toast');toast.textContent=message;toast.hidden=false;clearTimeout(presentLevelGains.timer);presentLevelGains.timer=setTimeout(()=>{toast.hidden=true;},4500);sound.effect('unlock');
}
function earnDuringPlay(elapsedMs){
 if(incomeBlocked||villages.error)return;
 const report=currentBusiness(),result=advanceIncome(economy,elapsedMs,report.income),beforeSkills=skillProgress,nextSkills=hospitalityXP(skillProgress,report,result.ticks);
 if(result.ticks&&!save({...currentVillageData(),economy:result.economy,skills:nextSkills})){incomeBlocked=true;return;}
 economy=result.economy;skillProgress=nextSkills;if(result.ticks){updateEconomyUI();updateSkillsUI();goldFeedback(result.earned);presentLevelGains(beforeSkills,skillProgress);}
}
function settleVillageIncome(force=false){
 if(villages.error||(incomeBlocked&&!force))return false;
 if(!villages.active)return true;
 const now=Date.now();
 if(!force&&economy.lastIncomeAt!==undefined&&now-economy.lastIncomeAt<ECONOMY.intervalMs)return true;
 const before=skillProgress,result=settleIncome(economy,skillProgress,currentBusiness(),now);
 if(result.economy===economy)return true;
 if(!save({...currentVillageData(),economy:result.economy,skills:result.skills})){incomeBlocked=true;return false;}
 economy=result.economy;skillProgress=result.skills;incomeBlocked=false;
 updateEconomyUI();updateSkillsUI();
 if(result.elapsed>=30_000&&(result.earned||skillProgress.xp.hospitality>before.xp.hospitality)){
  const minutes=Math.floor(result.elapsed/60000),duration=minutes>=60?`${Math.floor(minutes/60)}h ${minutes%60}m`:minutes?`${minutes}m`:`${Math.floor(result.elapsed/1000)}s`;
  $('#offline-summary').textContent=`While you were away (${duration}): +${result.earned.toLocaleString()} Gold · +${(skillProgress.xp.hospitality-before.xp.hospitality).toLocaleString()} Hospitality XP. Earnings saved.`;
  $('#offline-notice').hidden=false;
 }else if(result.earned)goldFeedback(result.earned);
 presentLevelGains(before,skillProgress);return true;
}
function incomeHeartbeat(){if(!document.hidden)settleVillageIncome();}
function checkpointIncome(){return settleVillageIncome(true);}
$('#offline-dismiss').onclick=()=>{$('#offline-notice').hidden=true;};
function save(data=currentVillageData()){
 try{if(!villages.active){if(JSON.stringify(data)===JSON.stringify(emptyWorld()))return true;villages.create('My village',data);}else if(JSON.stringify(data)!==JSON.stringify(villages.active.data))villages.save(data);cloud?.schedule();return true;}
 catch(error){villageMessage(error.message+' Keep this tab open and export your village.');return false;}
}

function updateUI(){const n=cottageCount(blocks);peak=Math.max(peak,n);const next=milestones.find(m=>peak<m.n);$('#population').textContent=cabins.length?`${currentBusiness().guests} staying guests`:`${(peak>=3?n*2:0)+Object.values(blocks).filter(b=>b.type==='camp').length*2} villagers`;$('#next-title').textContent=next?.name||'Room to keep growing';$('#progress-number').textContent=next?`${n} / ${next.n}`:`${n} cottages`;$('#progress').style.width=`${next?Math.min(100,n/next.n*100):100}%`;$('#next-description').textContent=next?`Grow to ${next.n} cottage plots to make your next discovery.`:'All discoveries unlocked. Make this clearing your own.';$('#discovery-count').textContent=`${milestones.filter(m=>peak>=m.n).length} / 4`;$('#journal').innerHTML=milestones.map(m=>`<div>${peak>=m.n?'✦':'○'} ${m.n} cottages · ${m.name}</div>`).join('');for(const [id,values]of Object.entries({wood:{birch:6,cedar:12},roof:{clay:9,slate:12}}))for(const option of $(`#${id}`).options)if(values[option.value])option.disabled=peak<values[option.value];$('#undo').disabled=!history.length;updateEconomyUI();syncFreeformPanel();updateSkillsUI();}
const ghost=new THREE.Mesh(new THREE.BoxGeometry(1.01,.96,1.01),new THREE.MeshBasicMaterial({color:'#fff5bf',transparent:true,opacity:.28,depthWrite:false}));ghost.visible=false;scene.add(ghost);
const invisible=new THREE.MeshBasicMaterial({visible:false});
const timber={oak:'#c6a171',birch:'#ded4b3',cedar:'#b77d61'};
const roofs={moss:'#718a58',clay:'#b87755',slate:'#718b94'};
let roofForms=new Map(),architecture=new Map(),lookouts=new Set();
// Surface details follow each roof triangle, including hips and shared ridges.
const roofMaterials=new Map();
function roofingMaterial(color,tier){
  const id=`${color}:${tier}`;
  if(!roofMaterials.has(id)){
    const tint=new THREE.Color(color);
    if(tier!=='cottage')tint.lerp(new THREE.Color(tier==='estate'?'#92a4a6':'#86877b'),.25);
    roofMaterials.set(id,new THREE.MeshStandardMaterial({color:tint,roughness:tier==='estate'?.34:tier==='lodge'?.73:1,metalness:tier==='estate'?.72:tier==='lodge'?.4:0,side:THREE.DoubleSide}));
  }
  return roofMaterials.get(id);
}
function roofDetails(parent,vertices,tier,color){
  const metal=tier!=='cottage';
  for(let i=0;i<vertices.length;i+=9){
    const a=new THREE.Vector3(...vertices.slice(i,i+3)),b=new THREE.Vector3(...vertices.slice(i+3,i+6)),c=new THREE.Vector3(...vertices.slice(i+6,i+9));
    const normal=new THREE.Vector3().crossVectors(b.clone().sub(a),c.clone().sub(a)).normalize();
    if(normal.y<.1)continue; // Gable walls remain clear of roofing details.
    if(!metal){
      // Low, irregular clumps give living moss thickness without hiding the roof.
      for(let j=0;j<7;j++){
        const u=(j*.381966+.13)%1,v=((j*.618034+.27)%1)*(1-u);
        const point=a.clone().multiplyScalar(1-u-v).addScaledVector(b,u).addScaledVector(c,v);
        const moss=new THREE.Mesh(new THREE.IcosahedronGeometry(.065+(j%3)*.013,0),material(new THREE.Color('#718a58').multiplyScalar(.88+(j%3)*.09).getStyle()));
        moss.scale.set(1,.45,1);moss.position.copy(point).addScaledVector(normal,.018);moss.castShadow=true;parent.add(moss);
      }
      continue;
    }
    // Clip parallel raised seams to the actual sloped face, never across gaps.
    const axis=Math.abs(normal.x)>Math.abs(normal.z)?'z':'x';
    const step=tier==='estate'?.22:.13;
    const lo=Math.min(a[axis],b[axis],c[axis]),hi=Math.max(a[axis],b[axis],c[axis]);
    for(let at=Math.ceil((lo+1e-6)/step)*step;at<hi-1e-6;at+=step){
      const hits=[];
      for(const [p,q]of [[a,b],[b,c],[c,a]]){
        if(Math.abs(q[axis]-p[axis])<1e-8)continue;
        const t=(at-p[axis])/(q[axis]-p[axis]);
        if(t>=0&&t<=1){const hit=p.clone().lerp(q,t);if(!hits.some(h=>h.distanceToSquared(hit)<1e-10))hits.push(hit);}
      }
      if(hits.length!==2)continue;
      const [p,q]=hits,length=p.distanceTo(q);if(length<.001)continue;
      const seam=new THREE.Mesh(new THREE.BoxGeometry(tier==='estate'?.018:.022,length,tier==='estate'?.035:.014),roofingMaterial(color,tier));
      seam.position.copy(p).add(q).multiplyScalar(.5).addScaledVector(normal,.017);
      const along=q.clone().sub(p).normalize();
      const across=new THREE.Vector3().crossVectors(along,normal).normalize();
      seam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,along,normal));seam.castShadow=true;parent.add(seam);
      if(tier==='lodge'&&length>.18){
        const nail=new THREE.Mesh(new THREE.SphereGeometry(.015,4,3),material('#655e50'));
        nail.position.copy(p).lerp(q,.2).addScaledVector(normal,.03);parent.add(nail);
      }
    }
  }
}
function timberBeam(parent,a,b,width,color){
  const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
  if(delta.length()<.001)return;
  const beam=new THREE.Mesh(new THREE.BoxGeometry(width,delta.length(),width),material(color));
  beam.position.copy(start).add(end).multiplyScalar(.5);beam.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());beam.castShadow=true;beam.receiveShadow=true;parent.add(beam);
}
function roof(parent,x,y,z,color){
  const form=roofForms.get(key(x,y,z));if(!form)return;
  const top=y+1;
  const tier=architecture.get(key(x,y,z))?.tier||'cottage';
  const estate=tier==='estate',framed=tier!=='cottage';
  const frameColor=new THREE.Color(timber[blocks[key(x,y,z)].wood]).multiplyScalar(.72).getStyle();
  const rise=estate?1.35:1;
  if(form.kind==='terrace'){
    const deck=timberDeck(parent,x,top,z,blocks[key(x,y,z)].wood,true);
    deck.userData={position:[x,y,z],normal:[0,1,0]};targets.push(deck);
    return;
  }
  const vertices=[],gableVertices=[];
  function triangle(a,b,c){
    const normal=new THREE.Vector3().crossVectors(new THREE.Vector3().subVectors(new THREE.Vector3(...b),new THREE.Vector3(...a)),new THREE.Vector3().subVectors(new THREE.Vector3(...c),new THREE.Vector3(...a)));
    if(normal.y<0)[b,c]=[c,b];vertices.push(...a,...b,...c);
  }
  if(form.kind==='hip'){
    const overhang=estate?.64:.53;
    const corners=[[x-overhang,top,z-overhang],[x+overhang,top,z-overhang],[x+overhang,top,z+overhang],[x-overhang,top,z+overhang]];
    for(let i=0;i<4;i++)triangle(corners[i],corners[(i+1)%4],[x,top+.48*rise,z]);
  }else if(form.kind==='joined'){
    const step=.25;
    const point=(a,b)=>[a,top+joinedRoofHeight(form,a,b)*rise,b];
    for(let i=0;i<4;i++)for(let j=0;j<4;j++){
      const a=x-.5+i*step,b=z-.5+j*step;
      triangle(point(a,b),point(a+step,b),point(a+step,b+step));
      triangle(point(a,b),point(a+step,b+step),point(a,b+step));
    }
    for(const end of form.gables||[]){
      if(end.tile!==key(x,y,z))continue;
      const [ax,az,bx,bz]=end.edge;
      const at=t=>[ax+(bx-ax)*t,top+joinedRoofHeight(form,ax+(bx-ax)*t,az+(bz-az)*t)*rise,az+(bz-az)*t];
      for(let i=0;i<4;i++){
        const a=at(i/4),b=at((i+1)/4),c=[a[0],top,a[2]],d=[b[0],top,b[2]];
        gableVertices.push(...c,...a,...b,...c,...b,...d);
        timberBeam(parent,[a[0]+end.dx*.035,a[1],a[2]+end.dz*.035],[b[0]+end.dx*.035,b[1],b[2]+end.dz*.035],framed?.09:.06,frameColor);
      }
      const mid=at(.5),offset=p=>[p[0]+end.dx*.035,p[1],p[2]+end.dz*.035];
      timberBeam(parent,offset([ax,top,az]),offset([bx,top,bz]),.09,frameColor);
      timberBeam(parent,offset([mid[0],top,mid[2]]),offset(mid),.075,frameColor);
      for(const t of [.2,.8]){const base=at(t),upper=at((t+.5)/2);timberBeam(parent,offset([base[0],top,base[2]]),offset(upper),.06,frameColor);}
    }
  }else{
    const cross=form.axis==='x'?z:x,along=form.axis==='x'?x:z;
    const outerLow=framed&&cross-.5===form.lo?.14:0,outerHigh=framed&&cross+.5===form.hi?.14:0;
    const cuts=[cross-.5-outerLow,...(form.ridge>cross-.5&&form.ridge<cross+.5?[form.ridge]:[]),cross+.5+outerHigh];
    const height=c=>top+Math.max(0,1-Math.abs(c-form.ridge)/((form.hi-form.lo)/2))*form.height*rise;
    const point=(a,c,h=height(c))=>form.axis==='x'?[a,h,c]:[c,h,a];
    for(let i=0;i<cuts.length-1;i++){
      const startOver=framed&&!blocks[key(x-(form.axis==='x'?1:0),y,z-(form.axis==='z'?1:0))]?.14:0;
      const endOver=framed&&!blocks[key(x+(form.axis==='x'?1:0),y,z+(form.axis==='z'?1:0))]?.14:0;
      const c=cuts[i],d=cuts[i+1],a=point(along-.5-startOver,c),b=point(along+.5+endOver,c),e=point(along+.5+endOver,d),f=point(along-.5-startOver,d);
      triangle(a,b,e);triangle(a,e,f);
      for(const side of [-1,1]){
        const nx=x+(form.axis==='x'?side:0),nz=z+(form.axis==='z'?side:0);
        if(roofForms.get(key(nx,y,nz))===form)continue;
        const edge=along+side*.5;
        {
          const wood=frameColor,front=edge+side*.045;
          timberBeam(parent,point(front,c),point(front,d),estate?.105:framed?.085:.06,wood);
          timberBeam(parent,point(front,Math.max(c,cross-.5),top+.025),point(front,Math.min(d,cross+.5),top+.025),estate?.11:.08,wood);
          if(framed)for(let t=Math.max(c,cross-.5)+.06;t<Math.min(d,cross+.5);t+=.13)timberBeam(parent,point(front,t,top+.04),point(front,t,height(t)-.025),.025,wood);
          if(form.ridge>=c&&form.ridge<=d)timberBeam(parent,point(front,form.ridge,top),point(front,form.ridge),estate?.095:.07,wood);
          const mid=(Math.max(c,cross-.5)+Math.min(d,cross+.5))/2;
          timberBeam(parent,point(front,mid,top+.04),point(front,(mid+form.ridge)/2),framed?.065:.045,wood);
        }
        gableVertices.push(...point(edge,c,top),...point(edge,c),...point(edge,d),...point(edge,c,top),...point(edge,d),...point(edge,d,top));
      }
    }
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  if(gableVertices.length){const infill=new THREE.BufferGeometry();infill.setAttribute('position',new THREE.Float32BufferAttribute(gableVertices,3));infill.computeVertexNormals();const wood=material(timber[blocks[key(x,y,z)].wood]);wood.side=THREE.DoubleSide;const gable=new THREE.Mesh(infill,wood);gable.name='timber-gable';gable.castShadow=true;gable.receiveShadow=true;parent.add(gable);}
  const roofMaterial=roofingMaterial(color,tier);
  roofDetails(parent,vertices,tier,color);
  const m=new THREE.Mesh(geometry,roofMaterial);m.castShadow=true;m.receiveShadow=true;m.userData={position:[x,y,z],normal:[0,1,0]};parent.add(m);targets.push(m);
  if(form.kind==='gable'){
    const cross=form.axis==='x'?z:x;
    if(form.ridge>=cross-.5&&form.ridge<cross+.5){
      const cap=box(parent,form.axis==='x'?1.02:.07,.07,form.axis==='z'?1.02:.07,form.axis==='x'?x:form.ridge,top+form.height*rise,form.axis==='z'?z:form.ridge,color);
      cap.material=roofingMaterial(color,tier);
    }
  }
  if(estate&&!lookouts.has(key(x,y,z))&&form.anchor===key(x,y,z)){
    // A capped stone chimney gives larger roof silhouettes a distinct finish.
    box(parent,.16,.6,.18,x+.24,top+.42,z+.16,'#afa78f');
    box(parent,.22,.07,.24,x+.24,top+.75,z+.16,'#d9d0b5');
  }
  for(const [dx,,dz]of directions)if(!blocks[key(x+dx,y,z+dz)]){
    const deep=framed&&form.kind!=='joined';
    box(parent,dx?(deep?.22:.055):1,.065,dz?(deep?.22:.055):1,x+dx*(deep?.55:.5),top-.025,z+dz*(deep?.55:.5),timber[blocks[key(x,y,z)].wood]);
    if(deep)for(const offset of [-.32,.32])timberBeam(parent,[x+dx*.49+dz*offset,top-.23,z+dz*.49+dx*offset],[x+dx*.61+dz*offset,top-.04,z+dz*.61+dx*offset],.065,frameColor);
  }
}
function railing(parent,x,y,z,dx,dz,color){
  const g=new THREE.Group();g.position.set(x+dx*.46,y+.12,z+dz*.46);g.rotation.y=dx?Math.PI/2:0;parent.add(g);
  box(g,.97,.055,.055,0,.39,0,color);
  for(let i=-2;i<=2;i++)box(g,.045,.39,.045,i*.21,.2,0,color);
}
let deckCovers=new Map(),porchFinishes=new Map();
function coveredDeck(parent,x,y,z,b){
  const form=deckCovers.get(key(x,y,z));if(!form)return;
  const wood=timber[b.wood],axis=form.maxX-form.minX>=form.maxZ-form.minZ?'x':'z';
  const lo=axis==='x'?form.minZ:form.minX,hi=axis==='x'?form.maxZ:form.maxX,ridge=(lo+hi)/2;
  function height(a,c){
    if(form.cover==='pergola')return y+.98;
    if(form.wall){const [dx,dz]=form.wall;const t=dx?(a-form.minX)/(form.maxX-form.minX):(c-form.minZ)/(form.maxZ-form.minZ);return y+.92+.25*((dx||dz)>0?t:1-t);}
    const cross=axis==='x'?c:a;return y+.94+.32*(1-Math.abs(cross-ridge)/((hi-lo)/2));
  }
  const joined=(dx,dz)=>deckCovers.get(key(x+dx,y,z+dz))===form;
  for(const [dx,,dz]of directions){
    if(joined(dx,dz)||blocks[key(x+dx,y,z+dz)]?.type==='house')continue;
    const a=[x+dx*.49-dz*.49,0,z+dz*.49+dx*.49],c=[x+dx*.49+dz*.49,0,z+dz*.49-dx*.49];
    a[1]=height(a[0],a[2]);c[1]=height(c[0],c[2]);timberBeam(parent,a,c,.065,wood);
    // Perimeter posts only; adjoining covered rooms stay open inside.
    for(const end of [a,c]){timberBeam(parent,[end[0],y+.145,end[2]],end,.065,wood);const toward=[(end[0]+x)/2,height((end[0]+x)/2,(end[2]+z)/2)-.065,(end[2]+z)/2];timberBeam(parent,[end[0],end[1]-.22,end[2]],toward,.045,wood);}
  }
  if(form.cover==='pergola'){
    for(let i=-2;i<=2;i++)box(parent,.045,.07,1,x+i*.2,y+.99,z,wood);
    return;
  }
  const cross=axis==='x'?z:x,along=axis==='x'?x:z;
  const cuts=[cross-.5,...(!form.wall&&ridge>cross-.5&&ridge<cross+.5?[ridge]:[]),cross+.5],vertices=[];
  const point=(a,c)=>axis==='x'?[a,height(a,c),c]:[c,height(c,a),a];
  for(let i=0;i<cuts.length-1;i++){
    const a=point(along-.5,cuts[i]),c=point(along+.5,cuts[i]),d=point(along+.5,cuts[i+1]),e=point(along-.5,cuts[i+1]);vertices.push(...a,...c,...d,...a,...d,...e);
  }
  // Use the attached building's current color and progression for the whole canopy.
  const finish=porchFinishes.get(key(x,y,z)),tier=finish.tier,color=roofs[finish.roof];
  // Roof details require upward-facing triangles.
  for(let i=0;i<vertices.length;i+=9){
    const a=new THREE.Vector3(...vertices.slice(i,i+3)),c=new THREE.Vector3(...vertices.slice(i+3,i+6)),d=new THREE.Vector3(...vertices.slice(i+6,i+9));
    if(c.sub(a).cross(d.sub(a)).y<0){const swap=vertices.slice(i+3,i+6);vertices.splice(i+3,3,...vertices.slice(i+6,i+9));vertices.splice(i+6,3,...swap);}
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();const mat=roofingMaterial(color,tier);
  roofDetails(parent,vertices,tier,color);
  const canopy=new THREE.Mesh(geometry,mat);canopy.castShadow=true;canopy.receiveShadow=true;parent.add(canopy);
  canopy.userData={position:[x,y,z],normal:[0,1,0]};targets.push(canopy);
  // Rafters follow the roof slope and stay visible from below.
  for(const side of [-.42,.42])for(let i=0;i<cuts.length-1;i++){const a=point(along+side,cuts[i]),c=point(along+side,cuts[i+1]);a[1]-=.025;c[1]-=.025;timberBeam(parent,a,c,.045,wood);}
}
function timberDeck(parent,x,y,z,wood,terrace=false){
  const color=timber[wood]||timber.oak,base=terrace?.08:.12;
  const deck=box(parent,1,base,1,x,y+base/2,z,color);
  for(let i=-2;i<=2;i++)box(parent,.19,.025,1,x+i*.2,y+base+.0125,z,color);
  const joined=(dx,dz)=>['house','balcony'].includes(blocks[key(x+dx,y,z+dz)]?.type)||(terrace&&roofForms.get(key(x+dx,y-1,z+dz))?.kind==='terrace');
  for(const [dx,,dz]of directions){
    if(joined(dx,dz))continue;
    box(parent,dx?.07:1,.12,dz?.07:1,x+dx*.47,y+.025,z+dz*.47,color);
    const opening=y===0&&(dz===1||blocks[key(x+dx,0,z+dz)]?.type==='path');
    if(!opening){
      const edge=new THREE.Group();edge.position.set(x+dx*.46,y+base,z+dz*.46);edge.rotation.y=dx?Math.PI/2:0;parent.add(edge);
      for(const side of [-1,1]){box(edge,.065,.43,.065,side*.45,.215,0,color);box(edge,.085,.025,.085,side*.45,.44,0,color);}
      box(edge,.98,.055,.075,0,.4,0,color);
      for(let i=-2;i<=2;i++)box(edge,.018,.32,.018,i*.14,.2,0,'#4f5850');
    }
    if(y===0&&dz===1&&!blocks[key(x,0,z+1)]&&!water[waterKey(x,z+1)]&&z<LIMIT)box(parent,.66,.065,.17,x,.0325,z+.55,color);
  }
  if(!terrace&&y>0&&!blocks[key(x,y-1,z)]){
    for(const [dx,,dz]of directions)if(blocks[key(x+dx,y,z+dz)]?.type==='house'){
      for(const offset of [-.32,.32]){
        const start=[x+dx*.48+dz*offset,y-.45,z+dz*.48+dx*offset],end=[x-dx*.25+dz*offset,y+.015,z-dz*.25+dx*offset];
        timberBeam(parent,start,end,.065,color);
      }
    }
  }
  if(!terrace&&blocks[key(x,y+1,z)]?.type==='house')for(const [dx,dz]of [[-.43,.43],[.43,.43]]){
    box(parent,.065,1-base,.065,x+dx,y+base+(1-base)/2,z+dz,color);
    timberBeam(parent,[x+dx,y+.7,z+dz],[x+dx*.35,y+.98,z+dz],.045,color);
  }
  return deck;
}
function arch(parent,x,y,z,axis,color){
  const shape=new THREE.Shape();shape.moveTo(-.5,1);shape.lineTo(.5,1);shape.lineTo(.5,.05);
  for(let i=0;i<=20;i++){const a=i/20*Math.PI;shape.lineTo(Math.cos(a)*.5,.05+Math.sin(a)*.75);}
  shape.lineTo(-.5,1);
  const geo=new THREE.ExtrudeGeometry(shape,{depth:.9,bevelEnabled:false});geo.translate(0,0,-.45);if(axis==='z')geo.rotateY(Math.PI/2);
  const m=new THREE.Mesh(geo,material(color));m.position.set(x,y-1,z);m.castShadow=true;parent.add(m);
}
const lookoutGlass=new THREE.MeshStandardMaterial({color:'#c5e5df',transparent:true,opacity:.14,roughness:.18,metalness:.12,depthWrite:false,side:THREE.DoubleSide});
function lookoutRoom(parent,x,y,z,b){
  const g=new THREE.Group();g.name='lookout-room';g.position.set(x,y,z);parent.add(g);
  box(g,1,.09,1,0,.045,0,'#c3a078');
  for(let i=-2;i<=2;i++)box(g,.012,.008,.98,i*.19,.094,0,'#957750');
  box(g,1.08,.09,1.08,0,.955,0,timber[b.wood]);
  for(const [dx,,dz]of directions){
    if(lookouts.has(key(x+dx,y,z+dz)))continue;
    const face=new THREE.Group();face.position.set(dx*.49,0,dz*.49);face.rotation.y=dx?Math.PI/2:0;g.add(face);
    box(face,1,.12,.055,0,.15,0,timber[b.wood]);
    for(const xx of [-.47,.47])box(face,.045,.76,.065,xx,.55,0,'#765b40');
    const pane=new THREE.Mesh(new THREE.PlaneGeometry(.88,.69),lookoutGlass);pane.position.y=.555;face.add(pane);
  }
  function rod(a,b,r,color){
    const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b),delta=end.clone().sub(start);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r,r,delta.length(),8),material(color));mesh.position.copy(start).add(end).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize());mesh.castShadow=true;g.add(mesh);return mesh;
  }
  // Brass telescope on a timber tripod, aimed out of a panoramic window.
  for(const foot of [[-.34,.1,.33],[.02,.1,.35],[-.15,.1,-.01]])rod(foot,[-.16,.49,.19],.014,'#826141');
  rod([-.16,.48,.05],[-.16,.62,.4],.052,'#c49b59');
  rod([-.16,.61,.37],[-.16,.63,.43],.061,'#465859');
  rod([-.16,.47,.02],[-.16,.48,.06],.024,'#4f5148');
  // Cast-iron stove, glowing door, hearth, and a flue through the roof.
  box(g,.3,.025,.3,.27,.11,-.25,'#898575');
  box(g,.2,.27,.2,.27,.265,-.25,'#414644');
  box(g,.125,.12,.015,.27,.27,-.142,'#d8964e');
  box(g,.14,.02,.02,.27,.2,-.13,'#292f2d');
  rod([.27,.39,-.25],[.27,1.65,-.25],.032,'#4d5553');
  box(g,.13,.035,.13,.27,1.66,-.25,'#434b48');
  for(const xx of [.2,.34])box(g,.035,.07,.035,xx,.14,-.25,'#414644');
  // A low map table leaves the sightline to the telescope clear.
  box(g,.3,.04,.2,-.25,.31,-.28,'#9e774d');
  for(const xx of [-.36,-.14])box(g,.025,.19,.13,xx,.2,-.28,'#795d40');
  box(g,.22,.006,.14,-.25,.335,-.28,'#e4d7b2');
}
const roleLabels={fishing:'FISHING',supply:'OUTFITTER',cafe:'BAKERY',inn:'LODGE',workshop:'WOODWORK',boathouse:'BOATHOUSE'};
const signMaterials=new Map();
const roleColors={fishing:'#397c8a',supply:'#b27a3c',cafe:'#b96452',inn:'#716095',workshop:'#826341',boathouse:'#436999'};
function roleDetails(parent,x,z,role,base,dx=0,dz=1){
  const g=new THREE.Group();g.position.set(x,base,z);g.rotation.y=dx?dx*Math.PI/2:dz===-1?Math.PI:0;parent.add(g);
  if(!signMaterials.has(role)){
    const c=document.createElement('canvas');c.width=256;c.height=64;const ctx=c.getContext('2d');ctx.fillStyle=roleColors[role];ctx.fillRect(0,0,256,64);ctx.fillStyle='#fff0cf';ctx.font='bold 30px sans-serif';ctx.textAlign='center';ctx.fillText(roleLabels[role],128,42);
    const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;signMaterials.set(role,new THREE.MeshBasicMaterial({map:texture}));
  }
  const sign=new THREE.Mesh(new THREE.PlaneGeometry(.98,.25),signMaterials.get(role));sign.position.set(0,.84,.61);g.add(sign);
  box(g,1.04,.28,.075,0,.84,.555,roleColors[role]);
  // Color-coded corner banners and projecting signs stay legible while orbiting.
  box(g,.16,.5,.06,-.4,.42,.56,roleColors[role]);
  box(g,.045,.48,.045,.46,.77,.66,'#69583e');
  box(g,.045,.045,.3,.46,.99,.67,'#69583e');
  const hanging=new THREE.Mesh(new THREE.PlaneGeometry(.28,.23),signMaterials.get(role));
  hanging.material.side=THREE.DoubleSide;hanging.position.set(.46,.83,.72);hanging.rotation.y=Math.PI/2;g.add(hanging);
  if(role!=='cafe'){
    const canopy=box(g,.78,.055,.26,0,.66,.64,roleColors[role]);canopy.rotation.x=.14;
  }
  if(role==='cafe'){
    const awning=box(g,.88,.05,.25,0,.7,.62,'#b97859');awning.rotation.x=.15;
    for(let i=-2;i<=2;i++)box(g,.08,.055,.25,i*.17,.705,.62,'#f0dfb8');
  }else if(role==='fishing'){
    for(const x of [-.37,-.27]){const rod=box(g,.025,.7,.025,x,.38,.55,'#6b563c');rod.rotation.z=-.15;}
    box(g,.17,.18,.15,.34,.13,.56,'#82909a');
  }else if(role==='supply'){
    for(const x of [-.34,.34]){box(g,.17,.25,.1,x,.34,.56,'#8c9e70');box(g,.12,.04,.13,x,.48,.57,'#ccae73');}
  }else if(role==='workshop'){
    box(g,.27,.06,.17,.31,.24,.56,'#8f6545');for(const x of [.2,.4])box(g,.03,.23,.12,x,.12,.56,'#735940');
  }else if(role==='inn'){
    for(const x of [-.36,.36]){box(g,.09,.15,.1,x,.56,.56,'#e4b965');box(g,.13,.025,.13,x,.65,.56,'#4c5945');}
  }else if(role==='boathouse'){
    for(const x of [-.36,.36]){box(g,.025,.63,.03,x,.37,.56,'#9c784d');box(g,.1,.19,.035,x,.16,.56,'#bb9762');}
  }
}
function camp(parent,x,z,stage){
  const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=campFacing(blocks,x,z);parent.add(g);
  const floor=stage===3?.18:.045,peak=stage===3?.95:.72;
  box(g,.9,floor,.9,0,floor/2,0,stage===3?'#af9064':'#8d8063');
  const cloth=material(stage===1?'#73845a':stage===2?'#bf9960':'#e1d3b2');cloth.side=THREE.DoubleSide;
  const points=stage===1?[-.44,floor,-.43,.44,peak,-.43,.44,peak,.43,-.44,floor,-.43,.44,peak,.43,-.44,floor,.43]:[-.44,floor,-.43,0,peak,-.43,0,peak,.43,-.44,floor,-.43,0,peak,.43,-.44,floor,.43,0,peak,-.43,.44,floor,-.43,.44,floor,.43,0,peak,-.43,.44,floor,.43,0,peak,.43];
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(points,3));geo.computeVertexNormals();const cover=new THREE.Mesh(geo,cloth);cover.castShadow=true;cover.receiveShadow=true;g.add(cover);
  for(const zz of [-.4,.4])box(g,.035,peak,.035,stage===1?.42:0,peak/2,zz,'#725a3e');
  box(g,.23,.05,.5,-.13,floor+.03,0,'#a46e57');
  if(stage===3){
    for(const xx of [-.36,.36])box(g,.045,.65,.045,xx,.4,.37,'#8b6e49');
    box(g,.1,.14,.1,.35,.57,.37,'#ebc776');box(g,.28,.08,.12,0,.06,.48,'#bba07a');
    box(g,.28,.08,.58,-.12,.28,0,'#eee3c7');
  }
}

function joinedCamp(parent,x,z,group){
  const coords=group.tiles.map(k=>k.split(',').map(Number));
  const xs=coords.map(p=>p[0]),zs=coords.map(p=>p[2]);
  const alongX=Math.max(...xs)-Math.min(...xs)>=Math.max(...zs)-Math.min(...zs);
  const cross=alongX?zs:xs,lo=Math.min(...cross)-.5,hi=Math.max(...cross)+.5,ridge=(lo+hi)/2;
  const stage=Math.max(group.stage,...group.tiles.map(k=>blocks[k].stage||1));
  const floor=stage===3?.18:.055,eave=floor+.35,peak=eave+.6;
  box(parent,1,floor,1,x,floor/2,z,stage===3?'#af9064':'#8d8063');
  const c=alongX?z:x,a=alongX?x:z,cuts=[c-.5,...(ridge>c-.5&&ridge<c+.5?[ridge]:[]),c+.5];
  const point=(along,t)=>alongX?[along,eave+(1-Math.abs(t-ridge)/((hi-lo)/2))*(peak-eave),t]:[t,eave+(1-Math.abs(t-ridge)/((hi-lo)/2))*(peak-eave),along];
  const vertices=[];
  for(let i=0;i<cuts.length-1;i++){
    const p=point(a-.5,cuts[i]),q=point(a+.5,cuts[i]),r=point(a+.5,cuts[i+1]),t=point(a-.5,cuts[i+1]);vertices.push(...p,...q,...r,...p,...r,...t);
  }
  const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geometry.computeVertexNormals();
  const cloth=material(stage===3?'#e1d3b2':'#bf9960');cloth.side=THREE.DoubleSide;
  const canopy=new THREE.Mesh(geometry,cloth);canopy.castShadow=true;canopy.receiveShadow=true;parent.add(canopy);
  // Only perimeter edges get poles and rolled canvas. Interior rooms stay open.
  for(const [dx,,dz]of directions){
    if(group.tiles.includes(key(x+dx,0,z+dz)))continue;
    const cx=x+dx*.48,cz=z+dz*.48;
    const height=point(alongX?cx:cz,alongX?cz:cx)[1];
    box(parent,.035,height,.035,cx,height/2,cz,'#806442');
  }
  box(parent,.24,.07,.53,x-.2,floor+.04,z,'#eee3c7');
}

function campGathering(parent,x,z,size,manual=false){
  const g=new THREE.Group();g.position.set(x,0,z);parent.add(g);
  const fancy=size>=4;
  const hearth=new THREE.Mesh(new THREE.CylinderGeometry(fancy?.24:.18,fancy?.25:.2,.06,12),material('#645c50'));
  hearth.position.y=.065;hearth.receiveShadow=true;g.add(hearth);
  for(let i=0;i<(fancy?12:7);i++){
    const a=i/(fancy?12:7)*Math.PI*2,r=fancy?.23:.18;
    const stone=new THREE.Mesh(new THREE.DodecahedronGeometry(fancy?.055:.045,0),material(i%2?'#aaa58f':'#898877'));
    stone.position.set(Math.cos(a)*r,.105,Math.sin(a)*r);g.add(stone);
  }
  for(const angle of [-.65,.65]){const log=box(g,.29,.05,.06,0,.105,0,'#72503a');log.rotation.y=angle;}
  // Low-poly flames are static so reduced-motion users get the same scene.
  for(let i=0;i<3;i++){
    const flame=new THREE.Mesh(new THREE.ConeGeometry(.055,.19+i*.035,5),material(i===1?'#ffd47a':'#e99444'));
    flame.position.set((i-1)*.045,.19,0);g.add(flame);
  }
  if(fancy){
    for(const side of [-1,1]){
      box(g,.2,.045,.23,side*.36,.17,0,'#b58d5d');
      box(g,.045,.23,.23,side*.45,.29,0,'#9c764f');
      for(const z of [-.08,.08])box(g,.035,.16,.035,side*.36,.08,z,'#745b40');
    }
    box(g,.3,.06,.15,0,.18,-.39,'#ba976b');
    for(const side of [-1,1])box(g,.035,.16,.1,side*.1,.08,-.39,'#745b40');
    box(g,.035,.65,.035,.4,.325,.4,'#756445');
    box(g,.09,.13,.09,.4,.62,.4,'#e8c77c');
  }else if(!manual)box(g,.38,.1,.13,0,.085,-.36,'#98744e');
}

let campFlames=[];
function campProp(parent,x,z,kind){
 const g=new THREE.Group();g.name=`camp-${kind}`;g.position.set(x,0,z);parent.add(g);
 const nearby=Object.entries(blocks).filter(([k,b])=>['camp','campProp'].includes(b.type)&&Math.abs(Number(k.split(',')[0])-x)+Math.abs(Number(k.split(',')[2])-z)<=3).length;
 if(kind==='fire'){
  campGathering(g,0,0,0,true);
  // Fire placement is independent of shelter growth; no automatic seats.
  const hearth=g.children[0];
  hearth.traverse(o=>{if(o.geometry?.type==='ConeGeometry')campFlames.push(o);});
  if(nearby>=3)for(let i=0;i<3;i++)box(g,.24,.045,.055,.31,.04+i*.045,.3,'#72503a');
 }else if(kind==='seating'){
  g.rotation.y=campFacing(blocks,x,z,true);
  box(g,.65,.08,.25,0,.22,0,'#b7986b');box(g,.65,.24,.05,0,.38,-.12,'#a78659');
  for(const xx of [-.23,.23])box(g,.07,.2,.2,xx,.1,0,'#715d43');
  if(nearby>=3)box(g,.24,.025,.22,-.14,.275,0,'#80916b');
 }else if(kind==='table'){
  g.rotation.y=campFacing(blocks,x,z);
  for(const zz of [-.15,0,.15])box(g,.72,.055,.14,0,.43,zz,'#b7986b');
  for(const xx of [-.24,.24])box(g,.07,.4,.3,xx,.2,0,'#715d43');
  for(const zz of [-.34,.34]){box(g,.72,.06,.14,0,.23,zz,'#ad8c60');for(const xx of [-.24,.24])box(g,.055,.2,.1,xx,.1,zz,'#715d43');}
  if(nearby>=3)box(g,.065,.07,.065,.2,.49,0,'#e3d3b5');
 }else{
  g.rotation.y=campFacing(blocks,x,z)-Math.PI/2;
  box(g,.045,.8,.045,0,.4,0,'#715d43');box(g,.2,.04,.04,.08,.8,0,'#715d43');
  const glow=new THREE.Mesh(new THREE.BoxGeometry(.12,.18,.12),new THREE.MeshStandardMaterial({color:'#ffcf78',emissive:'#ffb84d',emissiveIntensity:.7}));glow.position.set(.16,.65,0);g.add(glow);
  box(g,.16,.035,.16,.16,.76,0,'#5e614e');box(g,.16,.035,.16,.16,.55,0,'#5e614e');
 }
}

let gravelMaterial;
function crushedStone(){
  if(gravelMaterial)return gravelMaterial;
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=128;
  const ctx=canvas.getContext('2d');ctx.fillStyle='#b9b5a4';ctx.fillRect(0,0,128,128);
  for(let i=0;i<950;i++){
    const x=(i*73.13)%128,y=(i*i*19.73)%128;
    ctx.fillStyle=['#a29e91','#ccc7b7','#ded8c6','#8f9087'][i%4];
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+2+i%3,y+1);ctx.lineTo(x+1,y+3);ctx.closePath();ctx.fill();
  }
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  gravelMaterial=new THREE.MeshStandardMaterial({map:texture,bumpMap:texture,bumpScale:.012,roughness:1});return gravelMaterial;
}
function roundedPathGeometry(x,z){
  const shape=new THREE.Shape();pathOutline(blocks,x,z).forEach(([a,b],i)=>i?shape.lineTo(a,-b):shape.moveTo(a,-b));shape.closePath();
  const geometry=new THREE.ExtrudeGeometry(shape,{depth:.06,bevelEnabled:false});geometry.rotateX(-Math.PI/2);return geometry;
}
const stoneReliefMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
function pathRelief(parent,x,z,cobble){
  const vertices=[],normals=[],colors=[];
  const count=cobble?36:45;
  for(let i=0;i<count;i++){
    const px=cobble?(i%6-2.5)/6:(rand(i+x*13,z+7)-.5)*.8;
    const pz=cobble?(Math.floor(i/6)-2.5)/6:(rand(z+i*17,x+3)-.5)*.8;
    const h=cobble?.016+rand(x+i,z)*.008:.008;
    const edgeCorner=cobble&&Math.abs(px)>.4&&Math.abs(pz)>.4&&!['path','house'].includes(blocks[key(x+Math.sign(px),0,z)]?.type)&&!['path','house'].includes(blocks[key(x,0,z+Math.sign(pz))]?.type);
    const geo=(cobble?new THREE.BoxGeometry(edgeCorner?.09:.15,h,edgeCorner?.09:.15):new THREE.IcosahedronGeometry(.012+rand(i,z)*.008,0)).toNonIndexed();
    geo.translate(x+px,.1+h/2,z+pz);
    const color=new THREE.Color(cobble?['#c8b28c','#d5c09c','#bfa780','#dac8aa'][i%4]:['#a8a596','#c5c0ad','#989b92'][i%3]);
    vertices.push(...geo.attributes.position.array);normals.push(...geo.attributes.normal.array);
    for(let n=0;n<geo.attributes.position.count;n++)colors.push(color.r,color.g,color.b);geo.dispose();
  }
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const mesh=new THREE.Mesh(geo,stoneReliefMaterial);mesh.receiveShadow=true;mesh.castShadow=true;parent.add(mesh);
}
function pathTile(parent,x,z){
  const wet=!!water[waterKey(x,z)],top=.1,cobble=blocks[key(x,0,z)]?.surface==='cobble';
  const color=wet?'#b49a71':'#a89577',surface=wet?material(color):cobble?material(color):crushedStone();
  const disk=new THREE.Mesh(roundedPathGeometry(x,z),surface);
  disk.position.set(x,.04,z);disk.receiveShadow=true;parent.add(disk);
  disk.userData={position:[x,0,z],normal:[0,1,0]};targets.push(disk);
  for(const [dx,dz]of pathLinks(blocks,x,z)){
    if(!dx||!dz)continue; // Cardinal tiles meet directly; no overlapping slabs.
    const link=new THREE.Mesh(new THREE.BoxGeometry(.72,.06,Math.SQRT2/2+.004),surface);
    link.position.set(x+dx*.25,.07,z+dz*.25);link.rotation.y=Math.atan2(dx,dz);link.receiveShadow=true;parent.add(link);
    link.userData={position:[x,0,z],normal:[0,1,0]};targets.push(link);
  }
  if(!wet)pathRelief(parent,x,z,cobble);
  if(wet){
    // Rounded wooden landings grow into continuous boardwalks and dock heads.
    for(let i=-2;i<=2;i++){
      const offset=i*.16,width=2*Math.sqrt(.46*.46-offset*offset);
      box(parent,width,.012,.018,x,top+.006,z+offset,'#806c4f');
    }
    for(const [dx,,dz]of directions){
      if(dockOpen(blocks,x,z,dx,dz))continue;
      railing(parent,x,-.015,z,dx,dz,'#8a7454');
    }
    for(const dx of [-.3,.3])for(const dz of [-.3,.3]){
      if(pathLinks(blocks,x,z).some(([a,b])=>a===Math.sign(dx)&&b===Math.sign(dz)))continue;
      box(parent,.065,.34,.065,x+dx,.17,z+dz,'#887254');
      box(parent,.085,.035,.085,x+dx,.35,z+dz,'#d0b68b');
    }

  }
}

let terrainAction='raise';
function terrainMode(){return tool==='terrain'?terrainAction:null;}
let terrainSignature=null;
function rebuildTerrain(){
 const signature=JSON.stringify(terrain);if(signature===terrainSignature)return;terrainSignature=signature;
 clear(clearing);
 for(let x=-LIMIT-1;x<=LIMIT+1;x++)for(let z=-LIMIT-1;z<=LIMIT+1;z++){
  const subdivisions=Object.keys(terrain).length?8:1;
  const geo=new THREE.PlaneGeometry(1,1,subdivisions,subdivisions);geo.rotateX(-Math.PI/2);const pos=geo.attributes.position,colors=[];
  for(let i=0;i<pos.count;i++){
   const a=x+pos.getX(i),c=z+pos.getZ(i),h=terrainHeight(terrain,a,c);pos.setY(i,h-.015);
   const slope=Math.hypot(terrainHeight(terrain,a+.05,c)-terrainHeight(terrain,a-.05,c),terrainHeight(terrain,a,c+.05)-terrainHeight(terrain,a,c-.05))/.1;
   const color=new THREE.Color(slope>.85?'#a6a18a':(x+z)%2?'#b5c89b':'#b9cb9e');colors.push(color.r,color.g,color.b);
  }
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.computeVertexNormals();
  const mesh=new THREE.Mesh(geo,terrainMaterial);mesh.position.set(x,0,z);mesh.receiveShadow=true;mesh.userData.terrain=true;clearing.add(mesh);
 }
 batchStatic(clearing,4);
}
const terrainMaterial=new THREE.MeshStandardMaterial({vertexColors:true,roughness:1});
function drapePath(root){
 root.updateMatrixWorld(true);
 root.traverse(mesh=>{
  if(!mesh.isMesh)return;
  // Subdivide larger triangles so paths follow rounded terrain shoulders.
  const original=mesh.geometry,base=original.index?original.toNonIndexed():original;
  const names=Object.keys(base.attributes),out=Object.fromEntries(names.map(n=>[n,[]]));
  const vertex=i=>Object.fromEntries(names.map(n=>[n,Array.from({length:base.attributes[n].itemSize},(_,j)=>base.attributes[n].array[i*base.attributes[n].itemSize+j])]));
  const mid=(a,b)=>Object.fromEntries(names.map(n=>[n,a[n].map((v,j)=>(v+b[n][j])/2)]));
  function triangle(a,b,c,depth){
   const edge=(p,q)=>Math.hypot(...p.position.map((v,i)=>v-q.position[i]));
   if(depth<3&&Math.max(edge(a,b),edge(b,c),edge(c,a))>.22){const ab=mid(a,b),bc=mid(b,c),ca=mid(c,a);triangle(a,ab,ca,depth+1);triangle(ab,b,bc,depth+1);triangle(ca,bc,c,depth+1);triangle(ab,bc,ca,depth+1);return;}
   for(const v of [a,b,c])for(const n of names)out[n].push(...v[n]);
  }
  for(let i=0;i<base.attributes.position.count;i+=3)triangle(vertex(i),vertex(i+1),vertex(i+2),0);
  const geometry=new THREE.BufferGeometry();for(const n of names)geometry.setAttribute(n,new THREE.Float32BufferAttribute(out[n],base.attributes[n].itemSize));
  const pos=geometry.attributes.position,inverse=mesh.matrixWorld.clone().invert();
  for(let i=0;i<pos.count;i++){const p=new THREE.Vector3().fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld);p.y+=terrainHeight(terrain,p.x,p.z);p.applyMatrix4(inverse);pos.setXYZ(i,p.x,p.y,p.z);}
  geometry.computeVertexNormals();mesh.geometry=geometry;if(base!==original)base.dispose();original.dispose();
 });
}

// Sparse, structure-wide details: one entrance and at most one suitable dormer per lodge.
function lodgeDetails(lodge){
 const level=lodge.gameplay.businessLevel,entry=lodge.entry;if(!entry)return;
 const [x,y,z]=entry.k.split(',').map(Number),g=new THREE.Group();g.name='freeform-lodge-details';g.position.set(x,terrainHeight(terrain,x,z),z);g.rotation.y=entry.dx?entry.dx*Math.PI/2:entry.dz===-1?Math.PI:0;buildings.add(g);
 const frame='#665540',finish=roofs[blocks[entry.k].roof];
 box(g,.48,.10,.045,0,.86,.53,frame);for(const offset of [-.15,0,.15])box(g,.04,.04,.012,offset,.86,.56,'#e2c990');
 if(level>=1){
  const canopy=box(g,.82,.055,.20,0,.76,.58,finish);canopy.rotation.x=.12;canopy.name='lodge-entry-canopy';
  for(const side of [-1,1]){box(g,.045,.12,.05,side*.34,.67,.55,frame);box(g,.08,.12,.07,side*.35,.54,.54,'#e6c887');}
 }
 if(level>=3){
  box(g,.27,.05,.13,-.34,.25,.58,frame).name='lodge-entry-bench';
  for(const px of [-.44,-.24])box(g,.035,.22,.10,px,.11,.58,frame);
  box(g,.27,.14,.035,-.34,.35,.53,frame);
 }
 if(level<2)return;
 const forms=[...new Set(lodge.keys.map(k=>roofForms.get(k)).filter(f=>f?.kind==='gable'&&f.hi-f.lo>=2))];
 const form=forms.find(f=>{const tiles=lodge.keys.filter(k=>roofForms.get(k)===f);return tiles.length/(f.hi-f.lo)>=2;});if(!form)return;
 const tiles=lodge.keys.filter(k=>roofForms.get(k)===form),coords=tiles.map(k=>k.split(',').map(Number)),along=coords.map(c=>form.axis==='z'?c[2]:c[0]);
 const [ax,ay,az]=form.anchor.split(',').map(Number),rise=architecture.get(form.anchor).tier==='estate'?1.35:1,h=form.height*rise,half=(form.hi-form.lo)/2,mid=(Math.min(...along)+Math.max(...along))/2;
 const dormer=new THREE.Group();dormer.name='lodge-loft-dormer';dormer.position.set(form.axis==='z'?form.ridge:mid,ay+1+terrainHeight(terrain,ax,az),form.axis==='z'?mid:form.ridge);if(form.axis==='z')dormer.rotation.y=Math.PI/2;buildings.add(dormer);
 box(dormer,.65,h*.53,half*.36,0,h*.585,half*.45,frame);
 box(dormer,.49,h*.26,.025,0,h*.63,half*.64,'#c0d6ce');box(dormer,.035,h*.28,.035,0,h*.63,half*.66,frame);
 const cap=box(dormer,.76,.04,half*.45,0,h*.88,half*.45,finish);cap.rotation.x=.10;
}

function rebuild(){
  renderer.shadowMap.needsUpdate=true;
  clear(buildings);targets=[];campFlames=[];
  rebuildTerrain();
  waterAnalysis=waterView.rebuild(water,blocks);
  roofForms=roofPlan(blocks);
  architecture=architecturePlan(blocks);
  lookouts=lookoutPlan(blocks);
  const camps=campsitePlan(blocks);
  deckCovers=deckCoverPlan(blocks);
  porchFinishes=porchFinishPlan(blocks);
  const entrances=entrancePlan(blocks,water),lodges=freeformLodges(blocks,water),lodgeTiles=new Map(lodges.flatMap(b=>b.keys.map(k=>[k,b])));
  const buildingFronts=new Map();
  for(const [id,entry]of entrances)buildingFronts.set(architecture.get(id),entry);
  for(const [k,b]of Object.entries(blocks)){
    const [x,y,z]=k.split(',').map(Number),childStart=buildings.children.length;
    if(b.type==='tree'){tree(buildings,x,z,1,b.species||'pine');}
    if(b.type==='camp'){
      const group=camps.get(k);
      if(group.size===1)camp(buildings,x,z,b.stage||1);
      else{
        joinedCamp(buildings,x,z,group);

      }
    }
    if(b.type==='campProp')campProp(buildings,x,z,b.kind);
    if(b.type==='path')pathTile(buildings,x,z);
    if(b.type==='house'){
      const wetBase=y===0&&!!water[waterKey(x,z)],base=wetBase?.26:0;
      const lodgeLevel=lodgeTiles.get(k)?.gameplay.businessLevel||0;
      const tier=architecture.get(k).tier,estate=tier==='estate',lodge=tier==='lodge';
      const lookout=lookouts.has(k);
      if(lookout)lookoutRoom(buildings,x,y,z,b);
      const wall=estate?(y===0?'#b6ad94':timber[b.wood]):timber[b.wood];if(!lookout)box(buildings,1,1-base,1,x,y+base+(1-base)/2,z,wall);
      if(wetBase){
        for(const dx of [-.37,.37])for(const dz of [-.37,.37])box(buildings,.1,.28,.1,x+dx,.14,z+dz,'#817057');
        box(buildings,1.08,.08,1.08,x,.26,z,'#ac916a');
      }
      for(const [dx,,dz]of directions){
        if(lookout||blocks[key(x+dx,y,z+dz)]?.type==='house')continue;
        const contiguous=side=>blocks[key(x+dz*side,y,z-dx*side)]?.type==='house'&&blocks[key(x+dx+dz*side,y,z+dz-dx*side)]?.type!=='house';
        const entrance=buildingFronts.get(architecture.get(k));
        const isFront=entrance?.dx===dx&&entrance?.dz===dz;
        const entryPosition=entrance?.k.split(',').map(Number);
        const entryBay=isFront&&entryPosition&&(dx?entryPosition[2]===z:entryPosition[0]===x);
        // Count the continuous exposed wall to space side windows across a facade.
        const exposed=offset=>blocks[key(x+dz*offset,y,z-dx*offset)]?.type==='house'&&blocks[key(x+dx+dz*offset,y,z+dz-dx*offset)]?.type!=='house';
        let left=0,right=0;while(exposed(-left-1))left++;while(exposed(right+1))right++;
        const quietBay=estate&&!isFront&&left+right>=2&&left%2===1;
        const face=new THREE.Group();face.position.set(x+dx*.505,y+base,z+dz*.505);face.scale.y=1-base;face.rotation.y=dx?dx*Math.PI/2:dz===-1?Math.PI:0;buildings.add(face);
        if(lodge&&lodgeLevel<2){
          for(let h=.1;h<1;h+=.16){
            const log=new THREE.Mesh(new THREE.CylinderGeometry(.085,.085,1,7),material(timber[b.wood]));
            log.rotation.z=Math.PI/2;log.position.set(0,h,.008);log.castShadow=true;face.add(log);
          }
        }else if(estate||lodgeLevel>=2){
          if(y>0||lodgeLevel>=2)for(let i=-4;i<=4;i++)box(face,.012,.88,.012,i*.11,.5,.008,'#8d7554');
          // Light cornices belong at roof edges, rather than framing every room.
          if(!blocks[key(x,y+1,z)])box(face,1,.045,.065,0,.96,.018,'#eaddc2');
          if(y===0)box(face,1,.07,.055,0,.07,.015,'#a79a7e');
          else box(face,1,.025,.025,0,.025,.008,'#c8b99b');
          for(const side of [-1,1]){
            if(contiguous(side))continue;
            box(face,.04,.87,.04,side*.475,.51,.012,timber[b.wood]);
            if(y===0)for(let h=.23;h<.9;h+=.3)box(face,.095,.07,.05,side*.46,h,.02,'#d0c5aa');
          }
        }else for(let h=.17;h<1;h+=.19)box(face,1,.017,.016,0,h,0,'#987951');
        if(lodge||estate||lodgeLevel>=2){
          const beamColor=new THREE.Color(timber[b.wood]).multiplyScalar(.72).getStyle();
          box(face,1,.09,.11,0,.94,.045,beamColor).name='timber-header';
          for(const side of [-1,1]){
            if(contiguous(side)&&(side===1||left%2!==0))continue;
            box(face,.09,.92,.105,side*.45,.49,.045,beamColor).name='timber-post';
            timberBeam(face,[side*.45,.68,.05],[side*.22,.92,.05],.065,beamColor);
          }
        }
        const terraceDoor=y>0&&(blocks[key(x+dx,y,z+dz)]?.type==='balcony'||roofForms.get(key(x+dx,y-1,z+dz))?.kind==='terrace');
        if((y===0&&entrances.get(k)?.dx===dx&&entrances.get(k)?.dz===dz)||terraceDoor){
          box(face,estate?.34:.24,.61,.045,0,.305,.09,'#6c5942');
          box(face,.035,.035,.04,.08,.29,.12,'#e1c98c');
          if(estate){
            for(const side of [-1,1])box(face,.045,.66,.075,side*.22,.33,.07,'#eaddc2');
            box(face,.52,.055,.19,0,.68,.08,'#b5a286');
            if(y===0){
              const canopy=box(face,.6,.045,.26,0,.75,.11,roofs[b.roof]);canopy.rotation.x=.12;
              for(const side of [-1,1])box(face,.045,.1,.06,side*.24,.68,.12,timber[b.wood]);
            }
            box(face,.22,.12,.04,0,.54,.12,'#f2d292');
          }
        }else{
          const positions=quietBay?[]:estate&&entryBay&&y>0?[-.15,.15]:[0];
          for(const wx of positions){
            const w=estate?(positions.length===2?.17:isFront?.27:.21):.3,h=estate?(isFront?.34:.27):.36,depth=lodge?.105:.025;
            const trim=estate?.035:.07;
            box(face,w+trim,h+trim,estate?.035:.055,wx,.56,depth,'#735e45');
            box(face,w,h,.03,wx,.56,depth+.04,'#f2d292');
            box(face,estate?.014:.025,h,.025,wx,.56,depth+.06,'#957b50');
            if(!estate||isFront)box(face,w,estate?.014:.025,.025,wx,.56,depth+.06,'#957b50');
            if(estate)box(face,w+.06,.025,.075,wx,.56-h/2-.025,.045,'#d9caae');
          }
        }
        if(lodgeLevel>=1&&!quietBay&&!entryBay){
          box(face,.46,.085,.13,0,.30,.10,'#8b7051').name='lodge-flower-box';
          for(const offset of [-.14,0,.14]){box(face,.12,.08,.09,offset,.36,.10,'#729267');box(face,.045,.045,.04,offset,.41,.11,'#dbc38b');}
        }
        if(lodgeLevel>=3&&y===0){
          box(face,1,.22,.09,0,.11,.045,'#aaa897').name='lodge-stone-plinth';
          for(const px of [-.32,0,.32])box(face,.015,.17,.012,px,.11,.095,'#7f8176');
        }
        // Brackets under cantilevered rooms, leaving walkable space below.
        if(y>0&&!blocks[key(x,y-1,z)]){const brace=box(face,.07,.48,.07,dx?-.29:.29,-.13,-.12,'#8a7050');brace.rotation.x=-.65;}
      }
      const front=entrances.get(k);
      if(front&&!lodgeTiles.has(k)&&b.role&&b.role!=='home')roleDetails(buildings,x,z,b.role,base,front.dx,front.dz);
      // Shared entrances follow adjacent paths, with stairs only on clear ground.
      if(y===0&&front){
        const nx=x+front.dx,nz=z+front.dz;
        if(!blocks[key(nx,0,nz)]&&!water[waterKey(nx,nz)]&&Math.abs(nx)<=LIMIT&&Math.abs(nz)<=LIMIT){
          const steps=wetBase?3:1;
          for(let i=0;i<steps;i++){
            const h=(steps-i)*(wetBase?.085:.065),distance=.56+i*.11;
            box(buildings,front.dx?.12:.4,h,front.dz?.12:.4,x+front.dx*distance,h/2,z+front.dz*distance,'#afa68a');
          }
        }
      }
      if(!blocks[key(x,y+1,z)])roof(buildings,x,y,z,roofs[b.roof]);
      const axis=archAxis(blocks,x,y,z);if(axis)arch(buildings,x,y,z,axis,'#b5ad89');
    }
    if(b.type==='balcony'){
      const finish=porchFinishes.get(k);
      timberDeck(buildings,x,y,z,finish.wood);
      coveredDeck(buildings,x,y,z,{...b,...finish});
    }
    const proxy=new THREE.Mesh(new THREE.BoxGeometry(1,['house','camp','campProp'].includes(b.type)?1:b.type==='tree'?(treeHeights[b.species]||2.5):b.type==='path'&&water[waterKey(x,z)]?.45:.15,1),invisible);
    proxy.position.set(x,y+(['house','camp','campProp'].includes(b.type)?.5:b.type==='tree'?(treeHeights[b.species]||2.5)/2:b.type==='path'&&water[waterKey(x,z)]?.225:.075),z);proxy.userData={position:[x,y,z]};buildings.add(proxy);targets.push(proxy);
    const elevation=terrainHeight(terrain,x,z);
    for(const child of buildings.children.slice(childStart)){if(b.type==='path'&&!levelSite(terrain,x,z))drapePath(child);else child.position.y+=elevation;}
  }
  for(const lodge of lodges)lodgeDetails(lodge);
  const cabinTargets=cabinView.update(cabins,(x,z)=>terrainHeight(terrain,x,z));
  pickTargets=[...cabinTargets,...targets,...clearing.children,ground];
  buildings.updateMatrixWorld(true);clearing.updateMatrixWorld(true);
  sound.setWorld([...Object.entries(water).map(([k,kind])=>{const [x,z]=k.split(',').map(Number);return {x,y:0,z,kind};}),...Object.entries(blocks).filter(([,b])=>b.type==='campProp'&&b.kind==='fire').map(([k])=>{const [x,y,z]=k.split(',').map(Number);return {x,y:y+terrainHeight(terrain,x,z),z,kind:'fire'};})]);
  villagers.rebuild(navigationBlocks(blocks,cabins),water,peak>=3,terrain,currentBusiness(),blocks);
  updateEconomyUI();
}
function commit(next,nextWater=water,nextTerrain=terrain,nextCabins=cabins,goldDelta=0){
 if(!checkpointIncome())return false;
 try{next=reconcileLodges(blocks,next);}catch(error){notify(error.message);return false;}
 let nextEconomy;try{nextEconomy=transactGold(economy,goldDelta);}catch(error){notify(error.message);return false;}
 const nextPeak=Math.max(peak,cottageCount(next)),beforeSkills=skillProgress;
 const data={schemaVersion:2,blocks:next,water:nextWater,terrain:nextTerrain,peak:nextPeak,buildings:nextCabins,economy:nextEconomy};
 const nextSkills=developmentXP(skillProgress,currentVillageData(),data);data.skills=nextSkills;
 if(!save(data))return false;
 const actualDelta=nextEconomy.gold-economy.gold;
 cancelRenovation(false);clearPreview();
 const cue=editSound({blocks,water,terrain},{blocks:next,water:nextWater,terrain:nextTerrain});
 history.push(JSON.stringify({blocks,water,terrain,cabins,goldDelta:actualDelta}));if(history.length>80)history.shift();
 const before=peak;blocks=next;water=nextWater;terrain=nextTerrain;cabins=nextCabins;economy=nextEconomy;skillProgress=nextSkills;incomeBlocked=false;
 updateUI();rebuild();goldFeedback(actualDelta);sound.effect(cue);presentLevelGains(beforeSkills,skillProgress);
 for(const m of milestones)if(before<m.n&&peak>=m.n){notify(`✧ ${m.text}`);sound.effect('unlock');}
 return true;
}
function undo(){
 if(renovationDraft){cancelRenovation();return;}clearPreview();if(!history.length)return;
 if(!checkpointIncome())return;
 const previous=JSON.parse(history.at(-1));let nextEconomy;
 try{nextEconomy=transactGold(economy,-(previous.goldDelta||0));}catch(error){notify('Cannot undo yet. '+error.message);return;}
 const data={schemaVersion:2,blocks:previous.blocks,water:previous.water,terrain:previous.terrain||{},peak,buildings:previous.cabins||[],economy:nextEconomy,skills:skillProgress};
 if(!save(data))return;
 history.pop();const delta=nextEconomy.gold-economy.gold;({blocks,water,terrain,buildings:cabins,economy}=data);incomeBlocked=false;selectedCabin=null;
 syncCabinPanel();updateUI();rebuild();goldFeedback(delta);sound.effect('undo');ghost.visible=false;
}
function destination(hit){
  if(!hit)return null;
  const [x,y,z]=hit.position;
  if(terrainMode())return [x,0,z];
  if(inspectFreeform)return null;
  if(tool==='camp')return hit.ground?[x,0,z]:blocks[key(x,y,z)]?.type==='camp'?[x,y,z]:null;
  if(tool==='water')return[x,0,z];
  if(hit.ground)return[x,0,z];
  if(tool==='erase')return[x,y,z];
  if(tool==='path'||tool==='tree')return null;
  if(blocks[key(x,y,z)]?.type==='balcony'&&tool==='house')return[x,y,z];
  const [dx,dy,dz]=hit.normal;return[x+dx,y+dy,z+dz];
}
function edit(hit,remove=false,paint=false){
  if(!hit)return;
  const [x,,z]=hit.position;
  if(inspectFreeform&&!remove){inspectBuilding(hit);return;}
  if(hit.buildingId){
    if(remove||tool==='erase'){const cabin=cabins.find(b=>b.id===hit.buildingId);if(!cabin)return;if(commit(blocks,water,terrain,cabins.filter(b=>b.id!==hit.buildingId),removalRefund(cabin))){selectedCabin=null;syncCabinPanel();sound.effect('remove');}}
    else {cancelRenovation(false);setBuildingDetail(null);selectedFreeform=null;selectedCabin=hit.buildingId;selectTool('house');syncCabinPanel();setDock(true);}
    return;
  }
  if(tool==='house'&&$('#building-mode').value!=='freeform'&&!remove){
    if(renovationDraft){notify('Confirm or cancel this renovation first.');return;}
    const b=selectedBuildingAt(x,z);
    const error=placementError(b,currentVillageData())||finishError(b);if(error){notify(error);return;}
    b.paidGold=BLUEPRINTS[b.blueprint].cost;if(commit(blocks,water,terrain,[...cabins,b],-b.paidGold)){sound.effect('wood');selectedCabin=null;syncCabinPanel();}return;
  }
  const reserved=cabinOccupancy(cabins,true),occupied=cabinOccupancy(cabins);
  if(!remove&&tool!=='erase'&&reserved.has(`${x},${z}`)&&!(tool==='path'&&!occupied.has(`${x},${z}`))){notify('Keep the building footprint and entrance clear. Tap the building to customize it.');return;}
  if(terrainMode()&&!remove){
    const mode=terrainMode();
    if(mode==='level'&&levelTarget===null){levelTarget=terrainLevel(terrain,x,z);$('#terrain-level').textContent=`Level target: ${(levelTarget*TERRAIN_STEP).toFixed(2)} · tap land to apply`;notify('Height sampled. Tap other tiles to level them.');return;}
    const next=editTerrain(terrain,navigationBlocks(blocks,cabins,true),water,x,z,mode,levelTarget);
    if(next)commit(blocks,water,next);else notify('Keep clear of structures and water. Height range: 0–6 steps.');return;
  }
  if(tool==='water'){
    if(!remove&&(!levelSite(terrain,x,z)||terrainHeight(terrain,x,z)!==0)){notify('Water needs flat land at its original height.');return;}
    const next=waterEdit(water,blocks,x,z,remove?null:$('#water-kind').value,LIMIT);
    if(next)commit(blocks,next);
    else if(!remove&&['tree','camp','campProp'].includes(blocks[key(x,0,z)]?.type))notify('Remove this tree or campsite first to make room for water.');
    return;
  }
  if(remove||tool==='erase'){
    if(hit.ground){const next=waterEdit(water,blocks,x,z,null,LIMIT);if(next)commit(blocks,next);}
    else commit(removeBlock(blocks,key(...hit.position)));
    return;
  }
  if(tool==='camp'&&$('#camp-piece').value==='shelter'&&!hit.ground&&blocks[key(...hit.position)]?.type==='camp'){const next=upgradeCamp(blocks,key(...hit.position));if(next){commit(next);notify(next[key(...hit.position)].stage===2?'A proper tent, ready for adventure.':'Your glamping retreat is ready.');}else notify('This campsite is fully upgraded.');return;}
  if(tool==='balcony'&&!hit.ground&&blocks[key(...hit.position)]?.type==='balcony'){const next=structuredClone(blocks);next[key(...hit.position)]={...next[key(...hit.position)],cover:$('#deck-cover').value,wood:$('#wood').value,roof:$('#roof').value};commit(next);return;}
  if(tool==='path'&&!hit.ground&&blocks[key(...hit.position)]?.type==='path'){const next=structuredClone(blocks);next[key(...hit.position)].surface=$('#path-surface').value;commit(next);return;}
  if(paint&&!hit.ground){const k=key(...hit.position);if(['house','balcony'].includes(blocks[k]?.type)){const next=structuredClone(blocks);next[k]={...next[k],wood:$('#wood').value,roof:$('#roof').value};commit(next);}return;}
  const p=destination(hit);
  if(p&&cabinOccupancy(cabins,true).has(`${p[0]},${p[2]}`)&&!(tool==='path'&&!cabinOccupancy(cabins).has(`${p[0]},${p[2]}`))){notify('Leave room for the cabin and its entrance.');return;}
  if(!p||!canPlace(blocks,...p,tool==='camp'&&$('#camp-piece').value!=='shelter'?'campProp':tool,water)){notify(tool==='tree'?'Trees need open, dry ground.':'Choose open ground, a roof, or an exposed wall. Build up to 8 floors.');return;}
  if(['house','balcony','camp'].includes(tool)&&!levelSite(terrain,p[0],p[2])){notify('Level a clearing around this tile before placing a structure.');return;}
  const next=structuredClone(blocks);next[key(...p)]={type:tool,wood:$('#wood').value,roof:$('#roof').value};if(tool==='balcony')next[key(...p)].cover=$('#deck-cover').value;if(tool==='path')next[key(...p)].surface=$('#path-surface').value;if(tool==='tree')next[key(...p)].species=$('#tree-species').value;if(tool==='camp'){if($('#camp-piece').value==='shelter')next[key(...p)].stage=1;else next[key(...p)]={type:'campProp',kind:$('#camp-piece').value};}if(tool==='house'&&!hit.ground&&blocks[key(...hit.position)]?.role)next[key(...p)].role=blocks[key(...hit.position)].role;commit(next);
}
const raycaster=new THREE.Raycaster(),pointer=new THREE.Vector2(),pickHits=[];
function pick(e){const rect=canvas.getBoundingClientRect();pointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);camera.updateMatrixWorld(true);raycaster.setFromCamera(pointer,camera);pickHits.length=0;const hits=raycaster.intersectObjects(pickTargets,false,pickHits);for(const hit of hits){if(hit.object===ground||hit.object.userData.terrain){const x=Math.round(hit.point.x),z=Math.round(hit.point.z);return Math.abs(x)<=LIMIT&&Math.abs(z)<=LIMIT?{position:[x,0,z],normal:[0,1,0],ground:true}:null;}return {buildingId:hit.object.userData.buildingId,position:hit.object.userData.position,normal:hit.object.userData.normal||hit.face.normal.toArray().map(Math.round),ground:false};}return null;}
function preview(hit){
  if(renovationDraft)return;
  cabinGhost.group.visible=false;entranceArrow.visible=false;
  if(hit?.buildingId){const b=cabins.find(b=>b.id===hit.buildingId);showCabinFootprint(b,'#fff5bf');return;}
  if(hit&&tool==='house'&&$('#building-mode').value!=='freeform'){
    showCabinGhost(hit);return;
  }
  const p=destination(hit);
  if(p&&terrainMode()){const mode=terrainMode();ghost.visible=mode==='level'&&levelTarget===null||!!editTerrain(terrain,navigationBlocks(blocks,cabins,true),water,p[0],p[2],mode,levelTarget);ghost.position.set(p[0],terrainHeight(terrain,p[0],p[2])+.06,p[2]);ghost.scale.set(1,.08,1);ghost.material.color.set(mode==='lower'?'#d8b790':'#fff5bf');return;}
  const wet=hit&&water[waterKey(hit.position[0],hit.position[2])];
  ghost.visible=!!p&&(tool==='water'?!!waterEdit(water,blocks,p[0],p[2],$('#water-kind').value,LIMIT):tool==='erase'?(!hit.ground||!!wet):tool==='camp'&&blocks[key(...p)]?.type==='camp'?$('#camp-piece').value==='shelter'&&!!upgradeCamp(blocks,key(...p)):canPlace(blocks,...p,tool,water));
  if(tool==='water'&&hit){
    const body=waterAnalysis.cells.get(waterKey(hit.position[0],hit.position[2]));
    $('#water-status').textContent=body?`${body.size} connected tiles · ${['Gentle ripples','Pebbles along the banks','Boulders join the shoreline','Reeds and water lilies'][body.tier]}`:'Click the grid to grow a waterway.';
  }
  if(!ghost.visible)return;
  ghost.position.set(p[0],tool==='water'?.08:p[1]+.5+terrainHeight(terrain,p[0],p[2]),p[2]);
  ghost.material.color.set(tool==='water'?'#77c9ce':tool==='erase'?'#d78469':'#fff5bf');
  ghost.scale.set(1,tool==='water'?.065:tool==='balcony'?.16:1,1);
}
function clearPreview(){ghost.visible=false;if(!renovationDraft){cabinGhost.group.visible=false;entranceArrow.visible=false;}pendingCabin=null;$('#cabin-placement').hidden=true;}
const touchContacts=new Map();
let holdTimer=null,heldHit=null;
const touchMenu=$('#touch-menu');
function cancelHold(){clearTimeout(holdTimer);holdTimer=null;}
function closeTouchMenu(){if(!touchMenu.hidden)sound.effect('menuClose');touchMenu.hidden=true;heldHit=null;}
function openTouchMenu(hit,x,y){
 clearPreview();heldHit=hit;touchMenu.hidden=false;sound.effect('menuOpen');
 $('#touch-remove').disabled=!hit||hit.ground&&!water[waterKey(hit.position[0],hit.position[2])];
 $('#touch-undo').disabled=!history.length;
 const canInspect=!!hit?.buildingId||blocks[key(...(hit?.position||[]))]?.type==='house';$('#touch-build span').textContent=canInspect?'Inspect':'Build';$('#touch-build').setAttribute('aria-label',canInspect?'Inspect building':'Open build menu');
 touchMenu.style.left=`${Math.max(8,Math.min(innerWidth-256,x-124))}px`;
 touchMenu.style.top=`${Math.max(8,Math.min(innerHeight-240,y-244))}px`;
 ghost.visible=false;
}
$('#touch-build').onclick=()=>{const hit=heldHit;closeTouchMenu();if(hit&&(hit.buildingId||blocks[key(...hit.position)]?.type==='house'))inspectBuilding(hit);else setDock(true);};
$('#touch-remove').onclick=()=>{const hit=heldHit;closeTouchMenu();const previousTool=tool;tool='erase';try{edit(hit);}finally{tool=previousTool;}};
$('#touch-undo').onclick=()=>{closeTouchMenu();undo();};
$('#touch-cancel').onclick=closeTouchMenu;
document.addEventListener('pointerdown',e=>{if(e.target!==canvas&&!touchMenu.contains(e.target)){cancelHold();closeTouchMenu();}},true);
addEventListener('resize',()=>{cancelHold();closeTouchMenu();clearPreview();});
addEventListener('keydown',e=>{if(e.key==='Escape'){cancelHold();closeTouchMenu();clearPreview();inspectFreeform=false;syncFreeformPanel();}});

function resetPointerInteraction(){
  cancelHold();closeTouchMenu();clearPreview();touchContacts.clear();
  const id=pointerDown?.pointerId;
  pointerDown=null;ghost.visible=false;canvas.style.cursor='';
  if(id!==undefined&&canvas.hasPointerCapture(id))canvas.releasePointerCapture(id);
  // A release outside the window can leave OrbitControls tracking the old
  // mouse pointer. Reset its public event connection before the next gesture.
  controls.disconnect();controls.connect(canvas);
}
// Recover a missed release before OrbitControls sees a fresh mouse press.
canvas.addEventListener('pointerdown',e=>{
  if(e.pointerType!=='touch'&&pointerDown?.pointerId===e.pointerId)resetPointerInteraction();
},{capture:true});
canvas.addEventListener('pointerdown',e=>{
  clearPreview();
  if(e.pointerType==='touch'){
    const dismissed=!touchMenu.hidden;cancelHold();closeTouchMenu();
    const contact={x:e.clientX,y:e.clientY,moved:touchContacts.size>0||dismissed,time:performance.now(),held:false};
    touchContacts.set(e.pointerId,contact);
    if(touchContacts.size>1)for(const c of touchContacts.values())c.moved=true;
    else if(!dismissed)holdTimer=setTimeout(()=>{
      if(touchContacts.size!==1||touchContacts.get(e.pointerId)!==contact||contact.moved)return;
      contact.held=true;openTouchMenu(pick({clientX:contact.x,clientY:contact.y}),contact.x,contact.y);
    },550);
    canvas.setPointerCapture(e.pointerId);ghost.visible=false;return;
  }
  if(![0,1,2].includes(e.button))return;
  if(e.button===1){e.preventDefault();canvas.style.cursor='grabbing';}
  pointerDown={pointerId:e.pointerId,x:e.clientX,y:e.clientY,button:e.button,moved:false,alt:e.altKey};
});
canvas.addEventListener('pointermove',e=>{
  if(e.pointerType==='touch'){
    const contact=touchContacts.get(e.pointerId);
    if(contact&&Math.hypot(e.clientX-contact.x,e.clientY-contact.y)>8){contact.moved=true;cancelHold();closeTouchMenu();}
    ghost.visible=false;return;
  }
  if(pointerDown&&Math.hypot(e.clientX-pointerDown.x,e.clientY-pointerDown.y)>5)pointerDown.moved=true;
  // Camera drags do not need an expensive building raycast on every event.
  if(pointerDown&&(pointerDown.button===1||pointerDown.moved)){ghost.visible=false;return;}
  hoverHit=pick(e);preview(hoverHit);
});
canvas.addEventListener('pointerup',e=>{
  if(e.pointerType==='touch'){
    const contact=touchContacts.get(e.pointerId);
    cancelHold();touchContacts.delete(e.pointerId);
    if(contact&&!contact.held&&!contact.moved&&Math.hypot(e.clientX-contact.x,e.clientY-contact.y)<=8&&performance.now()-contact.time<500){
      const hit=pick(e);
      if(hit&&!hit.buildingId&&!renovationDraft&&tool==='house'&&$('#building-mode').value!=='freeform'){
        if(dock.dataset.open==='true')setDock(false);selectedCabin=null;syncCabinPanel();pendingCabin=hit;showCabinGhost(hit);$('#cabin-placement').hidden=false;
      }else{edit(hit);if(!selectedCabin&&!selectedFreeform&&dock.dataset.open==='true')setDock(false);}
    }
    if(!pendingCabin)ghost.visible=false;
    return;
  }
  if(pointerDown?.pointerId!==e.pointerId)return;
  if(!pointerDown.moved&&pointerDown.button!==1)edit(pick(e),pointerDown.button===2,pointerDown.alt);
  pointerDown=null;ghost.visible=false;canvas.style.cursor='';
});
canvas.addEventListener('pointercancel',e=>{cancelHold();closeTouchMenu();clearPreview();touchContacts.delete(e.pointerId);for(const contact of touchContacts.values())contact.moved=true;pointerDown=null;ghost.visible=false;canvas.style.cursor='';});
canvas.addEventListener('lostpointercapture',e=>{if(e.pointerType==='touch'){if(touchContacts.has(e.pointerId))resetPointerInteraction();return;}if(pointerDown?.pointerId===e.pointerId)resetPointerInteraction();});
addEventListener('blur',resetPointerInteraction);
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetPointerInteraction();});
// Suppress native middle-button autoscroll on browsers that still dispatch it.
canvas.addEventListener('mousedown',e=>{if(e.button===1)e.preventDefault();});
canvas.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault();});
canvas.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch'&&!pendingCabin)clearPreview();});
canvas.addEventListener('contextmenu',e=>e.preventDefault());
function selectTool(value){setSettlement(false);setSkills(false);cancelRenovation(false);setBuildingDetail(null);selectedFreeform=null;inspectFreeform=false;if(value!=='house')selectedCabin=null;clearPreview();cancelHold();closeTouchMenu();tool=value;$('#water-options').hidden=value!=='water';$('#building-materials').hidden=value!=='house';syncCabinPanel();syncFreeformPanel();$('#tree-options').hidden=value!=='tree';$('#path-options').hidden=value!=='path';$('#deck-options').hidden=value!=='balcony';$('#camp-options').hidden=value!=='camp';$('#terrain-options').hidden=value!=='terrain';document.querySelectorAll('[data-tool]').forEach(b=>{b.classList.toggle('active',b.dataset.tool===tool);b.setAttribute('aria-pressed',String(b.dataset.tool===tool));});ghost.visible=false;}
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>selectTool(b.dataset.tool));
$('#undo').onclick=undo;
document.querySelectorAll('.dock select').forEach(select=>select.addEventListener('change',clearPreview));
const dock=$('.dock'), dockMenu=$('#build-menu'), dockToggle=$('#dock-toggle');
function syncPanelTabs(){
 const open=dock.dataset.open==='true';
 const active=!$('#settlement-panel').hidden?'settlement':!$('#skills-panel').hidden?'skills':'build';
 dock.dataset.panel=active;
 document.querySelectorAll('button[data-panel]').forEach(b=>b.setAttribute('aria-expanded',String(open&&b.dataset.panel===active)));
}
function setSettlement(open){
 if(open){cancelRenovation();clearPreview();setSkills(false);setTasks(false);setHelp(false);}
 $('#settlement-panel').hidden=!open;if(open)$('#appeal-details').open=true;dock.classList.toggle('settlement-open',open);
 syncPanelTabs();
}
document.querySelectorAll('button[data-panel]').forEach(button=>button.onclick=()=>{
 const name=button.dataset.panel;
 if(dock.dataset.open==='true'&&dock.dataset.panel===name){setDock(false);return;}
 setSettlement(false);setSkills(false);setTasks(false);setHelp(false);setDock(true);
 if(name==='skills')setSkills(true);
 if(name==='settlement')setSettlement(true);
 syncPanelTabs();
});

function setHelp(open){
  if($('#help-panel').hidden===open)sound.effect(open?'menuOpen':'menuClose');
  $('#help-panel').hidden=!open;
  $('#help-toggle').setAttribute('aria-expanded',String(open));
  if(open){setSettlement(false);setTasks(false);setSkills(false);}
}
function setTasks(open){
  if($('#tasks-panel').hidden===open)sound.effect(open?'menuOpen':'menuClose');
  if(open){setSettlement(false);setHelp(false);setSkills(false);}
  $('#tasks-panel').hidden=!open;
  $('#tasks-toggle').setAttribute('aria-expanded',String(open));
}
function setSkills(open){
 const panel=$('#skills-panel');if(panel.hidden===open)sound.effect(open?'menuOpen':'menuClose');
 if(open){setSettlement(false);cancelRenovation();clearPreview();setTasks(false);setHelp(false);updateSkillsUI();}
 panel.hidden=!open;dock.classList.toggle('skills-open',open);$('#skills-toggle').setAttribute('aria-expanded',String(open));syncPanelTabs();
}
$('#skills-toggle').onclick=()=>setSkills($('#skills-panel').hidden);
function setDock(open){
  if(!open)cancelRenovation();
  if((dock.dataset.open==='true')!==open)sound.effect(open?'menuOpen':'menuClose');
  if(open)setAudioPanel(false);
  if(open)clearPreview();
  if(!open && dockMenu.contains(document.activeElement))document.querySelector('button[data-panel=build]').focus();
  dock.dataset.open=String(open);
  dockMenu.inert=!open;
  dockMenu.setAttribute('aria-hidden',String(!open));
  dockToggle.setAttribute('aria-expanded',String(open));
  dockToggle.setAttribute('aria-label',open?'Close building menu':'Open building menu');
  dockToggle.title=(open?'Close':'Open')+' building menu (B)';
  $('#dock-caption').innerHTML=open?'A little room to create':'Build your town <kbd>B</kbd>';
  if(!open){setSettlement(false);setTasks(false);setHelp(false);setSkills(false);}
  syncPanelTabs();
  // Restart the short logo bounce and water ripple on each toggle.
  dockToggle.classList.remove('animating');
  void dockToggle.offsetWidth;
  dockToggle.classList.add('animating');
}
dockToggle.addEventListener('animationend',()=>dockToggle.classList.remove('animating'));
dockToggle.onclick=()=>setDock(dock.dataset.open!=='true');
document.querySelectorAll('[data-terrain]').forEach(button=>button.onclick=()=>{
 clearPreview();terrainAction=button.dataset.terrain;levelTarget=null;ghost.visible=false;
 document.querySelectorAll('[data-terrain]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));
 $('#terrain-level').textContent=terrainAction==='level'?'Tap land to sample its height, then tap to level.':'Tap land once per height step.';
 $('#sample-height').hidden=terrainAction!=='level';
});
$('#sample-height').onclick=()=>{clearPreview();levelTarget=null;$('#terrain-level').textContent='Tap land to sample a new height.';};
$('#help-toggle').onclick=()=>setHelp($('#help-panel').hidden);
$('#tasks-toggle').onclick=()=>setTasks($('#tasks-panel').hidden);
addEventListener('keydown',e=>{
  if(e.key==='Escape' && dock.dataset.open==='true'){e.preventDefault();setDock(false);return;}
  if(['SELECT','INPUT','TEXTAREA'].includes(document.activeElement.tagName)||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  if(e.key.toLowerCase()==='b'){e.preventDefault();setDock(dock.dataset.open!=='true');}
  if(e.key.toLowerCase()==='r')recenter();
});
function orbit(delta){const offset=camera.position.clone().sub(controls.target);offset.applyAxisAngle(new THREE.Vector3(0,1,0),delta);camera.position.copy(controls.target).add(offset);controls.update();}
// Camera movement clears the desktop hover preview.
controls.addEventListener('change',()=>{ghost.visible=false;});
canvas.addEventListener('wheel',()=>{clearPreview();cancelHold();closeTouchMenu();},{passive:true});
addEventListener('keydown',e=>{if(!['SELECT','INPUT','TEXTAREA'].includes(document.activeElement.tagName)&&['q','e','r'].includes(e.key.toLowerCase())){clearPreview();cancelHold();closeTouchMenu();}});
addEventListener('keydown',e=>{if(['SELECT','INPUT'].includes(document.activeElement.tagName))return;if(['1','2','3','4','5','6','7','8'].includes(e.key))selectTool(['house','balcony','path','water','terrain','tree','camp','erase'][Number(e.key)-1]);if((e.ctrlKey||e.metaKey)&&e.key==='z'){e.preventDefault();undo();}if(e.key.toLowerCase()==='q')orbit(Math.PI/8);if(e.key.toLowerCase()==='e')orbit(-Math.PI/8);});
function setAudioPanel(open){
 const panel=$('#audio-panel');if(panel.hidden===open)sound.effect(open?'menuOpen':'menuClose');
 panel.hidden=!open;$('#audio-toggle').setAttribute('aria-expanded',String(open));
 if(open){clearPreview();cancelHold();closeTouchMenu();if(!selectedCabin&&!selectedFreeform&&dock.dataset.open==='true')setDock(false);}
}
for(const input of document.querySelectorAll('[data-volume]')){
 const key=input.dataset.volume;input.value=Math.round(sound.preferences[key]*100);
 const output=$(`#${input.id}-value`);output.value=`${input.value}%`;
 input.addEventListener('input',()=>{output.value=`${input.value}%`;sound.setPreferences({[key]:Number(input.value)/100});});
}
function updateMusicControls(state){
 const busy=state.loading||state.transitioning;
 $('#music-previous').disabled=!state.canPrevious||busy;
 $('#music-next').disabled=!state.available||busy;
 $('#music-play').setAttribute('aria-label',state.paused?'Play music':'Pause music');
 $('#music-play').title=state.paused?'Play music':'Pause music';
 $('#music-play .play-symbol').hidden=!state.paused;
 $('#music-play .pause-symbol').hidden=!!state.paused;
}
$('#music-play').onclick=()=>sound.toggleMusic();
$('#music-next').onclick=()=>sound.nextMusic();
$('#music-previous').onclick=()=>sound.previousMusic();
updateMusicControls(sound.musicState);
function updateMute(){const muted=sound.preferences.muted;$('#audio-mute').setAttribute('aria-pressed',String(muted));$('#audio-mute').textContent=muted?'Unmute':'Mute';}
updateMute();
$('#audio-mute').onclick=()=>{sound.setPreferences({muted:!sound.preferences.muted});updateMute();};
$('#audio-toggle').onclick=()=>setAudioPanel($('#audio-panel').hidden);
$('#audio-close').onclick=()=>{setAudioPanel(false);$('#audio-toggle').focus();};
document.addEventListener('pointerdown',e=>{if(!$('#audio-panel').hidden&&!$('#audio-panel').contains(e.target)&&!$('#audio-toggle').contains(e.target))setAudioPanel(false);},true);
addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#audio-panel').hidden){setAudioPanel(false);$('#audio-toggle').focus();}});
function villageMessage(message){$('#village-message').textContent=message;notify(message);}
const cabinSelection=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.03,.06,2.03)),new THREE.LineBasicMaterial({color:'#f6df97'}));cabinSelection.visible=false;scene.add(cabinSelection);
const cabinView=createCabinView({box,beam:timberBeam,material,roofingMaterial,roofDetails});scene.add(cabinView.group);
const cabinGhost=createCabinView({box,beam:timberBeam,material,roofingMaterial,roofDetails},true);scene.add(cabinGhost.group);cabinGhost.group.visible=false;
const entranceArrow=new THREE.ArrowHelper(new THREE.Vector3(0,0,1),new THREE.Vector3(),.75,0x356346,.27,.24);scene.add(entranceArrow);entranceArrow.visible=false;
function showCabinGhost(hit){
 const b=selectedBuildingAt(hit.position[0],hit.position[2],'preview');
 const error=placementError(b,currentVillageData())||finishError(b)||fundsError(BLUEPRINTS[b.blueprint].cost);
 cabinGhost.update([b],(x,z)=>terrainHeight(terrain,x,z));cabinGhost.setValid(!error);cabinGhost.group.visible=true;
 showCabinFootprint(b,error?'#d78469':'#91ba8a');
 const angle=cabinRotation*Math.PI/2,dx=Math.sin(angle),dz=Math.cos(angle);
 entranceArrow.position.set(b.position[0]+dx*1.7,terrainHeight(terrain,...b.position)+.18,b.position[1]+dz*1.7);entranceArrow.setDirection(new THREE.Vector3(dx,0,dz));entranceArrow.setColor(error?'#b95c48':'#356346');entranceArrow.visible=true;
 $('#cabin-place').disabled=!!error;$('#cabin-placement-status').textContent=error||'Entrance follows the arrow · ready to place';
}
$('#cabin-place').onclick=()=>{const hit=pendingCabin;if(!hit)return;edit(hit);};
$('#cabin-placement-cancel').onclick=clearPreview;
$('#cabin-placement-rotate').onclick=()=>{if(!pendingCabin)return;cabinRotation=(cabinRotation+1)%4;syncCabinPanel();showCabinGhost(pendingCabin);};
function showCabinFootprint(b,color){
 const cells=footprint(b),xs=cells.map(c=>c[0]),zs=cells.map(c=>c[1]);
 ghost.visible=true;ghost.position.set((Math.min(...xs)+Math.max(...xs))/2,terrainHeight(terrain,...b.position)+.08,(Math.min(...zs)+Math.max(...zs))/2);ghost.scale.set(Math.max(...xs)-Math.min(...xs)+1,.12,Math.max(...zs)-Math.min(...zs)+1);ghost.material.color.set(color);
}
function syncDesignCards(){document.querySelectorAll('[data-design]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.design===$('#cabin-design').value)));}
document.querySelectorAll('[data-design]').forEach(b=>b.onclick=()=>{$('#cabin-design').value=b.dataset.design;$('#cabin-design').dispatchEvent(new Event('change',{bubbles:true}));});
function syncCabinPanel(){
 const b=cabins.find(b=>b.id===selectedCabin);if(!b)selectedCabin=null;
 dock.classList.toggle('cabin-context',!!b);
 cabinSelection.visible=!!b;cabinSelection.scale.set(1,1,1);
 if(b){const cells=footprint(b),xs=cells.map(c=>c[0]),zs=cells.map(c=>c[1]);cabinSelection.position.set(cells.reduce((n,c)=>n+c[0],0)/cells.length,terrainHeight(terrain,...b.position)+.12,cells.reduce((n,c)=>n+c[1],0)/cells.length);cabinSelection.scale.set((Math.max(...xs)-Math.min(...xs)+1)/2,1,(Math.max(...zs)-Math.min(...zs)+1)/2);}
 if(b){const shown=renovationDraft||b;$('#building-mode').value=b.blueprint===SAUNA.id?'sauna':b.blueprint===CAFE.id?'cafe':b.blueprint===SHOP.id?'shop':'cabin';$('#cabin-design').value=shown.design;$('#cabin-exterior').value=shown.appearance.exterior;$('#cabin-roof').value=shown.appearance.roof;}
 syncDesignCards();
 const sauna=$('#building-mode').value==='sauna';
 $('.design-cards').hidden=sauna;$('#cabin-design').hidden=sauna;$('label[for=cabin-design]').hidden=sauna;
 const active=$('#building-mode').value!=='freeform';
 $('#cabin-options').hidden=!active;$('#freeform-options').hidden=active;
 $('#cabin-status').textContent=b?(renovationDraft?'Renovation preview · confirm to keep':BLUEPRINTS[b.blueprint].name):'';
 $('#cabin-new').textContent='← Buildings';$('#cabin-new').hidden=!b;$('#cabin-rotate').hidden=!!b;$('#cabin-rotate').disabled=!!b;
 $('#renovation-actions').hidden=!b;$('#renovation-confirm').disabled=!renovationDraft;$('#renovation-cancel').disabled=!renovationDraft;
 $('#cabin-rotate').textContent=`↻ Rotate · ${cabinRotation*90}°`;$('#appearance-toggle').textContent=b?'Customize':'Appearance';updateEconomyUI();updateSkillsUI();
}
function setBuildingDetail(which){
 for(const name of ['business','appearance']){const open=which===name;$('#'+name+'-panel').hidden=!open;$('#'+name+'-toggle').setAttribute('aria-expanded',String(open));}
}
$('#business-toggle').onclick=()=>{cancelRenovation();setBuildingDetail($('#business-panel').hidden?'business':null);};
$('#appearance-toggle').onclick=()=>{if(extensionPreview)cancelRenovation();const open=$('#appearance-panel').hidden;if(!open)cancelRenovation();setBuildingDetail(open?'appearance':null);};
const businessHomes=['business-summary','business-toggle','business-panel'].map(id=>{const node=$('#'+id),marker=document.createComment(id);node.before(marker);return {node,marker};});
function syncFreeformPanel(){
 const b=blocks[selectedFreeform];if(b?.type!=='house')selectedFreeform=null;
 const selected=!!selectedFreeform,lodge=selected?selectedLodge(blocks,selectedFreeform,water):null;
 for(const {node,marker}of businessHomes){if(selected)$('#freeform-business').append(node);else marker.after(node);}
 $('#lodge-open').hidden=!!lodge;$('#lodge-open').disabled=!!lodgeOpeningError(blocks,selectedFreeform,water)||!!fundsError(LODGE_COST);
 $('#building-role').disabled=!!lodge;$('#freeform-title').textContent=lodge?businessTier(lodge).name:'Freeform building';
 $('#freeform-note').textContent=lodge?'Guest Lodge · one business across connected rooms. Splits keep one business; operating lodges cannot merge. Fewer than four ground rooms or a blocked entrance pauses guests.':(selected?lodgeOpeningError(blocks,selectedFreeform,water)||fundsError(LODGE_COST):null)||'Open a Guest Lodge for income. Other purposes remain decorative.';
 dock.classList.toggle('freeform-context',selected);$('#role-options').hidden=!selected;
 $('#building-materials').hidden=tool!=='house'||selected;
 $('#freeform-inspect').setAttribute('aria-pressed',String(inspectFreeform));$('#freeform-inspect').textContent=inspectFreeform?'Tap a building · cancel selection':'Select existing building';
 if(selected){$('#building-role').value=b.role||'home';const [x,y,z]=selectedFreeform.split(',').map(Number);cabinSelection.visible=true;cabinSelection.scale.set(.5,1,.5);cabinSelection.position.set(x,y+terrainHeight(terrain,x,z)+.12,z);}else if(!selectedCabin)cabinSelection.visible=false;
}
function inspectBuilding(hit){
 if(hit?.buildingId){inspectFreeform=false;edit(hit);return;}
 const k=hit?key(...hit.position):null;
 if(blocks[k]?.type!=='house'){notify('Select an existing freeform building.');return;}
 selectTool('house');selectedCabin=null;selectedFreeform=k;$('#building-mode').value='freeform';syncCabinPanel();syncFreeformPanel();updateEconomyUI();clearPreview();setDock(true);
}
$('#freeform-inspect').onclick=()=>{inspectFreeform=!inspectFreeform;syncFreeformPanel();if(inspectFreeform){setDock(false);notify('Tap a freeform building to edit its purpose.');}};
$('#lodge-open').onclick=()=>{if(!selectedFreeform)return;try{const next=openLodge(blocks,selectedFreeform,water);if(commit(next,water,terrain,cabins,-LODGE_COST)){syncFreeformPanel();setBuildingDetail('business');}}catch(error){notify(error.message);}};
$('#purpose-back').onclick=()=>{selectedFreeform=null;selectTool('house');setDock(true);};
$('#building-role').onchange=()=>{if(!selectedFreeform)return;const next=assignRole(blocks,selectedFreeform,$('#building-role').value);if(next)commit(next);syncFreeformPanel();};
$('#building-mode').onchange=()=>{cancelRenovation(false);setBuildingDetail(null);selectedFreeform=null;inspectFreeform=false;selectedCabin=null;clearPreview();syncCabinPanel();};
$('#cabin-new').onclick=()=>{cancelRenovation(false);setBuildingDetail(null);selectedCabin=null;syncCabinPanel();};
$('#cabin-rotate').onclick=()=>{cabinRotation=(cabinRotation+1)%4;syncCabinPanel();clearPreview();if(hoverHit)preview(hoverHit);};
function cabinChoices(){return {design:$('#cabin-design').value,appearance:{exterior:$('#cabin-exterior').value,roof:$('#cabin-roof').value}};}
function cancelRenovation(refresh=true){
 if(!renovationDraft)return;
 renovationDraft=null;extensionPreview=null;ghost.visible=false;cabinView.setHidden(null);cabinGhost.group.visible=false;entranceArrow.visible=false;renderer.shadowMap.needsUpdate=true;
 if(refresh)syncCabinPanel();
}
for(const id of ['cabin-design','cabin-exterior','cabin-roof'])$('#'+id).onchange=()=>{
 syncDesignCards();
 const b=cabins.find(b=>b.id===selectedCabin);
 if(!b){if(hoverHit)preview(hoverHit);return;}
 const next=renovateCabin(b,cabinChoices());
 const locked=finishError(next,b);if(locked){notify(locked);syncCabinPanel();return;}
 if(next.design===b.design&&JSON.stringify(next.appearance)===JSON.stringify(b.appearance)){cancelRenovation();return;}
 renovationDraft=next;cabinView.setHidden(b.id);cabinGhost.update([next],(x,z)=>terrainHeight(terrain,x,z));cabinGhost.setValid(true);cabinGhost.group.visible=true;entranceArrow.visible=false;renderer.shadowMap.needsUpdate=true;syncCabinPanel();
};
$('#renovation-cancel').onclick=()=>cancelRenovation();
$('#business-upgrade').onclick=()=>{
 const original=cabins.find(b=>b.id===selectedCabin)||selectedLodge(blocks,selectedFreeform,water);if(!original||renovationDraft||upgradeError(original,skillProgress))return;
 const next=upgradeBusiness(original,skillProgress),quote=upgradeQuote(original);
 const freeform=original.blueprint==='freeform-lodge';
 if(commit(freeform?setLodgeLevel(blocks,original,next.gameplay.businessLevel):blocks,water,terrain,freeform?cabins:cabins.map(b=>b.id===next.id?next:b),-quote.cost)){sound.effect('wood');syncCabinPanel();syncFreeformPanel();}
};
function previewAddition(kind){
 const b=cabins.find(b=>b.id===selectedCabin);if(!b||renovationDraft)return;
 const draft=withCabinAddition(b,kind),error=placementError(draft,currentVillageData());
 extensionPreview=kind;renovationDraft=draft;cabinView.setHidden(b.id);cabinGhost.update([draft],(x,z)=>terrainHeight(terrain,x,z));cabinGhost.setValid(!error);cabinGhost.group.visible=true;showCabinFootprint(draft,error?'#d78469':'#91ba8a');renderer.shadowMap.needsUpdate=true;syncCabinPanel();
}
$('#wing-preview').onclick=()=>previewAddition('guestWing');$('#porch-preview').onclick=()=>previewAddition('frontPorch');$('#loft-preview').onclick=()=>previewAddition('loft');$('#story-preview').onclick=()=>previewAddition('secondStory');$('#suite-preview').onclick=()=>previewAddition('premiumSuite');$('#fireplace-preview').onclick=()=>previewAddition('fireplace');$('#luxury-preview').onclick=()=>previewAddition('luxury');$('#lighting-preview').onclick=()=>previewAddition('premiumLighting');
$('#wing-cancel').onclick=()=>cancelRenovation();
$('#wing-confirm').onclick=()=>{
 if(!extensionPreview)return;const original=cabins.find(b=>b.id===selectedCabin);if(!original)return;
 const quote=additionQuote(original,extensionPreview),next=withCabinAddition(original,extensionPreview),error=placementError(next,currentVillageData());if(error){notify(error);return;}
 if(skillLevel(skillProgress.xp.hospitality)<quote.hospitality){notify(`Requires Hospitality level ${quote.hospitality}.`);return;}
 if(commit(blocks,water,terrain,cabins.map(b=>b.id===next.id?next:b),-quote.cost)){syncCabinPanel();sound.effect('wood');}
};
$('#renovation-confirm').onclick=()=>{
 if(extensionPreview){$('#wing-confirm').onclick();return;}
 const draft=renovationDraft;if(!draft)return;
 const original=cabins.find(b=>b.id===draft.id);if(!original){cancelRenovation();return;}
 // Apply only appearance to the latest functional state, never a stale draft copy.
 const next=renovateCabin(original,{design:draft.design,appearance:draft.appearance});
 const locked=finishError(next,original);if(locked){notify(locked);return;}
 if(commit(blocks,water,terrain,cabins.map(b=>b.id===next.id?next:b),-renovationCost(original,next))){sound.effect('wood');syncCabinPanel();}
};
function currentVillageData(){return {schemaVersion:2,blocks,water,terrain,peak,buildings:cabins,economy,skills:skillProgress};}
function loadVillage(slot){
 cancelRenovation(false);setSkills(false);clearTimeout(presentLevelGains.timer);$('#skill-toast').hidden=true;
 ({blocks,water,terrain,peak,buildings:cabins,economy,skills:skillProgress}=slot?.data||emptyWorld());history=[];incomeBlocked=false;selectedCabin=null;selectedFreeform=null;inspectFreeform=false;setBuildingDetail(null);syncFreeformPanel();syncCabinPanel();levelTarget=null;
 $('#offline-notice').hidden=true;resetPointerInteraction();updateUI();rebuild();recenter();checkpointIncome();
}
function refreshVillages(){
 $('#village-message').textContent=villages.error?'Saved villages need recovery. Export the original save before making changes.':'';
 const active=villages.active,slots=villages.list(),list=$('#village-list');list.replaceChildren();
 for(const slot of slots){
  const button=document.createElement('button');button.type='button';button.textContent=slot.name+(slot.conflict?' · Choose version':'');
  button.setAttribute('aria-pressed',String(slot.id===active?.id));button.disabled=!!villages.error;
  button.onclick=()=>{try{if(!checkpointIncome()||!save())return;loadVillage(villages.select(slot.id));refreshVillages();}catch(error){villageMessage(error.message);}};
  list.append(button);
 }
 $('#village-name').value=active?.name||'';
 $('#village-create').disabled=!!villages.error||slots.length>=3;
 for(const id of ['village-rename','village-delete'])$('#'+id).disabled=!!villages.error||!active;
 $('#village-import').disabled=!!villages.error||slots.length>=3;
 $('#village-count').textContent=`${slots.length} / 3 villages`;
 $('#village-recovery').hidden=!villages.error;
 $('#village-delete-confirm').hidden=true;
 $('#village-delete-yes').disabled=deletionBusy;
 refreshAccount();
}
function downloadVillage(value,name){
 const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
$('#village-toggle').onclick=()=>{resetPointerInteraction();setAudioPanel(false);if(dock.dataset.open==='true')setDock(false);refreshVillages();$('#village-dialog').showModal();cloud?.flush();};
$('#village-close').onclick=()=>$('#village-dialog').close();
$('#village-create').onclick=()=>{try{if(!checkpointIncome()||!save())return;loadVillage(villages.create('New village'));cloud?.schedule();refreshVillages();}catch(error){villageMessage(error.message);}};
$('#village-rename').onclick=()=>{try{villages.rename(villages.active.id,$('#village-name').value);cloud?.schedule();refreshVillages();}catch(error){villageMessage(error.message);}};
$('#village-export').onclick=()=>{checkpointIncome();downloadVillage({version:2,name:villages.active?.name||'Recovered village',data:currentVillageData()},'stillwater-village.json');};
$('#village-recovery').onclick=()=>{const blob=new Blob([villages.recovery()],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='stillwater-original-save.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
$('#village-import').onclick=()=>$('#village-file').click();
$('#village-file').onchange=async e=>{
 const file=e.target.files[0];e.target.value='';if(!file)return;
 try{if(file.size>2_000_000)throw new Error('Village file is too large.');const value=JSON.parse(await file.text());if(value.version!==2)throw new Error('Unsupported village file version.');if(!checkpointIncome()||!save())return;const imported=validateWorld(value.data);imported.economy.lastIncomeAt=Date.now();loadVillage(villages.create(value.name,imported));cloud?.schedule();refreshVillages();}catch(error){villageMessage(error.message);}
};
$('#village-delete').onclick=()=>{$('#village-delete-label').textContent=`Delete “${villages.active.name}” ${accountUser?'from your account and this device':'from this device'}? Export a copy first if you want to keep it.`;$('#village-delete-confirm').hidden=false;};
$('#village-delete-cancel').onclick=()=>$('#village-delete-confirm').hidden=true;
$('#village-delete-yes').onclick=async()=>{if(deletionBusy)return;deletionBusy=true;const store=villages,job=cloud;try{
 $('#village-delete-yes').disabled=true;
 if(job){if(!await job.remove(store.active.id))return;}else store.remove(store.active.id);
 if(villages!==store)return;
 const slot=store.active||(!accountUser?store.create('My village'):null);loadVillage(slot);refreshVillages();
 }catch(error){if(villages===store)villageMessage(error.message);}finally{deletionBusy=false;$('#village-delete-yes').disabled=false;}};

function refreshAccount(){
 $('#account-guest').hidden=!!accountUser||!accounts;
 $('#account-signed-in').hidden=!accountUser;
 $('#account-identity').textContent=accountUser?.email||'';
 $('#account-status').textContent=accountUser?(cloud?.state.message||'Saved on this device.'): 'Saved on this device.';
 $('#account-copy-guest').disabled=!!villages.error||villages.list().length>=3||!guestVillages.active;
 const slot=villages.active;$('#cloud-conflict').hidden=!slot?.conflict;
 $('#cloud-copy-local').disabled=villages.list().length>=3;
 $('#cloud-conflict-text').textContent=slot?.remoteConflict?'Another device changed this village. Choose which version to use, or copy this device’s version into a free slot.':'Another device deleted this village. Keep this device’s version or accept the deletion.';
}
async function accountSession(session){
 const user=session?.user||null;if(user?.id===accountUser?.id){if(user)await cloud?.flush();return;}
 // Preserve edits before changing collections; late old-user jobs are fenced by stop().
 if(!save())throw Error('Export this device’s unsaved village before switching accounts.');
 cloud?.stop();cloud=null;
 const store=user?createVillageStore({storage:villageStorage,namespace:saveNamespace,owner:user.id,...worldStoreOptions}):createVillageStore({storage:villageStorage,namespace:saveNamespace,...worldStoreOptions});
 accountUser=user;villages=store;if(!user)guestVillages=store;$('#account-password').value='';loadVillage(store.active);refreshVillages();
 if(user&&!store.error){
  const job=createCloudSync({store,remote:supabaseRemote(accounts.clientFor(user.id),accounts.environment),onChange:event=>{
   if(villages!==store)return;
   if(event.reload)loadVillage(store.active);
   refreshVillages();
  }});cloud=job;await job.flush();
 }
}
async function accountAction(action){
 if(accountBusy)return;accountBusy=true;
 for(const button of document.querySelectorAll('#account-controls button'))button.disabled=true;
 try{await action();}catch(error){villageMessage(error.message);}finally{accountBusy=false;for(const button of document.querySelectorAll('#account-controls button'))button.disabled=false;refreshAccount();}
}
function passwordAccountAction(create){return accountAction(async()=>{
 const email=$('#account-email'),password=$('#account-password');
 if(!email.reportValidity()||!password.reportValidity())return;
 if(create&&password.value.length<8)throw Error('Use at least 8 characters for your password.');
 if(create)await accounts.signUp(email.value.trim(),password.value);
 else await accounts.signIn(email.value.trim(),password.value);
 password.value='';villageMessage('Signed in. Your guest villages stay separate until you choose to copy one.');
});}
$('#account-form').onsubmit=e=>{e.preventDefault();passwordAccountAction(false);};
$('#account-signup').onclick=()=>passwordAccountAction(true);
$('#account-signout').onclick=()=>accountAction(async()=>{if(!save())return;await accounts.signOut();});
$('#account-sync').onclick=()=>cloud?.flush();
$('#account-copy-guest').onclick=()=>{try{const slot=guestVillages.active;if(!slot)return;loadVillage(villages.create(slot.name,slot.data));cloud?.schedule();refreshVillages();}catch(error){villageMessage(error.message);}};
function resolveConflict(choice){try{
 const slot=villages.active;if(!slot?.conflict)return;
 // Persist current scene edits before resolving; the conflict snapshot stays available.
 if(!save())return;
 if(choice==='copy'){villages.create(slot.name+' copy',currentVillageData());villages.resolveRemote(slot.id);}
 else if(choice==='local')villages.resolveLocal(slot.id);
 else villages.resolveRemote(slot.id);
 loadVillage(villages.active);refreshVillages();cloud?.schedule();
 }catch(error){villageMessage(error.message);}}
$('#cloud-use-local').onclick=()=>resolveConflict('local');
$('#cloud-use-remote').onclick=()=>resolveConflict('remote');
$('#cloud-copy-local').onclick=()=>resolveConflict('copy');
accounts=createAccounts({namespace:saveNamespace,onSession:accountSession,onError:error=>villageMessage(error.message)});
refreshAccount();
addEventListener('online',()=>cloud?.flush());
addEventListener('focus',()=>cloud?.flush());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)cloud?.flush();});

function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);}addEventListener('resize',resize);resize();
syncCabinPanel();updateUI();rebuild();checkpointIncome();
const incomeTimer=setInterval(incomeHeartbeat,1000);
addEventListener('blur',checkpointIncome);addEventListener('pagehide',checkpointIncome);
addEventListener('focus',checkpointIncome);addEventListener('pageshow',checkpointIncome);
document.addEventListener('visibilitychange',checkpointIncome);
document.addEventListener('pointerdown',e=>{if(!$('#appeal-details').contains(e.target))$('#appeal-details').open=false;});
if(villages.error)notify('Saved villages need recovery. Open Villages to export a copy; the original save has not been replaced.');
let lastRenderTime=-Infinity;
function renderFrame(t){
  if(document.hidden)return;const elapsed=t-lastRenderTime;if(elapsed<1000/60)return;lastRenderTime=Number.isFinite(elapsed)?t-elapsed%(1000/60):t;
  controls.update();waterView.animate(t,reducedMotion.matches);
  villagers.animate(t,reducedMotion.matches);
  for(const [i,flame]of campFlames.entries())flame.scale.y=reducedMotion.matches?1:1+.13*Math.sin(t*.006+i*2.3);
  renderer.render(scene,camera);
}
renderer.setAnimationLoop(renderFrame);
