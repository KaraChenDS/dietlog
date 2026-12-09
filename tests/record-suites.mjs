const core=(name,fn)=>({group:'core',name:'records-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const recordSuites=[
{group:'core',name:'records-ios-safe-area-headers',async run({page}){
 const p=await page();await p.cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await p.check(async()=>{
  eq(document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]').content,'default');
  for(const inset of [0,47,59]){
   document.documentElement.style.setProperty('--safe-area-top',inset+'px');
   for(const view of ['today','data','meals']){
    switchView(view,{scrollBehavior:'instant'});const header=$('.topbar'),style=getComputedStyle(header);
    eq(parseFloat(style.paddingTop),inset+16);eq(parseFloat(style.minHeight),inset+76);eq(style.backdropFilter,'none');
    ok($('.lite-eyebrow').getBoundingClientRect().top>=inset+16,'brand must clear status bar and retain approved spacing');
    window.scrollTo(0,500);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
    ok($('.lite-eyebrow').getBoundingClientRect().top>=inset+16,'sticky brand must remain below status bar while scrolling');
    window.scrollTo(0,0);
   }
  }
  document.documentElement.style.setProperty('--safe-area-top','59px');switchView('today',{scrollBehavior:'instant'});
  recOpen('weight',today());eq(parseFloat(getComputedStyle($('#recordPage .rd-header')).paddingTop),59);eq(parseFloat(getComputedStyle($('#recordPage .rd-header')).minHeight),113);recClose();
  openMeal('dinner',today());$('#btnAddManual').click();eq(parseFloat(getComputedStyle($('#sheetFood .sheet-h')).paddingTop),59);eq(parseFloat(getComputedStyle($('#sheetFood .sheet-h')).minHeight),113);
  ok(document.documentElement.scrollWidth<=innerWidth+1);closeSheets();
 });
}},
core('four-entry-pages-and-legacy-values',async()=>{
 renderToday();eq($('#todayBody').querySelectorAll('[data-record-kind]').length,4);ok(!$('#todayBody').textContent.includes('称重记录'));ok(!$('#todayBody').textContent.includes('记录体成分'));
 const date=today();S.bcs=[{id:'legacy',date,weight:54,fat:25,muscle:38,waist:68,hip:90}];
 for(const kind of ['weight','waist','period','exercise']){recOpen(kind,date);ok(!$('#recordPage').hidden);ok($('.shell').inert);ok($('.nav').inert);recClose();ok(!$('.shell').inert);ok($('#recordPage').hidden);}
 eq(recValue('weight','fat',date),25);eq(recValue('waist','hip',date),90);
 recOpen('waist',date);eq($('#recordPage').querySelectorAll('[data-rec-metric]').length,6);eq($('#recordPage').querySelectorAll('.rd-tabs').length,0);recClose();
}),
core('weight-fat-muscle-roundtrip',async()=>{
 const date=today();recOpen('weight',date);recMetricOpen('weight');await recSaveMetric('53.2');eq((await IDB.get('days',date)).morning.kg,53.2);
 recMetricOpen('fat');await recSaveMetric('24.5');recMetricOpen('muscle');await recSaveMetric('38.2');
 eq(S.bcs.length,1);eq(S.bcs[0].fat,24.5);eq(S.bcs[0].muscle,38.2);eq(S.bcs[0].weight,53.2);
 REC.slot='evening';recMetricOpen('weight');await recSaveMetric('54');eq((await IDB.get('days',date)).evening.kg,54);eq(S.bcs[0].weight,53.2);
 REC.slot='morning';recMetricOpen('fat');await recSaveMetric(null);eq(recValue('weight','fat',date),null);eq(S.bcs[0].muscle,38.2);
 S.days={};S.bcs=[];await loadAll();eq(S.days[date].morning.kg,53.2);eq(S.bcs[0].muscle,38.2);recClose();
}),
core('six-circumferences-persist-and-merge',async()=>{
 const date=today();recOpen('waist',date);
 for(const [key,value]of [['waist',68.5],['thigh',50],['calf',35],['hip',90],['chest',85],['arm',25]]){recMetricOpen(key);await recSaveMetric(String(value));eq(recValue('waist',key,date),value);}
 eq(S.days[date].waist,68.5);eq((await IDB.get('days',date)).circumferences.calf,35);eq(shrinkDay(S.days[date]).circumferences.arm,25);
 const old=JSON.parse(JSON.stringify(S.days[date]));recMetricOpen('waist');await recSaveMetric(null);eq(S.days[date].waist,null);
 const merged=mergeDay(old,{...S.days[date],t:{...S.days[date].t,circumferences:old.t.circumferences+1000,waist:old.t.waist+1000}});eq(merged.circumferences.waist,null);eq(merged.circumferences.calf,35);
 S.days={};await loadAll();eq(recValue('waist','arm',date),25);eq(recValue('waist','waist',date),null);recClose();
}),
core('exercise-pending-commit-edit',async()=>{
 const date=today();recOpen('exercise',date);recExerciseOpen(3);let form=$('#recExerciseForm');form.elements.min.value='25';form.elements.label.value='户外跑';await recSaveExercise(form);
 eq(liteSessions(S.days[date]).length,0);eq(REC.pending.length,1);ok(!$('#recordPage [data-rec-save-exercises]').disabled);
 recExerciseOpen(0);form=$('#recExerciseForm');form.elements.min.value='40';await recSaveExercise(form);await recCommitExercises();eq(liteSessions(S.days[date]).length,2);eq(REC.pending.length,0);
 const x=liteSessions(S.days[date])[0];recExerciseOpen(null,x.id);form=$('#recExerciseForm');form.elements.min.value='30';await recSaveExercise(form);eq(liteSessions(S.days[date])[0].min,30);
 eq((await IDB.get('days',date)).exercise.sessions.length,2);REC.cat='run';recRender();eq($('#recExerciseList').querySelectorAll('[data-rec-pick-exercise]').length,1);recClose();
}),
core('period-settings-dont-invent-records',async()=>{
 const date=today();recOpen('period',date);recCycleOpen();$('#recCycleForm').elements.cycleDays.value='29';$('#recCycleForm').elements.periodDays.value='6';$('#recCycleForm').requestSubmit();
 eq(S.settings.periodCycle,{cycleDays:29,periodDays:6});eq(syncPayload().settings.periodCycle,{cycleDays:29,periodDays:6});ok(!S.days[date]?.period);
 eq(JSON.parse(localStorage.getItem(LS.settings)).periodCycle,{cycleDays:29,periodDays:6});
 const f=$('#recPeriodForm');f.elements.status.value='active';f.elements.flow.value='medium';f.requestSubmit();
 const saved=await IDB.get('days',date);eq(saved.period.status,'active');eq(saved.period.flow,'medium');ok(!S.days[addDays(date,29)]);recClose();
}),
core('statistics-aggregation-and-readonly',async()=>{
 const date=today(),d=getDay(date,true);liteSetSessions(d,[{id:'a',label:'跑步',met:7,min:20},{id:'b',label:'跑步',met:7,min:35},{id:'c',label:'力量',met:4.5,min:60}]);
 const rows=recStats([date]);eq(rows.map(x=>[x.label,x.min,x.count]),[['力量',60,1],['跑步',55,2]]);
 const before=JSON.stringify(S.days);S.liteCalView='exercise';S.liteCalDate=date;renderData();eq($('#calendarBody').querySelectorAll('.rd-bars').length,1);
 ok($('#calendarBody').textContent.includes('本月时长前5名'));ok(!$('#calendarBody').querySelector('input,select,textarea,[data-record-kind],[data-rec-record],[data-rec-delete-session]'));eq(JSON.stringify(S.days),before);
}),
core('incline-rename-keeps-history-and-rates',async()=>{
 const date=today(),day=getDay(date,true);liteSetSessions(day,[{id:'old-incline',label:'室内爬坡',met:5.3,min:30},{id:'new-incline',label:'爬坡',met:5.3,min:20}]);
 const before=JSON.stringify([S.days,S.bcs]);recOpen('exercise',date);REC.cat='incline';recRender();eq($('#recExerciseList').querySelectorAll('.rd-exercise-item').length,1);eq($('#recExerciseList b').textContent,'爬坡');eq($('[data-rec-cat="incline"]').textContent,'爬坡');
 REC.query='室内爬坡';recRenderExerciseList();eq($('#recExerciseList').querySelectorAll('.rd-exercise-item').length,1);
 recExerciseOpen(null,'old-incline');eq($('#recExerciseForm').elements.label.value,'爬坡');eq($('#recExerciseForm').elements.activity.value,'incline');closeSheets();recClose();
 eq(REC_TRAINING.find(x=>x.id==='incline').met,5.3);const rows=recStats([date]);eq(rows.length,1);eq(rows[0].label,'爬坡');eq(rows[0].min,50);eq(rows[0].count,2);
 eq(liteCalendarTraining('室内爬坡').includes('>爬坡<'),true);eq(JSON.stringify([S.days,S.bcs]),before);eq(liteSessions(day)[0].label,'室内爬坡');
 recOpen('exercise',date);recExerciseOpen('custom');eq($('#recExerciseForm').elements.label.value,'');closeSheets();recClose();
}),
core('eleven-sports-rates-and-legacy-edit',async()=>{
 const date=today();S.settings.profile.startWeight=55;S.days={};S.bcs=[];
 eq(REC_TRAINING.map(x=>x.label),['网球','羽毛球','练肩','练胸','手臂','练背','臀腿','功能性训练','户外跑步','爬坡','游泳']);
 recOpen('exercise',date);eq($('#recExerciseList').querySelectorAll('[data-rec-pick-exercise]').length,11);
 eq([...$('#recExerciseList').querySelectorAll('.rd-exercise-item small:first-of-type')].map(x=>parseInt(x.textContent)),[335,260,144,144,144,144,144,231,375,248,277]);
 for(let i=0;i<REC_TRAINING.length;i++){
  recExerciseOpen(i);const f=$('#recExerciseForm');eq(f.elements.activity.value,REC_TRAINING[i].id);f.elements.min.value=60;await recSaveExercise(f);
 }
 await recCommitExercises();eq(liteSessions(S.days[date]).map(x=>[x.label,x.met]),REC_TRAINING.map(x=>[x.label,x.met]));
 const old=getDay(addDays(date,-1),true);liteSetSessions(old,[{id:'old-run',label:'旧版慢跑',met:7,min:25}]);
 REC.date=old.date;recExerciseOpen(null,'old-run');let f=$('#recExerciseForm');eq(f.elements.activity.value,'legacy');f.elements.min.value=30;await recSaveExercise(f);eq(liteSessions(old)[0].met,7);eq(liteSessions(old)[0].label,'旧版慢跑');
 recExerciseOpen(null,'old-run');f=$('#recExerciseForm');f.elements.activity.value='swim';await recSaveExercise(f);eq(liteSessions(old)[0].met,5.8);
 for(const [id,label]of [['legacy-arms','肩臂训练'],['legacy-chest','胸肩训练']]){
  const current=liteSessions(old);liteSetSessions(old,[...current,{id,label,met:3.5,min:30}]);recExerciseOpen(null,id);const form=$('#recExerciseForm');eq(form.elements.activity.value,'legacy');eq(form.elements.label.value,label);form.elements.min.value='35';await recSaveExercise(form);eq(liteSessions(old).find(x=>x.id===id).label,label);
 }
 S.settings.profile.startWeight=110;REC.date=date;recRender();ok($('#recExerciseList').textContent.includes('670 千卡 / 60分钟'));recClose();
}),
core('period-background-all-views-actual-days-only',async()=>{
 const date=today(),previous=addDays(date,-1),next=addDays(date,1);S.liteMonth=date.slice(0,7);S.liteCalDate=date;
 getDay(date,true).period={status:'active'};getDay(previous,true).period={status:'inactive'};S.settings.periodCycle={cycleDays:28,periodDays:5};
 const before=JSON.stringify(S.days);
 for(const view of ['exercise','body','kcal']){
  S.liteCalView=view;renderData();const el=$('[data-lite-date="'+date+'"]');ok(el.classList.contains('period-day'));ok(el.classList.contains('selected'));ok(el.getAttribute('aria-label').includes('经期已记录'));ok(!el.getAttribute('aria-label').includes('未记录'));
  ok(!$('[data-lite-date="'+previous+'"]').classList.contains('period-day'));
  if(next.startsWith(S.liteMonth))ok(!$('[data-lite-date="'+next+'"]').classList.contains('period-day'));
  const background=getComputedStyle(el).backgroundColor;ok(background!=='rgba(0, 0, 0, 0)'&&background!=='rgb(255, 255, 255)');
  ok(!$('#calendarBody').querySelector('.lite-note'));ok(!$('#calendarBody').textContent.includes('生理周期'));
 }
 eq(JSON.stringify(S.days),before);
}),
core('month-body-trends-and-no-calorie-details',async()=>{
 const month='2026-11';S.liteMonth=month;S.liteCalDate=month+'-01';S.liteCalView='body';
 S.days={};S.bcs=[];const a=getDay(month+'-02',true),b=getDay(month+'-25',true);a.morning={kg:56};a.evening={kg:57};a.morning.bf=26;b.evening={kg:55};b.circumferences={waist:67};getDay('2026-10-31',true).morning={kg:99};
 S.bcs=[{id:'a',date:month+'-02',fat:25,muscle:37,waist:68},{id:'b',date:month+'-25',fat:24,muscle:38},{id:'old',date:'2026-10-31',fat:60,muscle:99}];
 eq(liteMonthBodySeries(month,'weight').map(p=>p.v),[56,55]);eq(liteMonthBodySeries(month,'fat').map(p=>p.v),[25,24]);eq(liteMonthBodySeries(month,'waist').map(p=>p.v),[68,67]);
 const before=JSON.stringify([S.days,S.bcs]);renderData();eq($('#calendarBody').querySelectorAll('[data-body-trend]').length,4);eq($('#calendarBody').querySelectorAll('.lite-month-chart').length,4);ok(!$('#calendarBody').textContent.includes('晨重'));ok(!$('#calendarBody').textContent.includes('回到今天'));
 const dots=[...$('[data-body-trend="weight"]').querySelectorAll('circle')];eq(dots.length,2);ok(Number(dots[1].getAttribute('cx'))-Number(dots[0].getAttribute('cx'))>200);ok(!$('#calendarBody').querySelector('input,select,textarea'));
 S.liteCalDate=month+'-25';renderData();eq(liteMonthBodySeries(month,'weight').length,2);eq(JSON.stringify([S.days,S.bcs]),before);
 S.liteCalView='kcal';renderData();ok(!$('#calendarBody').querySelector('section.card'));ok(!$('#calendarBody').textContent.includes('摄入达成率'));ok(!$('#calendarBody').querySelector('.rd-percent-bars'));
 S.liteMonth='2026-10';S.liteCalView='body';renderData();eq($('[data-body-trend="weight"]').querySelectorAll('circle').length,1);ok(!$('[data-body-trend="weight"]').querySelector('path'));ok($('[data-body-trend="waist"]').textContent.includes('暂无记录'));
 S.days={};S.bcs=[{id:'bc-only',date:'2026-10-15',weight:54,fat:25}];renderData();eq(liteMonthBodySeries('2026-10','weight')[0].v,54);ok($('[data-lite-date="2026-10-15"]').textContent.includes('54.0'));ok($('.lite-month-stats').textContent.includes('54.0'));
}),
core('meal-unified-entry-local-draft-save-and-cancel',async()=>{
 renderToday();ok(!$('#todayBody').querySelector('[data-openquick]'));ok(!$('#todayBody').querySelector('.lite-health-card p'));ok(!$('#todayBody').textContent.includes('记录今天的训练'));
 const date=addDays(today(),-2);openMeal('dinner',date);eq($('#sheetMeal [aria-selected=true]').dataset.mealInput,'photo');ok($('#mealTextInput').hidden);ok(!$('#mealPresets').querySelector('[data-savepreset]'));
 liteMealInputMode('text');ok(!$('#mealTextInput').hidden);ok($('#mealPhotoInput').hidden);
 $('#mealText').value='米饭200 鸡胸150';await liteMealParse(false);eq(S.mealDraft.items.length,2);eq((S.days[date]?.meals||[]).length,0);ok(!(await IDB.get('days',date))?.meals?.length);ok($('#mealPresets').textContent.includes('存为常吃'));ok(!$('#mealPresets').textContent.includes('把当前这餐'));eq($('#mealItemCount').textContent,'2项');
 closeSheets();openMeal('dinner',date);eq(S.mealDraft.items.length,0);$('#mealText').value='米饭100';await liteMealParse(false);await saveMeal();eq((await IDB.get('days',date)).meals[0].type,'dinner');eq((await IDB.get('days',date)).meals[0].items.length,1);ok(!(await IDB.get('days',today()))?.meals?.length);
}),
core('meal-ai-draft-and-abandoned-response',async()=>{
 const date=today();openMeal('lunch',date);liteMealInputMode('text');$('#mealText').value='测试餐';await liteMealParse(true);ok(S.mealDraft.items.length>0);eq((S.days[date]?.meals||[]).length,0);
 const count=S.mealDraft.items.length;liteMealInputMode('photo');eq(S.mealDraft.items.length,count);liteMealInputMode('text');eq(S.mealDraft.items.length,count);
 await saveMeal();ok((await IDB.get('days',date)).meals[0].items.length>0);
 const original=analyzeMealText;let done;try{
  analyzeMealText=()=>new Promise(resolve=>done=resolve);openMeal('dinner',date);$('#mealText').value='测试延迟';const request=liteMealParse(true);closeSheets();openMeal('breakfast',date);done({items:[itemFromFood(FOOD_IX['西兰花'],100)]});await request;eq(S.mealDraft.items.length,0);eq(S.pendingMeal.type,'breakfast');
 }finally{analyzeMealText=original;closeSheets();}
}),
core('prepared-food-categories-photos-and-portions',async()=>{
 const date=today();openMeal('dinner',date);S.settings.like=['西兰花','虾仁'];S.presets=[{id:'lunch',name:'清淡午餐',items:[{name:'西兰花',grams:150,method:'boil'},{name:'水煮蛋',grams:50}]}];foodCat='all';foodQuery='';renderFoodSheet();
 eq([...$('#foodCats').querySelectorAll('button')].map(x=>x.textContent),['我的喜好','最近','瑞幸','星巴克','主食','肉蛋奶','蔬果','海鲜水产','豆类坚果','零食饮料']);
 eq(liteFoodRows().map(x=>x.name),['清淡午餐']);eq($('#foodList').querySelectorAll('[data-lite-food-like]').length,0);ok(!$('#foodList').innerHTML.includes('NaN'));
 foodQuery='西兰花';renderFoodSheet();eq(liteFoodRows().map(x=>x.name),['清淡午餐']);foodQuery='';foodCat='protein';renderFoodSheet();ok(liteFoodRows().some(x=>x.name==='水煮蛋'));ok(!liteFoodRows().some(x=>x.name==='鸡胸肉(生)'));
 const entry=liteCatalogEntry('水煮蛋');addFoodToDraft(entry.name,entry.grams,false);renderFoodSheet();eq(S.mealDraft.items[0].grams,50);eq(S.mealDraft.items[0].kcal,74);ok(!$('#liteFoodDone').disabled);ok($('#foodSelection').textContent.includes('74'));
 eq((S.days[date]?.meals||[]).length,0);closeSheets();
}),
core('food-combos-cart-and-brand-metadata',async()=>{
 const date=today();openMeal('lunch',date);foodCat='liked';foodQuery='';S.settings.like=['苹果'];S.presets=[{id:'breakfast',name:'我的早餐',items:[{name:'水煮蛋',grams:50}]}];renderFoodSheet();
 eq(liteFoodRows().map(x=>x.name),['我的早餐']);ok(!$('#foodList').querySelector('[data-lite-food-like]'));$('[data-lite-preset="breakfast"]').click();eq(S.mealDraft.items.length,1);eq(S.mealDraft.items[0].grams,50);
 for(const cat of ['luckin','starbucks']){foodCat=cat;renderFoodSheet();eq(liteFoodRows().length,2);for(const row of liteFoodRows()){ok(row.estimate);eq(row.food.referenceType,'reference-recipe-not-official');ok(row.portion.includes('ml'));}ok(!$('#foodList').textContent.includes('参考估算'));}
 $('[data-lite-food="星巴克·拿铁（低脂无糖）"]').click();eq(S.mealDraft.items[1].grams,350);ok(S.mealDraft.items[1].estimated);$('#foodSelection').click();ok(!$('#foodCart').hidden);$('[data-lite-cart-remove="0"]').click();$('[data-lite-cart-remove="0"]').click();eq(S.mealDraft.items.length,0);ok($('#liteFoodDone').disabled);closeSheets();
}),
core('food-meal-switch-custom-recent-and-history-safe',async()=>{
 const date=today(),d=getDay(date,true);d.meals=[{type:'lunch',items:[itemFromFood(FOOD_IX['水煮蛋'],100)]},{type:'dinner',items:[itemFromFood(FOOD_IX['白灼虾'],100)]}];await putDay(date);const before=JSON.stringify(d.meals);
 openMeal('dinner',date);addFoodToDraft('白米饭',150,false);liteChangeFoodMeal('lunch');eq(S.mealDraft.items.length,1);eq(S.mealDraft.items[0].name,'水煮蛋');liteChangeFoodMeal('dinner');eq(S.mealDraft.items.length,2);eq(JSON.stringify(d.meals),before);
 S.customFoods=[{name:'测试小点心',cat:'cond',kcal:100,p:2,c:10,f:4,na:0,fib:0,perServing:true,gram:30}];rebuildFoodIx();foodQuery='';ok(!LITE_FOOD_GROUPS.some(x=>x[0]==='custom'));addFoodToDraft('测试小点心',30,false);eq(S.mealDraft.items.at(-1).name,'测试小点心');eq(S.mealDraft.items.at(-1).grams,30);foodCat='recent';renderFoodSheet();ok(liteFoodRows().some(x=>x.name==='白灼虾'));ok(FOOD_IX['猪五花肉']);closeSheets();eq(JSON.stringify(d.meals),before);
}),
core('recipe-create-edit-and-log-whole-combo',async()=>{
 renderMeals();ok(!$('#mealsBody').textContent.includes('忌口'));ok(!$('#mealsBody').querySelector('#likeList,#avoidList'));
 recipeOpen();recipeAdd('鸡胸肉(生)');recipeAdd('西兰花');const draft=RECIPE.draft;draft.name='鸡胸配西蓝花';draft.items[0].grams=150;draft.method='pan';draft.oilGrams=5;draft.items[1].grams=200;
 const preset=recipeSave();eq(recipeTotals(preset).kcal,317);eq(activePresets().length,1);eq(JSON.parse(localStorage.getItem(LS.presets))[0].method,'pan');eq(syncPayload().presets[0].oilGrams,5);
 S.presets=[];loadLocal();eq(activePresets()[0].items[0].grams,150);recipeOpen(preset.id);RECIPE.draft.name='更新组合';RECIPE.draft.items[0].grams=160;const updated=recipeSave();eq(updated.id,preset.id);ok(updated.updatedAt>preset.updatedAt);eq(activePresets().length,1);
 openMeal('dinner',today());foodCat='liked';foodQuery='';renderFoodSheet();eq(liteFoodRows().map(x=>x.name),['更新组合']);recipeAddToMeal(preset.id);eq(S.mealDraft.items.length,3);eq(S.mealDraft.items[0].recipeMethod,'pan');eq(S.mealDraft.items[0].grams,160);eq(S.mealDraft.items[2].name,'食用油');eq(S.mealDraft.items[2].grams,5);eq((S.days[today()]?.meals||[]).length,0);await saveMeal();eq((await IDB.get('days',today())).meals[0].items.length,3);
}),
core('recipe-ingredient-editor-validation',async()=>{
 recipeOpen();recipeAdd('鸡胸肉(生)');RECIPE.draft.name='校验';let rejected=false;RECIPE.draft.items[0].grams=0;try{recipeSave();}catch{rejected=true;}ok(rejected);eq(activePresets().length,0);
 RECIPE.draft.items[0].grams=150;RECIPE.draft.oilGrams=-1;rejected=false;try{recipeSave();}catch{rejected=true;}ok(rejected);RECIPE.draft.oilGrams=0;RECIPE.draft.method='invalid';rejected=false;try{recipeSave();}catch{rejected=true;}ok(rejected);
 RECIPE.draft.method='steam';renderMeals();ok($('#recipeIngredientList').textContent.includes('鸡胸肉(生)'));ok(!$('#recipeIngredientList').textContent.includes('星巴克'));const weight=$('[data-recipe-grams="0"]');weight.value='180';weight.dispatchEvent(new Event('input',{bubbles:true}));eq(RECIPE.draft.items[0].grams,'180');RECIPE.step='cooking';renderMeals();ok($('#recipeTotal').textContent.includes('239'));RECIPE.step='ingredients';renderMeals();
 $('#recipeSearch').value='西兰花';$('#recipeSearch').dispatchEvent(new Event('input',{bubbles:true}));eq($('#recipeIngredientList').querySelectorAll('[data-recipe-add]').length,1);const preset=recipeSave();eq(preset.items[0].grams,180);eq(preset.method,'steam');
}),
core('recipe-snapshots-legacy-and-unknown-macros',async()=>{
 const old={id:'old',name:'旧组合',items:[{name:'水煮蛋',grams:50}]};eq(recipeExpand(old)[0].kcal,74);
 const food={name:'自填包装食品',kcal:200,p:0,c:10,f:5,na:0,fib:0,unknownMacros:['p']};const item=itemFromFood(food,100),row=recipeSnapshot(item),preset={id:'snapshot',name:'包装组合',items:[row]};ok(recipeExpand(preset)[0].unknownMacros.includes('p'));eq(recipeExpand(preset)[0].kcal,200);eq(recipeTotals(preset).unknownMacros,['p']);
 S.presets=[preset];recipeOpen(preset.id);RECIPE.step='cooking';renderMeals();ok($('#recipeTotal').textContent.includes('蛋白质 —'));const saved=recipeSave();eq(saved.items[0].ref.kcal,200);eq(S.presets.length,1);ok(!avoidPromptLine());
}),
core('recipe-remote-edit-delete-and-no-resurrection',async()=>{
 const old={id:'sync-preset',name:'旧名',updatedAt:10,items:[{name:'水煮蛋',grams:50}]};S.presets=[old];
 const edit={...old,name:'新名',updatedAt:20,items:[{name:'水煮蛋',grams:100,method:'boil',oilGrams:1}]};await mergeRemote({presets:[edit]});eq(activePresets()[0].name,'新名');eq(activePresets()[0].items[0].oilGrams,1);await mergeRemote({presets:[old]});eq(activePresets()[0].name,'新名');
 recipeDelete(old.id);const tombstone=JSON.parse(JSON.stringify(S.presets[0]));ok(tombstone.deletedAt);eq(activePresets().length,0);await mergeRemote({presets:[edit]});eq(activePresets().length,0);S.presets=[old];await mergeRemote({presets:[tombstone]});eq(activePresets().length,0);eq(syncPayload().presets[0].deletedAt,tombstone.deletedAt);
}),
core('food-library-layout-and-expanded-catalog',async()=>{
 openMeal('dinner',today());foodCat='starbucks';foodQuery='';renderFoodSheet();openSheet('sheetFood');
 const layout=$('#sheetFood .lite-food-layout'),cats=$('#foodCats'),footer=$('#sheetFood .sheet-f');
 ok(Math.abs(cats.getBoundingClientRect().bottom-footer.getBoundingClientRect().top)<2,'category sidebar reaches footer');
 ok(Math.abs(layout.getBoundingClientRect().bottom-footer.getBoundingClientRect().top)<2,'no blank band below food browser');
 ok(![...cats.querySelectorAll('button')].some(x=>x.textContent==='自定义'));ok($('#btnCustomFood'));ok(LITE_FOOD_CATALOG.length>=80);
 eq(new Set(LITE_FOOD_CATALOG.map(x=>x.name)).size,LITE_FOOD_CATALOG.length);
 for(const entry of LITE_FOOD_CATALOG){const food=FOOD_IX[entry.name];for(const key of ['kcal','p','c','f'])ok(Number.isFinite(food[key])&&food[key]>=0,entry.name+' '+key);ok(entry.grams>0);}
 foodCat='protein';renderFoodSheet();ok(liteFoodRows().length>=12);ok($('#foodList').scrollHeight>$('#foodList').clientHeight);ok(liteCatalogEntry('少油番茄炒蛋'));eq(FOOD_IX['少油番茄炒蛋'].u,'g');eq(FOOD_IX['蛤蜊冬瓜汤'].u,'ml');closeSheets();
}),
core('recipe-one-cooking-method-per-plate',async()=>{
 recipeOpen();recipeAdd('鸡胸肉(生)');recipeAdd('西兰花');RECIPE.draft.name='一盘鸡胸西兰花';RECIPE.step='cooking';renderMeals();
 eq($('#mealsBody').querySelectorAll('#recipeMethod').length,1);eq($('#mealsBody').querySelectorAll('#recipeOil').length,1);eq($('#mealsBody').querySelectorAll('[data-recipe-method],[data-recipe-oil]').length,0);
 const method=$('#recipeMethod');method.value='stir';method.dispatchEvent(new Event('change',{bubbles:true}));$('#recipeOil').value='5';$('#recipeOil').dispatchEvent(new Event('input',{bubbles:true}));
 const plate=recipeSave();eq(plate.method,'stir');eq(plate.oilGrams,5);ok(plate.items.every(x=>!('method'in x)&&!('oilGrams'in x)));const expanded=recipeExpand(plate);eq(expanded.slice(0,2).map(x=>x.recipeMethod),['stir','stir']);eq(expanded.filter(x=>x.name==='食用油').length,1);eq(expanded.at(-1).grams,5);
 S.presets.push({id:'legacy-mix',name:'旧混合方式',items:[{name:'水煮蛋',grams:50,method:'boil',oilGrams:2},{name:'西兰花',grams:100,method:'stir',oilGrams:3}]});const old=JSON.stringify(S.presets.at(-1));
 recipeOpen('legacy-mix');eq(RECIPE.draft.method,'');eq(RECIPE.draft.oilGrams,5);eq(JSON.stringify(S.presets.at(-1)),old);let rejected=false;try{recipeSave();}catch{rejected=true;}ok(rejected);RECIPE.draft.method='stir';const migrated=recipeSave();eq(migrated.oilGrams,5);eq(recipeExpand(migrated).filter(x=>x.name==='食用油').length,1);
}),
core('shared-date-navigation-icons-and-action-colors',async()=>{
 renderToday();S.liteMonth=today().slice(0,7);renderData();
 eq($('#dLabel').textContent,liteDateLabel(today()));eq($('.lite-cal-head .lite-date-primary').textContent,liteDateLabel(today().slice(0,7),true));
 eq($('#dPrev .ui-icon').innerHTML,$('[data-lite-month="-1"] .ui-icon').innerHTML);eq(getComputedStyle($('#dLabel')).fontSize,getComputedStyle($('.lite-cal-head .lite-date-primary')).fontSize);
 openMeal('dinner',today());const back=$('#sheetMeal .sheet-h .icon-btn'),icon=back.querySelector('.ui-icon'),b=back.getBoundingClientRect(),i=icon.getBoundingClientRect();ok(Math.abs((b.left+b.width/2)-(i.left+i.width/2))<1);ok(Math.abs((b.top+b.height/2)-(i.top+i.height/2))<1);
 const main=$('#btnMealSave');await Promise.all(main.getAnimations().map(a=>a.finished));ok(main.disabled);eq(getComputedStyle(main).backgroundColor,'rgb(233, 229, 224)');S.mealDraft.items.push(itemFromFood(FOOD_IX['鸡蛋(全)'],50));renderMealSheet();await Promise.all(main.getAnimations().map(a=>a.finished));ok(!main.disabled);eq(getComputedStyle(main).backgroundColor,'rgb(179, 91, 44)');
 const rgb=s=>s.match(/[\d.]+/g).slice(0,3).map(Number),lum=c=>rgb(c).map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;}).reduce((n,v,j)=>n+v*[.2126,.7152,.0722][j],0);const style=getComputedStyle(main),l=[lum(style.color),lum(style.backgroundColor)].sort((a,b)=>b-a);ok((l[0]+.05)/(l[1]+.05)>=4.5,'primary button contrast');
 renderToday();eq($('.lite-health-card .ui-icon').getAttribute('viewBox'),'0 0 24 24');eq($('.lite-health-card .ui-icon path').getAttribute('stroke'),'currentColor');const c=$('.ui-text-action');eq(getComputedStyle(c.querySelector('.ui-icon')).color,getComputedStyle(c).color);closeSheets();
})
,
core('food-photoreal-thumbnails-all-categories',async()=>{
 const date=today();openMeal('dinner',date);foodQuery='';
 for(const entry of LITE_FOOD_CATALOG){
  const photo=liteFoodPhotoEntry(entry,entry.name),html=liteFoodThumb(entry,entry.name);ok(Number.isInteger(photo.tile)||Number.isInteger(photo.photoTile)||photo.photoFile);ok(html.includes('food-photo'));ok(!html.includes('food-emoji')&&!html.includes('<svg')&&!html.includes('lite-meal-art'));ok(html.includes('background-image:url(./assets/food-'));
 }
 eq(LITE_FOOD_CATALOG.filter(x=>x.photoSheet).length,64);for(let i=1;i<=4;i++)eq(LITE_FOOD_CATALOG.filter(x=>x.photoSheet===i).length,16);
 S.presets=[{id:'photo-combo',name:'鸡胸西兰花一盘',cookingVersion:2,method:'stir',oilGrams:5,items:[{name:'鸡胸肉(生)',grams:120},{name:'西兰花',grams:150}]}];
 foodCat='liked';renderFoodSheet();ok($('#foodList .food-photo'));ok(!$('#foodList .lite-meal-art'));eq(liteFoodPhotoEntry(liteFoodRows()[0],S.presets[0].name).name,'西兰花炒鸡胸');
 for(const [cat]of LITE_FOOD_GROUPS){foodCat=cat;renderFoodSheet();eq($('#foodList').querySelectorAll('.food-photo').length,$('#foodList').querySelectorAll('.sl-item').length);ok(!$('#foodList').querySelector('.food-emoji,.food-thumb-fallback,.lite-meal-art'));}
 foodCat='protein';renderFoodSheet();addFoodToDraft('嫩煎鸡胸肉',120,false);renderFoodSheet();ok($('#foodCart .food-photo'));ok(!$('#foodCart .food-emoji'));ok($('#foodMealIcon .lite-meal-art'));
 renderMeals();ok($('#mealsBody .recipe-card-head .food-photo'));
 for(const file of ['food-atlas-v1.webp','food-photos-v2-1.webp','food-photos-v2-2.webp','food-photos-v2-3.webp','food-photos-v2-4.webp']){const pic=new Image();pic.src='./assets/'+file;await pic.decode();ok(pic.naturalWidth>=768);ok(pic.naturalHeight>=768);}
 closeSheets();
})

];
