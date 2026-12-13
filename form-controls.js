// Generated shared select controller.
// Shared by the gallery and production. No application data or persistence lives here.
                                         
function createSelectControl(root            ,config                                                                                                      ){
 const doc=root.ownerDocument,id='ui-options-'+Math.random().toString(36).slice(2),button=doc.createElement('button');
 button.type='button';button.className='select-trigger';button.setAttribute('role','combobox');button.setAttribute('aria-label',config.label);button.setAttribute('aria-haspopup','listbox');root.classList.add('select-control');root.append(button);
 let value=config.value,options=config.options,choices               =[],open=false,active=0,list                    =null,observer                    =null,typing={text:'',at:0},destroyed=false;
 const caret='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m6 9 6 6 6-6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 const tick='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="m5 12 4 4L19 6" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
 function paintButton(){const text=options.find(([v])=>v===value)?.[1]||'请选择';const span=doc.createElement('span');span.textContent=text;if(!value&&text.startsWith('请选择'))span.className='placeholder';button.replaceChildren(span);button.insertAdjacentHTML('beforeend',caret);button.setAttribute('aria-expanded',String(open));}
 function reveal(){if(!list)return;const row=list.children[active]               ;if(!row)return;const top=row.offsetTop,bottom=top+row.offsetHeight;if(top<list.scrollTop)list.scrollTop=top;else if(bottom>list.scrollTop+list.clientHeight)list.scrollTop=bottom-list.clientHeight;}
 function measure(){if(!list)return;const r=root.getBoundingClientRect(),boundary=root.closest             ('.sheet-content,.mobile-scroll,.sheet-b,.rd-content,#recordPage,#recipePage'),v=boundary?.getBoundingClientRect()||{top:0,bottom:window.visualViewport?.height||innerHeight};
  const scale=r.height/(root.offsetHeight||r.height)||1,footer=!root.closest('.bottom-sheet,.sheet')?(root.closest('.flow-stack')?.querySelector             ('.flow-fixed-footer')||Array.from(doc.querySelectorAll             ('.ui-settings-footer,.recipe-editor-footer,.ui-recipe-next,.rd-footer')).find(e=>e.getBoundingClientRect().height>0))?.getBoundingClientRect():null;
  const bottom=Math.min(v.bottom,footer&&footer.height>0?footer.top:Infinity),below=(bottom-r.bottom)/scale-8,above=(r.top-v.top)/scale-8,useAbove=below<132&&above>below;
  list.classList.toggle('opens-above',useAbove);list.style.maxHeight=Math.max(44,Math.min(240,useAbove?above:below))+'px';reveal();
 }
 function highlight(){if(!list)return;button.setAttribute('aria-activedescendant',id+'-'+active);Array.from(list.children).forEach((e,i)=>e.classList.toggle('is-active',i===active));reveal();}
 function outside(e             ){if(!root.contains(e.target        ))close();}
 function escape(e              ){if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();button.focus({preventScroll:true});}}
 function scrolled(e      ){if(list?.contains(e.target        ))return;measure();}
 function close(){if(!open)return;open=false;root.classList.remove('is-open');list?.remove();list=null;observer?.disconnect();observer=null;button.removeAttribute('aria-controls');button.removeAttribute('aria-activedescendant');paintButton();doc.removeEventListener('pointerdown',outside,true);doc.removeEventListener('keydown',escape,true);doc.removeEventListener('scroll',scrolled,true);window.removeEventListener('resize',measure);}
 function choose(index       ){const choice=choices[index];if(!choice)return;value=choice[0];close();paintButton();button.focus({preventScroll:true});config.onChange(value);}
 function show(){if(destroyed||open)return;config.beforeOpen?.();choices=options.filter(([v,n])=>v!==''||!n.startsWith('请选择'));if(!choices.length)return;open=true;active=Math.max(0,choices.findIndex(([v])=>v===value));root.classList.add('is-open');paintButton();button.setAttribute('aria-controls',id);
  list=doc.createElement('div');list.id=id;list.className='select-options';list.setAttribute('role','listbox');list.setAttribute('aria-label',config.label);
  choices.forEach(([v,n],i)=>{const row=doc.createElement('button');row.type='button';row.id=id+'-'+i;row.tabIndex=-1;row.setAttribute('role','option');row.setAttribute('aria-selected',String(v===value));row.className=v===value?'is-selected':'';const span=doc.createElement('span');span.textContent=n;row.append(span);if(v===value)row.insertAdjacentHTML('beforeend',tick);row.addEventListener('pointerdown',e=>e.preventDefault());row.addEventListener('pointermove',()=>{if(active!==i){active=i;highlight();}});row.addEventListener('click',()=>choose(i));list .append(row);});root.append(list);measure();highlight();
  observer=new ResizeObserver(measure);const boundary=root.closest('.sheet-content,.mobile-scroll,.sheet-b,.rd-content,#recordPage,#recipePage');if(boundary)observer.observe(boundary);
  doc.addEventListener('pointerdown',outside,true);doc.addEventListener('keydown',escape,true);doc.addEventListener('scroll',scrolled,true);window.addEventListener('resize',measure);
 }
 button.addEventListener('click',()=>open?close():show());button.addEventListener('keydown',e=>{
  if(e.key==='Tab'){close();return;}
  if(['ArrowDown','ArrowUp','Home','End'].includes(e.key)){e.preventDefault();e.stopPropagation();if(!open){show();if(e.key==='End')active=choices.length-1;if(e.key==='Home')active=0;}else active=e.key==='Home'?0:e.key==='End'?choices.length-1:(active+(e.key==='ArrowDown'?1:-1)+choices.length)%choices.length;highlight();return;}
  if(open&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();choose(active);return;}
  if(e.key.length===1&&!e.ctrlKey&&!e.metaKey&&e.key!==' '){const now=Date.now();typing={text:(now-typing.at<700?typing.text:'')+e.key,at:now};if(!open)show();const i=choices.findIndex(([,n])=>n.toLocaleLowerCase().startsWith(typing.text.toLocaleLowerCase()));if(i>=0){e.preventDefault();active=i;highlight();}}
 });paintButton();
 return {button,close,update(nextValue       ,nextOptions               ){if(value===nextValue&&JSON.stringify(options)===JSON.stringify(nextOptions))return;close();value=nextValue;options=nextOptions;paintButton();},destroy(){close();destroyed=true;button.remove();}};
}
