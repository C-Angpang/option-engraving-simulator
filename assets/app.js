(() => {
'use strict';
let POOLS=window.OPTION_POOLS;
const E=window.Engraving,$=id=>document.getElementById(id),clone=x=>JSON.parse(JSON.stringify(x));
const slotNames={weapon:'무기',armor:'방어구',acc:'장신구',all:'장비 전체'},rarityNames={magic:'매직',rare:'레어',unique:'유니크·크로니클',epic:'에픽',mixed:'혼합 장비 분포'};
const defaults=E.defaultSettings(),initialCalc={slot:'weapon',rarity:'unique',count:1,start:'empty',preferredCount:3,boxEnabled:false,goals:[]};
let S=clone(defaults),C=clone(initialCalc),X,preferenceDraft=[],toastTimer,calcTimer,runToken=0,economyResultKey=null,economyChartData=null,economyChartMode='line',migrationNotice='';
try{const current=localStorage.getItem('engraving-three-v7'),legacy=localStorage.getItem('engraving-three-v6')??localStorage.getItem('engraving-three-v5'),raw=current??legacy;if(raw){if(!localStorage.getItem('engraving-source-v7-backup'))localStorage.setItem('engraving-source-v7-backup',raw);const saved=JSON.parse(raw),m=E.migrateSettings(saved);E.validateSettings(m.settings);S=m.settings;migrationNotice=m.notice;if(saved.schema===7&&saved.calc)C={...initialCalc,...saved.calc};if(!current&&legacy&&!localStorage.getItem('engraving-before-v7'))localStorage.setItem('engraving-before-v7',legacy);}}
catch{migrationNotice='저장 설정을 읽지 못해 기본값으로 시작했습니다. 구버전 원본은 보존됩니다.';S=clone(defaults);}
POOLS=window.makeOptionPools(S.poolSize);let universeKey=S.poolSize+'/'+S.ratio;
const int=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:0}),dec=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:2});
const people=n=>Number(n).toLocaleString('ko-KR',{maximumFractionDigits:3});
function gold(n){return n>=1e12?dec(n/1e12)+'조 골드':n>=1e8?dec(n/1e8)+'억 골드':n>=1e4?dec(n/1e4)+'만 골드':int(n)+' 골드';}
const pct=n=>dec(n*100)+'%',esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function storage(){try{localStorage.setItem('engraving-three-v7',JSON.stringify({schema:7,settings:S,calc:C}));}catch{}}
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
 return Array.from({length:3},(_,i)=>{const g=goals[i]||{},grade=g.grade||'none';return `<div class="goal-row"><span class="goal-no">옵션 ${i+1}</span><select id="${prefix}-grade-${i}" aria-label="${prefix} 목표 ${i+1} 최소 등급">${selectOptions([['none','사용 안 함'],['C','C 이상'],['B','B 이상'],['A','A 이상'],['S','S']],grade)}</select><select id="${prefix}-quality-${i}" aria-label="${prefix} 목표 ${i+1} 수치" ${grade==='none'?'disabled':''}>${selectOptions([['X','X · 무관'],['5','상위 1~5'],['4','상위 1~4'],['3','상위 1~3'],['2','상위 1~2'],['1','상위 1']],g.quality??'X')}</select></div>`;}).join('');
}
function readGoals(prefix){return [0,1,2].map(i=>({grade:$(prefix+'-grade-'+i).value==='none'?null:$(prefix+'-grade-'+i).value,quality:$(prefix+'-grade-'+i).value==='none'||$(prefix+'-quality-'+i).value==='X'?null:Number($(prefix+'-quality-'+i).value)}));}
function updateDisabled(prefix){for(let i=0;i<3;i++){const off=$(prefix+'-grade-'+i).value==='none';$(prefix+'-quality-'+i).disabled=off;if(off)$(prefix+'-quality-'+i).value='X';}}
function requireGoals(goals){if(!E.normalizeGoals(goals).length)throw new RangeError('목표 등급을 최소 한 줄 설정해 주세요.');}
function gradeLabel(goals){return E.normalizeGoals(goals).map(g=>g.grade+(g.grade==='S'?'':' 이상')).join(' / ');}
function qualityLabel(goals){return E.normalizeGoals(goals).map(x=>x.quality??'X').join(' / ');}
function sharedCfg(part,rarity,preferredCount,start='empty',settings=S){return {pool:settings.poolSize,preferred:Math.max(1,Math.round(settings.poolSize*settings.ratio/100)),cost:settings.costs[rarity],lockMultiplier:settings.lockMultiplier,probs:settings.probs,preferredCount,start};}
function boxLabel(goals){return E.normalizeGoals(goals||[]).map(g=>g.grade+'/'+(g.quality??'X')).join(' · ')||'미사용';}
const policyText='박스 목표를 만족하는 줄 조합으로 판정합니다. 2줄 이상 목표에서는 한 줄을 만족하면 반드시 잠급니다. 여러 후보는 가장 희귀한 목표를 충족한 줄 우선, 동률은 줄 순서이며 완료까지 잠금을 유지합니다. 일반 1개·잠금 5개 소모, 최적 비용 정책은 아닙니다.';
function assumptions(){
 $('assumptions').innerHTML=`<span>옵션 후보 <strong>${S.poolSize}개 · 선호 ${dec(S.ratio)}%</strong></span><span>각인 <strong>S 한 줄 + 선호 종류 확보</strong></span><span>잠금 <strong>한 줄</strong></span><span>S 확률 <strong>${pct(S.probs[3])}</strong></span><span>수치 <strong>5단계 · 균등</strong></span><span>박스 <strong>일반 1개 / 잠금 5개 · 세라</strong></span>`;
 $('economy-summary').textContent=`${int(S.users)}명 · ${S.days}일 · 초기 ${S.initialPct}% / 일일 ${S.dailyPct}% 투자 · 층별 ${int(S.samples)}개 표본`;
 renderCohorts();renderBudget();if(economyResultKey!==null&&economyResultKey!==JSON.stringify(S)){$('economy-result').innerHTML='<div class="card empty-state">설정이 변경됐습니다. 경제 분석을 다시 실행해 주세요.</div>';economyResultKey=null;}
}
function coverageNote(s){const n=s.tiers.reduce((n,t)=>n+t.share,0);return n<1-1e-9?'미분류 '+people(s.users*(1-n))+'명은 각인 미참여·수급 0입니다.':'';}
function renderCohorts(){
 $('economy-cohorts').innerHTML='<table><thead><tr><th>유저층</th><th>비중 / 인원</th><th>초기 골드 / 일일 수급</th><th>장비별 선호 목표</th><th>박스 목표</th><th>참여</th></tr></thead><tbody>'+S.tiers.map(t=>`<tr><td>${esc(t.name)}</td><td>${pct(t.share)}<small>${people(S.users*t.share)}명</small></td><td>${gold(t.initialGold)}<small>${gold(t.income)}</small></td><td>${[1,2,3].map(n=>n+'옵션 '+t.items.filter(x=>x.preferredCount===n).length+'부위').join(' / ')}</td><td>${boxLabel(t.boxGoals)}</td><td>${t.active!==false?'참여':'미참여'}</td></tr>`).join('')+'</tbody></table><p class="help">최종 9부위만 투자합니다. 모든 장비는 분석 시작부터 사용 가능하다고 가정합니다. '+coverageNote(S)+'</p>';
}
function renderBudget(){
 $('budget-assumptions').textContent=`후보 ${S.poolSize}개 · 선호 ${dec(S.ratio)}% · 한 줄 잠금 ×${S.lockMultiplier} · S 한 줄 우선 · 수치 무관`;
 $('budget-result').innerHTML='<table><thead><tr><th>선호 목표</th>'+['rare','unique','epic'].map(k=>'<th>'+rarityNames[k]+'<small>평균 골드 / 130만 내 달성률</small></th>').join('')+'</tr></thead><tbody>'+[1,2,3].map(n=>'<tr><td>'+n+'개</td>'+['rare','unique','epic'].map(r=>{try{const a=E.budgetAnalysis(sharedCfg(null,r,n),1300000);return '<td>'+gold(a.meanGold)+'<small>'+pct(a.probability)+'</small></td>';}catch{return '<td>선호 개수 확인</td>';}}).join('')+'</tr>').join('')+'</tbody></table>';
}
$('budget-slot').addEventListener('change',renderBudget);
function initCalc(){ $('calc-goals').innerHTML=renderGoalEditor('calc',C.goals);for(const [id,v] of Object.entries({'calc-slot':C.slot,'calc-rarity':C.rarity,'calc-count':C.count,'calc-start':C.start,'calc-target':C.preferredCount,'calc-ratio':S.ratio,'calc-pool':S.poolSize}))$(id).value=v;$('calc-box-enabled').checked=C.boxEnabled;$('calc-box-fields').disabled=!C.boxEnabled;}
function calculate(){try{
 $('calc-error').hidden=true;$('calc-box-fields').disabled=!$('calc-box-enabled').checked;const next={slot:$('calc-slot').value,rarity:$('calc-rarity').value,count:readNumber('calc-count',1,9),start:$('calc-start').value,preferredCount:readNumber('calc-target',1,3),boxEnabled:$('calc-box-enabled').checked,goals:readGoals('calc')};
 const poolSize=readNumber('calc-pool',3,200),ratio=readRatio('calc-ratio'),cfg=sharedCfg(null,next.rarity,next.preferredCount,next.start,{...S,poolSize,ratio});if(next.boxEnabled){requireGoals(next.goals);if(E.normalizeGoals(next.goals).length>next.preferredCount)throw Error('박스 목표 줄 수는 선호 목표 개수 이하여야 합니다.');E.boxAnalysis({goals:next.goals,preferredLines:next.preferredCount,probs:S.probs});}
 const a=E.typeAnalysis(cfg),count=next.slot==='all'?9:next.count;C=next;S.poolSize=poolSize;S.ratio=ratio;syncUniverse();$('calc-box-fields').disabled=!C.boxEnabled;
 const rng=E.seeded(424242);let boxes=0;if(C.boxEnabled){for(let i=0;i<500;i++){const g=E.sampleTypeJob(cfg,rng);boxes+=E.boxAnalysis({goals:C.goals,lines:g.lines,probs:S.probs}).meanBoxes/500;}boxes*=count;}
 $('mean-gold').textContent=gold(a.meanGold*count);$('mean-boxes').textContent=dec(boxes)+'개';$('combined-cost').textContent=dec(boxes*S.boxSera)+'세라';$('combined-note').textContent='박스 전량 세라 구매 · 골드 추가 소모 0';$('calc-description').textContent=`${rarityNames[C.rarity]} ${count}부위 · 선호 ${C.preferredCount}개 · 선호 S 한 줄 필수 · 수치 무관`;
 $('cost-steps').innerHTML=[['첫 선호 S 확보',gold(a.unlockedMean*count)],['한 줄 잠금 후 종류 확보',gold(a.lockedMean*count)],['박스 등급·수치 조정',dec(boxes)+'개']].map(([l,v])=>`<div class="cost-step"><span>${l}</span><strong>${v}</strong></div>`).join('');
 $('price-comparison').innerHTML='<p class="help">박스는 각인에서 확보한 S 등급과 나머지 줄의 실제 등급·수치에서 시작합니다. S 한 줄 우선 확보 전략의 각인 결과 500개 표본에서 실제 등급·수치별 박스 기대량을 평균합니다. 이미 만족한 경우 0개를 포함합니다.</p>';$('distribution').innerHTML='';$('calc-method').textContent=policyText+' 선호 S 한 줄(수치 무관)을 확보한 뒤 잠그고 나머지 종류를 뽑습니다. 시작 상태의 보유 한 줄도 S이며 수치는 무작위로 가정합니다.';assumptions();storage();$('copy-to-experience').disabled=false;
 }catch(e){showError('calc-error',e);$('mean-gold').textContent='조건 확인';$('mean-boxes').textContent='—';$('combined-cost').textContent='—';$('copy-to-experience').disabled=true;}}
