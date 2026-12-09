export const uiReleaseSuites=[{group:'core',name:'r02-custom-pickers-details-settings-and-import-preview',async run({page,poll}){
 const p=await page();await p.check(async()=>{
  const date=today(),day=getDay(date,true);day.morning={kg:54.8};liteSetSessions(day,[{id:'one',label:'高强度间歇训练',min:30,met:5},{id:'two',label:'户外跑步',min:20,met:7}]);await putDay(date);
  S.liteMonth=date.slice(0,7);S.liteCalView='exercise';switchView('data');const before=JSON.stringify([S.days,S.bcs,S.presets]);
  $('[data-lite-date="'+date+'"]').click();ok($('#sheetCalendarDetail').classList.contains('on'));ok($('#calendarDetailBody').textContent.includes('高强度间歇训练'));ok($('#calendarDetailBody').textContent.includes('户外跑步'));closeSheets();eq(JSON.stringify([S.days,S.bcs,S.presets]),before);
  switchView('settings');$('[data-settings-page="profile"]').click();eq(S.uiSettingsPage,'profile');ok(!$('[data-fold="profile"]').hidden);ok($('[data-fold="sync"]').hidden);$('[data-settings-back]').click();eq(S.uiSettingsPage,null);ok(!$('.ui-settings-menu').hidden);
  recOpen('weight',date);recMetricOpen('weight');$('[data-rec-clear-metric]').click();ok($('#sheetUiConfirm').classList.contains('on'));$('[data-ui-confirm="cancel"]').click();await new Promise(resolve=>setTimeout(resolve,0));eq(recValue('weight','weight',date),54.8);ok($('#sheetRecord').classList.contains('on'));closeSheets();recClose();
  uiBackupPreview(new File([JSON.stringify({days:[{date:'2026-01-02',waist:69,t:{waist:Date.now()}}]})],'sample.json',{type:'application/json'}));
 });await poll(()=>p.cdp.ev("document.querySelector('#sheetBackupPreview').classList.contains('on')"),{label:'backup preview opened'});
 await p.check(async()=>{ok(!S.days['2026-01-02']);ok($('#backupPreviewBody').textContent.includes('2026-01-02'));$('#sheetBackupPreview [data-close]').click();ok(!S.days['2026-01-02']);});
}},{group:'core',name:'r02-responsive-approved-surfaces-and-inline-trends',async run({page}){
 const p=await page();for(const width of [320,375,390,430,768,1440]){await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height:844,deviceScaleFactor:1,mobile:width<760});await p.check(async()=>{
  S.liteMonth=today().slice(0,7);S.liteCalView='body';switchView('data');ok(document.documentElement.scrollWidth<=window.visualViewport.width+1,'no horizontal overflow at actual visual viewport');eq($('#calendarBody').querySelectorAll('[data-body-trend]').length,4);eq($('#calendarBody').querySelectorAll('[data-lite-date-picker]').length,1);ok(!$('#calendarBody').textContent.includes('查看本月四项趋势'));
  for(const b of $$('.lite-calendar .lite-day'))eq(getComputedStyle(b).borderTopWidth,'0px');
  S.liteCalView='exercise';renderData();eq(getComputedStyle($('.ui-training-stats')).padding,'20px');eq(getComputedStyle($('.ui-training-stats')).borderTopWidth,'0px');
  liteOpenDatePicker('month');eq($$('.month-picker button').length,12);ok(!$('#sheetDatePicker input[type=date],#sheetDatePicker input[type=month]'));const r=$('.month-picker').getBoundingClientRect();ok(r.left>=0&&r.right<=innerWidth+1);closeSheets();
 });}
}},{group:'core',name:'r04-round-dates-larger-orb-and-full-width-header',async run({page}){
 const p=await page();for(const [width,height] of [[320,844],[390,844],[430,932],[844,390],[768,1024],[1440,900]]){
  await p.cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<760});
  await p.check(async()=>{
   switchView('today',{scrollBehavior:'instant'});const viewport=window.visualViewport.width;
   const header=$('.topbar'),hr=header.getBoundingClientRect(),hs=getComputedStyle(header);
   eq(hs.position,'fixed');near(hr.left,0,1);near(hr.right,viewport,1);eq(hs.backgroundColor,'rgb(255, 255, 255)');eq(hs.backdropFilter,'none');
   ok(document.elementFromPoint(viewport/2,4)?.closest('.topbar'),'opaque header owns the top-center edge');
   ok($('#view-today .lite-date-nav').getBoundingClientRect().top>=hr.bottom,'date controls clear the fixed header');
   ok(document.documentElement.scrollWidth<=viewport+1,'no actual horizontal overflow');
   const img=$('.ui-energy-plate'),orb=$('.ui-energy-orb'),copy=$('.ui-energy-hero>div');
   const ir=img.getBoundingClientRect(),cr=copy.getBoundingClientRect();
   ok(ir.width>=160,'larger visible sphere at every viewport');ok(ir.left+ir.width*405/512<cr.left,'visible artwork must not overlap the calorie text');
   ok(ir.left+ir.width*95/512>=0,'visible sphere stays on screen');ok(cr.right<=viewport+1,'calorie value stays on screen');
   eq(Math.round(orb.getBoundingClientRect().height),136);
   window.scrollTo(0,600);await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));near(header.getBoundingClientRect().top,0,1);window.scrollTo(0,0);
   for(const tab of ['exercise','body','kcal']){S.liteCalView=tab;switchView('data',{scrollBehavior:'instant'});for(const n of $$('.lite-calendar .lite-day>b')){const r=n.getBoundingClientRect();near(r.width,r.height,.1);eq(Math.round(r.width),22);}}
   switchView('settings',{scrollBehavior:'instant'});ok(getComputedStyle(header).display==='none');eq(getComputedStyle($('.shell')).paddingTop,'0px');
   switchView('meals',{scrollBehavior:'instant'});recipeOpen();ok(getComputedStyle(header).display==='none');eq(getComputedStyle($('.shell')).paddingTop,'0px');RECIPE.draft=null;renderMeals();
   switchView('today',{scrollBehavior:'instant'});ok(getComputedStyle(header).display!=='none');
  });
 }
}},{group:'core',name:'brand-identity-icons-and-offline-header',async run({page}){
 const p=await page();await p.check(async()=>{
  eq(document.title,'练好吃好');eq(document.querySelector('meta[name="apple-mobile-web-app-title"]').content,'练好吃好');
  eq($('.lite-eyebrow').textContent.trim(),'练好吃好');const headerImage=$('.ui-brand-mark');ok(headerImage.src.startsWith('data:image/png;base64,'));await headerImage.decode();eq(headerImage.naturalWidth,64);
  const manifest=await (await fetch('manifest.webmanifest')).json();eq(manifest.name,'练好吃好');eq(manifest.short_name,'练好吃好');eq(manifest.start_url,'./');eq(manifest.scope,'./');
  for(const icon of manifest.icons){ok(icon.src.includes('brand-'));const im=new Image();im.src=icon.src;await im.decode();eq(im.naturalWidth,Number(icon.sizes.split('x')[0]));eq(im.naturalHeight,im.naturalWidth);}
  switchView('settings');uiOpenSettings('about');const image=$('.ui-about-brand img');await image.decode();eq(image.naturalWidth,192);eq($('.ui-about-brand h2').textContent,'练好吃好');
  eq(APP_STORAGE.db,'fitdiary-lite');eq(SYNC_DEFAULTS.repo,'dietlog-lite-data');
 });
}}];
