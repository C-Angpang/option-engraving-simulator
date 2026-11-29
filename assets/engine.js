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
  if(q!==null&&![1,2,3].includes(q))throw new RangeError('수치 목표는 1·2·3·X 중 선택해 주세요.');
  result.push({grade:g,quality:q,index});
 });
 return result.sort((a,b)=>RANK[b.grade]-RANK[a.grade]||a.index-b.index);
}
function assignGoals(lines,goals,wanted){
 const gs=normalizeGoals(goals),eligible=lines.map((line,index)=>({line,index})).filter(x=>!wanted||wanted.has(x.line.name));
 eligible.sort((a,b)=>RANK[b.line.grade]-RANK[a.line.grade]||a.index-b.index);
 if(gs.length>eligible.length||gs.some((g,i)=>RANK[eligible[i].line.grade]<RANK[g.grade]))return null;
 return gs.map((goal,i)=>({goal,line:eligible[i].line,index:eligible[i].index}));
}
function meetsGrades(lines,goals,wanted){return assignGoals(lines,goals,wanted)!==null;}
function meetsQuality(lines,goals,wanted){const a=assignGoals(lines,goals,wanted);return a!==null&&a.every(x=>x.goal.quality===null||x.line.quality<=x.goal.quality);}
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
  out.push({...option,grade:drawGrade(rng,probs),quality:1+Math.floor(rng()*10)});
 }
 return out;
}
function rollQuality(lines,rng=Math.random){if(lines.length!==3)throw new RangeError('3개 옵션을 먼저 각인해 주세요.');return lines.map(x=>({...x,quality:1+Math.floor(rng()*10)}));}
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
function gradeAnalysis(config){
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
function budgetAnalysis(config,budget){
 budget=finite(budget,'골드 한도');const a=gradeAnalysis(config);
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
function sampleGradeJob(config,rng=Math.random,positionRng){
 const a=gradeAnalysis(config);if(!a.goals.length)return{gold:0,segments:[],ranks:[-1,-1,-1]};
 const segments=a.held?[]:[{count:geometric(a.unlockedProbability,rng),unit:a.cost,type:'engraving'}];let ranks=a.held?[a.goal[0],-1,-1]:select(a.first,rng).ranks;
 let physicalRanks=positionRng?shuffled(ranks,positionRng):null;
 if(!ranksMeet(ranks,a.goal)){
  segments.push({count:geometric(a.lockedProbability,rng),unit:a.cost*a.lockMultiplier,type:'engraving'});const second=select(a.second,rng).ranks;
  if(physicalRanks){const lock=physicalRanks.indexOf(ranks[0]),others=shuffled(second,positionRng);let j=0;physicalRanks=physicalRanks.map((r,i)=>i===lock?r:others[j++]);}
  ranks=[ranks[0],...second].sort((a,b)=>b-a);
 }
 return{gold:segments.reduce((s,x)=>s+x.count*x.unit,0),segments,ranks,...(physicalRanks?{physicalRanks}:{})};
}
function qualityAnalysis(input){
 const goals=normalizeGoals(input),active=goals.filter(x=>x.quality!==null),p=active.reduce((s,x)=>s*x.quality/10,1);
 return{probability:p,meanBoxes:active.length?1/p:0,randomInitialMeanBoxes:active.length?(1-p)/p:0,active:active.length};
}
function validateSecondGoals(first,second=[]){
 const a=normalizeGoals(first),b=normalizeGoals(second);
 if(b.length&&(b.length<a.length||a.some((g,i)=>RANK[b[i].grade]<RANK[g.grade]||(g.quality!==null&&(b[i].quality===null||b[i].quality>g.quality)))))throw new RangeError('2차 목표는 1차의 옵션 수·최소 등급·수치 목표를 유지하거나 높여 주세요.');
 return b;
}
function stateOrder(state){return [0,1,2].sort((a,b)=>state.ranks[b]-state.ranks[a]||a-b);}
function stateMeetsQuality(state,goals){const order=stateOrder(state);return goals.every((g,i)=>state.ranks[order[i]]>=RANK[g.grade]&&(g.quality===null||state.qualities[order[i]]<=g.quality));}
function successfulQualities(state,goals,rng){
 const bounds=[10,10,10],order=stateOrder(state);goals.forEach((g,i)=>{bounds[order[i]]=g.quality??10;});
 return {...state,qualities:bounds.map(n=>1+Math.floor(rng()*n))};
}
function shuffled(ranks,rng){const out=[...ranks];for(let i=out.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function sampleUpgradeJob(config,state,rng=Math.random,qualityRng=rng){
 const a=gradeAnalysis(config),order=stateOrder(state);
 if(ranksMeet(order.map(i=>state.ranks[i]),a.goal))return{gold:0,segments:[],state:{ranks:[...state.ranks],qualities:[...state.qualities]}};
 const lock=order[0];let segments,next;
 if(state.ranks[lock]>=a.goal[0]){
  segments=[{count:geometric(a.lockedProbability,rng),unit:a.cost*a.lockMultiplier,type:'engraving'}];
  const others=shuffled(select(a.second,rng).ranks,qualityRng);let j=0;
  next={ranks:state.ranks.map((r,i)=>i===lock?r:others[j++]),qualities:state.qualities.map((q,i)=>i===lock?q:1+Math.floor(qualityRng()*10))};
 }else{
  const g=sampleGradeJob(config,rng,qualityRng);segments=g.segments;next={ranks:g.physicalRanks,qualities:[0,1,2].map(()=>1+Math.floor(qualityRng()*10))};
 }
 return{gold:segments.reduce((n,s)=>n+s.count*s.unit,0),segments,state:next};
}
function purchaseBox(account,settings){
 if(!['sera','auction'].includes(settings.route))throw new RangeError('박스 구매 경로를 선택해 주세요.');
 const gold=finite(settings.boxGold,'박스 경매장 가격',1),sera=finite(settings.boxSera,'박스 세라 가격',1);
 if((account.inventory||0)>0)account.inventory--;
 else if(settings.route==='auction'){if((account.goldBudget||0)<gold)return false;account.goldBudget-=gold;account.auctionGold=(account.auctionGold||0)+gold;}
 else{if((account.seraBudget||0)<sera)return false;account.seraBudget-=sera;account.seraSpent=(account.seraSpent||0)+sera;}
 account.boxesUsed=(account.boxesUsed||0)+1;return true;
}
function runEconomy(s){
 const poolSize=finite(s.poolSize??80,'옵션 후보 수',3);if(!Number.isInteger(poolSize)||poolSize>200)throw new RangeError('옵션 후보 수는 3~200개 정수로 입력해 주세요.');
 const users=finite(s.users,'유저 수'),days=finite(s.days,'기간',1),samples=finite(s.samples??500,'표본 수',1);
 if(!Number.isInteger(days)||!Number.isInteger(samples)||days>730||samples>5000)throw new RangeError('기간은 730일, 표본은 5,000개 이내 정수로 입력해 주세요.');
 const initial=finite(s.initialPct??100,'초기 투자 비율')/100,dailyPct=finite(s.dailyPct??50,'일일 투자 비율')/100,ratio=finite(s.ratio??10,'선호 비율')/100;
 if(initial>1||dailyPct>1||ratio>1||!ratio)throw new RangeError('비율을 0~100% 범위로 입력해 주세요.');
 if(!Array.isArray(s.tiers)||s.tiers.reduce((n,t)=>n+finite(t.share,'유저층 비중'),0)>1+1e-9)throw new RangeError('유저층 비중 합계는 100% 이하여야 합니다.');
 const costs={...COSTS,...s.costs},route=s.route||'sera',boxGold=finite(s.boxGold??250000,'박스 골드 가격',1),boxSera=finite(s.boxSera??500,'박스 세라 가격',1);
 if(!['sera','auction'].includes(route))throw new RangeError('박스 구매 경로를 확인해 주세요.');
 const totals={engravingGold:0,auctionGold:0,seraSpent:0,boxesUsed:0},daily=Array.from({length:days},()=>({...totals})),tiers=[];let initialGold=0,inflow=0;
 for(let ti=0;ti<s.tiers.length;ti++){
  const t=s.tiers[ti],income=finite(t.income,'일일 수급'),population=users*t.share,scale=population/samples,active=t.active!==false,goals=normalizeGoals(t.goals||[]),qa=qualityAnalysis(goals),secondGoals=validateSecondGoals(goals,t.secondGoals||[]);
  if(active&&!goals.length)throw new RangeError('등급 목표를 확인해 주세요.');
  const equipment=equipmentForTier(t),ownedGold=finite(t.initialGold??income*finite(s.savedDays??0,'초기 보유 일수'),'초기 보유 골드');
  if(ownedGold>Number.MAX_SAFE_INTEGER/100||Math.round(ownedGold*initial*100)+days*Math.round(income*dailyPct*100)>Number.MAX_SAFE_INTEGER)throw new RangeError('초기 보유 골드와 기간 투자 예산이 계산 한도를 초과합니다. 금액이나 기간을 줄여 주세요.');
  const out={...t,active,equipment,qualityMeanBoxes:9*qa.randomInitialMeanBoxes,dailyEngraving:Array(days).fill(0),population,initialGold:population*ownedGold,inflow:population*income*days,engravingGold:0,auctionGold:0,seraSpent:0,boxesUsed:0,gradeCompletion:0,qualityCompletion:null,participants:0,qualityFinished:0};
  out.stages=[goals,...(secondGoals.length?[secondGoals]:[])].map(goals=>({goals,started:0,completion:0,gradeCompletion:0,qualityCompletion:null,engravingGold:0,auctionGold:0,seraSpent:0,boxesUsed:0,goldSpent:0,perUserGold:0,plannedBoxes:0}));
  initialGold+=out.initialGold;inflow+=out.inflow;
  if(!active||population===0){tiers.push(out);continue;}
  const configs=PIECES.flatMap(p=>Object.entries(equipment[p.slot]).flatMap(([rarity,count])=>Array.from({length:count},()=>({pool:poolSize,preferred:Math.max(1,Math.round(poolSize*ratio)),cost:costs[rarity],lockMultiplier:s.lockMultiplier??10,probs:s.probs,goals}))));
  configs.forEach(gradeAnalysis);
  if(secondGoals.length)configs.forEach(c=>gradeAnalysis({...c,goals:secondGoals}));
  if(configs.some(c=>c.cost*c.lockMultiplier*100>Number.MAX_SAFE_INTEGER)||boxGold*100>Number.MAX_SAFE_INTEGER)throw new RangeError('각인 또는 박스 비용이 계산 한도를 초과합니다.');
  const rng=seeded((s.seed??97531)+ti*1013),stateRng=seeded((s.seed??97531)+ti*1013+7919),upgradeRng=seeded((s.seed??97531)+ti*1013+104729);
  for(let u=0;u<samples;u++){
   const jobs=[],states=[],participating=qa.active>0;if(participating)out.participants++;
   for(const config of configs){
    const g=sampleGradeJob(config,rng,stateRng);g.segments.forEach((seg,i)=>jobs.push({...seg,stage:0,finish:i===g.segments.length-1?'grade':null}));
    if(participating){const count=rng()<qa.probability?0:geometric(qa.probability,rng);jobs.push({type:'quality',stage:0,count,finish:'quality'});out.stages[0].plannedBoxes+=count/samples;}
    states.push(successfulQualities({ranks:g.physicalRanks},goals,stateRng));
   }
   jobs.push({type:'marker',count:0,stage:0,finish:'stage'});
   if(secondGoals.length){
    const qb=qualityAnalysis(secondGoals);
    configs.forEach((c,i)=>{const g=sampleUpgradeJob({...c,goals:secondGoals},states[i],upgradeRng,stateRng);
     g.segments.forEach(seg=>jobs.push({...seg,stage:1}));jobs.push({type:'marker',count:0,stage:1,finish:'grade'});
     if(qb.active){const count=stateMeetsQuality(g.state,secondGoals)?0:geometric(qb.probability,upgradeRng);jobs.push({type:'quality',count,stage:1,finish:'quality'});out.stages[1].plannedBoxes+=count/samples;}
    });
    jobs.push({type:'marker',count:0,stage:1,finish:'stage'});
   }
   // Hundredths of gold retain integer-percent accrual at exact purchase boundaries.
   const a={goldUnits:Math.round(ownedGold*initial*100),seraBudget:Infinity,inventory:0,engravingGold:0,auctionGold:0,seraSpent:0,boxesUsed:0};let j=0,paid=0;const gradeDone=[0,0],qualityDone=[0,0];out.stages[0].started++;
   for(let d=0;d<days;d++){
    a.goldUnits+=Math.round(income*dailyPct*100);const before={...a};
    while(j<jobs.length){const job=jobs[j],left=job.count-paid,prior={...a};let take=0;
     if(job.type==='engraving'){
      take=Math.min(left,Math.floor(a.goldUnits/(job.unit*100)));a.goldUnits-=take*job.unit*100;a.engravingGold+=take*job.unit;
     }else if(job.type==='quality'){
      const free=Math.min(left,a.inventory);a.inventory-=free;take+=free;
      const key=route==='auction'?'goldUnits':'seraBudget',price=route==='auction'?boxGold:boxSera,budgetPrice=route==='auction'?price*100:price,paidBoxes=Math.min(left-free,Math.floor(a[key]/budgetPrice));
      take+=paidBoxes;a[key]-=paidBoxes*budgetPrice;a[route==='auction'?'auctionGold':'seraSpent']+=paidBoxes*price;a.boxesUsed+=take;
     }
     for(const k of Object.keys(totals))out.stages[job.stage][k]+=(a[k]-prior[k])*scale;
     paid+=take;if(paid<job.count)break;
     if(job.finish==='grade')gradeDone[job.stage]++;if(job.finish==='quality')qualityDone[job.stage]++;
     if(job.finish==='stage'){out.stages[job.stage].completion++;if(out.stages[job.stage+1])out.stages[job.stage+1].started++;}j++;paid=0;
    }
    for(const key of Object.keys(totals)){const amount=(a[key]-before[key])*scale;out[key]+=amount;daily[d][key]+=amount;if(key==='engravingGold')out.dailyEngraving[d]+=amount;}
   }
   if(gradeDone[0]===9)out.gradeCompletion++;
   if(participating&&qualityDone[0]===9)out.qualityFinished++;
   out.stages.forEach((stage,i)=>{if(gradeDone[i]===9)stage.gradeCompletion++;});
  }
  out.qualityCompletion=out.participants>0?out.qualityFinished/out.participants:null;
  out.gradeCompletion/=samples;
  out.stages.forEach(stage=>{stage.started/=samples;stage.completion/=samples;stage.gradeCompletion/=samples;stage.qualityCompletion=qualityAnalysis(stage.goals).active?stage.completion:null;stage.goldSpent=stage.engravingGold+stage.auctionGold;stage.perUserGold=stage.goldSpent/population;});
  for(const key of Object.keys(totals))totals[key]+=out[key];tiers.push(out);
 }
 const goldSpent=totals.engravingGold+totals.auctionGold,totalSupply=initialGold+inflow,firstDayGoldSpent=daily[0].engravingGold+daily[0].auctionGold;
 for(const t of tiers){t.goldSpent=t.engravingGold+t.auctionGold;t.perUserGold=t.population?t.goldSpent/t.population:0;t.spendingShare=goldSpent?t.goldSpent/goldSpent:0;t.periodConsumptionRate=t.inflow?t.goldSpent/t.inflow:null;}
 return{...totals,goldSpent,periodGoldSpent:goldSpent,firstDayGoldSpent,initialGold,inflow,totalSupply,days,users,samples,daily,tiers,
  firstDayConsumptionRate:initialGold?firstDayGoldSpent/initialGold:null,periodConsumptionRate:inflow?goldSpent/inflow:null,
  totalSupplyConsumptionRate:totalSupply?goldSpent/totalSupply:null,systemRemovalRate:inflow?totals.engravingGold/inflow:null};
}
return{RANK,GRADES,COSTS,PIECES,normalizeGoals,assignGoals,meetsGrades,meetsQuality,seeded,rollEngraving,rollQuality,gradeAnalysis,sampleGradeJob,sampleUpgradeJob,validateSecondGoals,qualityAnalysis,purchaseBox,geometric,finite,runEconomy,budgetAnalysis,equipmentFromMix,equipmentForTier};
});
