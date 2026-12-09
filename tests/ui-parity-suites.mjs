const core=(name,fn)=>({group:'core',name:'parity-'+name,async run({page}){const p=await page();await p.check(fn);}});
export const uiParitySuites=[
 core('water-uses-live-exercise-adjusted-goal',async()=>{
  S.days={};S.date=today();S.settings.exerciseMode='custom';S.settings.exercisePct=50;
  renderToday();eq($('.energy-water-fill').style.height,'0%');eq($('.energy-progress-label').textContent,'已达成 0%');
  const day=getDay(today(),true);day.meals=[{type:'lunch',items:[itemFromFood(FOOD_IX['鸡蛋(全)'],150)]}];
  renderToday();const intake=dayMacros(day).kcal,before=computeTargets(today()).kcal;
  eq($('.energy-progress-label').textContent,'已达成 '+Math.round(intake/before*100)+'%');
  liteSetSessions(day,[{id:'water-test',label:'爬坡',met:5.5,min:60}]);renderToday();
  const after=computeTargets(today()).kcal;ok(after>before);near(Number($('.live-energy-orb').getAttribute('aria-valuenow')),intake/after*100);
  eq($('.energy-progress-label').textContent,'已达成 '+Math.round(intake/after*100)+'%');
  applyGrams(day.meals[0].items[0],day.meals[0].items[0].grams*(after*1.25/intake));renderToday();eq($('.energy-water-fill').style.height,'100%');eq($('.energy-progress-label').textContent,'已达成 125%');
 }),
 core('quick-add-retains-per-100g-and-serving-meaning',async()=>{
  openMeal('dinner',today());$('#btnAddManual').click();$('#btnCustomFood').click();
  $('#cfName').value='测试每100g食物';$('#cfKcal').value='200';$('#cfP').value='10';$('#cfC').value='20';$('#cfF').value='5';$('#cfGram').value='30';$('#btnCustomSave').click();
  let item=S.mealDraft.items.at(-1);eq(item.grams,30);eq(item.kcal,60);eq(item.p,3);eq(item.c,6);eq(item.f,1.5);
  $('#btnAddManual').click();$('#btnCustomFood').click();$('#cfBasis').value='serving';$('#cfBasis').dispatchEvent(new Event('change',{bubbles:true}));
  $('#cfName').value='测试每份食物';$('#cfKcal').value='114';$('#cfP').value='24';$('#cfGram').value='30';$('#btnCustomSave').click();
  item=S.mealDraft.items.at(-1);eq(item.grams,30);eq(item.kcal,114);eq(item.p,24);ok(item.unknownMacros.includes('c'));ok(item.unknownMacros.includes('f'));
 }),
 core('future-month-entry-and-submit-are-both-blocked',async()=>{
  S.liteMonth=today().slice(0,7);S.liteCalDate=today();renderData();ok($('[data-lite-month="1"]').disabled);
  const before=S.liteMonth;eq(liteMoveMonth(1),false);eq(S.liteMonth,before);
  liteOpenDatePicker('month');eq(liteApplyDatePicker('2099-01'),false);eq(S.liteMonth,before);ok($('#datePickerError').textContent.length>0);closeSheets();
 }),
 core('meal-stage-error-retry-and-nutrition-return',async()=>{
  openMeal('dinner',today());const stage=$('.ui-meal-input-stage'),height=stage.getBoundingClientRect().height;
  eq(height,216);liteMealInputMode('text');eq(stage.getBoundingClientRect().height,height);
  $('#mealText').value='水煮蛋50g';addFoodToDraft('水煮蛋',50,false);renderMealSheet();
  S.mealRequestKind='ai';S.mealMsg=alertHtml('bad','','模拟网络不可用');S.mealBusy=false;renderMealSheet();
  ok(stage.classList.contains('is-error'));ok(!$('#mealInputStatus').hidden);ok($('[data-meal-retry]'));eq(stage.getBoundingClientRect().height,height);
  liteMealInputMode('photo');ok(!stage.classList.contains('is-error'));eq($('#mealText').value,'水煮蛋50g');eq(S.mealDraft.items.length,1);eq(stage.getBoundingClientRect().height,height);
  S.mealBusy=true;liteRenderMealStatus();ok(stage.classList.contains('is-loading'));ok($('#btnMealSave').disabled);eq(stage.getBoundingClientRect().height,height);S.mealBusy=false;liteRenderMealStatus();
  liteOpenMealAdjust(0);ok($('#sheetMealAdjust').classList.contains('on'));eq($('#sheetMealAdjust h3').textContent,'修正营养成分');eq($('#mealAdjustBody input[aria-label="热量"]').id,'meal-adjust-0');
  $('[data-meal-adjust-back]').click();ok($('#sheetMeal').classList.contains('on'));eq(S.mealDraft.items.length,1);
 }),
 core('settings-use-approved-field-order-and-live-target-equation',async()=>{
  switchView('settings');uiOpenSettings('profile');eq($$('.ui-profile-group').length,2);eq($('.ui-profile-field .fl').textContent,'性别');ok($('[data-set="profile.age"]').previousElementSibling.textContent.includes('岁'));
  for(const key of ['macro','ai','sync','data','about']){uiOpenSettings(key);ok(!document.querySelector('[data-fold="'+key+'"]').hidden);ok($('.ui-child-header .icon-btn').querySelector('svg'));}
  uiOpenSettings('about');ok(/^v\d+\.\d+\.\d+ · \d{4}-\d{2}-\d{2}$/.test($('[data-fold="about"] .small p').textContent));
  uiOpenSettings('macro');const first=computeTargets(today());eq($('.ui-target-equation b').textContent,String(first.baseKcal));
  liteSetSessions(getDay(today(),true),[{id:'eq',label:'爬坡',met:5.5,min:60}]);uiRefreshTargetPresentation();eq($$('.ui-target-equation b')[2].textContent,String(computeTargets(today()).kcal));
  const select=$('[data-set="exerciseMode"]');select.value='none';applySetting(select);eq($$('.ui-target-equation b')[1].textContent,'0');
  uiOpenSettings('ai');eq($$('.ui-config-fields input, .ui-config-fields select')[0].id,'aiPreset');
  uiOpenSettings('sync');eq($('#btnSyncNow').textContent,'连接并同步');ok($('#btnSyncNow').closest('.ui-settings-footer'));ok($('#btnSyncDiag').closest('details'));
  uiOpenSettings('data');eq($$('.ui-backup-row').length,6);$('#btnImportFile').click();ok($('#sheetBackupPreview').classList.contains('on'));ok($('[data-backup-choose]'));closeSheets();
 }),
 core('selected-food-sheet-keeps-items-and-has-one-level-back',async()=>{
  openMeal('dinner',today());addFoodToDraft('水煮蛋',50,false);renderFoodSheet();openSheet('sheetFood');$('#liteFoodDone').click();ok(!$('#foodCart').hidden);ok($('#sheetFood').classList.contains('on'));eq($('#foodCart h3').textContent,'已选食物');
  const dest=liteBackDestination();eq(dest.key,'food-cart');dest.run();ok($('#foodCart').hidden);eq(S.mealDraft.items.length,1);ok($('#sheetFood').classList.contains('on'));
  $('#liteFoodDone').click();$('[data-lite-cart-done]').click();ok($('#sheetMeal').classList.contains('on'));eq(S.mealDraft.items.length,1);
 }),
];
