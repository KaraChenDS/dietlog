import {formControlsSuites} from './form-controls-suites.mjs';
import {exerciseR08Suites} from './exercise-r08-suites.mjs';
import { exerciseManualSuites } from './exercise-manual-suites.mjs';
import { uiParitySuites } from './ui-parity-suites.mjs';
import { uiReleaseSuites } from './ui-release-suites.mjs';
import { serviceWorkerSuites } from './service-worker-suites.mjs';
import { recordSuites } from './record-suites.mjs';
import { liteSuites } from './lite-suites.mjs';
import { gestureSuites } from './gesture-suites.mjs';
import { githubMock } from './fixtures.mjs';
const list = [];
function core(name, fn) { list.push({ group:'core', name, async run({ page, assert }) {
  const p = await page(); await p.check(fn);
  if (name === 'boot-navigation') {
    for (const [width,height] of [[320,740],[390,844],[430,932],[768,1024],[1440,900]]) {
      await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<760});
      await p.check(async()=>{switchView('today');ok(document.documentElement.scrollWidth<=innerWidth+1,'horizontal viewport overflow');ok(document.querySelector('.nav').getBoundingClientRect().width>0);});
    }
  }
  if (name === 'ai-text-photo-refine-contract') {
    assert.ok(p.mock.aiRequests?.length>0,'AI contract was not exercised');
    for (const input of p.mock.aiRequests) {
      assert.equal(input.stream,false); assert.equal(input.max_tokens,8000);
      const prompt=JSON.stringify(input.messages);assert.ok(!prompt.includes('用户已声明忌口'));assert.ok(!prompt.includes('用户平时爱吃'));assert.ok(!prompt.includes('花生'));assert.ok(!prompt.includes('白菜'));
    }
  }
}  }); }
core('boot-navigation', async () => {
  ok(/^v\d+\.\d+/.test(APP_VER)); ok(typeof IDB.get === 'function');
  for (const v of ['today','data','meals','settings']) {
    const button = document.querySelector(`button[data-v="${v}"]`);
    ok(button, 'navigation button missing'); button.click();
    eq(S.view, v); ok(document.querySelector('#view-' + v).classList.contains('active'));
  }
});
core('dates-math', async () => {
  eq(addDays('2024-02-28',1),'2024-02-29'); eq(addDays('2024-12-31',1),'2025-01-01');
  eq(daysBetween('2024-02-28','2024-03-01'),2); eq(weekStart('2024-03-03'),'2024-02-26');
  near(olsSlope([{t:0,y:54},{t:1,y:53.5},{t:2,y:53}]),-0.5); eq(olsSlope([]),0);
});
core('storage-nonempty-days', async () => {
  for (const field of ['morning','evening','note','exercise','meals']) {
    const date=addDays(today(),-10); delete S.days[date]; const d=getDay(date,true);
    d[field] = field==='meals' ? [{type:'lunch',items:[itemFromFood(FOOD_IX['西兰花'],100)]}] : field==='note' ? 'test note' : field==='exercise' ? {met:4.5,min:30} : {kg:54};
    await putDay(date); ok(S.days[date], 'nonempty day deleted: '+field);
    eq((await IDB.get('days',date))[field],d[field]);
    eq(shrinkDay(d)[field],d[field]);
  }
});
core('storage-empty-and-reload', async () => {
  const date=addDays(today(),-2); getDay(date,true).note='persistent'; await putDay(date);
  S.days={}; await loadAll(); eq(S.days[date].note,'persistent');
  S.days[date].note=''; await putDay(date); ok(!S.days[date]); eq(await IDB.get('days',date),null);
});
core('tdee-sample-and-bounds', async () => {
  eq(estimateTDEE(),null); seed(6); eq(estimateTDEE(),null);
  seed(7); near(estimateTDEE().tdee,1885); eq(estimateTDEE().nW,7);
  seed(7,-1); eq(estimateTDEE(),null); seed(7,0,700); eq(estimateTDEE(),null);
  seed(7,-0.05,599); eq(estimateTDEE(),null);
});
core('bmr-and-tdee-fallback', async () => {
  S.settings.profile={...S.settings.profile,sex:'female',age:29,height:163,startWeight:54,activity:1.375};
  eq(bmrInfo().kind,'Mifflin-St Jeor'); eq(bmrInfo().value,1253);
  eq(effectiveTDEE().source,'formula'); S.settings.manualTDEE=1900; eq(effectiveTDEE().value,1900);
  S.bcs=[{date:today(),weight:54,fat:25}]; eq(bmrInfo().kind,'Katch-McArdle'); eq(bmrInfo().value,1245);
  seed(); rollTDEE(); eq(effectiveTDEE().source,'measured');
});
core('rolling-tdee-idempotence', async () => {
  seed(); rollTDEE(); const first=JSON.stringify(S.settings.tdeeState);
  rollTDEE(); eq(JSON.stringify(S.settings.tdeeState),first);
  eq(S.settings.tdeeState.history.filter(h=>h.date===today()).length,1);
});
core('exercise-day-and-strategy', async () => {
  const date=today(); getDay(date,true).exercise={met:4.5,min:60};
  near(exNetKcal(4.5,60,54),198.45); eq(exerciseBonus(date),99);
  eq(exerciseBonus(addDays(date,-1)),0); eq(computeTargets(date).kcal-computeTargets().kcal,99);
  S.settings.exerciseMode='none'; eq(exerciseBonus(date),0);
  S.settings.exerciseMode='custom'; S.settings.exercisePct=100; eq(exerciseBonus(date),198);
  S.settings.exercisePct=1000; eq(exerciseFraction(),1); S.settings.exercisePct=-5; eq(exerciseFraction(),0);
});
core('muscle-loss-warning', async () => {
  S.bcs=[{date:addDays(today(),-7),weight:54,fat:25},{date:today(),weight:52,fat:25}];
  ok(warnings().some(w=>w.title==='去脂体重流失偏多'));
  const q=fatLossQuality(7); eq(q.measured,true); near(q.dw,-2); near(q.lbm,-1.5);
  S.bcs=[{date:addDays(today(),-7),weight:54,fat:25},{date:today(),weight:52,fat:23}];
  ok(!warnings().some(w=>w.title==='去脂体重流失偏多'));
});
core('fat-loss-estimate-honesty', async () => {
  eq(fatLossQuality(7),null); seed(14); const q=fatLossQuality(7);
  eq(q.measured,false); ok(q.ff>=0.12 && q.ff<=0.45); near(q.fat+q.lbm,q.dw);
  S.settings.proteinPerKg=1.2; const low=fatLossQuality(7);
  S.settings.proteinPerKg=2.2; getDay(today(),true).exercise={met:4.5,min:30};
  ok(fatLossQuality(7).ff<=low.ff);
});
core('settings-safety-bounds', async () => {
  for(const [key,bounds] of Object.entries(SET_BOUNDS)) {
    for(const [input,expected] of [[-999,bounds[0]],[99999,bounds[1]]]) {
      const el=document.createElement('input'); el.type='number'; el.dataset.set=key; el.value=input;
      applySetting(el); eq(S.settings[key],expected,key);
    }
  }
});
core('merge-fields-idempotence', async () => {
  const date=today(), a={date,morning:{kg:54},note:'local',exercise:null,meals:[],t:{morning:20,note:10}},
    b={date,morning:{kg:55},evening:{kg:56},note:'remote',exercise:{met:4.5,min:30},meals:[],t:{morning:10,evening:20,note:30,exercise:30}};
  const snapshot=JSON.stringify([a,b]), m=mergeDay(a,b);
  eq(m.morning.kg,54); eq(m.evening.kg,56); eq(m.note,'remote'); eq(m.exercise.min,30);
  eq(mergeDay(m,b),m); eq(JSON.stringify([a,b]),snapshot);
  await mergeRemote({days:[m]}); const before=JSON.stringify(S.days[m.date]); const changed=await mergeRemote({days:[m]}); eq(changed,0,JSON.stringify({before,after:S.days[m.date]}));
});
core('merge-meals-and-tombstones', async () => {
  const date=today(), meal=type=>({type,items:[{name:'x',kcal:10}]}),
    a={date,morning:{kg:54},meals:[meal('breakfast')],t:{morning:1,meals:{breakfast:1}}},
    b={date,morning:null,meals:[meal('dinner')],t:{morning:2,meals:{breakfast:2,dinner:2}}};
  const m=mergeDay(a,b); eq(m.morning,null); eq(m.meals.map(x=>x.type),['dinner']); eq(m.t.meals.breakfast,2);
  eq(mergeDay(m,a).morning,null); eq(mergeDay(m,a).meals.map(x=>x.type),['dinner']);
});
core('credentials-export-and-payload', async () => {
  S.settings.ai.key='fixture-ai-secret'; S.settings.sync.token='fixture-sync-secret';
  const exported=JSON.stringify(exportPayload()), synced=JSON.stringify(syncPayload());
  for(const text of [exported,synced]) { ok(!text.includes('fixture-ai-secret')); ok(!text.includes('fixture-sync-secret')); }
  eq(S.settings.ai.key,'fixture-ai-secret'); eq(S.settings.sync.token,'fixture-sync-secret');
  const a=syncPayload(), b={...a,at:'changed'}; eq(payloadSig(a),payloadSig(b));
  eq(stableStr({b:2,a:1}),stableStr({a:1,b:2}));
});
core('food-edit-and-local-parser', async () => {
  const item=itemFromFood(FOOD_IX['西兰花'],100), kcal=item.kcal;
  applyGrams(item,200); near(item.kcal,kcal*2,1); eq(item.grams,200);
  openMeal('lunch',today()); S.mealDraft.items=[item]; renderMealSheet();
  const nameInput=document.querySelector('[data-mname="0"]');nameInput.value='苹果';nameInput.dispatchEvent(new Event('change',{bubbles:true}));eq(S.mealDraft.items[0].lib,'苹果');
  const gramsInput=document.querySelector('[data-mgram="0"]');gramsInput.value='125';gramsInput.dispatchEvent(new Event('input',{bubbles:true}));eq(S.mealDraft.items[0].grams,125);
  const parsed=parseTextMealLocal('牛奶250ml，西兰花150g'); eq(parsed.length,2);
  eq(parsed[0].grams,250); eq(parsed[0].u,'ml'); eq(parsed[1].grams,150);
  eq(stripCooking('清蒸西兰花'),'西兰花'); ok(matchFoodSmart('清蒸西兰花').score>=0.8);
});
core('avoid-substitution-and-prompts', async () => {
  const name='西兰花'; S.settings.avoid=[name]; S.settings.like=['白菜'];
  const sub=substituteFor(name,avoidSet(),new Set()); ok(sub); ok(sub.name!==name); eq(sub.cat,FOOD_IX[name].cat);
  eq(substituteFor(name,avoidSet(),new Set()).name,sub.name);
  eq(avoidPromptLine(),'');
  for(const key of Object.keys(MEAL_TPL)) for(const row of scaleTpl(key,500)) ok(!isAvoided(row.name),'avoided food recommended');
});
core('ai-mapping-and-persist', async () => {
  openMeal('lunch',today());
  const item=mapAiItem({name:'西兰花',grams:150,kcal:999,protein:20,unit:'g'});
  eq(item.grams,150); eq(pushRecognized([item]),1); eq(S.mealDraft.items[0].src,'db');
  near(S.mealDraft.items[0].kcal,Math.round(FOOD_IX['西兰花'].kcal*1.5));
  await saveMeal(); const saved=await IDB.get('days',today()); eq(saved.meals[0].items[0].grams,150);
  S.days={}; await loadAll(); eq(S.days[today()].meals[0].items[0].lib,'西兰花');
});
core('ai-text-photo-refine-contract', async () => {
  S.settings.avoid=['花生']; S.settings.like=['白菜'];
  const text=await analyzeMealText('测试餐'); ok(text.items.length>0);
  const photo=await analyzeMealPhoto('data:image/png;base64,AA=='); ok(photo.length>0);
  openMeal('dinner',today()); pushRecognized(text.items); const refined=await refineMeal('清蒸'); ok(refined.items.length>0);
  openQuick(); $('#quickText').value='测试餐'; $('#quickMeal').value='dinner'; await aiParseText();
  ok((await IDB.get('days',today())).meals.some(m=>m.type==='dinner' && m.items.length));
});

