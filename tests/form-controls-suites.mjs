const core=(name,fn)=>({group:'core',name:'form-controls-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const formControlsSuites=[
 core('catalog-only-and-custom-persistence',async()=>{
  const before=JSON.stringify(S.days);recOpen('exercise',today());recExerciseOpen(0);let f=$('#recExerciseForm');ok(!f.querySelector('input[name=label]'));eq(f.elements.label.tagName,'SELECT');f.elements.label.value='not in catalog';f.elements.kcal.value='100';let rejected=false;try{await recSaveExercise(f)}catch{rejected=true}ok(rejected);eq(REC.pending.length,0);
  recCustomSportOpen();f=$('#recCustomSportForm');f.elements.name.value='普拉提';recSaveCustomSport(f);eq(recCustomSports(),['普拉提']);eq(JSON.parse(localStorage.getItem(LS.settings)).customSports,['普拉提']);eq(syncPayload().settings.customSports,['普拉提']);eq(exportPayload().settings.customSports,['普拉提']);eq(JSON.stringify(S.days),before);eq($('#recExerciseForm').elements.label.value,'普拉提');
  $('#recExerciseForm').elements.kcal.value='200';await recSaveExercise($('#recExerciseForm'));eq(REC.pending[0].label,'普拉提');eq(REC.pending[0].kcal,200);recCustomSportOpen();f=$('#recCustomSportForm');f.elements.name.value='普拉提';rejected=false;try{recSaveCustomSport(f)}catch{rejected=true}ok(rejected);eq(recCustomSports().length,1);
 }),
 core('legacy-name-remains-an-option',async()=>{
  const d=getDay(today(),true);liteSetSessions(d,[{id:'old',label:'上肢训练',min:30,kcal:155}]);recOpen('exercise',today());recExerciseOpen(null,'old');const f=$('#recExerciseForm');eq(f.elements.label.value,'上肢训练');ok(Array.from(f.elements.label.options).some(o=>o.textContent==='上肢训练（历史记录）'));await recSaveExercise(f);eq(liteSessions(d)[0].label,'上肢训练');eq(liteSessions(d)[0].kcal,155);
 }),
 {group:'core',name:'form-controls-shared-selection-and-dismissal',async run({page}){
  const p=await page();await p.check(async()=>{recOpen('exercise',today());recExerciseOpen(0);});
  await new Promise(r=>setTimeout(r,0));await p.check(async()=>{
   const native=$('#recExerciseForm').elements.label,trigger=$('#recExerciseForm [role=combobox]');ok(native.hidden);eq(getComputedStyle(native).display,'none');eq(getComputedStyle(trigger).fontSize,'16px');trigger.click();ok(!!$('[role=listbox]'));const icon=trigger.querySelector('svg'),r=trigger.getBoundingClientRect(),a=icon.getBoundingClientRect();near(r.right-a.right,15,1);$('[role=listbox] [role=option][aria-selected=false]').click();eq(native.value,'羽毛球');eq(trigger.textContent,'羽毛球');ok(!$('[role=listbox]'));
   trigger.click();trigger.dispatchEvent(new KeyboardEvent('keydown',{key:'End',bubbles:true}));trigger.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));eq(native.value,'游泳');trigger.click();trigger.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}));ok(!$('[role=listbox]'));ok($('#sheetRecord').classList.contains('on'));
  });
 }},
 {group:'core',name:'form-controls-viewport-keyboard-clearance',async run({page}){
  const p=await page();await p.cdp.send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});await p.check(async()=>{
   switchView('settings');uiOpenSettings('profile');for(const input of $$('#view-settings input'))if(input.getClientRects().length)ok(parseFloat(getComputedStyle(input).fontSize)>=16);
   const descriptor=Object.getOwnPropertyDescriptor(window,'visualViewport'),fake={height:844,offsetTop:0,scale:1};Object.defineProperty(window,'visualViewport',{configurable:true,value:fake});window.dispatchEvent(new Event('resize'));const input=$$('#view-settings input').filter(x=>x.getClientRects().length).at(-1);input.focus();fake.height=420;window.dispatchEvent(new Event('resize'));await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));eq(document.documentElement.dataset.keyboardOpen,'true');near(parseFloat(getComputedStyle($('.ui-settings-footer')).bottom),424,1);ok(input.getBoundingClientRect().bottom<=$('.ui-settings-footer').getBoundingClientRect().top+1);input.blur();Object.defineProperty(window,'visualViewport',descriptor);window.dispatchEvent(new Event('resize'));
  });
 }},
];
