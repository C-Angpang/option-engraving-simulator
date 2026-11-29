(() => {
'use strict';
let POOLS=window.OPTION_POOLS;
const E=window.Engraving,$=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const slotNames={weapon:'무기',armor:'방어구',acc:'장신구',all:'장비 전체'},rarityNames={magic:'매직',rare:'레어',unique:'유니크·크로니클',epic:'에픽',mixed:'혼합 장비 분포'};
const defaults={schema:6,modelRevision:3,poolSize:80,ratio:10,lockMultiplier:10,costs:{...E.COSTS},probs:[.5,.3,.15,.05],route:'sera',boxGold:250000,boxSera:500,users:100000,days:84,initialPct:100,dailyPct:50,samples:500,tiers:[
 {name:'최상위',share:.001,income:5000000,initialGold:150000000,rarity:'mixed',equipment:E.equipmentFromMix({magic:0,rare:0,unique:30,epic:70}),goals:[{grade:'S',quality:1},{grade:'A',quality:1},{grade:'B',quality:null}]},
 {name:'상위',share:.099,income:2500000,initialGold:75000000,rarity:'mixed',equipment:E.equipmentFromMix({magic:0,rare:0,unique:90,epic:10}),goals:[{grade:'S'},{grade:'S'},{grade:null}],secondGoals:[{grade:'S'},{grade:'S'},{grade:'B'}]},
 {name:'중상위',share:.30,income:1300000,initialGold:39000000,rarity:'mixed',equipment:E.equipmentFromMix({magic:0,rare:50,unique:50,epic:0}),goals:[{grade:'S'},{grade:null},{grade:null}],secondGoals:[{grade:'S'},{grade:'A'}]},
 {name:'중하위',share:.30,income:750000,initialGold:22500000,rarity:'mixed',equipment:E.equipmentFromMix({magic:10,rare:80,unique:10,epic:0}),goals:[{grade:'A'},{grade:null},{grade:null}]},
 {name:'하위',share:.30,income:0,initialGold:0,active:false,rarity:'rare',goals:[{grade:null},{grade:null},{grade:null}]}]};
const initialCalc={slot:'weapon',rarity:'unique',count:1,start:'empty',goals:[{grade:'S',quality:3},{grade:'A',quality:null},{grade:'A',quality:null}]};
let S=clone(defaults),C=clone(initialCalc),X,preferenceDraft=[],toastTimer,calcTimer,runToken=0,economyResultKey=null,economyChartData=null,economyChartMode='line';
function validateSaved(settings,calc){
 const integer=(v,min,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
 for(const k of ['users','days','initialPct','dailyPct','samples','lockMultiplier','boxGold','boxSera'])if(!integer(settings[k],['initialPct','dailyPct'].includes(k)?0:1))throw Error('저장된 숫자 설정');
 if(!integer(settings.poolSize,3,200)||!Number.isFinite(settings.ratio)||settings.ratio<.1||settings.ratio>100||Math.abs(settings.ratio*10-Math.round(settings.ratio*10))>1e-7)throw Error('저장된 후보·선호 설정');
 if(settings.days>730||settings.samples>5000||[settings.initialPct,settings.dailyPct,settings.ratio].some(v=>v>100)||!['sera','auction'].includes(settings.route))throw Error('저장된 범위 설정');
 if(!Array.isArray(settings.probs)||settings.probs.length!==4||settings.probs.some(p=>!Number.isFinite(p)||p<0||p>1)||Math.abs(settings.probs.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('저장된 확률');
 if(Object.keys(E.COSTS).some(k=>!integer(settings.costs[k],1)))throw Error('저장된 비용');
 if(!Array.isArray(settings.tiers)||!settings.tiers.length||settings.tiers.length>10)throw Error('저장된 유저층');
 for(const t of settings.tiers){
  const goals=E.normalizeGoals(t.goals);
  if(typeof t.name!=='string'||t.name.length>40||!Number.isFinite(t.share)||t.share<0||t.share>1||Math.abs(Math.round(t.share*1000)-t.share*1000)>1e-7||!integer(t.income,0)||!integer(t.initialGold,0)||(t.active!==false&&!goals.length))throw Error('저장된 유저층 설정');
  E.validateSecondGoals(t.goals,t.secondGoals||[]);E.equipmentForTier(t);
 }
 if(settings.tiers.reduce((a,t)=>a+t.share,0)>1+1e-9||!(calc.slot in slotNames)||!E.COSTS[calc.rarity]||!integer(calc.count,1,9)||!['first','empty'].includes(calc.start)||!E.normalizeGoals(calc.goals).length)throw Error('저장된 목표');
}
try{
 const current=localStorage.getItem('engraving-three-v6'),saved=JSON.parse(current??localStorage.getItem('engraving-three-v5'));
 if(saved&&[5,6].includes(saved.schema)){
  const next=clone(defaults),nextCalc=clone(initialCalc);
  for(const k of Object.keys(defaults))if(Object.hasOwn(saved.settings||{},k))next[k]=saved.settings[k];
  for(const k of Object.keys(initialCalc))if(Object.hasOwn(saved.calc||{},k))nextCalc[k]=saved.calc[k];
  if(Array.isArray(next.tiers)&&next.tiers.length===4&&next.tiers.every((t,i)=>t.name===defaults.tiers[i].name)){const lower=clone(defaults.tiers[4]);lower.share=Math.max(0,1-next.tiers.reduce((n,t)=>n+t.share,0));next.tiers.push(lower);}
  if(saved.schema===5){
   const savedDays=E.finite(saved.settings?.savedDays??30,'초기 보유 일수');
   for(const t of next.tiers)t.initialGold=t.income*savedDays;
   if(next.tiers[0]?.name==='최상위'&&next.tiers[0].share===.01&&next.tiers[1]?.name==='상위'&&next.tiers[1].share===.09){next.tiers[0].share=.001;next.tiers[1].share=.099;}
  }
  if(!saved.settings?.modelRevision){next.ratio=10;const top=next.tiers.find(t=>t.name==='최상위');if(top)top.goals=clone(defaults.tiers[0].goals);}
  for(const t of next.tiers)if(!Object.hasOwn(t,'secondGoals')){
   const preset=defaults.tiers.find(d=>d.name===t.name),signature=goals=>E.normalizeGoals(goals).map(g=>g.grade+':'+(g.quality??'X')).join('/');
   t.secondGoals=preset&&signature(t.goals)===signature(preset.goals)?clone(preset.secondGoals||[]):[];
  }
  next.modelRevision=3;next.schema=6;
  for(const t of next.tiers){if(t.rarity==='mixed'&&!t.equipment)t.equipment=E.equipmentFromMix(t.rarityMix);for(const k of ['rarityMix','participation','seraBudget','inventory'])delete t[k];}
  validateSaved(next,nextCalc);S=next;C=nextCalc;
 }
}catch{S=clone(defaults);C=clone(initialCalc);}
POOLS=window.makeOptionPools(S.poolSize);let universeKey=S.poolSize+'/'+S.ratio;
const int=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0}),dec=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:2});
const people=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:3});
function gold(n){return n>=1e12?dec(n/1e12)+'조 골드':n>=1e8?dec(n/1e8)+'억 골드':n>=1e4?dec(n/1e4)+'만 골드':int(n)+' 골드';}
const pct=n=>dec(n*100)+'%',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function storage(){try{localStorage.setItem('engraving-three-v6',JSON.stringify({schema:6,settings:S,calc:C}));}catch{}}
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,4000);}
function showError(id,e){$(id).textContent=e?.message||String(e);$(id).hidden=false;}
function readShare(id){const input=$(id),v=Number(input.value);if(input.value.trim()===''||!Number.isFinite(v)||v<0||v>100||Math.abs(v*10-Math.round(v*10))>1e-7)throw new RangeError('유저층 비중은 0~100% 범위, 소수점 한 자리까지 입력해 주세요.');return Math.round(v*10)/1000;}
function readNumber(id,min=0,max=Number.MAX_SAFE_INTEGER){const raw=$(id).value.trim(),v=Number(raw.replaceAll(',',''));if(!/^(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)$/.test(raw)||!Number.isSafeInteger(v)||v<min||v>max)throw new RangeError($(id).closest('label')?.firstChild.textContent.trim()+' 값을 확인해 주세요.');return v;}
function readRatio(id){const v=Number($(id).value);if($(id).value.trim()===''||!Number.isFinite(v)||v<.1||v>100||Math.abs(v*10-Math.round(v*10))>1e-7)throw Error('선호 비율은 0.1~100%, 소수점 한 자리까지 입력해 주세요.');return v;}
function syncUniverse(){const key=S.poolSize+'/'+S.ratio;if(key===universeKey)return;universeKey=key;POOLS=window.makeOptionPools(S.poolSize);window.OPTION_POOLS=POOLS;if(X){resetExperience(X.goals,X.slot,X.rarity);X.message='후보·선호 설정이 바뀌어 체험을 초기화했습니다.';renderExperience();}}
function formatInput(input){if(!input.matches('[data-formatted]'))return;const raw=input.value;if(!/^[0-9,]*$/.test(raw))return;const before=(raw.slice(0,input.selectionStart??raw.length).match(/[0-9]/g)||[]).length;const digits=raw.replaceAll(',','');const formatted=digits.replace(/\B(?=(\d{3})+(?!\d))/g,',');if(formatted===raw)return;input.value=formatted;let seen=0,pos=0;while(pos<formatted.length&&seen<before){if(/[0-9]/.test(formatted[pos]))seen++;pos++;}input.setSelectionRange(pos,pos);}
document.addEventListener('input',e=>{if(e.target instanceof HTMLInputElement)formatInput(e.target);},true);
function selectOptions(options,value){return options.map(([v,t])=>`<option value="${v}" ${String(v)===String(value)?'selected':''}>${t}</option>`).join('');}
function renderGoalEditor(prefix,goals){
 return Array.from({length:3},(_,i)=>{const g=goals[i]||{},grade=g.grade||'none';return `<div class="goal-row"><span class="goal-no">옵션 ${i+1}</span><select id="${prefix}-grade-${i}" aria-label="${prefix} 목표 ${i+1} 최소 등급">${selectOptions([['none','사용 안 함'],['C','C 이상'],['B','B 이상'],['A','A 이상'],['S','S']],grade)}</select><select id="${prefix}-quality-${i}" aria-label="${prefix} 목표 ${i+1} 수치" ${grade==='none'?'disabled':''}>${selectOptions([['X','X · 무관'],['3','상위 1~3'],['2','상위 1~2'],['1','상위 1']],g.quality??'X')}</select></div>`;}).join('');
}
function readGoals(prefix){return [0,1,2].map(i=>({grade:$(prefix+'-grade-'+i).value==='none'?null:$(prefix+'-grade-'+i).value,quality:$(prefix+'-grade-'+i).value==='none'||$(prefix+'-quality-'+i).value==='X'?null:Number($(prefix+'-quality-'+i).value)}));}
function updateDisabled(prefix){for(let i=0;i<3;i++){const off=$(prefix+'-grade-'+i).value==='none';$(prefix+'-quality-'+i).disabled=off;if(off)$(prefix+'-quality-'+i).value='X';}}
function requireGoals(goals){if(!E.normalizeGoals(goals).length)throw new RangeError('목표 등급을 최소 한 줄 설정해 주세요.');}
function gradeLabel(goals){return E.normalizeGoals(goals).map(g=>g.grade+(g.grade==='S'?'':' 이상')).join(' / ');}
function qualityLabel(goals){return E.normalizeGoals(goals).map(x=>x.quality??'X').join(' / ');}
function stageGoalLabel(t){return `<strong>1차</strong> ${gradeLabel(t.goals)||'—'}<small>${qualityLabel(t.goals)||'—'}</small><strong>2차</strong> ${E.normalizeGoals(t.secondGoals||[]).length?gradeLabel(t.secondGoals):'설정 안 함'}<small>${qualityLabel(t.secondGoals||[])||''}</small>`;}
function sharedCfg(part,rarity,goals,start='empty',settings=S){return{pool:settings.poolSize,preferred:Math.max(1,Math.round(settings.poolSize*settings.ratio/100)),cost:settings.costs[rarity],lockMultiplier:settings.lockMultiplier,probs:settings.probs,goals,start};}
function assumptions(){
 $('assumptions').innerHTML=`<span>옵션 후보 <strong>모든 부위 ${S.poolSize}개 · 선호 ${dec(S.ratio)}%</strong></span><span>각인 결과 <strong>항상 3줄</strong></span><span>잠금 <strong>최대 1줄 · 비용 ×${S.lockMultiplier}</strong></span><span>S 확률 <strong>${pct(S.probs[3])}</strong></span><span>수치 <strong>10단계 · 독립 균등</strong></span><span>박스 구매 <strong>${S.route==='sera'?'세라':'경매장 골드'}</strong></span>`;
 $('economy-summary').textContent=`전체 ${int(S.users)}명 · ${S.days}일 · 층별 초기 보유 골드 중 ${S.initialPct}% 투자 · 일일 수급 ${S.dailyPct}% 투자 · 유저층당 ${int(S.samples)}개 표본`;
 renderCohorts();renderBudget();
 if(economyResultKey!==null&&economyResultKey!==JSON.stringify(S)){$('economy-result').innerHTML='<div class="card empty-state">설정이 변경됐습니다. 경제 분석 실행으로 결과를 갱신해 주세요.</div>';$('economy-error').hidden=true;economyResultKey=null;}
}
function coverageNote(settings){const share=settings.tiers.reduce((n,t)=>n+t.share,0);return share<1-1e-9?'미분류 '+dec(settings.users*(1-share))+'명 ('+pct(1-share)+')은 각인 미참여·일일 수급 0 골드로 계산합니다.':'';}
function renderCohorts(){
 const mixLabel=t=>E.PIECES.map(p=>slotNames[p.slot]+': '+Object.entries(E.equipmentForTier(t)[p.slot]).filter(([,n])=>n).map(([k,n])=>rarityNames[k]+' '+n+'개').join(', ')).join(' / ');
 $('economy-cohorts').innerHTML='<table><thead><tr><th>유저층</th><th>비중</th><th>예상 인원</th><th>1인당 초기 보유 골드</th><th>일일 수급 골드</th><th>장비 등급·분포</th><th>등급 / 수치 목표</th><th>각인 참여</th></tr></thead><tbody>'+S.tiers.map(t=>`<tr><td><strong>${esc(t.name)}</strong></td><td>${pct(t.share)}</td><td>${people(S.users*t.share)}명</td><td>${gold(t.initialGold)}</td><td>${gold(t.income)}</td><td>${mixLabel(t).split(' / ').map(v=>'<small class="equipment-summary">'+esc(v)+'</small>').join('')}</td><td>${stageGoalLabel(t)}</td><td>${t.active===false?'계산 제외':'참여'}</td></tr>`).join('')+'</tbody></table><div class="cohort-summary">전체 '+int(S.users)+'명 · 설정 비중 합계 '+pct(S.tiers.reduce((n,t)=>n+t.share,0))+' · 인원은 비중을 적용한 기대 인원입니다. 각인 제외 유저층도 초기 보유 골드와 일일 수급을 전체 보유·공급에 반영합니다. '+coverageNote(S)+'</div>';
}
function renderBudget(){
 const part=E.PIECES.find(p=>p.slot===$('budget-slot').value),budget=1300000,grades=['S','A','B'],targets=[];
 const build=(prefix,start)=>{for(let i=start;i<grades.length;i++){const next=prefix.concat(grades[i]);targets.push(next);if(next.length<3)build(next,i);}};build([],0);
 targets.sort((a,b)=>a.length-b.length||b.reduce((n,g,i)=>n+E.RANK[g]*Math.pow(10,2-i),0)-a.reduce((n,g,i)=>n+E.RANK[g]*Math.pow(10,2-i),0));
 const probability=p=>p>0&&p<.000001?'0.0001% 미만':p>.999999?'99.9999% 초과':Number(p*100).toLocaleString('ko-KR',{maximumFractionDigits:4})+'%';
 $('budget-assumptions').textContent=`장비 1개 · 각인 없음부터 시작 · 선호 10% 고정 (${Math.max(1,Math.round(S.poolSize*.1))}/${S.poolSize}개) · C/B/A/S ${S.probs.map(p=>dec(p*100)).join('/')}% · 잠금 비용 ×${S.lockMultiplier} · 수치 조절 제외`;
 $('budget-result').innerHTML='<table><thead><tr><th>선호 옵션 목표</th>'+['rare','unique','epic'].map(k=>'<th>'+rarityNames[k]+'<small>평균 비용 / 예산 내 달성 확률</small></th>').join('')+'</tr></thead><tbody>'+targets.map(goals=>'<tr><td><strong>'+goals.join(' / ')+'</strong></td>'+['rare','unique','epic'].map(rarity=>{try{const r=E.budgetAnalysis({...sharedCfg(part,rarity,goals),preferred:Math.max(1,Math.round(S.poolSize*.1))},budget);return '<td><strong>'+gold(r.meanGold)+'</strong><small>'+probability(r.probability)+(r.meanGold<=budget?' · 평균 한도 이내':'')+'</small></td>';}catch{return '<td>달성 불가<small>확률·선호 개수 확인</small></td>';}}).join('')+'</tr>').join('')+'</tbody></table>';
}
$('budget-slot').addEventListener('change',renderBudget);
function initCalc(){
 $('calc-goals').innerHTML=renderGoalEditor('calc',C.goals);$('calc-slot').value=C.slot;$('calc-rarity').value=C.rarity;$('calc-count').value=C.count;$('calc-count').disabled=C.slot==='all';$('calc-ratio').value=S.ratio;$('calc-pool').value=S.poolSize;$('calc-start').value=C.start;
}
function calculate(){
 try{
  $('calc-error').hidden=true;C.slot=$('calc-slot').value;C.rarity=$('calc-rarity').value;C.count=readNumber('calc-count',1,9);C.start=$('calc-start').value;C.goals=readGoals('calc');requireGoals(C.goals);const poolSize=readNumber('calc-pool',3,200),ratio=readRatio('calc-ratio');S.poolSize=poolSize;S.ratio=ratio;syncUniverse();
  const parts=E.PIECES.filter(p=>C.slot==='all'||p.slot===C.slot).map(p=>({...p,count:C.slot==='all'?p.count:C.count}));
  const results=parts.map(p=>({part:p,cfg:sharedCfg(p,C.rarity,C.goals,C.start)})).map(x=>({...x,analysis:E.gradeAnalysis(x.cfg)}));
  const mean=results.reduce((n,r)=>n+r.analysis.meanGold*r.part.count,0),first=results.reduce((n,r)=>n+r.analysis.unlockedMean*r.part.count,0),more=mean-first,qa=E.qualityAnalysis(C.goals),count=parts.reduce((n,p)=>n+p.count,0),boxes=qa.meanBoxes*count;
  $('mean-gold').textContent=gold(mean);$('mean-boxes').textContent=dec(boxes)+'개';$('calc-description').textContent=`${rarityNames[C.rarity]} · ${slotNames[C.slot]} ${count}부위 · ${gradeLabel(C.goals)} · ${C.start==='first'?'첫 목표 한 줄 보유':'각인 없음'}`;
  $('combined-cost').textContent=S.route==='sera'?gold(mean)+' + '+dec(boxes*S.boxSera)+'세라':gold(mean+boxes*S.boxGold);
  $('combined-note').textContent=S.route==='sera'?'박스를 전량 세라로 구매하는 가정':'박스를 전량 경매장에서 구매하는 가정';
  $('cost-steps').innerHTML=[['첫 목표 등급 확보',gold(first),C.start==='first'?'이미 보유 · 과거 지출 제외':'처음부터 여러 목표가 나오면 인정'],['잠금 후 나머지 등급',gold(more),'잠금 한 줄 · 나머지 두 줄 재추첨'],['수치 조절',dec(boxes)+'개','수치 목표 '+qualityLabel(C.goals)]].map(([l,v,h])=>`<div class="cost-step"><span>${l}</span><strong>${v}</strong><small>${h}</small></div>`).join('');
  $('price-comparison').innerHTML=`<div><span>전량 세라 구매 환산액</span><strong>${dec(boxes*S.boxSera)}세라</strong></div><div><span>전량 경매장 구매 환산액</span><strong>${gold(boxes*S.boxGold)}</strong></div><p class="help">두 금액은 서로 다른 구매 시나리오입니다. 보유 박스와 거래 수수료는 제외합니다. 이미 지정한 수치를 충족했다면 추가 박스는 0개입니다.</p>`;
  const rng=E.seeded(424242),values=[];for(let i=0;i<1600;i++){let n=0;for(const r of results)for(let j=0;j<r.part.count;j++)n+=E.sampleGradeJob(r.cfg,rng).gold;values.push(n);}values.sort((a,b)=>a-b);
  const max=values[1439]||1;$('distribution').innerHTML='<p class="help">등급 목표 달성 비용 분포 · 고정 시드 1,600개 표본</p>'+[['50% 도달 비용',values[799]],['90% 도달 비용',values[1439]]].map(([l,n])=>`<div class="dist-row"><span>${l}</span><div class="track"><i style="width:${n/max*100}%"></i></div><strong>${gold(n)}</strong></div>`).join('');
  $('calc-method').innerHTML=`<ul><li>항상 서로 다른 옵션 세 줄이 나옵니다. 선호 목록 안의 목표 등급 이상을 성공으로 인정합니다.</li><li>최고 목표 등급을 갖춘 선호 옵션 한 줄을 잠급니다. 남은 목표는 같은 재각인에서 함께 충족해야 합니다.</li><li>수치 1·2·3 목표는 각각 상위 10·20·30%를 인정합니다. X는 수치를 검사하지 않습니다.</li><li>수치 목표는 등급 순으로 대응하는 옵션에 연결됩니다. 같은 등급은 기존 줄 순서를 따릅니다.</li><li>박스는 옵션 종류·등급을 유지하고 잠근 줄까지 세 수치를 모두 다시 정합니다. 장비 자체 품질은 이 계산에 포함하지 않습니다.</li><li>경매장 구매 골드는 유저 간 이전으로 구분하며 시스템 골드 회수에 합산하지 않습니다.</li></ul>`+results.map(r=>`<p>${slotNames[r.part.slot]}: 전체 ${r.cfg.pool}개 중 선호 ${r.cfg.preferred}개 (${pct(r.cfg.preferred/r.cfg.pool)}) · 잠금 후 선호 ${r.cfg.preferred-1}개 / 후보 ${r.cfg.pool-1}개</p>`).join('');
  assumptions();storage();$('copy-to-experience').disabled=false;
 }catch(e){showError('calc-error',e);$('mean-gold').textContent='조건 확인';$('mean-boxes').textContent='—';$('combined-cost').textContent='—';$('copy-to-experience').disabled=true;}
}
function queueCalc(){clearTimeout(calcTimer);calcTimer=setTimeout(calculate,100);}
function tab(name){document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name));for(const t of ['calc','econ','exp'])$('view-'+t).hidden=t!==name;if(name==='econ')assumptions();}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
$('calc-form').addEventListener('submit',e=>e.preventDefault());$('calc-form').addEventListener('change',e=>{if(e.target.id==='calc-slot'){$('calc-count').value={weapon:1,armor:5,acc:3,all:9}[e.target.value];$('calc-count').disabled=e.target.value==='all';}updateDisabled('calc');calculate();});$('calc-form').addEventListener('input',queueCalc);
document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>{C.goals=b.dataset.preset.split('').map(grade=>({grade,quality:null}));$('calc-goals').innerHTML=renderGoalEditor('calc',C.goals);calculate();}));
$('save-settings').addEventListener('click',()=>{storage();toast('현재 목표와 설정을 저장했습니다.');});
function numericField(id,label,value,min=0,max=Number.MAX_SAFE_INTEGER,step=1){const formatted=step===1&&max>999;return `<label>${label}<input id="${id}" type="${formatted?'text':'number'}" ${formatted?'data-formatted inputmode="numeric"':''} min="${min}" max="${max}" step="${step}" value="${formatted?int(value):value}" required></label>`;}
function openSettings(){
 $('settings-fields').innerHTML='<h3>옵션 후보·선호 설정</h3><div class="row2">'+numericField('setting-pool','전체 옵션 후보 수 (3~200개)',S.poolSize,3,200)+numericField('setting-ratio','선호 옵션 비율 (%)',S.ratio,.1,100,.1)+'</div><p class="help">모든 부위와 계산·경제 분석·직접 체험에 적용합니다. 선호 개수는 반올림하며 최소 1개입니다. 변경하면 진행 중인 체험은 초기화됩니다.</p><hr><h3>장비별 1회 각인 비용</h3><div class="row2">'+Object.keys(E.COSTS).map(k=>numericField('setting-cost-'+k,rarityNames[k]+' (골드)',S.costs[k],1)).join('')+'</div>'+numericField('setting-lock','잠금 후 비용 배율',S.lockMultiplier,1,1000)+'<hr><h3>등급 확률 (%)</h3><div class="row2">'+E.GRADES.map((k,i)=>numericField('setting-prob-'+i,k,Math.round(S.probs[i]*100),0,100)).join('')+'</div><p class="help">네 등급 확률의 합은 100%여야 합니다.</p><hr><h3>칼레이도 박스 구매</h3><label>구매 경로<select id="setting-route">'+selectOptions([['sera','세라 구매'],['auction','경매장 구매']],S.route)+'</select></label><div class="row2">'+numericField('setting-box-sera','개당 세라 가격',S.boxSera,1)+numericField('setting-box-gold','개당 경매장 골드',S.boxGold,1)+'</div><p class="help">초기 가격 500세라·25만 골드는 기획 가정입니다. 1세라=1원으로 환산합니다. 경매장 구매는 골드 이전이며 거래 수수료는 계산하지 않습니다.</p><div id="settings-error" class="error-box" hidden role="alert"></div>';
 $('settings-dialog').showModal();
}
$('open-settings').addEventListener('click',openSettings);
$('settings-form').addEventListener('submit',e=>{e.preventDefault();try{const next=clone(S);next.poolSize=readNumber('setting-pool',3,200);next.ratio=readRatio('setting-ratio');for(const k of Object.keys(E.COSTS))next.costs[k]=readNumber('setting-cost-'+k,1);next.lockMultiplier=readNumber('setting-lock',1,1000);next.probs=E.GRADES.map((_,i)=>readNumber('setting-prob-'+i,0,100)/100);if(Math.abs(next.probs.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('등급 확률의 합은 100%여야 합니다.');next.boxGold=readNumber('setting-box-gold',1);next.boxSera=readNumber('setting-box-sera',1);next.route=$('setting-route').value;stop();S=next;syncUniverse();initCalc();$('settings-dialog').close();assumptions();calculate();renderExperience();storage();toast('비용·확률을 세 화면에 공통 적용했습니다.');}catch(err){showError('settings-error',err);}});
$('reset-settings').addEventListener('click',()=>{stop();S=clone(defaults);C=clone(initialCalc);syncUniverse();initCalc();calculate();renderExperience();$('settings-dialog').close();storage();toast('기본값으로 복원했습니다.');});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
const preferredDefaults={weapon:['완력','피지컬','맹타','필살','강타','완력회심','맹속'],armor:['완력','피지컬','맹타','완력회심'],acc:['완력','피지컬','맹타','완력회심']};
function freshPreferences(){return Object.fromEntries(Object.entries(POOLS).map(([slot,pool])=>{const names=pool.map(x=>x.name),preferred=preferredDefaults[slot].filter(n=>names.includes(n));return[slot,preferred.concat(names.filter(n=>!preferred.includes(n))).slice(0,Math.max(1,Math.round(pool.length*S.ratio/100)))];}));}
function resetExperience(goals=C.goals,slot=C.slot==='all'?'weapon':C.slot,rarity=C.rarity){
 stop();X={slot,rarity,goals:clone(goals),preferences:freshPreferences(),lines:[],lock:null,manualLock:false,engravingGold:0,auctionGold:0,seraSpent:0,boxesUsed:0,attempts:0,logs:[],message:'선호 옵션과 목표를 확인하고 각인을 시작해 주세요.',running:false};
 $('exp-slot').value=slot;$('exp-rarity').value=rarity;$('exp-goals').innerHTML=renderGoalEditor('exp',X.goals);renderExperience();
}
function stop(){runToken++;if(X)X.running=false;}
function wanted(){return new Set(X.preferences[X.slot]);}
function checkExperience(){requireGoals(X.goals);if(wanted().size<E.normalizeGoals(X.goals).length)throw Error('목표 수 이상으로 서로 다른 선호 옵션을 선택해 주세요.');}
function budgets(){const g=readNumber('exp-gold-budget');if(g<X.engravingGold+X.auctionGold)throw Error('골드 예산은 이미 사용한 양보다 작게 설정할 수 없습니다.');return{goldBudget:g-X.engravingGold-X.auctionGold,seraBudget:Infinity,inventory:0,auctionGold:X.auctionGold,seraSpent:X.seraSpent,boxesUsed:X.boxesUsed};}
function pushLog(kind,cost){X.logs.unshift({kind,cost,lines:X.lines.map(l=>`${l.grade} ${l.name} · ${l.quality}단계`).join(' / ')});X.logs=X.logs.slice(0,5);}
function engrave(){checkExperience();const a=budgets(),cost=S.costs[X.rarity]*(X.lock===null?1:S.lockMultiplier);if(a.goldBudget<cost)throw Error('각인 골드 예산이 부족합니다. 예산을 늘리거나 체험을 초기화해 주세요.');X.lines=E.rollEngraving(X.lines,X.lock,POOLS[X.slot],Math.random,S.probs);X.engravingGold+=cost;X.attempts++;pushLog('각인 '+X.attempts+'회',gold(cost));X.message=E.meetsGrades(X.lines,X.goals,wanted())?'등급 목표를 달성했습니다. 수치 목표를 확인해 보세요.':'각인 결과를 확인하고 한 줄을 잠그거나 다시 도전할 수 있습니다.';}
function adjust(){if(X.lines.length!==3)throw Error('세 옵션을 먼저 각인해 주세요.');const a=budgets();if(!E.purchaseBox(a,S))throw Error('경매장 박스 구매 골드가 부족합니다.');X.auctionGold=a.auctionGold;X.seraSpent=a.seraSpent;X.boxesUsed=a.boxesUsed;X.lines=E.rollQuality(X.lines);pushLog('수치 조절',S.route==='sera'?int(S.boxSera)+'세라':gold(S.boxGold));X.message=E.meetsQuality(X.lines,X.goals,wanted())?'지정한 등급과 수치 목표를 모두 달성했습니다.':'세 줄의 수치가 재추첨됐습니다. X 목표의 수치는 성공 조건에서 제외합니다.';}
function renderExperience(){
 if(!X)return;const has=X.lines.length===3,g=has&&E.meetsGrades(X.lines,X.goals,wanted()),q=g&&E.meetsQuality(X.lines,X.goals,wanted()),qa=E.qualityAnalysis(X.goals);
 $('exp-equipment-title').textContent=rarityNames[X.rarity]+' '+slotNames[X.slot];$('exp-goal-state').textContent=q&&qa.active?'수치 목표 완료':g?'등급 목표 완료':has?'각인 중':'각인 전';
 $('engrave-lines').innerHTML=has?X.lines.map((l,i)=>`<div class="engrave-line" data-state="${esc(JSON.stringify(l))}"><span class="line-grade grade-${l.grade}">${l.grade}</span><div><div class="line-name">${esc(l.name)}</div><div class="line-desc">${esc(window.optionDescription(l))}${wanted().has(l.name)?' · 선호 옵션':''}</div><span class="line-quality">수치 ${l.quality}단계</span></div><button data-lock="${i}" class="lock-btn ${X.lock===i?'locked':''}" ${X.running?'disabled':''}>${X.lock===i?'각인 잠금 해제':'잠그기'}</button></div>`).join(''):[1,2,3].map(i=>`<div class="empty-line">옵션 ${i} · 각인 대기</div>`).join('');
 $('exp-status').textContent=X.running?'목표까지 진행 중입니다. 중지 버튼으로 언제든 멈출 수 있습니다.':X.message;
 $('exp-preferences').textContent=`전체 ${POOLS[X.slot].length}개 중 ${wanted().size}개 선호 · 새 효과의 수치는 기획 가정입니다. 후보·선호 비율은 상단 설정에서 변경할 수 있습니다.`;
 $('exp-next-cost').textContent=`다음 각인 ${gold(S.costs[X.rarity]*(X.lock===null?1:S.lockMultiplier))} · 박스 1개 ${S.route==='sera'?int(S.boxSera)+'세라':gold(S.boxGold)} · 세라 제한 없음 · 보유 박스 0개`;
 $('exp-account').innerHTML=[['각인 골드 · 시스템 회수',gold(X.engravingGold)],['경매장 구매 · 골드 이전',gold(X.auctionGold)],['실제 구매 세라',int(X.seraSpent)+'세라'],['사용한 칼레이도 박스',int(X.boxesUsed)+'개']].map(([l,n])=>`<div class="card metric"><span>${l}</span><strong>${n}</strong></div>`).join('');
 $('exp-log').innerHTML=X.logs.length?X.logs.map(l=>`<div class="log-entry"><strong>${esc(l.kind)} · ${esc(l.cost)}</strong><small><br>${esc(l.lines)}</small></div>`).join(''):'<p>아직 기록이 없습니다.</p>';
 for(const id of ['exp-roll','exp-quality-once','exp-auto-grade','exp-auto-quality'])$(id).disabled=X.running||(!has&&id.includes('quality'));$('exp-auto-quality').disabled=X.running||!has||!qa.active||!g;$('exp-auto-quality').textContent=!g&&has?'등급 목표 달성 후 자동 조절':'수치 목표까지 조절';$('exp-stop').disabled=!X.running;
}
function act(fn){stop();try{fn();}catch(e){X.message=e.message;}renderExperience();}
$('exp-roll').addEventListener('click',()=>act(engrave));$('exp-quality-once').addEventListener('click',()=>act(adjust));$('exp-stop').addEventListener('click',()=>{stop();X.message='체험을 중지했습니다. 현재 결과에서 계속할 수 있습니다.';renderExperience();});
$('engrave-lines').addEventListener('click',e=>{const b=e.target.closest('[data-lock]');if(!b)return;stop();const i=Number(b.dataset.lock);X.lock=X.lock===i?null:i;X.manualLock=X.lock!==null;X.message=X.lock===null?'잠금을 해제했습니다.':'한 줄만 잠갔습니다. 박스 사용 시 수치는 함께 바뀝니다.';renderExperience();});
function automaticLock(){if(X.manualLock)return X.lock;const top=E.normalizeGoals(X.goals)[0].grade,options=X.lines.map((l,i)=>({l,i})).filter(x=>wanted().has(x.l.name)&&E.RANK[x.l.grade]>=E.RANK[top]).sort((a,b)=>E.RANK[b.l.grade]-E.RANK[a.l.grade]);return options[0]?.i??null;}
function checkReachability(lock){
 const max=S.probs.reduce((m,p,i)=>p>0?i:m,-1),held=lock===null?null:X.lines[lock],heldWanted=held&&wanted().has(held.name),available=wanted().size-(heldWanted?1:0),slots=held?2:3;
 const possible=Array(Math.min(slots,available)).fill(max);if(held)possible.push(heldWanted?E.RANK[held.grade]:-1);possible.sort((a,b)=>b-a);
 if(E.normalizeGoals(X.goals).some((g,i)=>possible[i]===undefined||possible[i]<E.RANK[g.grade]))throw Error('현재 잠금과 등급 확률로는 목표를 달성할 수 없습니다. 잠금 또는 목표·확률을 확인해 주세요.');
}
function auto(kind){
 stop();try{checkExperience();budgets();if(kind==='quality'&&!E.meetsGrades(X.lines,X.goals,wanted()))throw Error('등급 목표를 먼저 달성한 뒤 자동 수치 조절을 시작해 주세요.');if(kind==='grade')checkReachability(automaticLock());}catch(e){X.message=e.message;renderExperience();return;}if(kind==='quality'&&!E.qualityAnalysis(X.goals).active)return;
 const done=()=>kind==='grade'?E.meetsGrades(X.lines,X.goals,wanted()):E.meetsQuality(X.lines,X.goals,wanted());
 if(done()){X.message='이미 해당 목표를 달성했습니다. 추가 소모는 없습니다.';renderExperience();return;}
 const token=runToken;let count=0;X.running=true;
 function tick(){if(token!==runToken||!X.running)return;const start=performance.now();try{while(performance.now()-start<12&&count<100000&&!done()){
   if(kind==='grade'){X.lock=automaticLock();engrave();}else adjust();count++;
  }
  if(done()){X.running=false;X.message='목표를 달성했습니다. 현재 결과와 실제 소모량을 확인해 주세요.';}else if(count>=100000){X.running=false;X.message='이번 실행은 100,000회에서 멈췄습니다. 현재 상태에서 이어서 진행할 수 있습니다.';}
 }catch(e){X.running=false;X.message=e.message;}
 renderExperience();if(X.running)requestAnimationFrame(tick);
 }
 tick();
}
$('exp-auto-grade').addEventListener('click',()=>auto('grade'));$('exp-auto-quality').addEventListener('click',()=>auto('quality'));
$('exp-reset').addEventListener('click',()=>resetExperience(X.goals,X.slot,X.rarity));
$('copy-to-experience').addEventListener('click',()=>{calculate();if(!$('calc-error').hidden)return;resetExperience();tab('exp');toast('현재 계산 목표를 체험에 복사했습니다.');});
$('exp-goals').addEventListener('change',()=>{stop();updateDisabled('exp');X.goals=readGoals('exp');renderExperience();});
for(const id of ['exp-slot','exp-rarity'])$(id).addEventListener('change',()=>resetExperience(X.goals,$('exp-slot').value,$('exp-rarity').value));
function renderPreferences(){const term=$('preference-search').value.toLowerCase();$('preference-list').innerHTML=POOLS[X.slot].filter(o=>(o.name+' '+o.desc).toLowerCase().includes(term)).map(o=>`<label class="preference-option"><input type="checkbox" value="${esc(o.name)}" ${preferenceDraft.includes(o.name)?'checked':''}><span>${esc(o.name)}<small>${esc(o.desc)}</small></span></label>`).join('');$('preference-count').textContent=preferenceDraft.length+'개 선택';}
$('choose-preferences').addEventListener('click',()=>{stop();preferenceDraft=[...X.preferences[X.slot]];$('preference-search').value='';renderPreferences();$('preferences-dialog').showModal();renderExperience();});
$('preference-search').addEventListener('input',renderPreferences);$('preference-list').addEventListener('change',e=>{if(e.target.checked)preferenceDraft.push(e.target.value);else preferenceDraft=preferenceDraft.filter(x=>x!==e.target.value);$('preference-count').textContent=preferenceDraft.length+'개 선택';});
$('apply-preferences').addEventListener('click',()=>{if(preferenceDraft.length<E.normalizeGoals(X.goals).length){toast('목표 수 이상으로 선호 옵션을 선택해 주세요.');return;}X.preferences[X.slot]=[...preferenceDraft];$('preferences-dialog').close();renderExperience();});
function openEconomy(){
 let html='<h3>옵션 후보·선호 설정</h3><div class="row2">'+numericField('econ-pool','전체 옵션 후보 수 (3~200개)',S.poolSize,3,200)+numericField('econ-ratio','선호 옵션 비율 (%)',S.ratio,.1,100,.1)+'</div><h3>전체 유저 수·기간과 투자 예산</h3><div class="row2">'+[['users','전체 유저 수',1,100000000],['days','분석 기간 (일)',1,730],['initialPct','초기 보유 골드 투자 비율 (%)',0,100],['dailyPct','일일 수급 중 투자 비율 (%)',0,100],['samples','유저층별 표본 수',10,5000]].map(([k,l,min,max])=>numericField('econ-'+k,l,S[k],min,max)).join('')+'</div><p class="help">1차 목표를 9부위 모두 달성한 뒤 2차 목표를 부위별로 진행합니다. 각 단계에서 한 부위의 등급과 수치를 모두 충족한 뒤 다음 부위로 넘어갑니다. 초기 보유 골드는 유저층별 1인당 금액으로 직접 입력합니다. 기본 보유액은 기존 시나리오를 유지한 임시 가정이며 장기 이용자의 실제 누적 골드를 뜻하지 않습니다. 세라 구매 한도는 없고 보유 박스는 0개입니다. X만 설정하면 수치 조절을 하지 않습니다.</p>';
 S.tiers.forEach((t,i)=>{const equipment=E.equipmentForTier(t);html+=`<div class="cohort-form"><h3>${esc(t.name)}</h3><label class="participation-toggle"><input id="tier-active-${i}" type="checkbox" ${t.active!==false?'checked':''}> 각인 소비 계산에 참여</label><div class="row2">`+numericField('tier-share-'+i,'전체 유저 중 비중 (%)',Math.round(t.share*1000)/10,0,100,.1)+numericField('tier-initial-gold-'+i,'1인당 초기 보유 골드',t.initialGold)+numericField('tier-income-'+i,'일일 수급 골드',t.income)+`</div><label>장비 구성<select id="tier-rarity-${i}">${selectOptions(Object.entries(rarityNames).map(([k,v])=>[k,k==='mixed'?'등급별 개수 직접 설정':v+' 9개']),t.rarity)}</select></label><div class="equipment-counts table-scroll"><table><thead><tr><th>부위 / 합계</th>${Object.keys(E.COSTS).map(k=>'<th>'+rarityNames[k]+'</th>').join('')}</tr></thead><tbody>${E.PIECES.map(p=>'<tr><td>'+slotNames[p.slot]+' '+p.count+'개</td>'+Object.keys(E.COSTS).map(k=>'<td><input id="tier-count-'+i+'-'+p.slot+'-'+k+'" type="number" min="0" max="'+p.count+'" step="1" value="'+equipment[p.slot][k]+'" aria-label="'+esc(t.name)+' '+slotNames[p.slot]+' '+rarityNames[k]+' 개수" '+(t.rarity!=='mixed'?'disabled':'')+'></td>').join('')+'</tr>').join('')}</tbody></table></div><p class="help">무기 1개·방어구 5개·장신구 3개로 각 행의 합계를 맞춰 주세요. 모든 유저가 이 9개 구성을 사용합니다.</p><h4>1차 목표 · 9부위 먼저 완성</h4><div class="goal-caption"><span>목표 옵션</span><span>최소 등급</span><span>수치 목표</span></div>`+renderGoalEditor('tier'+i,t.goals)+`<label class="participation-toggle secondary-toggle"><input id="tier-second-enabled-${i}" type="checkbox" ${E.normalizeGoals(t.secondGoals||[]).length?'checked':''}> 2차 목표 사용</label><fieldset id="tier-second-fields-${i}" class="secondary-goals" ${E.normalizeGoals(t.secondGoals||[]).length?'':'disabled'}><legend>2차 목표 · 1차 9부위 완료 후</legend><div class="goal-caption"><span>목표 옵션</span><span>최소 등급</span><span>수치 목표</span></div>`+renderGoalEditor('tier'+i+'-second',t.secondGoals?.length?t.secondGoals:t.goals)+'</fieldset><p class="help">2차는 1차와 같거나 높은 목표로 설정합니다. 기존 옵션을 이어 쓰되, 추가 각인은 한 줄만 잠그고 나머지 두 줄을 다시 뽑습니다. 2차까지 달성하면 소비를 멈춥니다.</p></div>';});
 html+='<div id="economy-settings-error" class="error-box" hidden role="alert"></div>';$('economy-fields').innerHTML=html;$('economy-dialog').showModal();
}
$('open-economy').addEventListener('click',openEconomy);$('economy-fields').addEventListener('change',event=>S.tiers.forEach((_,i)=>{
 updateDisabled('tier'+i);updateDisabled('tier'+i+'-second');$('tier-second-fields-'+i).disabled=!$('tier-second-enabled-'+i).checked;const rarity=$('tier-rarity-'+i).value;
 if(event.target.id==='tier-rarity-'+i&&rarity!=='mixed'){const equipment=E.equipmentForTier({rarity});for(const p of E.PIECES)for(const k of Object.keys(E.COSTS))$('tier-count-'+i+'-'+p.slot+'-'+k).value=equipment[p.slot][k];}
 document.querySelectorAll('[id^="tier-count-'+i+'-"]').forEach(e=>e.disabled=rarity!=='mixed');
}));
$('economy-form').addEventListener('submit',e=>{e.preventDefault();try{
 const next=clone(S);next.poolSize=readNumber('econ-pool',3,200);next.ratio=readRatio('econ-ratio');for(const k of ['users','days','initialPct','dailyPct','samples'])next[k]=readNumber('econ-'+k,['users','days','samples'].includes(k)?1:0,['initialPct','dailyPct'].includes(k)?100:k==='days'?730:k==='samples'?5000:Number.MAX_SAFE_INTEGER);
 next.tiers=next.tiers.map((t,i)=>{const goals=readGoals('tier'+i),active=$('tier-active-'+i).checked;if(active)requireGoals(goals);const secondGoals=$('tier-second-enabled-'+i).checked?readGoals('tier'+i+'-second'):[];if($('tier-second-enabled-'+i).checked)requireGoals(secondGoals);E.validateSecondGoals(goals,secondGoals);const result={...t,goals,secondGoals,active,share:readShare('tier-share-'+i),initialGold:readNumber('tier-initial-gold-'+i),income:readNumber('tier-income-'+i),rarity:$('tier-rarity-'+i).value,equipment:$('tier-rarity-'+i).value==='mixed'?Object.fromEntries(E.PIECES.map(p=>[p.slot,Object.fromEntries(Object.keys(E.COSTS).map(k=>[k,readNumber('tier-count-'+i+'-'+p.slot+'-'+k,0,p.count)]))])):E.equipmentForTier({rarity:$('tier-rarity-'+i).value})};result.equipment=E.equipmentForTier(result);return result;});
 if(next.tiers.reduce((n,t)=>n+t.share,0)>1+1e-9)throw Error('유저층 비중의 합은 100% 이하여야 합니다.');
 for(const t of next.tiers){if(t.active===false)continue;for(const p of E.PIECES)for(const [rarity,count] of Object.entries(t.equipment[p.slot]))if(count){E.gradeAnalysis(sharedCfg(p,rarity,t.goals,'empty',next));if(E.normalizeGoals(t.secondGoals).length)E.gradeAnalysis(sharedCfg(p,rarity,t.secondGoals,'empty',next));}}
 S=next;syncUniverse();initCalc();calculate();$('economy-dialog').close();assumptions();storage();toast('경제 설정을 적용했습니다. 분석 실행으로 결과를 갱신해 주세요.');
 }catch(err){showError('economy-settings-error',err);}});

function metric(label,value,note,id=''){return `<article class="card metric"><span>${label}</span><strong ${id?'id="'+id+'"':''}>${value}</strong><small>${note}</small></article>`;}
const cohortColors=['#a98242','#3b7797','#57947e','#8c72a5','#92a0ad','#b76150','#688caa','#798a45','#b77f9d','#53716c'];
function chart(result,mode){
 const W=window.innerWidth<=760?500:900,H=290,L=90,R=20,T=18,B=42,plot=W-L-R,tiers=result.tiers,totals=tiers.map(()=>0);
 const rows=Array.from({length:result.days},(_,d)=>{const values=tiers.map((t,i)=>(totals[i]+=t.dailyEngraving[d]));return{day:d+1,values,total:values.reduce((n,v)=>n+v,0)};}),last=rows[rows.length-1],max=last.total,hi=Math.max(1,max),y=v=>T+(1-v/hi)*(H-T-B),lineX=i=>result.days===1?L+plot/2:L+i*plot/(result.days-1);
 let svg=`<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" data-chart-total="${max}" aria-label="${mode==='stacked'?'유저층별 누적 막대':'전체 누적 선'} 그래프 · 각인 골드 · 단위 골드">`;
 for(let i=0;i<(max?4:1);i++){const v=hi*i/3;svg+=`<line x1="${L}" x2="${W-R}" y1="${y(v)}" y2="${y(v)}" stroke="#e5eaf0"/><text x="${L-8}" y="${y(v)+4}" text-anchor="end" fill="#718092" font-size="13">${gold(v).replace(' 골드','')}</text>`;}
 let ticks;
 if(mode==='stacked'){
  const count=Math.min(28,rows.length),indices=Array.from({length:count},(_,i)=>count===1?0:Math.round(i*(rows.length-1)/(count-1))),width=Math.min(40,plot/count*.7),x=i=>rows.length===1?L+plot/2:L+width/2+i*(plot-width)/(rows.length-1);
  for(const d of indices){const row=rows[d];let bottom=0;for(let t=0;t<tiers.length;t++){const value=row.values[t];svg+=`<rect data-tier="${t}" data-day="${row.day}" data-value="${value}" x="${x(d)-width/2}" y="${y(bottom+value)}" width="${width}" height="${Math.max(0,y(bottom)-y(bottom+value))}" fill="${cohortColors[t%cohortColors.length]}"><title>${row.day}일 · ${esc(tiers[t].name)}: ${gold(value)}</title></rect>`;bottom+=value;}}
  ticks=indices.filter((_,i)=>i===0||i===indices.length-1||i%Math.ceil(indices.length/(W<900?3:5))===0).map(d=>({x:x(d),day:d+1}));
 }else{
  svg+=`<polyline points="${rows.map((r,i)=>lineX(i)+','+y(r.total)).join(' ')}" fill="none" stroke="#a98242" stroke-width="3"/><circle cx="${lineX(rows.length-1)}" cy="${y(max)}" r="3" fill="#a98242"><title>${result.days}일 누적 각인 골드: ${gold(max)}</title></circle>`;
  ticks=Array.from({length:Math.min(W<900?4:6,rows.length)},(_,i)=>{const d=rows.length===1?0:Math.round(i*(rows.length-1)/(Math.min(W<900?4:6,rows.length)-1));return{x:lineX(d),day:d+1};});
 }
 for(const tick of ticks)svg+=`<text x="${tick.x}" y="${H-12}" text-anchor="middle" fill="#718092" font-size="13">${tick.day}일</text>`;
 if(!max)svg+=`<text x="${L+plot/2}" y="${T+(H-T-B)/2}" text-anchor="middle" fill="#718092" font-size="13">기간 내 각인 골드 지출이 없습니다.</text>`;
 return svg+'</svg>';
}
function renderEconomyChart(){
 if(!economyChartData||!$('economy-chart'))return;
 $('economy-chart').innerHTML=chart(economyChartData,economyChartMode);
 $('economy-chart-legend').innerHTML=economyChartMode==='stacked'?economyChartData.tiers.map((t,i)=>`<span><i class="dot" style="background:${cohortColors[i%cohortColors.length]}"></i>${esc(t.name)}</span>`).join(''):'<span><i class="dot" style="background:#a98242"></i>전체 유저층의 누적 각인 골드</span>';
 document.querySelectorAll('[data-chart-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.chartMode===economyChartMode)));
}
$('economy-result').addEventListener('click',event=>{const b=event.target.closest('[data-chart-mode]');if(!b||!economyChartData)return;economyChartMode=b.dataset.chartMode;renderEconomyChart();});
let chartResizeFrame;window.addEventListener('resize',()=>{cancelAnimationFrame(chartResizeFrame);chartResizeFrame=requestAnimationFrame(renderEconomyChart);});

function runEconomy(){
 economyChartData=null;$('economy-error').hidden=true;$('economy-result').innerHTML='<div class="card empty-state">설정한 목표와 예산으로 경제 분석을 실행하고 있습니다.</div>';$('run-economy').disabled=true;$('run-economy').textContent='분석 중…';const settings=clone(S),key=JSON.stringify(settings);
 setTimeout(()=>{try{const r=E.runEconomy(settings),rate=n=>n===null?'—':pct(n);
 if(JSON.stringify(S)!==key){$('economy-result').innerHTML='<div class="card empty-state">분석 중 설정이 변경됐습니다. 새 설정으로 다시 실행해 주세요.</div>';return;}
 economyResultKey=key;economyChartData=r;
 $('economy-result').innerHTML=`<div class="metrics cols4">
 ${metric('도입 당일 예상 소비 골드',gold(r.firstDayGoldSpent),'각인 + 경매장 박스 구매 골드','firstday-gold-spent')}
 ${metric(settings.days+'일 누적 예상 소비 골드',gold(r.periodGoldSpent),'설정 기간·예산 안의 유저 골드 지출','period-gold-spent')}
 ${metric('초기 보유 대비 당일 소비율',rate(r.firstDayConsumptionRate),'당일 소비 골드 ÷ 전체 초기 보유 골드','firstday-consumption-rate')}
 ${metric('신규 공급 대비 기간 소비율',rate(r.periodConsumptionRate),'누적 소비 골드 ÷ 기간 중 신규 공급 골드','period-consumption-rate')}</div>
 <div class="supply-readout"><span>초기 보유 골드 <strong id="supply-initial">${gold(r.initialGold)}</strong></span><span>기간 중 신규 공급 <strong id="supply-period">${gold(r.inflow)}</strong></span><span>보유 + 신규 공급 <strong>${gold(r.totalSupply)}</strong></span><span>보유·공급 합계 대비 소비율 <strong>${rate(r.totalSupplyConsumptionRate)}</strong></span></div>
 <div class="metrics cols4">${metric('시스템 골드 회수',gold(r.engravingGold),'각인 비용만 합산 · 신규 공급 대비 '+rate(r.systemRemovalRate))}${metric('박스 구매 골드 이전',gold(r.auctionGold),'경매장 구매 · 시스템 회수에서 제외')}${metric('예상 구매 세라',int(r.seraSpent)+'세라','구매 한도 없음 · 보유 박스 0개')}${metric('총 칼레이도 박스 사용',int(r.boxesUsed)+'개','부위별 등급 달성 직후 수치 조절에 사용')}</div>
 <div class="notice" id="full-goal-boxes"><strong>1차 9부위 목표 달성까지의 박스 기대량</strong> ${r.tiers.filter(t=>t.active).map(t=>esc(t.name)+': 유저당 '+dec(t.qualityMeanBoxes)+'개').join(' · ')}<br>기간 내 실제 사용 예측과 별개로, 각 유저가 한 부위씩 등급·수치를 완성하여 9부위 목표에 도달할 때까지의 평균입니다.</div><div class="card" id="economy-chart-card"><div class="card-head"><h3>기간 내 누적 골드 지출</h3><div class="chart-modes" role="group" aria-label="골드 그래프 표시 방식"><button class="btn small" data-chart-mode="line" aria-pressed="true">누적 선 그래프</button><button class="btn small" data-chart-mode="stacked" aria-pressed="false">유저층별 누적 막대</button></div></div><div class="card-body"><p class="help">각인 비용으로 회수한 골드만 표시합니다. 막대의 전체 높이는 해당 일자까지의 누적 금액이며, 색상은 유저층별 기여 금액입니다.</p><div id="economy-chart"></div><div class="legend" id="economy-chart-legend"></div></div></div>
 <div class="card" style="margin-top:18px"><div class="card-head"><h3>유저층별 예상 소비 골드와 기여도</h3></div><div class="table-scroll"><table><thead><tr><th>유저층·예상 인원</th><th>등급 / 수치 목표</th><th>예상 소비 골드</th><th>전체 소비 비중</th><th>유저당 골드 소비</th><th>1차 9부위 등급 완료</th><th>1차 수치 완료¹</th><th>유저당 기간 박스 / 세라</th><th>1차 9부위 기대 박스²</th></tr></thead><tbody>${r.tiers.map(t=>`<tr><td><strong>${esc(t.name)}</strong><small>${pct(t.share)} · ${people(t.population)}명</small></td><td>${stageGoalLabel(t)}<small>${t.active?'참여':'계산 제외'}</small></td><td>${gold(t.goldSpent)}<small>계층 신규 공급 대비 ${rate(t.periodConsumptionRate)}</small></td><td>${pct(t.spendingShare)}</td><td>${gold(t.perUserGold)}</td><td>${t.active?pct(t.gradeCompletion):'—'}</td><td>${t.qualityCompletion===null?'수치 목표 없음':pct(t.qualityCompletion)}</td><td>${dec(t.population?t.boxesUsed/t.population:0)}개<small>${int(t.population?t.seraSpent/t.population:0)}세라</small></td><td>${t.active?dec(t.qualityMeanBoxes)+'개':'—'}</td></tr>`).join('')}</tbody></table></div><div class="card-body"><p class="help">¹ 수치 목표가 있는 전체 유저 중 기간 내 9부위 수치까지 마친 비율입니다. ² 기간·예산 제한 없이 9부위를 완성할 때의 평균 박스 수로, 각인 직후 이미 충족된 수치는 추가 소모 0개입니다.</p><p class="help">골드 소비에는 경매장 박스 구매가 포함되지만, 시스템 회수는 각인 비용만 계산합니다. 거래 수수료는 제외합니다. 비율의 기준 골드가 0이면 —로 표시합니다.</p></div></div>
 <div class="card" id="stage-results" style="margin-top:18px"><div class="card-head"><h3>1차·2차 목표별 달성률과 소비</h3></div><div class="table-scroll"><table><thead><tr><th>유저층</th><th>목표 단계</th><th>등급 / 수치 목표</th><th>단계 진입률</th><th>9부위 등급·수치 완료율</th><th>유저당 단계 소비 골드</th><th>유저당 박스 / 세라</th></tr></thead><tbody>${r.tiers.map(t=>t.stages.map((stage,i)=>`<tr><td>${esc(t.name)}</td><td>${i===0?'1차':'2차 추가'}</td><td>${gradeLabel(stage.goals)||'—'}<small>${qualityLabel(stage.goals)||'—'}</small></td><td>${t.active?pct(stage.started):'—'}</td><td>${t.active?pct(stage.completion):'—'}</td><td>${gold(stage.perUserGold)}<small>각인 ${gold(t.population?stage.engravingGold/t.population:0)} · 박스 ${gold(t.population?stage.auctionGold/t.population:0)}</small></td><td>${dec(t.population?stage.boxesUsed/t.population:0)}개<small>${int(t.population?stage.seraSpent/t.population:0)}세라</small></td></tr>`).join('')+(t.stages.length===1?`<tr><td>${esc(t.name)}</td><td>2차 추가</td><td colspan="5">설정 안 함</td></tr>`:'')).join('')}</tbody></table></div><div class="card-body"><p class="help">진입률·완료율의 분모는 해당 유저층 전체입니다. 2차 진입률은 1차 9부위의 등급·수치 완료율과 같습니다. 유저당 비용도 해당 유저층 전체를 기준으로 하며, 기간 안에 실제로 지출한 비용만 합산합니다. 1차와 2차 추가 비용을 더하면 총 소비입니다.</p><p class="help">완료율은 목표를 한 번 달성한 이력입니다. 2차 각인 중에는 잠그지 않은 두 줄이 다시 뽑혀 1차 스펙보다 낮아질 수 있습니다. 이미 2차 목표를 만족한 부위는 추가 비용 없이 넘어갑니다.</p></div></div>
 <details class="card explanation"><summary>소비율 계산 기준과 예산 해석</summary><p>당일 소비율 = 도입 당일 예상 소비 ÷ 초기 보유 골드. 기간 소비율 = 기간 누적 예상 소비 ÷ 같은 기간의 신규 공급 골드. 보유·공급 합계 대비 소비율은 초기 보유와 신규 공급을 더한 값을 기준으로 합니다.</p><p>1차 9부위의 등급·수치를 모두 완성하면 남은 예산으로 2차를 시작합니다. 각 단계에서 무기 1부위 → 방어구 5부위 → 장신구 3부위 순서로, 각 부위의 등급 목표 달성 → 칼레이도 박스 수치 목표 달성 → 다음 부위를 진행합니다. 수치 목표가 X뿐이거나 이미 충족됐으면 박스를 쓰지 않고 넘어갑니다. 세라 구매에는 한도가 없으며, 경매장 구매에는 남은 골드 예산을 적용합니다. 초기 투자 예산과 매일 추가되는 골드 예산을 초과해 지출하지 않습니다.</p><p>목표 비용 계산 화면은 목표 달성까지의 무제한 평균입니다. 이 화면은 ${settings.days}일 안의 예상 지출과 달성률이므로, 고비용 목표는 기간 안에 완료되지 않을 수 있습니다. 각인에 참여하지 않는 유저층도 전체 인원과 설정한 초기 보유 골드·일일 수급에 포함합니다. ${coverageNote(settings)}</p></details>`;
 renderEconomyChart();
 }catch(e){economyResultKey=key;$('economy-result').innerHTML='<div class="card empty-state">분석을 완료하지 못했습니다. 목표와 등급 확률·예산을 확인한 뒤 다시 실행해 주세요.</div>';showError('economy-error',e);}finally{$('run-economy').disabled=false;$('run-economy').textContent='경제 분석 실행';}},30);
}
$('run-economy').addEventListener('click',runEconomy);
initCalc();assumptions();resetExperience();calculate();tab('econ');runEconomy();
})();
