(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Engraving=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RANK={C:0,B:1,A:2,S:3},GRADES=['C','B','A','S'];
const COSTS={magic:5000,rare:10000,unique:30000,epic:50000};
const PIECES=[{slot:'weapon',count:1,pool:80},{slot:'armor',count:5,pool:80},{slot:'acc',count:3,pool:80}];
const cache=new Map();
function finite(n,label,min=0){n=Number(n);if(!Number.isFinite(n)||n<min)throw new RangeError(label+' 값을 확인해 주세요.');return n;}
function normalizeGoals(input){
 if(!Array.isArray(input)||input.length>3)throw new RangeError('목표는 최대 3개입니다.');
 const result=[];
 input.forEach((raw,index)=>{const o=typeof raw==='string'?{grade:raw}:raw||{},g=o.grade;
  const q=o.quality==null||o.quality==='X'||o.quality==='x'||o.quality===''?null:Number(o.quality);
  if(!g||g==='none'){if(q!==null)throw new RangeError('사용하지 않는 등급 목표에는 수치 목표를 설정할 수 없습니다.');return;}
  if(!(g in RANK))throw new RangeError('목표 등급을 확인해 주세요.');
  if(q!==null&&![1,2,3,4,5].includes(q))throw new RangeError('수치 목표는 1·2·3·4·5·X 중 선택해 주세요.');
  result.push({grade:g,quality:q,index});
 });
 return result.sort((a,b)=>RANK[b.grade]-RANK[a.grade]||a.index-b.index);
}
function seeded(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
function probabilities(probs=[.5,.3,.15,.05]){if(probs.length!==4||probs.some(x=>!Number.isFinite(x)||x<0)||Math.abs(probs.reduce((a,b)=>a+b,0)-1)>1e-9)throw new RangeError('등급 확률의 합은 100%여야 합니다.');return probs;}
function drawGrade(rng,probs){let r=rng();for(let i=0;i<4;i++){r-=probs[i];if(r<0)return GRADES[i];}return 'S';}
function rollEngraving(lines,lock,pool,rng=Math.random,probs=[.5,.3,.15,.05]){
 probabilities(probs);if(pool.length<3||new Set(pool.map(x=>x.name)).size!==pool.length)throw new RangeError('서로 다른 옵션 후보가 3개 이상 필요합니다.');
 if(lock!==null&&(!Number.isInteger(lock)||lock<0||lock>2||!lines[lock]))throw new RangeError('잠금은 존재하는 한 줄만 선택할 수 있습니다.');
 const keep=lock===null?null:lines[lock],available=pool.filter(x=>!keep||x.name!==keep.name),out=[];
 for(let i=0;i<3;i++){
  if(i===lock){out.push({...keep});continue;}
  const option=available.splice(Math.floor(rng()*available.length),1)[0];
  out.push({...option,grade:drawGrade(rng,probs),quality:1+Math.floor(rng()*5)});
 }
 return out;
}
function choose(n,k){if(k<0||k>n)return 0;let r=1;for(let i=1;i<=k;i++)r=r*(n-k+i)/i;return r;}
function distribution(pool,preferred,count,probs){
 const key=JSON.stringify([pool,preferred,count,probs]);if(cache.has(key))return cache.get(key);
 const map=new Map();
 for(let j=0;j<=Math.min(count,preferred);j++){
  const h=choose(preferred,j)*choose(pool-preferred,count-j)/choose(pool,count);if(!h)continue;
  const visit=(ranks,p)=>{if(ranks.length===j){const a=ranks.concat(Array(count-j).fill(-1)).sort((a,b)=>b-a),id=a.join(',');const old=map.get(id);if(old)old.p+=p;else map.set(id,{ranks:a,p});return;}
   for(let g=0;g<4;g++)if(probs[g])visit(ranks.concat(g),p*probs[g]);};visit([],h);
 }
 const out=Array.from(map.values());cache.set(key,out);return out;
}
function ranksMeet(ranks,goal){return goal.every((g,i)=>ranks[i]!==undefined&&ranks[i]>=g);}
function rankAnalysis(config){
 const goals=normalizeGoals(config.goals||config.grades||[]),goal=goals.map(x=>RANK[x.grade]);
 const pool=finite(config.pool,'옵션 후보',3),preferred=finite(config.preferred,'선호 옵션'),cost=finite(config.cost,'각인 비용',1),lockMultiplier=finite(config.lockMultiplier??10,'잠금 배율',1),probs=probabilities(config.probs);
 if(!Number.isInteger(pool)||!Number.isInteger(preferred)||preferred>pool||preferred<goal.length)throw new RangeError('목표 수 이상으로 선호 옵션을 선택해 주세요.');
 if(!goal.length)return{meanGold:0,unlockedMean:0,lockedMean:0,unlockedProbability:1,lockedProbability:1,first:[],second:[],goals};
 const first=distribution(pool,preferred,3,probs).filter(x=>x.ranks[0]>=goal[0]),p1=first.reduce((a,x)=>a+x.p,0);
 const second=distribution(pool-1,preferred-1,2,probs).filter(x=>ranksMeet(x.ranks,goal.slice(1))),p2=second.reduce((a,x)=>a+x.p,0);
 const held=config.start==='first';
 if((!held&&p1===0)||p2===0)throw new RangeError('현재 확률로 목표를 달성할 수 없습니다.');
 const finished=first.filter(x=>ranksMeet(x.ranks,goal)).reduce((a,x)=>a+x.p,0),unlockedMean=held?0:cost/p1,lockedMean=goal.length>1?(held?1:1-finished/p1)*cost*lockMultiplier/p2:0;
 return{meanGold:unlockedMean+lockedMean,unlockedMean,lockedMean,unlockedProbability:p1,lockedProbability:p2,first,second,goals,cost,lockMultiplier,goal,held};
}
function rankBudget(config,budget){
 budget=finite(budget,'골드 한도');const a=rankAnalysis(config);
 if(!a.goals.length||(a.held&&a.goals.length===1))return{probability:1,meanGold:a.meanGold,expectedSpent:0};
 const success=(p,n)=>n<=0?0:p>=1?1:-Math.expm1(n*Math.log1p(-p)),lockedCost=a.cost*a.lockMultiplier;
 if(a.held){const q=success(a.lockedProbability,Math.floor(budget/lockedCost));return{probability:q,meanGold:a.meanGold,expectedSpent:lockedCost*q/a.lockedProbability};}
 const n=Math.floor(budget/a.cost),p=a.unlockedProbability,q=a.first.filter(x=>ranksMeet(x.ranks,a.goal)).reduce((v,x)=>v+x.p,0)/p;
 let probability=q*success(p,n),expectedSpent=a.cost*success(p,n)/p;
 if(q<1)for(let k=1;k<=n;){
  const m=Math.floor((budget-k*a.cost)/lockedCost),last=Math.min(n,Math.floor((budget-m*lockedCost)/a.cost));
  const tail=p>=1?(k===1?1:0):Math.exp((k-1)*Math.log1p(-p));
  // Remaining mass below machine precision cannot affect the displayed probability.
  if(tail<Number.EPSILON)break;
  const mass=tail*success(p,last-k+1),v=success(a.lockedProbability,m);
  probability+=(1-q)*mass*v;expectedSpent+=(1-q)*mass*lockedCost*v/a.lockedProbability;k=last+1;
 }
 return{probability:Math.max(0,Math.min(1,probability)),meanGold:a.meanGold,expectedSpent};
}
function equipmentFromMix(mix){
 const rarities=Object.keys(COSTS),weights=rarities.map(k=>mix?.[k]??0);
 if(!mix||Object.keys(mix).some(k=>!rarities.includes(k))||weights.some(v=>!Number.isFinite(v)||v<0)||Math.abs(weights.reduce((a,b)=>a+b,0)-100)>1e-8)throw new RangeError('장비 등급 분포의 합은 100%여야 합니다.');
 const raw=weights.map(v=>v*9/100),counts=raw.map(Math.floor),order=rarities.map((_,i)=>i).sort((a,b)=>(raw[b]-counts[b])-(raw[a]-counts[a])||a-b);
 const remaining=9-counts.reduce((a,b)=>a+b,0);for(let n=0;n<remaining;n++)counts[order[n]]++;
 const items=rarities.flatMap((k,i)=>Array(counts[i]).fill(k)).reverse(),equipment={};
 for(const part of PIECES){const row=Object.fromEntries(rarities.map(k=>[k,0]));for(let n=0;n<part.count;n++)row[items.shift()]++;equipment[part.slot]=row;}
 return equipment;
}
function equipmentForTier(t){
 const rarities=Object.keys(COSTS),equipment=t.rarity==='mixed'?(t.equipment||equipmentFromMix(t.rarityMix)):Object.fromEntries(PIECES.map(p=>[p.slot,Object.fromEntries(rarities.map(k=>[k,k===t.rarity?p.count:0]))]));
 if(t.rarity!=='mixed'&&!rarities.includes(t.rarity))throw new RangeError('장비 등급을 확인해 주세요.');
 for(const p of PIECES){const row=equipment[p.slot];if(!row||Object.keys(row).some(k=>!rarities.includes(k))||rarities.some(k=>!Number.isSafeInteger(row[k])||row[k]<0)||Object.values(row).reduce((a,b)=>a+b,0)!==p.count)throw new RangeError(p.slot+' 장비 개수의 합은 '+p.count+'개여야 합니다.');}
 return equipment;
}
function geometric(p,rng){if(p>=1)return 1;return 1+Math.floor(Math.log(Math.max(Number.MIN_VALUE,Math.min(1-Number.EPSILON,rng())))/Math.log1p(-p));}
function select(outcomes,rng){let r=rng()*outcomes.reduce((a,x)=>a+x.p,0);for(const x of outcomes){r-=x.p;if(r<=0)return x;}return outcomes[outcomes.length-1];}
function rankSample(config,rng=Math.random,positionRng){
 const a=rankAnalysis(config);if(!a.goals.length)return{gold:0,segments:[],ranks:[-1,-1,-1]};
 const segments=a.held?[]:[{count:geometric(a.unlockedProbability,rng),unit:a.cost,type:'engraving'}];let ranks=a.held?[a.goal[0],-1,-1]:select(a.first,rng).ranks;
 let physicalRanks=positionRng?shuffled(ranks,positionRng):null;
 if(!ranksMeet(ranks,a.goal)){
  segments.push({count:geometric(a.lockedProbability,rng),unit:a.cost*a.lockMultiplier,type:'engraving'});const second=select(a.second,rng).ranks;
  if(physicalRanks){const lock=physicalRanks.indexOf(ranks[0]),others=shuffled(second,positionRng);let j=0;physicalRanks=physicalRanks.map((r,i)=>i===lock?r:others[j++]);}
  ranks=[ranks[0],...second].sort((a,b)=>b-a);
 }
 return{gold:segments.reduce((s,x)=>s+x.count*x.unit,0),segments,ranks,...(physicalRanks?{physicalRanks}:{})};
}
function shuffled(a,rng){const b=[...a];for(let i=b.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[b[i],b[j]]=[b[j],b[i]];}return b;}
function typeConfig(c){const n=c.preferredCount;if(!Number.isInteger(n)||n<1||n>3)throw Error('선호 옵션 목표는 1~3개입니다.');return {...c,goals:['S',...Array(n-1).fill('C')],probs:probabilities(c.probs)};}
function typeAnalysis(c){return rankAnalysis(typeConfig(c));}
function typeBudget(c,budget){return rankBudget(typeConfig(c),budget);}
function sampleTypeJob(c,rng=Math.random){const g=rankSample(typeConfig(c),rng,rng);return {...g,lines:g.physicalRanks.map((r,i)=>({name:String(i),preferred:r>=0,grade:r>=0?GRADES[r]:drawGrade(rng,probabilities(c.probs)),quality:1+Math.floor(rng()*5)}))};}
function matches(line,g){return RANK[line.grade]>=RANK[g.grade]&&(g.quality===null||line.quality<=g.quality);}
function matchGoals(lines,goals,wanted,quality=true){
 const gs=normalizeGoals(goals),eligible=lines.map((line,index)=>({line,index})).filter(x=>!wanted||wanted.has(x.line.name));
 const visit=(i,used,out)=>{if(i===gs.length)return out;for(const x of eligible)if(!used.has(x.index)&&RANK[x.line.grade]>=RANK[gs[i].grade]&&(!quality||gs[i].quality===null||x.line.quality<=gs[i].quality)){const next=visit(i+1,new Set([...used,x.index]),out.concat({goal:gs[i],...x}));if(next)return next;}return null;};return visit(0,new Set(),[]);
}
function rollBox(lines,lock=null,rng=Math.random,probs=[.5,.3,.15,.05]){probabilities(probs);if(lines.length!==3)throw Error('3개 옵션을 먼저 각인해 주세요.');if(lock!==null&&(!Number.isInteger(lock)||lock<0||lock>2))throw Error('박스 잠금은 한 줄만 가능합니다.');return lines.map((l,i)=>i===lock?{...l}:{...l,grade:drawGrade(rng,probs),quality:1+Math.floor(rng()*5)});}
function maskFor(l,gs){return gs.reduce((m,g,i)=>m|(matches(l,g)?1<<i:0),0);}
function maskMatch(masks,goalCount){const visit=(i,used)=>{if(i===goalCount)return true;for(let j=0;j<masks.length;j++)if(!(used>>j&1)&&(masks[j]>>i&1)&&visit(i+1,used|1<<j))return true;return false;};return visit(0,0);}
function enumerateMasks(dist,n,fn,prefix=[],p=1){if(!n){fn(prefix,p);return;}for(const x of dist)enumerateMasks(dist,n-1,fn,prefix.concat(x.mask),p*x.p);}
const boxCache=new Map();
function boxPlan({goals,preferredLines,probs=[.5,.3,.15,.05]}){
 const gs=normalizeGoals(goals);probabilities(probs);if(!Number.isInteger(preferredLines)||preferredLines<gs.length||preferredLines>3)throw Error('박스 목표 수 이상으로 선호 옵션을 확보해야 합니다.');
 const key=JSON.stringify([gs,preferredLines,probs]);if(boxCache.has(key))return boxCache.get(key);
 const weights=new Map();for(let g=0;g<4;g++)for(let q=1;q<=5;q++){const mask=maskFor({grade:GRADES[g],quality:q},gs);weights.set(mask,(weights.get(mask)||0)+probs[g]/5);}const dist=[...weights].map(([mask,p])=>({mask,p})).filter(x=>x.p>0);
 const priority=gs.map((g,i)=>({i,p:probs.reduce((n,p,k)=>n+(k>=RANK[g.grade]?p:0),0)*(g.quality??5)/5})).sort((a,b)=>a.p-b.p||a.i-b.i);
 const pick=masks=>{for(const g of priority){const i=masks.findIndex(m=>m>>g.i&1);if(i>=0)return i;}return null;};
 const lockedP=new Map();for(const {mask} of dist)if(mask){let p=0;enumerateMasks(dist,preferredLines-1,(rest,w)=>{if(maskMatch([mask,...rest],gs.length))p+=w;});lockedP.set(mask,Math.min(1,p));}
 const events=[];let eventP=0,successP=0,continuation=0;
 enumerateMasks(dist,preferredLines,(masks,p)=>{const done=maskMatch(masks,gs.length),lock=gs.length>1?pick(masks):null;if(done)successP+=p;if(done||lock!==null){let mask=0;if(!done){mask=masks[lock];const q=lockedP.get(mask);if(!q)throw Error('현재 확률로 박스 목표를 달성할 수 없습니다.');continuation+=p*5/q;}events.push({p,mask,done});eventP+=p;}});
 if(!successP||!eventP)throw Error('현재 확률로 박스 목표를 달성할 수 없습니다.');
 const fromFailure=(1+continuation)/eventP,plan={goals:gs,preferredLines,dist,lockedP,events,eventP:Math.min(1,eventP),successP:Math.min(1,successP),pick,fromFailure,randomInitialMeanBoxes:Math.max(0,fromFailure-1)};
 if(!Number.isFinite(fromFailure)||fromFailure>1e12)throw Error('예상 박스 소모가 계산 한도(1조 개)를 넘습니다. 목표나 확률을 조정해 주세요.');boxCache.set(key,plan);return plan;
}
function boxAnalysis(c){if(!normalizeGoals(c.goals||[]).length)return {randomInitialMeanBoxes:0,meanBoxes:0};const ls=c.lines?.filter(l=>l.preferred),p=boxPlan({...c,preferredLines:ls?ls.length:c.preferredLines});let meanBoxes=p.fromFailure;if(ls){const masks=ls.map(l=>maskFor(l,p.goals));if(maskMatch(masks,p.goals.length))meanBoxes=0;else{const lock=p.goals.length>1?p.pick(masks):null;if(lock!==null)meanBoxes=5/p.lockedP.get(masks[lock]);}}return {randomInitialMeanBoxes:p.randomInitialMeanBoxes,meanBoxes,policy:'조건 한 줄 충족 즉시 한 줄 잠금 · 잠금 5개 · 최적화 정책 아님'};}
function chooseBoxLock(lines,goals,wanted,probs){const ls=lines.map((l,i)=>({l,i})).filter(x=>!wanted||wanted.has(x.l.name)),p=boxPlan({goals,preferredLines:ls.length,probs});if(p.goals.length<2)return null;const j=p.pick(ls.map(x=>maskFor(x.l,p.goals)));return j===null?null:ls[j].i;}
function sampleBoxJob({goals,lines,probs},rng=Math.random){
 const gs=normalizeGoals(goals||[]);if(!gs.length)return {boxNormalUses:0,boxLockedUses:0,boxesUsed:0};const ls=lines.filter(x=>x.preferred),p=boxPlan({goals:gs,preferredLines:ls.length,probs}),masks=ls.map(l=>maskFor(l,gs));
 let boxNormalUses=0,boxLockedUses=0;if(!maskMatch(masks,gs.length)){const lock=gs.length>1?p.pick(masks):null;if(lock!==null)boxLockedUses=geometric(p.lockedP.get(masks[lock]),rng);else{boxNormalUses=geometric(p.eventP,rng);const event=select(p.events,rng);if(!event.done)boxLockedUses=geometric(p.lockedP.get(event.mask),rng);}}
 const boxesUsed=boxNormalUses+5*boxLockedUses;if(!Number.isSafeInteger(boxesUsed))throw Error('박스 표본 소모가 계산 한도를 초과합니다.');return {boxNormalUses,boxLockedUses,boxesUsed};
}
function itemsFromEquipment(t,count=3){const e=equipmentForTier(t);return PIECES.flatMap(p=>Object.entries(e[p.slot]).flatMap(([rarity,n])=>Array.from({length:n},()=>({slot:p.slot,rarity,preferredCount:count}))));}
function validateItems(items){if(!Array.isArray(items)||items.length!==9)throw Error('목표 장비는 총 9부위여야 합니다.');for(const p of PIECES)if(items.filter(x=>x.slot===p.slot).length!==p.count)throw Error('무기 1·방어구 5·장신구 3개를 맞춰 주세요.');for(const x of items)if(!Object.hasOwn(COSTS,x.rarity)||!Number.isInteger(x.preferredCount)||x.preferredCount<1||x.preferredCount>3)throw Error('장비 등급·선호 목표를 확인해 주세요.');return items;}
function defaultSettings(){
 const specs=[['최상위',.001,500000000,10000000,['epic','epic','epic','epic','epic','epic','unique','unique','unique'],3,true],['상위',.099,120000000,3900000,['epic',...Array(8).fill('unique')],3,true],['중상위',.3,39000000,1300000,['unique','unique','unique','unique','rare','rare','rare','rare','unique'],2,true],['중하위',.3,20000000,650000,['unique',...Array(7).fill('rare'),'magic'],2,false],['하위',.3,0,0,Array(9).fill('rare'),1,false]];
 return {schema:7,modelRevision:4,poolSize:80,ratio:10,lockMultiplier:10,costs:{...COSTS},probs:[.5,.3,.15,.05],boxSera:500,users:100000,days:84,initialPct:100,dailyPct:60,samples:500,seed:97531,tiers:specs.map(([name,share,initialGold,income,rarities,n,active],ti)=>({name,share,initialGold,income,active,boxGoals:[],items:rarities.map((rarity,i)=>({slot:i===0?'weapon':i<6?'armor':'acc',rarity,preferredCount:ti===2&&i===8?3:n}))}))};
}
function migrateSettings(saved){
 const base=defaultSettings();if(!saved)return {settings:base,notice:''};if(saved.schema===7)return {settings:saved.settings,notice:''};if(![5,6].includes(saved.schema))throw Error('지원하지 않는 저장 버전입니다.');const old=saved.settings||{},s={...base};
 for(const k of ['poolSize','ratio','lockMultiplier','costs','probs','boxSera','users','days','initialPct','dailyPct','samples','seed'])if(old[k]!==undefined)s[k]=old[k];
 const oldIncome=[5000000,2500000,1300000,750000,0],oldGold=[150000000,75000000,39000000,22500000,0];if(old.dailyPct===50)s.dailyPct=60;
 if(Array.isArray(old.tiers))s.tiers=old.tiers.map((t,i)=>{const d=base.tiers.find(x=>x.name===t.name)||base.tiers[Math.min(i,4)],di=base.tiers.indexOf(d),result={name:t.name,share:t.share,income:t.income===oldIncome[di]?d.income:t.income,initialGold:t.initialGold??t.income*(old.savedDays??30),active:di>=3?false:t.active!==false,boxGoals:[]};if(result.initialGold===oldGold[di])result.initialGold=d.initialGold;const legacy={...t};if(t.rarity==='mixed'&&!t.equipment)legacy.equipment=equipmentFromMix(t.rarityMix);const items=itemsFromEquipment(legacy,di===2?2:di<2?3:1),counts=xs=>Object.keys(COSTS).map(k=>xs.filter(x=>x.rarity===k).length).join('/'),oldCounts=['0/0/3/6','0/0/8/1','0/5/4/0','1/7/1/0','0/9/0/0'];const stock=oldCounts[di].split('/').map(Number),stockItems=itemsFromEquipment({rarity:'mixed',equipment:equipmentFromMix(Object.fromEntries(Object.keys(COSTS).map((k,j)=>[k,stock[j]*100/9])))},1),same=items.every((x,j)=>x.slot===stockItems[j].slot&&x.rarity===stockItems[j].rarity);result.items=same?JSON.parse(JSON.stringify(d.items)):items;return result;});
 return {settings:s,notice:'구버전 원본을 보존했습니다. 기존 기본값은 새 명세로 갱신하고 사용자 금액·구성은 유지했습니다. 옛 등급 목표는 새 종류 개수 목표로 대체했으며 박스는 미사용입니다. 유저층·예산 설정에서 확인하거나 기본값을 복원할 수 있습니다.'};
}
function validateSettings(s){
 const integer=(x,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(x)&&x>=min&&x<=max;
 for(const [k,min,max] of [['poolSize',3,200],['users',1,1e8],['days',1,730],['samples',1,5000],['initialPct',0,100],['dailyPct',0,100],['lockMultiplier',1,1000],['boxSera',1,1e9]])if(!integer(s[k],min,max))throw Error(k+' 설정 범위를 확인해 주세요.');
 if(!Number.isFinite(s.ratio)||s.ratio<.1||s.ratio>100||Math.abs(s.ratio*10-Math.round(s.ratio*10))>1e-7)throw Error('선호 비율은 0.1~100%, 소수점 한 자리입니다.');probabilities(s.probs);for(const k of Object.keys(COSTS))if(!integer(s.costs[k],1,1e10))throw Error('각인 비용을 확인해 주세요.');
 if(!Array.isArray(s.tiers)||!s.tiers.length||s.tiers.length>10)throw Error('유저층 설정을 확인해 주세요.');let share=0;for(const t of s.tiers){if(typeof t.name!=='string'||t.name.length>40||!Number.isFinite(t.share)||t.share<0||t.share>1||!integer(t.initialGold,0,1e12)||!integer(t.income,0,1e10))throw Error('유저층 인원·금액을 확인해 주세요.');share+=t.share;validateItems(t.items);const goals=normalizeGoals(t.boxGoals||[]);if(t.active!==false){for(const x of t.items){typeAnalysis({pool:s.poolSize,preferred:Math.max(1,Math.round(s.poolSize*s.ratio/100)),preferredCount:x.preferredCount,cost:s.costs[x.rarity],lockMultiplier:s.lockMultiplier,probs:s.probs});if(goals.length>x.preferredCount)throw Error(t.name+': 박스 목표 줄 수가 장비의 선호 목표 개수보다 많습니다.');if(goals.length)boxAnalysis({goals,preferredLines:x.preferredCount,probs:s.probs});}}}if(share>1+1e-9)throw Error('유저층 비중 합계는 100% 이하여야 합니다.');return s;
}
function runEconomy(s){
 validateSettings(s);const {users,days,samples}=s,tiers=[],daily=Array.from({length:days},()=>({engravingGold:0}));let initialGold=0,inflow=0;
 for(let ti=0;ti<s.tiers.length;ti++){
  const t=s.tiers[ti],population=users*t.share,scale=population/samples,goals=normalizeGoals(t.boxGoals||[]),out={...t,population,initialGold:population*t.initialGold,inflow:population*t.income*days,engravingGold:0,boxNormalUses:0,boxLockedUses:0,boxesUsed:0,gradeCompletion:0,boxCompletion:goals.length?0:null,dailyEngraving:Array(days).fill(0),itemCompletion:Array(9).fill(0),boxItemCompletion:Array(9).fill(0)};initialGold+=out.initialGold;inflow+=out.inflow;
  if(t.active!==false&&population>0){const rng=seeded((s.seed??97531)+ti*1013),brng=seeded((s.seed??97531)+ti*1013+991),configs=t.items.map(x=>({pool:s.poolSize,preferred:Math.max(1,Math.round(s.poolSize*s.ratio/100)),preferredCount:x.preferredCount,cost:s.costs[x.rarity],lockMultiplier:s.lockMultiplier,probs:s.probs}));
   for(let u=0;u<samples;u++){
    const jobs=configs.map(c=>sampleTypeJob(c,rng));let money=Math.round(t.initialGold*s.initialPct),item=0,segment=0,paid=0;
    for(let d=0;d<days;d++){money+=Math.round(t.income*s.dailyPct);let spent=0;
     while(item<9){const job=jobs[item];if(segment<job.segments.length){const seg=job.segments[segment],take=Math.min(seg.count-paid,Math.floor(money/(seg.unit*100)));money-=take*seg.unit*100;spent+=take*seg.unit;paid+=take;if(paid<seg.count)break;segment++;paid=0;continue;}
      out.itemCompletion[item]++;item++;segment=0;
     }
     out.engravingGold+=spent*scale;out.dailyEngraving[d]+=spent*scale;daily[d].engravingGold+=spent*scale;
    }
    // Unlimited sera/time: all-nine finishers use boxes on all pieces; otherwise
    // the deadline includes every completed piece, never an unfinished one.
    if(goals.length){const targets=Array.from({length:item},(_,i)=>i);for(const i of targets){const box=sampleBoxJob({goals,lines:jobs[i].lines,probs:s.probs},brng);out.boxNormalUses+=box.boxNormalUses*scale;out.boxLockedUses+=box.boxLockedUses*scale;out.boxItemCompletion[i]++;}}
    if(item===9){out.gradeCompletion++;if(goals.length)out.boxCompletion++;}
   }out.gradeCompletion/=samples;if(goals.length)out.boxCompletion/=samples;out.itemCompletion=out.itemCompletion.map(n=>n/samples);out.boxItemCompletion=out.boxItemCompletion.map(n=>n/samples);
  }
  out.boxesUsed=out.boxNormalUses+5*out.boxLockedUses;out.seraSpent=out.boxesUsed*s.boxSera;out.goldSpent=out.engravingGold;out.perUserGold=population?out.goldSpent/population:0;out.personalConsumptionRate=t.initialGold+t.income*days?out.perUserGold/(t.initialGold+t.income*days):null;tiers.push(out);
 }
 const engravingGold=tiers.reduce((n,t)=>n+t.engravingGold,0),boxesUsed=tiers.reduce((n,t)=>n+t.boxesUsed,0);for(const t of tiers)t.spendingShare=engravingGold?t.engravingGold/engravingGold:0;
 return {tiers,daily,days,users,samples,engravingGold,goldSpent:engravingGold,periodGoldSpent:engravingGold,firstDayGoldSpent:daily[0].engravingGold,initialGold,inflow,totalSupply:initialGold+inflow,boxesUsed,seraSpent:boxesUsed*s.boxSera,boxNormalUses:tiers.reduce((n,t)=>n+t.boxNormalUses,0),boxLockedUses:tiers.reduce((n,t)=>n+t.boxLockedUses,0),firstDayConsumptionRate:initialGold?daily[0].engravingGold/initialGold:null,periodConsumptionRate:inflow?engravingGold/inflow:null,totalSupplyConsumptionRate:initialGold+inflow?engravingGold/(initialGold+inflow):null};
}
return {RANK,GRADES,COSTS,PIECES,normalizeGoals,assignGoals:matchGoals,meetsGrades:(l,g,w)=>matchGoals(l,g,w,false)!==null,meetsQuality:(l,g,w)=>matchGoals(l,g,w,true)!==null,seeded,rollEngraving,rollBox,rollQuality:rollBox,typeAnalysis,gradeAnalysis:typeAnalysis,budgetAnalysis:typeBudget,sampleTypeJob,sampleGradeJob:sampleTypeJob,boxAnalysis,sampleBoxJob,chooseBoxLock,geometric,finite,runEconomy,equipmentFromMix,equipmentForTier,defaultSettings,migrateSettings,validateSettings,validateItems,itemsFromEquipment};
});
