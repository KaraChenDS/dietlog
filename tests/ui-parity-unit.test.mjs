import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function lineFunction(name){const line=html.split('\n').find(x=>x.startsWith('function '+name+'('));assert.ok(line,name);return line;}
function context(){
 const c=vm.createContext({S:{liteMonth:'2026-12',liteCalDate:'2026-12-09'},renders:0,
 today:()=> '2026-12-09',parseDk:s=>new Date(s+'T12:00:00'),
 dk:d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')});
 vm.runInContext('function renderData(){renders++;}\n'+lineFunction('liteCanChooseMonth')+'\n'+lineFunction('liteMoveMonth'),c);
 return c;
}
test('production month navigation refuses the future, including year rollover',()=>{
 const c=context();assert.equal(vm.runInContext('liteMoveMonth(1)',c),false);assert.equal(c.S.liteMonth,'2026-12');assert.equal(c.renders,0);
 c.S.liteMonth='2026-11';assert.equal(vm.runInContext('liteMoveMonth(1)',c),true);assert.equal(c.S.liteCalDate,'2026-12-09');
 assert.equal(vm.runInContext('liteMoveMonth(1)',c),false);
 c.S.liteMonth='2025-12';assert.equal(vm.runInContext('liteMoveMonth(1)',c),true);assert.equal(c.S.liteMonth,'2026-01');
});
test('production boundary follows its supplied current month and rejects invalid values',()=>{
 const c=context();
 for(const expression of ['liteCanChooseMonth(2027,1)','liteCanChooseMonth(2026,13)','liteCanChooseMonth(2026,0)','liteCanChooseMonth(1899,12)','liteCanChooseMonth(2026,2,"2026-01-15")'])assert.equal(vm.runInContext(expression,c),false,expression);
 assert.equal(vm.runInContext('liteCanChooseMonth(2026,1,"2026-01-15")',c),true);
});
test('empty or in-flight meal cannot enter persistence',async()=>{
 const a=html.indexOf('async function saveMeal(){'),b=html.indexOf('async function delDayItem(',a);assert.ok(a>=0&&b>a);
 const c=vm.createContext({S:{pendingMeal:{date:'2026-12-09',type:'lunch'},mealDraft:{items:[]}},getDay:()=>{throw Error('Unexpected persistence access');}});
 vm.runInContext(html.slice(a,b),c);assert.equal(await vm.runInContext('saveMeal()',c),false);
 c.S.mealDraft.items=[{name:'synthetic item',kcal:10}];c.S.mealBusy=true;assert.equal(await vm.runInContext('saveMeal()',c),false);
});
