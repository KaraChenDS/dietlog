// Generated from the approved gallery exercise policy.
                                                                  
function validateWorkout(input             ){
 const name=input.name.trim(),min=Number(input.minutes),kcal=Number(input.kcal);
 if(!name||name.length>40)return {error:'请填写1–40字的运动名称'}         ;
 if(!input.minutes.trim()||!Number.isInteger(min)||min<1||min>600)return {error:'请输入1–600分钟的时长'}         ;
 if(!input.kcal.trim()||!Number.isFinite(kcal)||kcal<0||kcal>10000)return {error:'请输入0–10000千卡的消耗热量'}         ;
 return {entry:{name,min,kcal,kcalSource:'manual'         ,energyBasis:'active'         }};
}
// Explicit calories are authoritative. Old MET-only records retain their original estimate.
function sessionEnergy(session                                        ,legacyEstimate                                ){
 if(Object.hasOwn(session,'kcal'))return typeof session.kcal==='number'&&Number.isFinite(session.kcal)&&session.kcal>=0?session.kcal:null;
 if(!Number.isFinite(session.met)||!Number.isFinite(session.min)||(session.met??0)<=1||(session.min??0)<=0)return null;
 const value=legacyEstimate(session.met ,session.min );return Number.isFinite(value)&&value>=0?value:null;
}
