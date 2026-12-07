const core=(name,fn)=>({group:'core',name:'lite-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const liteSuites=[
{group:'core',name:'published-legacy-storage-compatibility',async run({page}){
  const p=await page({production:true});await p.check(async()=>{
    eq(APP_VER,'v1.0.0');eq(APP_STORAGE.db,'fitdiary');eq(LS.settings,'fd_settings_v1');
    eq(S.days['2026-10-01'].morning.kg,54);eq(S.days['2026-10-01'].meals[0].photo,'legacy-photo');
    eq(S.bcs[0].id,'legacy-bc');eq(S.presets[0].name,'Legacy test plate');eq(S.customFoods[0].name,'Legacy test food');
    eq(await IDB.get('photos','legacy-photo'),'data:image/png;base64,test-fixture');
    eq(S.settings.ai.key,'test-only');eq(localStorage.getItem('fd_lite_settings_v1'),null);
    ok(!(await indexedDB.databases()).some(d=>d.name==='fitdiary-lite'));
    eq(SYNC_DEFAULTS,{owner:'KaraChenDS',repo:'dietlog-data',path:'dietlog.json'});
    S.settings.sync={owner:'KaraChenDS',repo:'dietlog-data',path:'dietlog.json',token:'',auto:false};
    eq(syncUrl(),'https://api.github.com/repos/KaraChenDS/dietlog-data/contents/dietlog.json');
    await loadAll();eq(S.days['2026-10-01'].morning.kg,54);eq(S.presets.length,1);
    for(const url of ['http://127.0.0.1:8877/','https://example.com/dietlog/','https://karachends.github.io/dietlog-copy/','https://karachends.github.io/other/']){
      const cfg=appStorageFor(url);eq(cfg.published,false);eq(cfg.db,'fitdiary-lite');
    }
  });
}},
core('monitor-readonly-today-manages-records',async()=>{
  const date=today(),d=getDay(date,true);d.morning={kg:54};d.evening={kg:55};d.waist=68;d.period={status:'active'};
  liteSetSessions(d,[{id:'fixture',label:'练背',met:4.5,min:30}]);
  d.meals=[{type:'lunch',items:[itemFromFood(FOOD_IX['西兰花'],100)]}];
  S.bcs=[{id:'bc-fixture',date,weight:54,fat:25,muscle:38}];
  S.liteCalDate=date;S.liteMonth=date.slice(0,7);
  const before=JSON.stringify([S.days,S.bcs]);
  for(const view of ['exercise','body','kcal']){
    S.liteCalView=view;renderData();
    const buttons=[...$('#calendarBody').querySelectorAll('button')];
    ok(buttons.every(b=>b.hasAttribute('data-lite-current')||b.hasAttribute('data-lite-month')||b.hasAttribute('data-lite-view')||b.hasAttribute('data-lite-date')||b.hasAttribute('data-lite-date-picker')),'monitor contains a write control');
    ok(!$('#calendarBody').querySelector('input,select,textarea,a'));
    ok(!$('#calendarBody').querySelector('.lite-note'));
    ok(!$('#calendarBody').textContent.includes('数据录入与修改'));
  }
  eq(JSON.stringify([S.days,S.bcs]),before);
  renderToday();
  for(const kind of ['weight','waist','period','exercise'])ok($('#todayBody').querySelector('[data-record-kind="'+kind+'"]'),'missing Today record entry');
  ok(!$('#todayBody').textContent.includes('称重记录'));ok(!$('#todayBody').querySelector('[data-lite-bc]'));
  S.date=addDays(date,-1);renderToday();eq($('#todayBody').querySelector('[data-record-kind="weight"]').dataset.date,S.date);

}),
core('isolation' ,async()=>{
  eq(LS.settings,'fd_lite_settings_v1');eq(localStorage.getItem('fd_settings_v1'),null);
  ok((await indexedDB.databases()).some(d=>d.name==='fitdiary-lite'));
  ok(!(await indexedDB.databases()).some(d=>d.name==='fitdiary'));
  S.settings.sync.repo='dietlog-data';let denied=false;try{syncUrl();}catch{denied=true;}ok(denied);
}),
core('period-persistence-merge-delete',async()=>{
  const date=today(),d=getDay(date,true);d.period={status:'active',flow:'medium',note:'test'};stamp(date,'period');await putDay(date);
  eq((await IDB.get('days',date)).period,d.period);eq(syncPayload().days.find(x=>x.date===date).period,d.period);
  S.days={};await loadAll();eq(S.days[date].period.status,'active');
  const old=JSON.parse(JSON.stringify(S.days[date]));S.days[date].period=null;S.days[date].t.period=old.t.period+1000;await putDay(date);
  ok(S.days[date],'deletion tombstone day must survive');eq(mergeDay(S.days[date],old).period,null);
}),
core('waist-persistence-and-dates',async()=>{
  const date=addDays(today(),-1),d=getDay(date,true);d.waist=68.5;stamp(date,'waist');await putDay(date);S.days={};await loadAll();
  eq(S.days[date].waist,68.5);eq(liteLatestWaist(today()).date,date);eq(shrinkDay(d).waist,68.5);
  const remote={...d,waist:67,t:{waist:Date.now()+1000}};eq(mergeDay(d,remote).waist,67);
  const payload=exportPayload();eq(payload.days.find(x=>x.date===date).waist,68.5);
}),
core('multiple-sessions-and-legacy',async()=>{
  const date=today(),d=getDay(date,true);d.exercise={met:4.5,min:60,label:'legacy'};eq(liteSessions(d).length,1);
  const sessions=[{id:'a',met:4.5,min:60,label:'练背'},{id:'b',met:7,min:30,label:'跑步'}];liteSetSessions(d,sessions);stamp(date,'exercise');await putDay(date);
  eq(d.exercise.min,90);eq(liteSessions(d).length,2);near(exerciseBonus(date),Math.round((exNetKcal(4.5,60)+exNetKcal(7,30))*.5));
  eq(exerciseBonus(addDays(date,-1)),0);S.days={};await loadAll();eq(liteSessions(S.days[date]).map(x=>x.label),['练背','跑步']);
  liteSetSessions(S.days[date],[]);stamp(date,'exercise');await putDay(date);eq(liteSessions(S.days[date]).length,0);
}),
core('form-save-and-move',async()=>{
  const date=today();liteOpenForm('exercise',date);const form=$('#liteForm');form.elements.min.value='45';form.elements.label.value='臀腿';await liteSaveForm(form);
  const id=liteSessions(S.days[date])[0].id;eq(liteSessions(S.days[date])[0].label,'臀腿');
  liteOpenForm('exercise',date,id);form.elements.date.value=addDays(date,-1);form.elements.min.value='30';await liteSaveForm(form);
  eq(liteSessions(S.days[date]).length,0);eq(liteSessions(S.days[addDays(date,-1)])[0].min,30);
  liteOpenForm('period',date);form.elements.status.value='active';await liteSaveForm(form);eq(S.days[date].period.status,'active');
  liteOpenForm('waist',date);form.elements.waist.value='68.5';await liteSaveForm(form);eq(S.days[date].waist,68.5);
}),
core('form-invalid-values',async()=>{
  liteOpenForm('waist',today());const f=$('#liteForm');f.elements.waist.value='2';let rejected=false;try{await liteSaveForm(f);}catch{rejected=true;}ok(rejected);ok(S.days[today()]?.waist==null);
  liteOpenForm('exercise',today());f.elements.min.value='0';rejected=false;try{await liteSaveForm(f);}catch{rejected=true;}ok(rejected);eq(liteSessions(S.days[today()]).length,0);closeSheets();
}),
core('calendar-views-and-months',async()=>{
  eq(liteMonthDates('2024-02').length,29);eq(liteMonthDates('2025-02').length,28);eq(liteMonthDates('2026-12').length,31);
  S.liteMonth=today().slice(0,7);S.liteCalDate=today();
  const d=getDay(today(),true);d.morning={kg:53.25};d.waist=68;d.period={status:'active'};liteSetSessions(d,[{id:'a',met:4.5,min:45,label:'练背'}]);
  for(const view of ['exercise','body','kcal']){S.liteCalView=view;renderData();eq(document.querySelectorAll('.lite-day').length,liteMonthDates(S.liteMonth).length);eq($('#calendarBody').querySelectorAll('[aria-selected=true]').length,1);}
  S.liteCalView='exercise';renderData();ok($('#calendarBody').textContent.includes('练背'));S.liteCalView='body';renderData();ok($('#calendarBody').textContent.includes('53.25'));ok($('#calendarBody').querySelector('.period-day'));
  const before=JSON.stringify(S.days);renderData();renderToday();eq(JSON.stringify(S.days),before);
}),
core('unknown-macros-and-custom-fat',async()=>{
  S.customFoods=[{id:'fixture',name:'测试包装食品',cat:'cond',kcal:200,p:0,c:10,f:5,na:0,fib:0,unknownMacros:['p']}];rebuildFoodIx();
  eq(FOOD_IX['测试包装食品'].f,5);ok(Number.isFinite(FOOD_IX['测试包装食品'].f));
  const it=itemFromFood(FOOD_IX['测试包装食品'],100),d=getDay(today(),true);d.meals=[{type:'lunch',items:[it]}];await putDay(today());
  ok(liteMissing(d,'p'));ok(!liteMissing(d,'c'));renderToday();ok($('#todayBody').textContent.includes('记录不完整'));ok(!$('#todayBody').textContent.includes('填入'));
}),
core('import-keeps-destination',async()=>{
  const cfg={...S.settings.sync};const date=today();
  await importFile({text:async()=>JSON.stringify({days:[{date,waist:68,period:{status:'active'},meals:[]}],settings:{sync:{owner:'old',repo:'dietlog-data',path:'dietlog.json',token:'old-secret'}}})});
  eq(S.settings.sync,cfg);eq(S.days[date].waist,68);eq(S.days[date].period.status,'active');
}),
core('remaining-only-and-no-fake-data',async()=>{
  renderToday();const text=$('#todayBody').textContent;ok(text.includes('生理周期'));ok(text.includes('腰围'));ok(!text.includes('本周报告'));ok(!text.includes('预计'));ok(!text.includes('推荐餐单'));ok(text.includes('未记录'));
  const d=getDay(today(),true);d.meals=[{type:'lunch',items:[{name:'fixture',kcal:9999,p:999,c:999,f:999,na:0,fib:0}]}];renderToday();ok($('#todayBody').textContent.includes('已超出目标'));eq(document.querySelectorAll('.lite-macro').length,3);
}),
core('legacy-history-import-merges-and-repeats-safely',async()=>{
 const date=today(),d=getDay(date,true),cfg=JSON.parse(JSON.stringify(S.settings));
 d.morning={kg:55};d.period={status:'inactive'};d.meals=[{type:'breakfast',items:[itemFromFood(FOOD_IX['水煮蛋'],50)]}];d.t={morning:30,period:30,meals:{breakfast:30,dinner:30}};await putDay(date);
 S.presets=[{id:'local',name:'本机组合',items:[{name:'水煮蛋',grams:50}]}];
 const payload={days:[{date,morning:{kg:54},evening:{kg:56},meals:[{type:'lunch',items:[itemFromFood(FOOD_IX['白米饭'],150)]},{type:'dinner',items:[itemFromFood(FOOD_IX['白米饭'],150)]}],t:{morning:10,evening:10,meals:{lunch:10,dinner:10}}}],bcs:[{id:'legacy',date,fat:25,ts:10}],presets:[{id:'remote',name:'旧组合',items:[{name:'水煮蛋',grams:50}]}],settings:{ai:{base:'https://unwanted.invalid',key:'old-key'},sync:{repo:'dietlog-data',token:'old-token'},profile:{startWeight:99}},migration:{preserveSettings:true}};
 const result=await importFile({text:async()=>JSON.stringify(payload)});ok(result.ok);eq(S.days[date].morning.kg,55);eq(S.days[date].evening.kg,56);eq(S.days[date].period.status,'inactive');eq(S.days[date].meals.map(x=>x.type),['breakfast','lunch']);eq(S.presets.length,2);eq(S.settings.ai,cfg.ai);eq(S.settings.sync,cfg.sync);eq(S.settings.profile,cfg.profile);
 const before=JSON.stringify([S.days,S.bcs,S.presets]);const again=await importFile({text:async()=>JSON.stringify(payload)});eq(again.changes,0);eq(JSON.stringify([S.days,S.bcs,S.presets]),before);eq((await IDB.get('days',date)).evening.kg,56);
 const invalid=await importFile({text:async()=>JSON.stringify({days:[{date:'invalid'}]})});ok(!invalid.ok);eq(JSON.stringify([S.days,S.bcs,S.presets]),before);
})

];
