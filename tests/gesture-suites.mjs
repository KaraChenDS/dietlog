function testSwipe(target,x,y,dx,dy,mode='end'){
 const emit=(type,px,py,multi=false)=>{
  const touch=new Touch({identifier:1,target,clientX:px,clientY:py});
  const touches=type==='touchend'||type==='touchcancel'?[]:[touch];
  if(multi)touches.push(new Touch({identifier:2,target,clientX:px+30,clientY:py}));
  const event=new TouchEvent(type,{bubbles:true,cancelable:true,touches,targetTouches:touches,changedTouches:[touch]});
  target.dispatchEvent(event);return event.defaultPrevented;
 };
 const start=emit('touchstart',x,y,mode==='multi');
 const move=emit('touchmove',x+dx,y+dy,mode==='multi');
 emit(mode==='cancel'?'touchcancel':'touchend',x+dx,y+dy);
 return {start,move};
}
const suite=(name,run)=>({group:'core',name:'gestures-'+name,async run({page,poll}){
 const p=await page();await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});await p.cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await p.cdp.ev('window.testSwipe='+testSwipe.toString());await run(p,poll);
}});
export const gestureSuites=[
suite('root-edge-modules-and-child-priority',async p=>p.check(async()=>{
 const before=JSON.stringify([S.days,S.bcs,S.presets]);switchView('today');
 testSwipe($('#todayBody'),382,250,-150,0);eq(S.view,'data');eq($('.nav button.on').dataset.v,'data');eq($('.topbar h1').textContent,'监测');
 testSwipe($('#calendarBody'),382,250,-150,0);eq(S.view,'meals');
 testSwipe($('#mealsBody'),382,250,-150,0);eq(S.view,'meals');
 testSwipe($('#mealsBody'),8,250,150,0);eq(S.view,'data');
 const month=S.liteMonth||today().slice(0,7);testSwipe($('#calendarBody'),8,250,150,0);eq(S.view,'today');eq(S.liteMonth||today().slice(0,7),month);
 testSwipe($('#todayBody'),8,250,150,0);eq(S.view,'today');testSwipe($('#todayBody'),200,250,-150,0);eq(S.view,'today');
 testSwipe($('#todayBody'),382,250,-30,0);eq(S.view,'today');
 recOpen('weight',today());testSwipe($('#recordPage'),382,250,-150,0);ok(REC.open);eq(S.view,'today');testSwipe($('#recordPage'),8,250,150,0);ok(!REC.open);eq(S.view,'today');
 switchView('meals');recipeOpen();testSwipe($('#mealsBody'),8,250,150,0);eq(S.view,'meals');eq(RECIPE.draft,null);testSwipe($('#mealsBody'),8,250,150,0);eq(S.view,'data');
 eq(JSON.stringify([S.days,S.bcs,S.presets]),before);ok(!$('.gesture-preview'));ok(!document.documentElement.classList.contains('gesture-active'));
})),
suite('today-cards-day-paging-and-edge-priority',async p=>p.check(async()=>{
 const current=today(),previous=addDays(current,-1);S.date=current;
 S.days[current]={date:current,morning:{kg:54},meals:[{type:'breakfast',items:[{name:'today-food',kcal:400,p:25,c:30,f:10}]}]};
 S.days[previous]={date:previous,morning:{kg:55},meals:[{type:'breakfast',items:[{name:'previous-food',kcal:100,p:10,c:10,f:2}]}]};
 const before=JSON.stringify([S.days,S.bcs,S.presets]);switchView('today');renderToday();
 testSwipe($('.lite-hero'),180,300,140,0);eq(S.date,previous);eq(S.view,'today');eq($('#dLabel').textContent,liteDateLabel(previous));ok($('[data-add=breakfast]').textContent.includes('100'));ok(!$('[data-add=breakfast]').textContent.includes('400'));eq($('.lite-health-card.weight').dataset.date,previous);
 testSwipe($('.lite-health-card.weight'),200,650,-140,0);eq(S.date,current);ok(!REC.open);ok($('[data-add=breakfast]').textContent.includes('400'));
 testSwipe($('.lite-hero'),200,300,-140,0);eq(S.date,current);ok($('#dNext').disabled);
 for(const [dx,dy,mode] of [[30,0,'end'],[0,-130,'end'],[120,130,'end'],[140,0,'cancel'],[140,0,'multi']]){const r=testSwipe($('.lite-hero'),180,300,dx,dy,mode);eq(S.date,current);if(!dx)ok(!r.move,'vertical scroll remains native');}
 testSwipe($('.lite-hero'),8,300,140,0);eq(S.date,current);eq(S.view,'today');
 testSwipe($('.lite-health-card.exercise'),382,650,-150,0);eq(S.view,'data');eq(S.date,current);ok(!REC.open);
 testSwipe($('#calendarBody'),8,300,150,0);eq(S.view,'today');eq(S.date,current);
 openMeal('breakfast',current);testSwipe($('.lite-hero'),180,300,140,0);eq(S.date,current);closeSheets();
 eq(JSON.stringify([S.days,S.bcs,S.presets]),before);ok(!$('.gesture-preview'));eq($('#todayBody').style.transform,'');
})),
suite('today-date-motion-rebound-and-interruption',async p=>{
 await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await p.check(async()=>{
  const wait=async()=>{for(let i=0;i<3;i++){await Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));await new Promise(requestAnimationFrame);}};
  S.date=today();switchView('today');renderToday();await wait();const before=S.date;
  testSwipe($('.lite-hero'),180,300,140,0);eq(S.date,before);await wait();eq(S.date,addDays(before,-1));eq(getComputedStyle($('#todayBody')).transform,'none');near(Number(getComputedStyle($('#todayBody')).opacity),1);eq($('#todayBody').style.willChange,'');
  testSwipe($('.lite-health-card.weight'),200,650,-140,0);await wait();eq(S.date,before);ok(!REC.open);
  testSwipe($('.lite-hero'),200,300,-140,0);await wait();eq(S.date,before);eq(getComputedStyle($('#todayBody')).transform,'none');
  testSwipe($('.lite-hero'),180,300,140,0);window.dispatchEvent(new Event('resize'));await wait();eq(S.date,before);eq($('#todayBody').style.transform,'');ok(!document.documentElement.classList.contains('gesture-active'));
 });
}),
suite('cloud-icon-states-and-header-placement',async p=>p.check(async()=>{
 const button=$('#btnCloudSync'),settings=$('.topbar [data-v="settings"]');ok(!$('#syncBar'));ok(button.nextElementSibling===settings);ok(button.getBoundingClientRect().right<=settings.getBoundingClientRect().left);eq(button.getBoundingClientRect().width,36);eq(button.querySelector('.ui-icon').getAttribute('viewBox'),'0 0 24 24');
 S.settings.sync.token='';renderSyncBar();eq(button.dataset.syncState,'off');ok(button.hasAttribute('data-syncsetup'));button.click();eq(S.view,'settings');switchView('today');
 S.settings.sync.token='test-only';SY.lastErr='';SY.lastOk=0;SY.busy=false;renderSyncBar();eq(button.dataset.syncState,'waiting');ok(button.hasAttribute('data-syncrefresh'));
 SY.busy=true;renderSyncBar();eq(button.dataset.syncState,'busy');ok(button.disabled);eq(button.getAttribute('aria-busy'),'true');
 SY.busy=false;SY.lastOk=Date.now();SY.cloudDays=20;renderSyncBar();eq(button.dataset.syncState,'ok');ok(!button.disabled);ok(button.title.includes('云端 20 天'));eq($('#cloudSyncStatus').textContent,'云端数据已同步');
 SY.lastErr='test network failure';SY.lastErrAt=Date.now();renderSyncBar();eq(button.dataset.syncState,'error');ok(button.title.includes('test network failure'));ok(button.getAttribute('aria-label').includes('重试'));ok(!button.disabled);
 SY.lastErrAt=Date.now()-SYNC_ERR_TTL-1;renderSyncBar();eq(button.dataset.syncState,'ok');
 S.settings.sync.token='';SY.lastErr='';SY.lastOk=0;renderSyncBar();
})),
{group:'net',name:'cloud-icon-manual-sync-and-retry',async run({page,poll}){
 const p=await page({sync:true});await poll(()=>p.cdp.ev('SY.lastOk>0&&!SY.busy'),{label:'initial sync complete'});
 let reads=0;const handle=p.mock.handle;p.mock.handle=function(request){if(request.method==='GET')reads++;return handle.call(this,request);};
 await p.check(async()=>{$('#btnCloudSync').click();});await poll(()=>reads>0,{label:'cloud icon manual pull'});await poll(()=>p.cdp.ev('!SY.busy'),{label:'manual pull complete'});
 p.mock.deny=401;await p.check(async()=>{$('#btnCloudSync').click();});await poll(()=>p.cdp.ev("document.querySelector('#btnCloudSync').dataset.syncState==='error'"),{label:'cloud icon error'});
 await p.check(async()=>{ok($('#btnCloudSync').title.includes('401'));ok(!$('#syncBar'));});
 p.mock.deny=0;await p.check(async()=>{$('#btnCloudSync').click();});await poll(()=>p.cdp.ev("document.querySelector('#btnCloudSync').dataset.syncState==='ok'"),{label:'cloud retry recovered'});
}},
suite('date-and-month-shortcuts-readonly-and-validation',async p=>p.check(async()=>{
 const before=JSON.stringify([S.days,S.bcs,S.presets]);switchView('today');
 $('#view-today [data-lite-date-picker]').click();ok($('#sheetDatePicker').classList.contains('on'));eq($('#datePickerValue').type,'hidden');ok(!$('#sheetDatePicker input[type=date],#sheetDatePicker input[type=month]'));
 LITE_PICKER={year:2024,month:2,day:29};liteRenderDatePicker();eq($$('.day-picker button').length,29);eq(S.date,today());$('#datePickerForm').requestSubmit();eq(S.date,'2024-02-29');ok(!$('.sheet.on'));ok(!$('#dNext').disabled);
 liteOpenDatePicker('day');ok(!liteApplyDatePicker(addDays(today(),1)));eq(S.date,'2024-02-29');ok($('#datePickerError').textContent);$('#sheetDatePicker [data-date-picker-current]').click();eq(S.date,today());
 S.liteCalView='body';switchView('data');liteOpenDatePicker('month');eq($$('.month-picker button').length,12);const original=S.liteMonth;$('[data-picker-step="-1"]').click();$('[data-picker-month="2"]').click();eq(S.liteMonth,original);closeSheets();eq(S.liteMonth,original);
 liteOpenDatePicker('month');LITE_PICKER={year:2024,month:2,day:1};liteRenderDatePicker();$('#datePickerForm').requestSubmit();eq(S.liteMonth,'2024-02');eq(S.liteCalDate,'2024-02-01');eq(S.liteCalView,'body');
 liteOpenDatePicker('month');ok(!liteApplyDatePicker('invalid'));$('#sheetDatePicker [data-date-picker-current]').click();eq(S.liteMonth,today().slice(0,7));eq(S.liteCalDate,today());eq(JSON.stringify([S.days,S.bcs,S.presets]),before);
})),
suite('smooth-follow-through-rebound-and-cleanup',async p=>{
 await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await p.check(async()=>{
  const wait=async()=>{await Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));await new Promise(requestAnimationFrame);};
  const emit=(type,x,y=250)=>{const target=$('#todayBody'),touch=new Touch({identifier:7,target,clientX:x,clientY:y});target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[touch],targetTouches:type==='touchend'?[]:[touch],changedTouches:[touch]}));};
  switchView('today');await wait();const before=JSON.stringify([S.days,S.bcs,S.presets]);
  emit('touchstart',382);emit('touchmove',232);await new Promise(requestAnimationFrame);
  const moved=new DOMMatrix(getComputedStyle($('.shell')).transform).m41;ok(Math.abs(moved+150)<=1,JSON.stringify({moved,style:$('.shell').style.transform,preview:!!$('.gesture-preview'),width:innerWidth,hidden:document.hidden,view:S.view,over:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>400&&getComputedStyle(e).visibility!=='hidden'&&getComputedStyle(e).display!=='none').slice(0,12).map(e=>({tag:e.tagName,id:e.id,cls:e.className,w:e.getBoundingClientRect().width,r:e.getBoundingClientRect().right}))}));ok($('.gesture-preview'));eq($('.gesture-preview').getAttribute('aria-hidden'),'true');eq($('.gesture-preview h1').textContent,'监测');
  const ids=$$('[id]').map(x=>x.id);eq(new Set(ids).size,ids.length);
  emit('touchend',232);eq(S.view,'today');ok($('.shell').getAnimations().length>0);testSwipe($('#todayBody'),382,250,-150,0);await wait();eq(S.view,'data');near(Number(getComputedStyle($('.view.active')).opacity),1);eq(getComputedStyle($('.view.active')).transform,'none');ok(!$('.gesture-preview'));eq($('.shell').style.transform,'');
  testSwipe($('#calendarBody'),382,250,-30,0);eq(S.view,'data');await wait();eq(S.view,'data');ok(!$('.gesture-preview'));eq($('.shell').style.transform,'');
  testSwipe($('#calendarBody'),382,250,-150,0,'cancel');await wait();eq(S.view,'data');ok(!$('.gesture-preview'));
  testSwipe($('#calendarBody'),382,250,-150,0);window.dispatchEvent(new Event('resize'));await wait();eq(S.view,'data');ok(!$('.gesture-preview'));ok(!document.documentElement.classList.contains('gesture-active'));
  S.liteMonth='2026-10';renderData();testSwipe($('#calendarBody .lite-calendar'),250,400,-150,0);await wait();eq(S.liteMonth,'2026-11');await wait();eq(getComputedStyle($('#calendarBody .lite-cal-card')).transform,'none');near(Number(getComputedStyle($('#calendarBody .lite-cal-card')).opacity),1);
  recOpen('weight',today());testSwipe($('#recordPage'),8,250,150,0);ok(REC.open);await wait();ok(!REC.open);ok(!$('.shell').inert);
  eq(JSON.stringify([S.days,S.bcs,S.presets]),before);
 });
}),
suite('month-swipe-scroll-cancel-and-click',async p=>p.check(async()=>{
 S.liteMonth='2026-10';S.liteCalView='exercise';switchView('data');
 const records=JSON.stringify([S.days,S.bcs,S.presets]);
 const cell=()=>$('#calendarBody [data-lite-date]');
 let result=testSwipe(cell(),230,400,-150,2);ok(result.move);eq(S.liteMonth,'2026-11');
 const later=$('[data-lite-date="2026-11-03"]');
 const click=new MouseEvent('click',{bubbles:true,cancelable:true,detail:1});later.dispatchEvent(click);ok(click.defaultPrevented);eq(S.liteCalDate,'2026-11-01');
 later.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:0}));eq(S.liteCalDate,'2026-11-03');ok($('#sheetCalendarDetail').classList.contains('on'));closeSheets();
 testSwipe(cell(),90,400,150,1);eq(S.liteMonth,'2026-10');
 for(const [dx,dy,mode]of [[0,-150,'end'],[30,0,'end'],[100,100,'end'],[-150,0,'cancel'],[-150,0,'multi']]){
  result=testSwipe(cell(),200,400,dx,dy,mode);eq(S.liteMonth,'2026-10');
  if(!dx)ok(!result.move,'vertical scrolling must remain native');
 }
 testSwipe(cell(),8,400,150,0);eq(S.liteMonth,'2026-10');
 S.liteMonth=today().slice(0,7);renderData();testSwipe(cell(),230,400,-150,2);eq(S.liteMonth,today().slice(0,7));
 eq($('#calendarBody .lite-cal-card').style.transform,'');eq(JSON.stringify([S.days,S.bcs,S.presets]),records);
})),
suite('back-one-level-retains-drafts-and-ignores-inputs',async p=>p.check(async()=>{
 const date=today();openMeal('dinner',date);addFoodToDraft('水煮蛋',50,false);renderFoodSheet();openSheet('sheetFood');
 testSwipe($('#sheetFood .sheet-h'),8,200,120,0);ok($('#sheetMeal').classList.contains('on'));eq(S.mealDraft.items.length,1);
 renderFoodSheet();openSheet('sheetFood');$('#btnCustomFood').click();ok($('#sheetCustom').classList.contains('on'));
 testSwipe($('#sheetCustom .sheet-h'),8,200,120,0);ok($('#sheetFood').classList.contains('on'));eq(S.mealDraft.items.length,1);
 testSwipe($('#sheetFood .sheet-h'),100,200,0,120);ok($('#sheetFood').classList.contains('on'),'full-screen library must not dismiss vertically');
 closeSheets();recOpen('exercise',date);REC.pending=[{id:'pending',label:'练肩',met:3.5,min:30}];
 testSwipe($('#recordPage .rd-content'),8,200,120,1);ok(!REC.open);eq(liteSessions(S.days[date]).length,0);
 recOpen('exercise',date);eq(REC.pending.length,1);recChangeDate(addDays(date,-1));eq(REC.pending.length,0);recChangeDate(date);eq(REC.pending.length,1);
 await recCommitExercises();recClose();recOpen('exercise',date);eq(REC.pending.length,0);eq(liteSessions(S.days[date]).length,1);recClose();
 recOpen('weight',date);recMetricOpen('weight');
 const range=$('#recMetricRange');testSwipe(range,8,300,120,0);ok($('#sheetRecord').classList.contains('on'));ok(REC.open);
 testSwipe($('#recordSheetBody'),120,300,0,120);ok($('#sheetRecord').classList.contains('on'),'form scrolling must not dismiss the sheet');
 testSwipe($('#sheetRecord .sheet-h'),120,200,0,120);ok(!$('.sheet.on'));ok(REC.open);eq(document.body.style.overflow,'');
 testSwipe($('#recordPage .rd-content'),8,200,120,0);ok(!REC.open);
 switchView('data');switchView('settings');testSwipe($('#settingsBody'),8,250,120,0);eq(S.view,'data');
})),
suite('content-back-all-subpages-and-sheet-parents',async p=>p.check(async()=>{
 const date=today();getDay(date,true);const records=JSON.stringify([S.days,S.bcs,S.presets,S.customFoods]);
 for(const kind of ['exercise','weight','waist','period']){
  recOpen(kind,date);const target=kind==='exercise'?$('#recExerciseList .rd-exercise-item'):kind==='period'?$('.rd-status-options span'):$('.rd-metric');
  const result=testSwipe(target,160,400,150,0);ok(!result.start,'content touchstart must not swallow taps');ok(!REC.open,kind+' must return from content');ok(!$('.shell').inert);
 }
 recOpen('exercise',date);REC.pending=[{id:'draft-only',label:'练背',met:3.5,min:30}];testSwipe($('.rd-exercise-item'),160,400,150,0);eq(REC.pendingDrafts[date][0].id,'draft-only');recOpen('exercise',date);eq(REC.pending.length,1);
 recExerciseOpen('custom');testSwipe($('#recordSheetBody .rd-caption'),160,300,150,0);ok(!$('.sheet.on'));ok(REC.open);eq(REC.pending.length,1);recClose();
 for(const kind of ['weight','waist']){recOpen(kind,date);recMetricOpen(kind==='weight'?'weight':'waist');testSwipe($('#recordSheetBody'),160,300,150,0);ok(!$('.sheet.on'));ok(REC.open);recClose();}
 recOpen('period',date);recCycleOpen();testSwipe($('#recCycleForm h3'),160,300,150,0);ok(!$('.sheet.on'));ok(REC.open);recClose();
 openMeal('dinner',date);addFoodToDraft('水煮蛋',50,false);renderFoodSheet();foodCat='protein';renderFoodSheet();openSheet('sheetFood');
 const items=JSON.stringify(S.mealDraft.items);testSwipe($('#foodList .food-pick'),160,400,150,0);ok($('#sheetMeal').classList.contains('on'));eq(JSON.stringify(S.mealDraft.items),items);
 renderFoodSheet();openSheet('sheetFood');$('#btnCustomFood').click();testSwipe($('#sheetCustom h3'),160,300,150,0);ok($('#sheetFood').classList.contains('on'));eq(JSON.stringify(S.mealDraft.items),items);
 testSwipe($('#foodList .food-pick'),160,400,150,0);testSwipe($('#sheetMeal .meal-section-head'),160,300,150,0);ok(!$('.sheet.on'));eq(JSON.stringify(S.mealDraft.items),items);
 for(const id of ['sheetWeight','sheetBc','sheetQuick','sheetImport','sheetLite']){openSheet(id);testSwipe($('#'+id+' .sheet-h h3'),160,300,150,0);ok(!$('.sheet.on'),id+' must dismiss');}
 S.liteMonth='2026-12';switchView('data');liteOpenDatePicker('month');testSwipe($('#datePickerForm .date-picker-actions'),160,300,150,0);ok(!$('.sheet.on'));eq(S.liteMonth,'2026-12');
 for(const view of ['today','data','meals']){switchView(view);switchView('settings');testSwipe($('#settingsBody .ui-child-header h1'),160,300,150,0);eq(S.view,view);}
 switchView('meals');recipeOpen();testSwipe($('#recipeIngredientList .recipe-ingredient'),160,400,150,0);eq(RECIPE.draft,null);eq(S.view,'meals');
 eq(JSON.stringify([S.days,S.bcs,S.presets,S.customFoods]),records);eq(await IDB.get('days',date),null);ok(!document.documentElement.classList.contains('gesture-active'));ok(!$('.gesture-preview'));
})),
suite('content-back-native-controls-scroll-and-direction',async p=>p.check(async()=>{
 recOpen('exercise',today());const initial=REC.date,button=$('.rd-exercise-item');
 testSwipe(button,160,400,0,-150);ok(REC.open);eq(REC.date,initial);
 testSwipe(button,160,400,-150,0);ok(REC.open);const click=new MouseEvent('click',{bubbles:true,cancelable:true,detail:1});button.dispatchEvent(click);ok(click.defaultPrevented);ok(!$('.sheet.on'));
 testSwipe($('#recExerciseSearch'),160,300,150,0);ok(REC.open);
 const scroller=document.createElement('div');scroller.style.cssText='width:100px;overflow-x:auto';scroller.innerHTML='<button style="width:600px">horizontal scrolling</button>';$('.rd-content').append(scroller);
 const result=testSwipe(scroller.firstChild,160,400,150,0);ok(!result.move);ok(REC.open);scroller.remove();
 recClose();recOpen('weight',today());recMetricOpen('weight');testSwipe($('#recMetricRange'),160,400,150,0);ok($('#sheetRecord').classList.contains('on'));
 testSwipe($('#recMetricValue'),160,400,150,0);ok($('#sheetRecord').classList.contains('on'));
 testSwipe($('#recordSheetBody'),160,400,0,150);ok($('#sheetRecord').classList.contains('on'));$('#recMetricValue').focus();const focused=$('#recMetricValue');testSwipe($('#recordSheetBody'),160,400,150,0);ok(!$('.sheet.on'));ok(document.activeElement!==focused);recMetricOpen('weight');
 testSwipe($('#sheetRecord .sheet-h h3'),160,200,0,120);ok(!$('.sheet.on'));ok(REC.open);recClose();
})),
suite('content-back-motion-previews-and-cleanup',async p=>{
 await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await p.check(async()=>{
  const wait=async()=>{for(let i=0;i<3;i++){await Promise.all(document.getAnimations().filter(a=>a.effect?.getComputedTiming().iterations!==Infinity).map(a=>a.finished.catch(()=>{})));await new Promise(requestAnimationFrame);}};
  recOpen('exercise',today());await wait();testSwipe($('.rd-exercise-item'),160,400,150,0);ok(REC.open);await wait();ok(!REC.open);eq($('#recordPage').style.transform,'');ok(!$('.shell').inert);
  openMeal('dinner',today());renderFoodSheet();foodCat='protein';renderFoodSheet();openSheet('sheetFood');await wait();testSwipe($('#foodList .food-pick'),160,400,150,0);await wait();ok($('#sheetMeal').classList.contains('on'));eq($('#sheetFood').style.transform,'');eq(getComputedStyle($('#sheetFood')).visibility,'hidden');closeSheets();await wait();
  switchView('data');switchView('settings');await wait();testSwipe($('#settingsBody .ui-child-header h1'),160,400,150,0);ok($('.gesture-preview'));eq($('.gesture-preview h1').textContent,'监测');await wait();eq(S.view,'data');ok(!$('.gesture-preview'));
  switchView('meals');recipeOpen();await wait();testSwipe($('#recipeIngredientList .recipe-ingredient'),160,400,150,0);ok($('.gesture-preview .recipe-page-head'));ok(!$('.gesture-preview .recipe-editor-head'));const ids=$$('[id]').map(x=>x.id);eq(new Set(ids).size,ids.length);await wait();eq(RECIPE.draft,null);ok(!$('.gesture-preview'));eq($('.shell').style.transform,'');
  recOpen('exercise',today());await wait();testSwipe($('.rd-exercise-item'),160,400,30,0);await wait();ok(REC.open);eq($('#recordPage').style.transform,'');testSwipe($('.rd-exercise-item'),160,400,150,0,'cancel');await wait();ok(REC.open);testSwipe($('.rd-exercise-item'),160,400,150,0);window.dispatchEvent(new Event('resize'));await wait();ok(REC.open);ok(!document.documentElement.classList.contains('gesture-active'));recClose();
 });
}),
suite('calendar-three-character-labels-and-navigation-safe-area',async p=>{for(const width of [320,390,490]){await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await p.check(async()=>{
 const date='2026-12-07';liteSetSessions(getDay(date,true),[{id:'label',label:'功能性训练',met:5,min:30},{id:'long',label:'自定义超长运动项目',met:4,min:20}]);S.liteMonth='2026-12';S.liteCalView='exercise';switchView('data');
 const label=$('[data-lite-date="'+date+'"] .training');eq(label.textContent,'功能性');eq(label.title,'功能性训练');ok($('[data-lite-date="'+date+'"]').getAttribute('aria-label').includes('功能性训练'));
 for(const tag of $$('[data-lite-date="'+date+'"] .training')){ok(tag.getBoundingClientRect().height>=12);eq(getComputedStyle(tag).flexShrink,'0');eq(Array.from(tag.textContent).length,3);eq(tag.getAttribute('aria-label'),tag.title);}
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),style=getComputedStyle(label);ctx.font=style.font;ok(ctx.measureText(label.textContent).width<=label.getBoundingClientRect().width,'three characters must fit without clipping');
 document.documentElement.style.setProperty('--safe-area-bottom','34px');switchView('meals');
 const nav=$('.nav'),r=nav.getBoundingClientRect();eq(Math.round(r.bottom),innerHeight);eq(getComputedStyle(nav).paddingBottom,'34px');eq(Math.round(r.height),99);
 eq(getComputedStyle(nav).backgroundColor,getComputedStyle(document.documentElement).backgroundColor);
 for(const b of $$('.nav button'))ok(b.getBoundingClientRect().bottom<=r.bottom-34+1);
});}}),
suite('protein-powder-default-portion-edit-save-reload',async p=>p.check(async()=>{
 openMeal('lunch',today());foodCat='protein';foodQuery='蛋白粉';renderFoodSheet();openSheet('sheetFood');
 const rows=liteFoodRows();eq(rows.length,1);eq(rows[0].grams,30);ok($('#foodList').textContent.includes('1份30g'));
 $('#foodList [data-lite-food]').click();eq(S.mealDraft.items.length,1);eq(S.mealDraft.items[0].grams,30);near(S.mealDraft.items[0].kcal,114);near(S.mealDraft.items[0].p,24);
 ok($('#foodList .food-photo').getAttribute('style').includes('food-protein-powder-v1.webp'));
 const image=new Image();image.src='./assets/food-protein-powder-v1.webp';await image.decode();ok(image.naturalWidth>=256);
 applyGrams(S.mealDraft.items[0],45);near(S.mealDraft.items[0].kcal,171);await saveMeal();await loadAll();eq(S.days[today()].meals[0].items[0].grams,45);
})),
suite('real-touch-back-month-and-native-scroll',async(p,poll)=>{
 await p.cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:2});
 await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 async function swipe(x,y,dx,dy){
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  for(let i=1;i<=5;i++)await p.cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});
  await p.cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 }
 await p.check(async()=>{recOpen('weight',today());});await swipe(8,250,140,0);
 await poll(()=>p.cdp.ev('!REC.open'),{label:'real edge-swipe back'});
 await p.check(async()=>{ok(!$('.shell').inert);openMeal('lunch',today());});
 const header=await p.cdp.ev("(()=>{const r=document.querySelector('#sheetMeal .sheet-h h3').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
 await swipe(header.x,header.y,0,110);await poll(()=>p.cdp.ev("!document.querySelector('.sheet.on')"),{label:'real sheet swipe down'});
 await p.check(async()=>{S.liteMonth='2026-12';switchView('data');});
 const y=await p.cdp.ev("document.querySelector('.lite-calendar').getBoundingClientRect().top+35");await swipe(250,y,-150,0);
 await poll(()=>p.cdp.ev("S.liteMonth==='2027-01'"),{label:'real month swipe'});
 await swipe(200,550,0,-220);await poll(()=>p.cdp.ev('scrollY>0'),{label:'native calendar vertical scroll'});
 await p.check(async()=>{eq(S.liteMonth,'2027-01');S.date=today();switchView('today',{scrollBehavior:'auto'});renderToday();});
 await swipe(170,300,140,0);await poll(()=>p.cdp.ev('S.date===addDays(today(),-1)'),{label:'real today card previous day'});
 await swipe(220,300,-140,0);await poll(()=>p.cdp.ev('S.date===today()'),{label:'real today card next day'});
 await p.check(async()=>{ok(!REC.open);ok(!$('.sheet.on'));recOpen('exercise',today());});
 const item=await p.cdp.ev("(()=>{const el=document.querySelector('.rd-exercise-item');el.scrollIntoView({block:'center'});const r=el.getBoundingClientRect();return {x:r.left+r.width*.35,y:r.top+r.height/2};})()");
 await swipe(item.x,item.y,140,0);await poll(()=>p.cdp.ev('!REC.open'),{label:'real content swipe from exercise row'});
})
];
