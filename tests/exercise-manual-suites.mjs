const core=(name,fn)=>({group:'core',name:'exercise-manual-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const exerciseManualSuites=[
 core('required-inputs-and-zero',async()=>{
  recOpen('exercise',today());recExerciseOpen('custom');const f=$('#recExerciseForm');ok(!f.elements.activity);eq(f.elements.kcal.value,'');const before=JSON.stringify(S.days);
  for(const [name,min,kcal]of [['','30','200'],['网球','0','200'],['网球','30',''],['网球','30','-1'],['网球','30','10001']]){f.elements.label.value=name;f.elements.min.value=min;f.elements.kcal.value=kcal;let rejected=false;try{await recSaveExercise(f);}catch{rejected=true;}ok(rejected);eq(REC.pending.length,0);eq(JSON.stringify(S.days),before);}
  f.elements.label.value='网球';f.elements.min.value='30';f.elements.kcal.value='0';await recSaveExercise(f);eq(REC.pending[0].kcal,0);eq(liteSessionKcal(REC.pending[0]),0);await recCommitExercises();eq(liteExerciseKcal(today()),0);
 }),
 core('persist-and-json-sync-roundtrip',async()=>{
  const date=today();recOpen('exercise',date);recExerciseOpen(0);let f=$('#recExerciseForm');f.elements.min.value='30';f.elements.kcal.value='300.55';await recSaveExercise(f);await recCommitExercises();
  const x=liteSessions(S.days[date])[0];eq(x.kcal,300.55);eq(x.energyBasis,'active');recExerciseOpen(null,x.id);eq($('#recExerciseForm').elements.kcal.value,'300.55');closeSheets();eq(x.kcalSource,'manual');eq((await IDB.get('days',date)).exercise.sessions[0].kcal,300.55);
  eq(exportPayload().days.find(d=>d.date===date).exercise.sessions[0].kcal,300.55);eq(syncPayload().days.find(d=>d.date===date).exercise.sessions[0].kcal,300.55);
  const payload=JSON.parse(JSON.stringify(shrinkDay(S.days[date])));eq(payload.exercise.sessions[0].kcal,300.55);
  const remote=JSON.parse(JSON.stringify(S.days[date]));remote.exercise.sessions[0].kcal=425;remote.t.exercise=(S.days[date].t.exercise||0)+1000;eq(liteSessions(mergeDay(S.days[date],remote))[0].kcal,425);
  S.days={};await loadAll();eq(liteSessions(S.days[date])[0].kcal,300.55);
 }),
 core('mixed-history-and-duration-edits',async()=>{
  const date=today(),d=getDay(date,true);const old={id:'legacy',label:'legacy',met:4.5,min:60},manual={id:'manual',label:'manual',met:12,min:30,kcal:300};liteSetSessions(d,[old,manual]);
  const expected=exNetKcal(4.5,60)+300;near(liteExerciseKcal(date),Math.round(expected));const original=JSON.stringify(d);
  recOpen('exercise',date);recExerciseOpen(null,'legacy');ok(Number($('#recExerciseForm').elements.kcal.value)>0);closeSheets();eq(JSON.stringify(d),original);
  recExerciseOpen(null,'manual');let f=$('#recExerciseForm');eq(f.elements.kcal.value,'300');f.elements.min.value='60';await recSaveExercise(f);eq(liteSessions(d).find(x=>x.id==='manual').kcal,300);eq(liteSessions(d)[0],old);
  S.settings.profile.startWeight=100;eq(liteSessionKcal(liteSessions(d).find(x=>x.id==='manual')),300);
 }),
 core('all-energy-surfaces-and-target-recalculation',async()=>{
  const date=today(),d=getDay(date,true);S.settings.exerciseMode='custom';S.settings.exercisePct=50;
  d.meals=[{type:'lunch',items:[itemFromFood(FOOD_IX['鸡蛋(全)'],150)]}];renderToday();const base=computeTargets(date).kcal;
  liteSetSessions(d,[{id:'manual',label:'manual',min:30,kcal:300,met:18}]);stamp(date,'exercise');await putDay(date);renderAll();
  eq(liteExerciseKcal(date),300);eq(exerciseBonus(date),150);eq(computeTargets(date).kcal,base+150);ok($('.ui-energy-metrics').textContent.includes('300'));eq($('.energy-progress-label').textContent,'已达成 '+Math.round(dayMacros(d).kcal/(base+150)*100)+'%');
  S.liteMonth=date.slice(0,7);S.liteCalView='exercise';renderData();ok($('[data-lite-date="'+date+'"]').textContent.includes('300'));eq(recStats([date])[0].kcal,300);liteCalendarDetail(date,'exercise');ok($('#calendarDetailBody').textContent.includes('300'));closeSheets();
  recOpen('exercise',date);recExerciseOpen(null,'manual');let f=$('#recExerciseForm');f.elements.kcal.value='450';await recSaveExercise(f);eq(exerciseBonus(date),225);eq(computeTargets(date).kcal,base+225);
  liteSetSessions(d,[]);stamp(date,'exercise');await putDay(date);renderAll();eq(exerciseBonus(date),0);eq(computeTargets(date).kcal,base);
 }),
 core('legacy-entry-and-pending-back-are-safe',async()=>{
  liteOpenForm('exercise',today());ok(REC.open);ok($('#sheetRecord').classList.contains('on'));ok(!!$('#recExerciseForm select'));closeSheets();recExerciseOpen('custom');const f=$('#recExerciseForm');S.settings.customSports=['unlisted movement'];recExerciseOpen(recTrainingList().findIndex(x=>x.label==='unlisted movement'));const customForm=$('#recExerciseForm');customForm.elements.label.value='unlisted movement';customForm.elements.min.value='45';customForm.elements.kcal.value='280';await recSaveExercise(customForm);recClose();recOpen('exercise',today());eq(REC.pending[0].label,'unlisted movement');eq(REC.pending[0].kcal,280);recExerciseOpen(null,null,0);eq($('#recExerciseForm').elements.kcal.value,'280');
 }),
];
