/* Production binding for the shared gallery controls and visual viewport. */
(()=>{
 const controls=new Map();let queued=false,frame=0,baseline=innerHeight;
 const optionsOf=select=>Array.from(select.options).map(o=>[o.value,o.textContent]);
 function labelOf(select){if(select.getAttribute('aria-label'))return select.getAttribute('aria-label');const p=select.closest('label')||select.parentElement,label=p?.querySelector('label,.fl');return (label?.textContent||Array.from(p?.childNodes||[]).filter(n=>n.nodeType===3).map(n=>n.textContent).join('')||p?.querySelector('span')?.textContent||'选择选项').trim();}
 function scan(){queued=false;for(const [native,entry]of controls){if(!native.isConnected){entry.control.destroy();controls.delete(native);}else entry.control.update(native.value,optionsOf(native));}
  document.querySelectorAll('select:not([data-ui-select])').forEach(native=>{
   native.dataset.uiSelect='true';const label=labelOf(native),root=document.createElement('div');native.before(root);root.append(native);native.hidden=true;native.tabIndex=-1;native.setAttribute('aria-hidden','true');
   const control=createSelectControl(root,{label,value:native.value,options:optionsOf(native),onChange:value=>{native.value=value;native.dispatchEvent(new Event('change',{bubbles:true}));},beforeOpen:()=>{const active=document.activeElement;if(active instanceof HTMLElement&&active.matches('input,textarea'))active.blur();control.update(native.value,optionsOf(native));}});controls.set(native,{root,control});
  });
 }
 function schedule(){if(!queued){queued=true;queueMicrotask(scan);}}
 function viewport(){const v=window.visualViewport,active=document.activeElement,editing=active instanceof HTMLElement&&active.matches('input:not([type=range]):not([type=checkbox]):not([type=radio]),textarea'),height=v?.height||innerHeight,scale=v?.scale||1;
  if(!editing&&scale<1.05)baseline=height;
  const open=editing&&scale<1.05&&Math.max(baseline-height,innerHeight-height-(v?.offsetTop||0))>100;
  document.documentElement.dataset.keyboardOpen=String(open);document.documentElement.style.setProperty('--app-visual-height',height+'px');document.documentElement.style.setProperty('--app-keyboard-inset',open?Math.max(0,innerHeight-height-(v?.offsetTop||0))+'px':'0px');
  cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!editing||scale>1.05)return;const el=document.activeElement;if(!(el instanceof HTMLElement)||!el.matches('input,textarea'))return;
   let top=v?.offsetTop||0,bottom=top+height;const sheet=el.closest('.sheet'),root=el.closest('#recordPage,#recipePage');
   const headers=sheet?sheet.querySelectorAll('.sheet-h'):root?root.querySelectorAll('.rd-header,.recipe-editor-head'):document.querySelectorAll('.topbar,.ui-child-header,.recipe-editor-head');for(const h of headers){const r=h.getBoundingClientRect();if(r.height&&r.top>=0&&r.top<height*.4)top=Math.max(top,r.bottom);}
   const footers=sheet?sheet.querySelectorAll('.sheet-f,.food-footer'):root?root.querySelectorAll('.rd-footer,.recipe-editor-footer,.ui-recipe-next'):document.querySelectorAll('.ui-settings-footer,.recipe-editor-footer,.ui-recipe-next');for(const f of footers){const r=f.getBoundingClientRect();if(r.height)bottom=Math.min(bottom,r.top);}
   let scroll=el.parentElement;while(scroll&&scroll!==document.body&&!(/auto|scroll/.test(getComputedStyle(scroll).overflowY)&&scroll.scrollHeight>scroll.clientHeight))scroll=scroll.parentElement;scroll=scroll&&scroll!==document.body?scroll:document.scrollingElement;const r=el.getBoundingClientRect();const area=scroll===document.scrollingElement?{top,bottom}:scroll.getBoundingClientRect();top=Math.max(top,area.top)+12;bottom=Math.min(bottom,area.bottom)-12;
   if(r.bottom>bottom)scroll.scrollTop+=r.bottom-bottom;else if(r.top<top)scroll.scrollTop-=top-r.top;
  });
 }
 function start(){scan();new MutationObserver(schedule).observe(document.body,{childList:true,subtree:true});document.addEventListener('focusin',viewport);document.addEventListener('focusout',()=>requestAnimationFrame(viewport));window.addEventListener('resize',viewport);window.visualViewport?.addEventListener('resize',viewport);window.visualViewport?.addEventListener('scroll',viewport);viewport();}
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start,{once:true});else start();
})();