function queueCalc(){clearTimeout(calcTimer);calcTimer=setTimeout(calculate,180);}
function tab(name){document.querySelectorAll('[data-tab]').forEach(b=>b.setAttribute('aria-selected',b.dataset.tab===name));for(const t of ['calc','econ','exp'])$('view-'+t).hidden=t!==name;if(name==='econ')assumptions();}
document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',()=>tab(b.dataset.tab)));
$('calc-form').addEventListener('submit',e=>e.preventDefault());$('calc-form').addEventListener('change',e=>{if(e.target.id==='calc-slot'){$('calc-count').value={weapon:1,armor:5,acc:3,all:9}[e.target.value];$('calc-count').disabled=e.target.value==='all';}updateDisabled('calc');calculate();});$('calc-form').addEventListener('input',queueCalc);
$('save-settings').addEventListener('click',()=>{storage();toast('설정을 저장했습니다.');});

function numericField(id,label,value,min=0,max=Number.MAX_SAFE_INTEGER,step=1){const formatted=step===1&&max>999;return `<label>${label}<input id="${id}" type="${formatted?'text':'number'}" ${formatted?'data-formatted inputmode="numeric"':''} min="${min}" max="${max}" step="${step}" value="${formatted?int(value):value}" required></label>`;}
function openSettings(){
 $('settings-fields').innerHTML='<h3>옵션 후보·선호 설정</h3><div class="row2">'+numericField('setting-pool','전체 옵션 후보 수 (3~200개)',S.poolSize,3,200)+numericField('setting-ratio','선호 옵션 비율 (%)',S.ratio,.1,100,.1)+'</div><p class="help">모든 부위와 계산·경제 분석·직접 체험에 적용합니다. 선호 개수는 반올림하며 최소 1개입니다. 변경하면 진행 중인 체험은 초기화됩니다.</p><hr><h3>장비별 1회 각인 비용</h3><div class="row2">'+Object.keys(E.COSTS).map(k=>numericField('setting-cost-'+k,rarityNames[k]+' (골드)',S.costs[k],1)).join('')+'</div>'+numericField('setting-lock','잠금 후 비용 배율',S.lockMultiplier,1,1000)+'<hr><h3>등급 확률 (%)</h3><div class="row2">'+E.GRADES.map((k,i)=>numericField('setting-prob-'+i,k,Math.round(S.probs[i]*100),0,100)).join('')+'</div><p class="help">네 등급 확률의 합은 100%여야 합니다.</p><hr><h3>칼레이도 박스 · 세라 구매</h3>'+numericField('setting-box-sera','개당 세라 가격',S.boxSera,1)+'<p class="help">일반 1개·잠금 5개. 추가 골드 비용은 없습니다.</p><div id="settings-error" class="error-box" hidden></div>';
 $('settings-dialog').showModal();
}
$('open-settings').addEventListener('click',openSettings);
$('settings-form').addEventListener('submit',e=>{e.preventDefault();try{const next=clone(S);next.poolSize=readNumber('setting-pool',3,200);next.ratio=readRatio('setting-ratio');for(const k of Object.keys(E.COSTS))next.costs[k]=readNumber('setting-cost-'+k,1);next.lockMultiplier=readNumber('setting-lock',1,1000);next.probs=E.GRADES.map((_,i)=>readNumber('setting-prob-'+i,0,100)/100);if(Math.abs(next.probs.reduce((a,b)=>a+b,0)-1)>1e-9)throw Error('등급 확률의 합은 100%여야 합니다.');next.boxSera=readNumber('setting-box-sera',1);E.validateSettings(next);stop();S=next;syncUniverse();initCalc();$('settings-dialog').close();assumptions();calculate();renderExperience();storage();toast('비용·확률을 세 화면에 공통 적용했습니다.');}catch(err){showError('settings-error',err);}});
$('reset-settings').addEventListener('click',()=>{stop();S=clone(defaults);C=clone(initialCalc);migrationNotice='';$('migration-notice').hidden=true;syncUniverse();initCalc();calculate();renderExperience();$('settings-dialog').close();storage();toast('기본값으로 복원했습니다.');});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
const preferredDefaults={weapon:['완력','피지컬','맹타','필살','강타','완력회심','맹속'],armor:['완력','피지컬','맹타','완력회심'],acc:['완력','피지컬','맹타','완력회심']};
function freshPreferences(){return Object.fromEntries(Object.entries(POOLS).map(([slot,pool])=>{const names=pool.map(x=>x.name),preferred=preferredDefaults[slot].filter(n=>names.includes(n));return[slot,preferred.concat(names.filter(n=>!preferred.includes(n))).slice(0,Math.max(1,Math.round(pool.length*S.ratio/100)))];}));}
function resetExperience(goals=C.goals,slot=C.slot==='all'?'weapon':C.slot,rarity=C.rarity){
 stop();X={slot,rarity,goals:clone(goals),preferredCount:C.preferredCount,boxEnabled:C.boxEnabled,boxLock:null,manualBoxLock:false,boxNormalUses:0,boxLockedUses:0,preferences:freshPreferences(),lines:[],lock:null,manualLock:false,engravingGold:0,seraSpent:0,boxesUsed:0,attempts:0,logs:[],message:'선호 옵션과 목표를 확인하고 각인을 시작해 주세요.',running:false};
 $('exp-slot').value=slot;$('exp-rarity').value=rarity;$('exp-goals').innerHTML=renderGoalEditor('exp',X.goals);$('exp-target').value=X.preferredCount;$('exp-box-enabled').checked=X.boxEnabled;$('exp-box-fields').disabled=!X.boxEnabled;renderExperience();
}
function stop(){runToken++;if(X)X.running=false;}
function wanted(){return new Set(X.preferences[X.slot]);}
function hasTypes(){return X.lines.filter(l=>wanted().has(l.name)).length>=X.preferredCount;}
function typeDone(){return hasTypes()&&X.lines.some(l=>wanted().has(l.name)&&l.grade==='S');}
function checkExperience(){if(wanted().size<X.preferredCount)throw Error('선호 목록 수가 종류 목표보다 적습니다.');if(X.boxEnabled){requireGoals(X.goals);if(E.normalizeGoals(X.goals).length>X.preferredCount)throw Error('박스 목표 줄 수는 선호 목표 개수 이하여야 합니다.');}}
function budgets(){const g=readNumber('exp-gold-budget');if(g<X.engravingGold)throw Error('이미 사용한 골드보다 예산이 작습니다.');return {goldBudget:g-X.engravingGold};}
function pushLog(kind,cost){X.logs.unshift({kind,cost,lines:X.lines.map(l=>`${l.grade} ${l.name} · ${l.quality}단계`).join(' / ')});X.logs=X.logs.slice(0,5);}
function engrave(){checkExperience();const a=budgets(),cost=S.costs[X.rarity]*(X.lock===null?1:S.lockMultiplier);if(a.goldBudget<cost)throw Error('각인 골드 예산이 부족합니다. 예산을 늘리거나 체험을 초기화해 주세요.');X.lines=E.rollEngraving(X.lines,X.lock,POOLS[X.slot],Math.random,S.probs);X.engravingGold+=cost;X.attempts++;pushLog('각인 '+X.attempts+'회',gold(cost));X.message=typeDone()?'S 한 줄과 선호 종류 목표를 달성했습니다. 박스 목표를 확인해 보세요.':'각인 결과를 확인하고 한 줄을 잠그거나 다시 도전할 수 있습니다.';}
function adjust(){if(X.lines.length!==3)throw Error('세 옵션을 먼저 각인해 주세요.');const n=X.boxLock===null?1:5;X.lines=E.rollBox(X.lines,X.boxLock,Math.random,S.probs);X.boxesUsed+=n;X.seraSpent+=n*S.boxSera;X[X.boxLock===null?'boxNormalUses':'boxLockedUses']++;pushLog('박스 '+n+'개',int(n*S.boxSera)+'세라');X.message=X.boxEnabled&&E.meetsQuality(X.lines,X.goals,wanted())?'박스 목표를 모두 달성했습니다.':'옵션 종류와 박스 잠금 줄은 유지하고 나머지 등급·수치를 바꿨습니다.';}
function renderExperience(){
 if(!X)return;const has=X.lines.length===3,g=has&&hasTypes(),q=g&&X.boxEnabled&&E.meetsQuality(X.lines,X.goals,wanted()),qa={active:X.boxEnabled};
 $('exp-equipment-title').textContent=rarityNames[X.rarity]+' '+slotNames[X.slot];$('exp-goal-state').textContent=q&&qa.active?'박스 목표 완료':typeDone()?'S·종류 목표 완료':g?'종류 확보 · S 미확보':has?'각인 중':'각인 전';
 $('engrave-lines').innerHTML=has?X.lines.map((l,i)=>`<div class="engrave-line" data-state="${esc(JSON.stringify(l))}"><span class="line-grade grade-${l.grade}">${l.grade}</span><div><div class="line-name">${esc(l.name)}</div><div class="line-desc">${esc(window.optionDescription(l))}${wanted().has(l.name)?' · 선호 옵션':''}</div><span class="line-quality">수치 ${l.quality}단계</span></div><div class="line-locks"><button data-lock="${i}" class="lock-btn ${X.lock===i?'locked':''}" ${X.running?'disabled':''}>${X.lock===i?'각인 잠금 해제':'각인 잠금'}</button><button data-box-lock="${i}" class="lock-btn ${X.boxLock===i?'locked':''}" ${X.running?'disabled':''}>${X.boxLock===i?'박스 잠금 해제':'박스 잠금 · 5개'}</button></div></div>`).join(''):[1,2,3].map(i=>`<div class="empty-line">옵션 ${i} · 각인 대기</div>`).join('');
 $('exp-status').textContent=X.running?'목표까지 진행 중입니다. 중지 버튼으로 언제든 멈출 수 있습니다.':X.message;
 $('exp-preferences').textContent=`전체 ${POOLS[X.slot].length}개 중 ${wanted().size}개 선호 · 새 효과의 수치는 기획 가정입니다. 후보·선호 비율은 상단 설정에서 변경할 수 있습니다.`;
 $('exp-next-cost').textContent='다음 각인 '+gold(S.costs[X.rarity]*(X.lock===null?1:S.lockMultiplier))+' · 다음 박스 '+(X.boxLock===null?1:5)+'개 / '+int((X.boxLock===null?1:5)*S.boxSera)+'세라 · 박스 추가 골드 0';
 $('exp-quality-once').textContent='박스 '+(X.boxLock===null?1:5)+'개 사용';
 $('exp-account').innerHTML=[['각인 골드',gold(X.engravingGold)],['필요 세라',int(X.seraSpent)+'세라'],['박스 소모',int(X.boxesUsed)+'개'],['일반 / 잠금 사용',int(X.boxNormalUses)+'회 / '+int(X.boxLockedUses)+'회']].map(([l,n])=>'<div class="card metric"><span>'+l+'</span><strong>'+n+'</strong></div>').join('');
 $('exp-log').innerHTML=X.logs.length?X.logs.map(l=>`<div class="log-entry"><strong>${esc(l.kind)} · ${esc(l.cost)}</strong><small><br>${esc(l.lines)}</small></div>`).join(''):'<p>아직 기록이 없습니다.</p>';
 for(const id of ['exp-roll','exp-quality-once','exp-auto-grade','exp-auto-quality'])$(id).disabled=X.running||(!has&&id.includes('quality'));$('exp-auto-quality').disabled=X.running||!has||!qa.active||!g;$('exp-auto-quality').textContent=!g&&has?'종류 확보 후 자동 박스':'박스 목표까지 조절';$('exp-stop').disabled=!X.running;
}
function act(fn){stop();try{fn();}catch(e){X.message=e.message;}renderExperience();}
$('exp-roll').addEventListener('click',()=>act(engrave));$('exp-quality-once').addEventListener('click',()=>act(adjust));$('exp-stop').addEventListener('click',()=>{stop();X.message='체험을 중지했습니다. 현재 결과에서 계속할 수 있습니다.';renderExperience();});
$('engrave-lines').addEventListener('click',e=>{const b=e.target.closest('[data-lock]');if(!b)return;stop();const i=Number(b.dataset.lock);X.lock=X.lock===i?null:i;X.manualLock=X.lock!==null;X.message=X.lock===null?'각인 잠금을 해제했습니다.':'각인 잠금과 박스 잠금은 별개입니다.';renderExperience();});
$('engrave-lines').addEventListener('click',e=>{const b=e.target.closest('[data-box-lock]');if(!b)return;stop();const i=Number(b.dataset.boxLock);X.boxLock=X.boxLock===i?null:i;X.manualBoxLock=X.boxLock!==null;X.message=X.boxLock===null?'박스 잠금 해제 · 다음 1개':'박스 한 줄 잠금 · 다음 사용 시 총 5개';renderExperience();});
function automaticLock(){if(X.manualLock)return X.lock;const i=X.lines.findIndex(l=>wanted().has(l.name)&&l.grade==='S');return i<0?null:i;}
function checkReachability(lock){if(!X.lines.some(l=>wanted().has(l.name)&&l.grade==='S')&&S.probs[3]===0)throw Error('S 확률이 0이므로 각인 목표를 달성할 수 없습니다.');const held=lock===null?0:(wanted().has(X.lines[lock].name)?1:0);if(Math.min(wanted().size-held,lock===null?3:2)+held<X.preferredCount)throw Error('현재 잠금으로 종류 목표를 달성할 수 없습니다.');}
function checkBoxReachability(){const n=X.lines.filter(l=>wanted().has(l.name)).length;E.boxAnalysis({goals:X.goals,preferredLines:n,probs:S.probs});if(X.boxLock!==null){const max=S.probs.reduce((m,p,i)=>p>0?i:m,-1),possible=X.lines.map((l,i)=>i===X.boxLock?l:{...l,grade:E.GRADES[max],quality:1});if(!E.meetsQuality(possible,X.goals,wanted()))throw Error('현재 박스 잠금으로 목표를 달성할 수 없습니다.');}}
function auto(kind){
 stop();try{checkExperience();budgets();if(kind==='quality'&&!hasTypes())throw Error('선호 종류를 먼저 확보한 뒤 자동 박스를 시작해 주세요.');if(kind==='grade')checkReachability(automaticLock());else checkBoxReachability();}catch(e){X.message=e.message;renderExperience();return;}if(kind==='quality'&&!X.boxEnabled)return;
 const done=()=>kind==='grade'?typeDone():E.meetsQuality(X.lines,X.goals,wanted());
 if(done()){X.message='이미 해당 목표를 달성했습니다. 추가 소모는 없습니다.';renderExperience();return;}
 const token=runToken;let count=0;X.running=true;
 function tick(){if(token!==runToken||!X.running)return;const start=performance.now();try{while(performance.now()-start<12&&count<100000&&!done()){
   if(kind==='grade'){X.lock=automaticLock();engrave();}else{if(!X.manualBoxLock&&X.boxLock===null)X.boxLock=E.chooseBoxLock(X.lines,X.goals,wanted(),S.probs);adjust();}count++;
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
for(const id of ['exp-target','exp-box-enabled'])$(id).addEventListener('change',()=>{stop();X.preferredCount=readNumber('exp-target',1,3);X.boxEnabled=$('exp-box-enabled').checked;$('exp-box-fields').disabled=!X.boxEnabled;renderExperience();});
for(const id of ['exp-slot','exp-rarity'])$(id).addEventListener('change',()=>resetExperience(X.goals,$('exp-slot').value,$('exp-rarity').value));
function renderPreferences(){const term=$('preference-search').value.toLowerCase();$('preference-list').innerHTML=POOLS[X.slot].filter(o=>(o.name+' '+o.desc).toLowerCase().includes(term)).map(o=>`<label class="preference-option"><input type="checkbox" value="${esc(o.name)}" ${preferenceDraft.includes(o.name)?'checked':''}><span>${esc(o.name)}<small>${esc(o.desc)}</small></span></label>`).join('');$('preference-count').textContent=preferenceDraft.length+'개 선택';}
$('choose-preferences').addEventListener('click',()=>{stop();preferenceDraft=[...X.preferences[X.slot]];$('preference-search').value='';renderPreferences();$('preferences-dialog').showModal();renderExperience();});
$('preference-search').addEventListener('input',renderPreferences);$('preference-list').addEventListener('change',e=>{if(e.target.checked)preferenceDraft.push(e.target.value);else preferenceDraft=preferenceDraft.filter(x=>x!==e.target.value);$('preference-count').textContent=preferenceDraft.length+'개 선택';});
$('apply-preferences').addEventListener('click',()=>{if(preferenceDraft.length<X.preferredCount){toast('목표 수 이상으로 선호 옵션을 선택해 주세요.');return;}X.preferences[X.slot]=[...preferenceDraft];$('preferences-dialog').close();renderExperience();});
function openEconomy(){
 let html='<div class="row2">'+numericField('econ-pool','후보 수',S.poolSize,3,200)+numericField('econ-ratio','선호 비율 (%)',S.ratio,.1,100,.1)+[['users','전체 유저 수',1,1e8],['days','기간 (일)',1,730],['initialPct','초기 투자 (%)',0,100],['dailyPct','일일 투자 (%)',0,100],['samples','층별 표본',10,5000]].map(([k,l,min,max])=>numericField('econ-'+k,l,S[k],min,max)).join('')+'</div><p class="help">행 순서대로 9부위 각인을 먼저 진행합니다. 모두 완료하면 9부위 전체에 박스를 사용합니다. 기간 내 미완료라면 종료 시점에 각인 완료한 모든 부위에 사용하며, 완료 부위가 없으면 사용하지 않습니다. 중상위 기본 마지막 장신구는 유니크 3옵션 목표로 임시 배치했습니다. 행의 등급·목표와 순서를 수정할 수 있습니다. 장비는 모두 시작일부터 투자 가능하며 교체 전 각인 비용은 없습니다.</p>';
 S.tiers.forEach((t,i)=>{html+=`<div class="cohort-form"><h3>${esc(t.name)}</h3><label><input id="tier-active-${i}" type="checkbox" ${t.active!==false?'checked':''}> 각인 참여</label><div class="row2">`+numericField('tier-share-'+i,'비중 (%)',Math.round(t.share*1000)/10,0,100,.1)+numericField('tier-initial-gold-'+i,'1인 초기 보유 골드',t.initialGold)+numericField('tier-income-'+i,'일일 수급 골드',t.income)+`</div><div class="table-scroll"><table><thead><tr><th>투자 순서</th><th>부위</th><th>장비 등급</th><th>선호 목표</th></tr></thead><tbody>${t.items.map((x,j)=>`<tr><td>${j+1}</td><td><select id="item-${i}-${j}-slot" aria-label="${esc(t.name)} ${j+1} 부위">${selectOptions(Object.entries(slotNames).filter(([k])=>k!=='all'),x.slot)}</select></td><td><select id="item-${i}-${j}-rarity" aria-label="장비 등급">${selectOptions(Object.entries(rarityNames).filter(([k])=>k!=='mixed'),x.rarity)}</select></td><td><select id="item-${i}-${j}-target" aria-label="선호 개수">${selectOptions([1,2,3].map(n=>[n,n+'개']),x.preferredCount)}</select></td></tr>`).join('')}</tbody></table></div><p class="help">9행의 부위를 조정해 무기 1·방어구 5·장신구 3개를 맞춰 주세요.</p><label><input id="tier-box-${i}" type="checkbox" ${t.boxGoals.length?'checked':''}> 박스 목표 사용 · 9부위 완료 시 전체 / 미완료 시 완료 부위 전부</label><fieldset id="tier-box-fields-${i}" class="secondary-goals" ${t.boxGoals.length?'':'disabled'}><legend>등급·수치 목표</legend>`+renderGoalEditor('tier'+i,t.boxGoals)+`</fieldset><p class="help">박스 목표 줄 수는 이 층의 모든 장비의 선호 목표 개수 이하여야 합니다. 9부위 각인 후 또는 기간 종료 시 대상 부위에 적용합니다. 전량 세라 구매이며 한도는 없습니다.</p></div>`;});
 html+='<p class="help">'+policyText+'</p><div id="economy-settings-error" class="error-box" hidden></div>';$('economy-fields').innerHTML=html;$('economy-dialog').showModal();
}
$('open-economy').addEventListener('click',openEconomy);$('economy-fields').addEventListener('change',()=>S.tiers.forEach((t,i)=>{updateDisabled('tier'+i);$('tier-box-fields-'+i).disabled=!$('tier-box-'+i).checked;}));
$('economy-form').addEventListener('submit',e=>{e.preventDefault();try{const next=clone(S);next.poolSize=readNumber('econ-pool',3,200);next.ratio=readRatio('econ-ratio');for(const k of ['users','days','initialPct','dailyPct','samples'])next[k]=readNumber('econ-'+k);next.tiers=next.tiers.map((t,i)=>({...t,active:$('tier-active-'+i).checked,share:readShare('tier-share-'+i),initialGold:readNumber('tier-initial-gold-'+i),income:readNumber('tier-income-'+i),items:t.items.map((x,j)=>({slot:$('item-'+i+'-'+j+'-slot').value,rarity:$('item-'+i+'-'+j+'-rarity').value,preferredCount:readNumber('item-'+i+'-'+j+'-target',1,3)})),boxGoals:$('tier-box-'+i).checked?readGoals('tier'+i):[]}));for(let i=0;i<next.tiers.length;i++)if($('tier-box-'+i).checked)requireGoals(next.tiers[i].boxGoals);E.validateSettings(next);S=next;syncUniverse();initCalc();calculate();$('economy-dialog').close();storage();assumptions();toast('설정 적용 완료. 경제 분석을 다시 실행해 주세요.');}catch(err){showError('economy-settings-error',err);}});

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

function runEconomy(){economyChartData=null;$('economy-error').hidden=true;$('run-economy').disabled=true;$('economy-result').innerHTML='<div class="card empty-state">계산 중…</div>';const settings=clone(S),key=JSON.stringify(S);setTimeout(()=>{try{const r=E.runEconomy(settings),rate=n=>n===null?'—':pct(n);if(JSON.stringify(S)!==key)return;economyResultKey=key;economyChartData=r;
 $('economy-result').innerHTML=`<div class="metrics cols4">${metric('도입 당일 회수',gold(r.firstDayGoldSpent),'당일 수급 투자금 포함','firstday-gold-spent')}${metric(settings.days+'일 누적 회수',gold(r.goldSpent),'각인 골드만 집계','period-gold-spent')}${metric('당일 회수율',rate(r.firstDayConsumptionRate),'당일 회수 / 전체 초기 골드')}${metric('기간 회수율',rate(r.periodConsumptionRate),'기간 회수 / 전체 신규 공급')}</div><div class="supply-readout"><span>초기 보유 <strong>${gold(r.initialGold)}</strong></span><span>신규 공급 <strong>${gold(r.inflow)}</strong></span><span>보유+공급 대비 회수율 <strong>${rate(r.totalSupplyConsumptionRate)}</strong></span></div>
 <div class="metrics cols4">${metric('일반 박스 사용 횟수',dec(r.boxNormalUses)+'회','한 번에 1개')}${metric('잠금 박스 사용 횟수',dec(r.boxLockedUses)+'회','한 번에 총 5개')}${metric('총 박스 소모량',dec(r.boxesUsed)+'개','일반 횟수 + 잠금 횟수 × 5')}${metric('필요 세라',dec(r.seraSpent)+'세라','전량 구매 · 골드 환산 없음')}</div>
 <div class="card" id="economy-chart-card"><div class="card-head"><h3>기간 누적 골드 회수</h3><div class="chart-modes"><button class="btn small" data-chart-mode="line">누적 선</button><button class="btn small" data-chart-mode="stacked">유저층별 누적 막대</button></div></div><div class="card-body"><div id="economy-chart"></div><div class="legend" id="economy-chart-legend"></div></div></div>
 <div class="card" style="margin-top:18px"><div class="table-scroll"><table><thead><tr><th>유저층</th><th>총 회수 / 기여도</th><th>1인 골드 / 개인 소비율</th><th>9부위 각인 완료</th><th>1인 박스 / 세라</th><th>박스 9부위 완료</th></tr></thead><tbody>${r.tiers.map(t=>`<tr><td>${esc(t.name)}<small>${people(t.population)}명</small></td><td>${gold(t.goldSpent)}<small>${pct(t.spendingShare)}</small></td><td>${gold(t.perUserGold)}<small>${rate(t.personalConsumptionRate)}</small></td><td>${t.active!==false?pct(t.gradeCompletion):'미참여'}</td><td>${dec(t.population?t.boxesUsed/t.population:0)}개<small>${dec(t.population?t.seraSpent/t.population:0)}세라</small></td><td>${t.active===false||t.boxCompletion===null?'미참여':pct(t.boxCompletion)}</td></tr>`).join('')}</tbody></table></div></div>
 <details class="card explanation"><summary>장비별 각인·박스 목표 달성률</summary>${r.tiers.map(t=>`<h3>${esc(t.name)}</h3><p>${t.items.map((x,i)=>`${i+1}. ${slotNames[x.slot]} ${rarityNames[x.rarity]} ${x.preferredCount}옵션: 각인 ${t.active!==false?pct(t.itemCompletion[i]):'미참여'} · 박스 ${t.active!==false&&t.boxGoals.length?pct(t.boxItemCompletion[i]):'미참여'}`).join('<br>')}</p>`).join('')}</details>
 <details class="card explanation"><summary>계산 기준·박스 정책·표본 오차</summary><p>${policyText}</p><p>각인·박스 완료율의 분모는 각 유저층 전체입니다. 박스 목표가 없는 층은 미참여로 표시합니다. 9부위 각인을 모두 완료한 뒤 전체 장비에 박스를 사용합니다. 기간 내 미완료자는 종료 시점에 각인 완료한 모든 부위에 사용합니다. 완료한 부위가 없으면 박스 소모는 0입니다. 박스 사용 시간·세라 예산 제한은 없습니다. 장비별 박스 완료율은 해당 부위에 박스 목표를 적용해 완료한 비율이며, 이미 목표를 만족한 경우 소모 0개도 포함합니다.</p><p>개인 소비율 = 1인 지출 ÷ (1인 초기 보유 + 일일 수급 × 기간). 전체 경제 분모에는 미참여층도 포함합니다. 투자 비율을 적용하기 전의 금액을 분모로 사용합니다. ${coverageNote(settings)}</p><p>모든 장비가 시작일부터 사용 가능하며 과거 장비 투자·구매·교체비는 없습니다. 중상위 기본 투자 순서는 2옵션 8부위 후 유니크 3옵션 1부위입니다. 층별 ${int(settings.samples)}개 고정 시드 표본이므로 표본 오차가 있으며, 특히 희귀 박스 목표의 평균 소비량은 변동이 큽니다. 실제 서비스 통계가 아닌 기획 가정입니다.</p></details>`;renderEconomyChart();
 }catch(e){$('economy-result').innerHTML='<div class="card empty-state">설정을 확인해 주세요.</div>';showError('economy-error',e);}finally{$('run-economy').disabled=false;}},30);}
$('run-economy').addEventListener('click',runEconomy);
initCalc();assumptions();resetExperience();calculate();tab('econ');runEconomy();
if(migrationNotice){$('migration-notice').hidden=false;$('migration-notice').textContent=migrationNotice;}
})();