list.push({group:'net',name:'bootstrap-404-and-auto-push',async run({page,poll,assert}) {
  const p=await page({sync:true});
  await poll(()=>p.mock.data(),{label:'automatic 404 bootstrap'});
  await p.check(async()=>{const d=getDay(today(),true);d.note='auto-push';stamp(today(),'note');await putDay(today());});
  await poll(()=>p.mock.data()?.days.some(d=>d.note==='auto-push'),{label:'cloud contains automatic edit'});
  assert.equal(p.mock.data().settings?.sync,undefined);
}});
list.push({group:'net',name:'two-device-roundtrip',async run({page,poll}) {
  const mock=githubMock(), a=await page({mock,sync:true});
  await a.check(async()=>{getDay(today(),true).morning={kg:53.25};stamp(today(),'morning');await putDay(today());});
  await poll(()=>mock.data()?.days.some(d=>d.morning?.kg===53.25),{label:'first device cloud weight'});
  const b=await page({mock,sync:true});
  await poll(()=>b.cdp.ev(`S.days[today()]?.morning?.kg===53.25`),{label:'second device weight'});
  await b.check(async()=>{getDay(today(),true).exercise={met:4.5,min:45};stamp(today(),'exercise');await putDay(today());});
  await poll(()=>mock.data()?.days.some(d=>d.exercise?.min===45),{label:'second device cloud exercise'});
  await a.check(async()=>{await syncNow(true);eq(S.days[today()].exercise.min,45);eq(S.days[today()].morning.kg,53.25);});
}});
list.push({group:'net',name:'409-merge-repush',async run({page,poll,assert}) {
  const mock=githubMock(), p=await page({mock});
  mock.conflict=true; mock.remoteDay={date:'2026-01-02',morning:{kg:55},meals:[],t:{morning:10}};
  await p.check(async()=>{S.settings.sync.token='test-only';getDay(today(),true).note='local-conflict';await IDB.put('days',today(),S.days[today()]);await syncPushSilent();});
  await poll(()=>mock.data()?.days.some(d=>d.note==='local-conflict') && mock.data()?.days.some(d=>d.morning?.kg===55),{label:'both sides persisted after conflict'});
  assert.ok(mock.conflictSeen,'409 fixture was not exercised');
  await p.check(async()=>{eq(S.days['2026-01-02'].morning.kg,55);ok(!SY.busy);});
}});
list.push({group:'net',name:'unauthorized-and-no-token',async run({page}) {
  const mock=githubMock(); mock.deny=401; const p=await page({mock});
  await p.check(async()=>{eq((await syncNow(true)).why,'no-token');S.settings.sync.token='test-only';const result=await syncNow(true);eq(result.ok,false);ok(result.why.includes('401'));ok(!SY.busy);clearTimeout(SY.retryTimer);});
}});
list.push({group:'net',name:'sync-lock-and-unchanged',async run({page}) {
  const p=await page();
  await p.check(async()=>{
    const order=[];await Promise.all([withSyncLock(async()=>{order.push('a');await Promise.resolve();order.push('b');}),withSyncLock(async()=>{order.push('c');})]);eq(order,['a','b','c']);
    await withSyncLock(()=>Promise.reject(new Error('expected'))).catch(()=>{});await withSyncLock(async()=>order.push('d'));eq(order[3],'d');
    S.settings.sync.token='test-only';await syncPushSilent();const res=await pushPayload(syncCfg(),true);eq(res.unchanged,true);
    eq(await mergeRemote(syncPayload()),0);
  });
}});
list.push({group:'net',name:'background-flush-and-online',async run({page,poll}) {
  const p=await page({sync:true});await poll(()=>p.mock.data(),{label:'startup sync'});
  await p.check(async()=>{getDay(today(),true).note='pagehide-flush';stamp(today(),'note');await putDay(today());window.dispatchEvent(new Event('pagehide'));});
  await poll(()=>p.mock.data()?.days.some(d=>d.note==='pagehide-flush'),{label:'background flush persisted'});
  const data=p.mock.data();data.days.push({date:'2026-01-03',note:'online-remote',meals:[],t:{note:30}});
  const file=[...p.mock.files.values()][0];file.content=Buffer.from(JSON.stringify(data)).toString('base64');file.sha=crypto.randomUUID();
  await p.cdp.ev(`window.dispatchEvent(new Event('online'));true`);
  await poll(()=>p.cdp.ev(`S.days['2026-01-03']?.note==='online-remote'`),{label:'online event pulls remote data'});
}});
list.push({group:'net',name:'live-isolated-roundtrip',live:true,async run({page,poll,assert,ghUrl}) {
  const p=await page({sync:true,realSync:true});
  await p.check(async()=>{getDay(today(),true).note='live-isolated-fixture';stamp(today(),'note');await putDay(today());});
  await poll(async()=>{const r=await fetch(ghUrl,{headers:{Authorization:`Bearer ${process.env.SYNC_TOKEN}`}});if(r.status===404)return false;assert.ok(r.ok,'Live fixture read failed');const j=await r.json();return JSON.parse(Buffer.from(j.content,'base64').toString()).days.some(d=>d.note==='live-isolated-fixture');},{timeout:30000,label:'isolated real GitHub persistence'});
  const b=await page({sync:true,realSync:true});await poll(()=>b.cdp.ev(`S.days[today()]?.note==='live-isolated-fixture'`),{timeout:30000,label:'real second device restore'});
}});
list.push({group:'ai',name:'live-meal-schema-and-persistence',live:true,async run({page}) {
  const p=await page({realAi:true});await p.check(async()=>{
    const r=await analyzeMealText('午餐吃了150克清蒸西兰花和100克米饭');ok(r.items.length>0);
    for(const it of r.items){ok(it.name.length>0);ok(it.grams>0);for(const key of ['kcal','p','c','f','na','fib'])ok(Number.isFinite(it[key]));}
    openMeal('lunch',today());pushRecognized(r.items);await saveMeal();ok((await IDB.get('days',today())).meals[0].items.length>0);
  });
}});
list.push({group:'ai',name:'live-portion-normalization',live:true,async run({page}) {
  const p=await page({realAi:true});await p.check(async()=>{
    const r=await analyzeMealText('250毫升纯牛奶');ok(r.items.length>0);
    for(const it of r.items){ok(it.grams>=1);ok(['g','ml'].includes(it.u));it.ref=refFromItem(it);applyGrams(it,100);const kcal=it.kcal;applyGrams(it,200);near(it.kcal,kcal*2,2);}
  });
}});
export const suites=[...formControlsSuites,...exerciseR08Suites,...exerciseManualSuites,...uiParitySuites,...list,...liteSuites,...recordSuites,...gestureSuites,...serviceWorkerSuites,...uiReleaseSuites];
