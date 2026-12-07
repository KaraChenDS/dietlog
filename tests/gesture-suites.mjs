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
 const p=await page();await p.cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await p.cdp.ev('window.testSwipe='+testSwipe.toString());await run(p,poll);
}});
export const gestureSuites=[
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
 await p.check(async()=>{eq(S.liteMonth,'2027-01');});
})
];
