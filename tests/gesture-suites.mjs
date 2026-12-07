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
 testSwipe($('#todayBody'),382,250,-150,0);eq(S.view,'data');eq($('.nav button.on').dataset.v,'data');eq($('.topbar h1').textContent,'健身日历');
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
 testSwipe($('.lite-hero'),180,300,140,0);eq(S.date,previous);eq(S.view,'today');eq($('#dLabel').textContent,liteDateLabel(previous));ok($('#todayBody').textContent.includes('previous-food'));ok(!$('#todayBody').textContent.includes('today-food'));eq($('.lite-health-card.weight').dataset.date,previous);
 testSwipe($('.lite-health-card.weight'),200,650,-140,0);eq(S.date,current);ok(!REC.open);ok($('#todayBody').textContent.includes('today-food'));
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
  const wait=async()=>{for(let i=0;i<3;i++){await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));await new Promise(requestAnimationFrame);}};
  S.date=today();switchView('today');renderToday();await wait();const before=S.date;
  testSwipe($('.lite-hero'),180,300,140,0);eq(S.date,before);await wait();eq(S.date,addDays(before,-1));eq(getComputedStyle($('#todayBody')).transform,'none');near(Number(getComputedStyle($('#todayBody')).opacity),1);eq($('#todayBody').style.willChange,'');
  testSwipe($('.lite-health-card.weight'),200,650,-140,0);await wait();eq(S.date,before);ok(!REC.open);
  testSwipe($('.lite-hero'),200,300,-140,0);await wait();eq(S.date,before);eq(getComputedStyle($('#todayBody')).transform,'none');
  testSwipe($('.lite-hero'),180,300,140,0);window.dispatchEvent(new Event('resize'));await wait();eq(S.date,before);eq($('#todayBody').style.transform,'');ok(!document.documentElement.classList.contains('gesture-active'));
 });
}),
suite('cloud-icon-states-and-header-placement',async p=>p.check(async()=>{
 const button=$('#btnCloudSync'),settings=$('.topbar [data-v="settings"]');ok(!$('#syncBar'));ok(button.nextElementSibling===settings);ok(button.getBoundingClientRect().right<=settings.getBoundingClientRect().left);eq(button.getBoundingClientRect().width,44);eq(button.querySelector('.ui-icon').getAttribute('viewBox'),'0 0 24 24');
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
 $('#view-today [data-lite-date-picker]').click();ok($('#sheetDatePicker').classList.contains('on'));let input=$('#datePickerValue');eq(input.type,'date');eq(input.max,today());
 input.value='2024-02-29';input.dispatchEvent(new Event('change',{bubbles:true}));eq(S.date,'2024-02-29');eq($('#dLabel').textContent,liteDateLabel('2024-02-29'));ok(!$('.sheet.on'));ok(!$('#dNext').disabled);
 $('#view-today [data-lite-date-picker]').click();input=$('#datePickerValue');input.value=addDays(today(),1);input.dispatchEvent(new Event('change',{bubbles:true}));eq(S.date,'2024-02-29');ok($('#datePickerError').textContent);ok($('#sheetDatePicker').classList.contains('on'));
 $('#sheetDatePicker [data-date-picker-current]').click();eq(S.date,today());ok(!$('.sheet.on'));
 S.liteCalView='body';switchView('data');$('#calendarBody [data-lite-date-picker]').click();input=$('#datePickerValue');eq(input.type,'month');input.value='2024-02';input.dispatchEvent(new Event('change',{bubbles:true}));eq(S.liteMonth,'2024-02');eq(S.liteCalDate,'2024-02-01');eq(S.liteCalView,'body');
 $('#calendarBody [data-lite-date-picker]').click();ok(!liteApplyDatePicker('invalid'));eq(S.liteMonth,'2024-02');$('#sheetDatePicker [data-date-picker-current]').click();eq(S.liteMonth,today().slice(0,7));eq(S.liteCalDate,today());
 eq(JSON.stringify([S.days,S.bcs,S.presets]),before);ok($('#calendarBody [data-lite-date-picker]').getBoundingClientRect().height>=44);
})),
suite('smooth-follow-through-rebound-and-cleanup',async p=>{
 await p.cdp.send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
 await p.check(async()=>{
  const wait=async()=>{await Promise.all(document.getAnimations().map(a=>a.finished.catch(()=>{})));await new Promise(requestAnimationFrame);};
  const emit=(type,x,y=250)=>{const target=$('#todayBody'),touch=new Touch({identifier:7,target,clientX:x,clientY:y});target.dispatchEvent(new TouchEvent(type,{bubbles:true,cancelable:true,touches:type==='touchend'?[]:[touch],targetTouches:type==='touchend'?[]:[touch],changedTouches:[touch]}));};
  switchView('today');await wait();const before=JSON.stringify([S.days,S.bcs,S.presets]);
  emit('touchstart',382);emit('touchmove',232);await new Promise(requestAnimationFrame);
  near(new DOMMatrix(getComputedStyle($('.shell')).transform).m41,-150,1);ok($('.gesture-preview'));eq($('.gesture-preview').getAttribute('aria-hidden'),'true');eq($('.gesture-preview h1').textContent,'健身日历');
  const ids=$$('[id]').map(x=>x.id);eq(new Set(ids).size,ids.length);
  emit('touchend',232);eq(S.view,'today');ok($('.shell').getAnimations().length>0);testSwipe($('#todayBody'),382,250,-150,0);await wait();eq(S.view,'data');near(Number(getComputedStyle($('.view.active')).opacity),1);eq(getComputedStyle($('.view.active')).transform,'none');ok(!$('.gesture-preview'));eq($('.shell').style.transform,'');
  testSwipe($('#calendarBody'),382,250,-30,0);eq(S.view,'data');await wait();eq(S.view,'data');ok(!$('.gesture-preview'));eq($('.shell').style.transform,'');
  testSwipe($('#calendarBody'),382,250,-150,0,'cancel');await wait();eq(S.view,'data');ok(!$('.gesture-preview'));
  testSwipe($('#calendarBody'),382,250,-150,0);window.dispatchEvent(new Event('resize'));await wait();eq(S.view,'data');ok(!$('.gesture-preview'));ok(!document.documentElement.classList.contains('gesture-active'));
  S.liteMonth='2026-12';renderData();testSwipe($('#calendarBody .lite-calendar'),250,400,-150,0);await wait();eq(S.liteMonth,'2027-01');await wait();eq(getComputedStyle($('#calendarBody .lite-cal-card')).transform,'none');near(Number(getComputedStyle($('#calendarBody .lite-cal-card')).opacity),1);
  recOpen('weight',today());testSwipe($('#recordPage'),8,250,150,0);ok(REC.open);await wait();ok(!REC.open);ok(!$('.shell').inert);
  eq(JSON.stringify([S.days,S.bcs,S.presets]),before);
 });
}),
suite('month-swipe-scroll-cancel-and-click',async p=>p.check(async()=>{
 S.liteMonth='2026-12';S.liteCalView='exercise';switchView('data');
 const records=JSON.stringify([S.days,S.bcs,S.presets]);
 const cell=()=>$('#calendarBody [data-lite-date]');
 let result=testSwipe(cell(),230,400,-150,2);ok(result.move);eq(S.liteMonth,'2027-01');
 const later=$('[data-lite-date="2027-01-03"]');
 const click=new MouseEvent('click',{bubbles:true,cancelable:true,detail:1});later.dispatchEvent(click);ok(click.defaultPrevented);eq(S.liteCalDate,'2027-01-01');
 later.dispatchEvent(new MouseEvent('click',{bubbles:true,detail:0}));eq(S.liteCalDate,'2027-01-03');
 testSwipe(cell(),90,400,150,1);eq(S.liteMonth,'2026-12');
 for(const [dx,dy,mode]of [[0,-150,'end'],[30,0,'end'],[100,100,'end'],[-150,0,'cancel'],[-150,0,'multi']]){
  result=testSwipe(cell(),200,400,dx,dy,mode);eq(S.liteMonth,'2026-12');
  if(!dx)ok(!result.move,'vertical scrolling must remain native');
 }
 testSwipe(cell(),8,400,150,0);eq(S.liteMonth,'2026-12');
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
suite('calendar-three-character-labels-and-navigation-safe-area',async p=>{for(const width of [320,390,490]){await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:true});await p.check(async()=>{
 const date='2026-12-07';liteSetSessions(getDay(date,true),[{id:'label',label:'功能性训练',met:5,min:30}]);S.liteMonth='2026-12';S.liteCalView='exercise';switchView('data');
 const label=$('[data-lite-date="'+date+'"] .training');eq(label.textContent,'功能性');eq(label.title,'功能性训练');ok($('[data-lite-date="'+date+'"]').getAttribute('aria-label').includes('功能性训练'));
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d'),style=getComputedStyle(label);ctx.font=style.font;ok(ctx.measureText(label.textContent).width<=label.getBoundingClientRect().width,'three characters must fit without clipping');
 document.documentElement.style.setProperty('--safe-area-bottom','34px');switchView('meals');
 const nav=$('.nav'),r=nav.getBoundingClientRect();eq(Math.round(r.bottom),innerHeight);eq(getComputedStyle(nav).paddingBottom,'34px');eq(Math.round(r.height),102);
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
 await p.check(async()=>{ok(!REC.open);ok(!$('.sheet.on'));});
})
];
