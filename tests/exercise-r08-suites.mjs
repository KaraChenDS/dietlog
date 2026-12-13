const core=(name,fn)=>({group:'core',name:'exercise-r08-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const exerciseR08Suites=[
 core('one-footer-entry-and-header-return',async()=>{
  const date=today(),d=getDay(date,true);liteSetSessions(d,[{id:'saved',label:'saved',min:30,kcal:160}]);recOpen('exercise',date);REC.pending=[{id:'pending',label:'pending',min:45,kcal:250}];recRender();
  ok(!$('.ui-exercise-record-link'));eq($('#recSelectedCount strong').textContent,'当日运动 2项');eq($('#recSelectedCount small').textContent,'1项已记录 · 1项待添加');
  $('#recSelectedCount').click();eq(REC.exerciseScreen,'records');eq($('#recordPage h2').textContent,'当日运动清单');ok($('.rd-recorded').textContent.includes('saved'));ok($('.rd-pending').textContent.includes('pending'));eq($$('[data-ui-exercise-screen="picker"]').length,0);eq($$('[data-rec-back]').length,1);
  $('[data-rec-back]').click();eq(REC.exerciseScreen,'picker');eq(REC.pending.length,1);await recCommitExercises();eq(liteSessions(S.days[date]).length,2);eq(liteExerciseKcal(date),410);
 }),
 core('unknown-is-not-zero-and-edits-preserve-source',async()=>{
  const date=today(),d=getDay(date,true),unknown={id:'walk',label:'walking',min:7,durationSeconds:405,distanceMeters:237,kcal:null,kcalSource:'not-provided'};liteSetSessions(d,[unknown]);recOpen('exercise',date);REC.exerciseScreen='records';recRender();ok($('.rd-recorded').textContent.includes('热量未提供'));eq(liteSessionEnergyLabel(unknown),'热量未提供');eq(liteSessionEnergyLabel({min:30,kcal:0}),'0千卡');eq(d.exercise.kcal,null);eq(d.exercise.unknownKcalCount,1);
  recExerciseOpen(null,'walk');const f=$('#recExerciseForm');eq(f.elements.kcal.value,'');f.elements.kcal.value='20';await recSaveExercise(f);eq(liteSessions(d)[0].durationSeconds,405);eq(liteSessions(d)[0].distanceMeters,237);eq(liteSessions(d)[0].kcal,20);
  recExerciseOpen(null,'walk');$('#recExerciseForm').elements.min.value='10';await recSaveExercise($('#recExerciseForm'));eq(liteSessions(d)[0].durationSeconds,600);
  liteSetSessions(d,[unknown,{id:'zero',label:'zero',min:30,kcal:0}]);eq(liteExerciseKcal(date),0);eq(exerciseBonus(date),0);ok(liteExerciseEnergyLabel(date).includes('部分未提供'));liteCalendarDetail(date,'exercise');ok($('#calendarDetailBody').textContent.includes('热量未提供'));closeSheets();S.date=date;renderToday();ok($('.ui-energy-metrics').textContent.includes('部分未提供'));
  const payload=JSON.parse(JSON.stringify(shrinkDay(d)));eq(payload.exercise.sessions[0].kcal,null);eq(payload.exercise.sessions[0].durationSeconds,405);eq(payload.exercise.sessions[0].distanceMeters,237);
 }),
 core('only-today-has-month-badge',async()=>{
  switchView('data');S.liteMonth=today().slice(0,7);S.liteCalView='exercise';S.liteCalDate=addDays(today(),-1);renderData();eq($$('.lite-day.selected').length,0);eq($$('.lite-day.today').length,1);const historical=$$('[data-lite-date]').find(b=>b.dataset.liteDate<today());ok(historical);historical.click();closeSheets();renderData();eq($$('.lite-day.selected').length,0);eq($$('.lite-day.today').length,1);eq($$('.lite-day[aria-pressed]').length,0);
 }),
 {group:'core',name:'exercise-r08-input-and-responsive-clearance',async run({page}){
  const p=await page();for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[844,390]]){
   await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:true});await p.check(async()=>{
    closeSheets();recOpen('exercise',today());recExerciseOpen('custom');const f=$('#recExerciseForm');for(const input of f.querySelectorAll('input')){eq(getComputedStyle(input).fontSize,'16px');ok(input.getBoundingClientRect().width<=innerWidth);}
    const body=$('#recordSheetBody');body.scrollTop=body.scrollHeight;ok(body.clientHeight>0);ok(body.scrollHeight>=body.clientHeight);eq(document.querySelector('meta[name="viewport"]').content.includes('user-scalable=no'),false);closeSheets();
   });
  }
 }},
];
