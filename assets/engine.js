(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Engraving=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const RANK={C:0,B:1,A:2,S:3},GRADES=['C','B','A','S'];
const COSTS={magic:5000,rare:10000,unique:30000,epic:50000};
const PIECES=[{slot:'weapon',count:1,pool:68},{slot:'armor',count:5,pool:38},{slot:'acc',count:3,pool:38}];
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
 if(p1===0||p2===0)throw new RangeError('현재 확률로 목표를 달성할 수 없습니다.');
 const finished=first.filter(x=>ranksMeet(x.ranks,goal)).reduce((a,x)=>a+x.p,0),unlockedMean=cost/p1,lockedMean=goal.length>1?(1-finished/p1)*cost*lockMultiplier/p2:0;
 return{meanGold:unlockedMean+lockedMean,unlockedMean,lockedMean,unlockedProbability:p1,lockedProbability:p2,first,second,goals,cost,lockMultiplier,goal};
}
function geometric(p,rng){if(p>=1)return 1;return 1+Math.floor(Math.log(Math.max(Number.MIN_VALUE,Math.min(1-Number.EPSILON,rng())))/Math.log1p(-p));}
function select(outcomes,rng){let r=rng()*outcomes.reduce((a,x)=>a+x.p,0);for(const x of outcomes){r-=x.p;if(r<=0)return x;}return outcomes[outcomes.length-1];}
function sampleGradeJob(config,rng=Math.random){
 const a=gradeAnalysis(config);if(!a.goals.length)return{gold:0,segments:[],ranks:[-1,-1,-1]};
 const count=geometric(a.unlockedProbability,rng),segments=[{count,unit:a.cost,type:'engraving'}];let ranks=select(a.first,rng).ranks;
 if(!ranksMeet(ranks,a.goal)){segments.push({count:geometric(a.lockedProbability,rng),unit:a.cost*a.lockMultiplier,type:'engraving'});ranks=[ranks[0],...select(a.second,rng).ranks].sort((a,b)=>b-a);}
 return{gold:segments.reduce((s,x)=>s+x.count*x.unit,0),segments,ranks};
}
function qualityAnalysis(input){
 const goals=normalizeGoals(input),active=goals.filter(x=>x.quality!==null),p=active.reduce((s,x)=>s*x.quality/10,1);
 return{probability:p,meanBoxes:active.length?1/p:0,randomInitialMeanBoxes:active.length?(1-p)/p:0,active:active.length};
}
function purchaseBox(account,settings){
 if(!['sera','auction'].includes(settings.route))throw new RangeError('박스 구매 경로를 선택해 주세요.');
 const gold=finite(settings.boxGold,'박스 경매장 가격',1),sera=finite(settings.boxSera,'박스 세라 가격',1);
 if((account.inventory||0)>0)account.inventory--;
 else if(settings.route==='auction'){if((account.goldBudget||0)<gold)return false;account.goldBudget-=gold;account.auctionGold=(account.auctionGold||0)+gold;}
 else{if((account.seraBudget||0)<sera)return false;account.seraBudget-=sera;account.seraSpent=(account.seraSpent||0)+sera;}
 account.boxesUsed=(account.boxesUsed||0)+1;return true;
}
return{RANK,GRADES,COSTS,PIECES,normalizeGoals,assignGoals,meetsGrades,meetsQuality,seeded,rollEngraving,rollQuality,gradeAnalysis,sampleGradeJob,qualityAnalysis,purchaseBox,geometric,finite};
});
