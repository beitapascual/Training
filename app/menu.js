'use strict';
const main=document.querySelector('#main');
const dialog=document.querySelector('#dialog');
const status=document.querySelector('#status');
const storage='mi-menu-local-v1';
const initial={logs:{},choices:{},weights:{},usual:{},hidden:[]};
const esc=value=>String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const parse=value=>new Date(value+'T12:00:00');
const stamp=value=>[value.getFullYear(),value.getMonth()+1,value.getDate()].map(part=>String(part).padStart(2,'0')).join('-');
const move=(value,n)=>{const date=parse(value);date.setDate(date.getDate()+n);return stamp(date);};
const sunday=value=>move(value,-parse(value).getDay());
const today=stamp(new Date());
const displayDay=value=>new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:'long'}).format(parse(value));
const format=new Intl.NumberFormat('es-ES',{maximumFractionDigits:1});
const norm=value=>value.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase();
const slots=['Desayuno','Media mañana','Comida','Merienda','Cena'];
const staples=[
 [['Chocapic',50,'g'],['Leche entera',null,'ml']],
 [['Bebida de avena',null,'ml'],['Chocobombs (una bolsa)',null,'g']],
 [],
 [['Leche entera',null,'ml'],['Chips Ahoy',null,'g']],
 []
];
const first={'2026-12-10':'tostada','2026-12-11':'arroz-pollo'};
const fixedDays=[0,1,2,3,4];
const metric=['kcal','Proteína (g)','Hidratos (g)','Grasa (g)'];
let data,page='menu',selected=today,week=sunday(today),timer;
function inform(message){
 status.textContent=message;
 clearTimeout(timer);
 timer=setTimeout(()=>status.textContent='',5500);
}
function save(change){
 const current=JSON.parse(localStorage.getItem(storage)||'null')||structuredClone(initial);
 change(current);
 localStorage.setItem(storage,JSON.stringify(current));
 data=current;
}
function btn(label,action,value='',primary=false){
 return '<button type="button" '+(primary?'class="primary" ':'')+'data-action="'+action+'" data-value="'+esc(value)+'">'+esc(label)+'</button>';
}
function show(title,contents){
 dialog.innerHTML='<div class="row spread"><h2>'+esc(title)+'</h2>'+btn('Cerrar','close')+'</div>'+contents;
 if(!dialog.open)dialog.showModal();
}
function bind(form,saveForm){
 form.addEventListener('submit',event=>{
  event.preventDefault();
  try{saveForm(new FormData(form));}
  catch(error){inform(error.message);}
 });
}
function changes(){
 document.querySelectorAll('nav button').forEach(button=>{
  if(button.dataset.page===page)button.setAttribute('aria-current','page');
  else button.removeAttribute('aria-current');
 });
 if(page==='menu')menu();
 else if(page==='diary')diary();
 else weights();
}
const blocked=r=>data.hidden.some(term=>[r.name,...Object.keys(r.items).map(id=>ingredients[id][0])].some(name=>norm(name).includes(norm(term))));
function plan(day){
 const weekday=parse(day).getDay();
 const explicit=data.choices[day]??first[day];
 if(explicit!==undefined)return recipes.find(r=>r.id===explicit&&!blocked(r));
 if(!fixedDays.includes(weekday))return;
 const pool=recipes.filter(r=>!blocked(r));
 const weekNumber=Math.round((Date.parse(sunday(day))-Date.parse('2026-12-06'))/604800000);
 const index=weekNumber*5+weekday;
 return pool[((index%pool.length)+pool.length)%pool.length];
}
const nutrition=recipe=>Object.entries(recipe.items).reduce((sum,[id,grams])=>sum.map((value,i)=>value+ingredients[id][i+1]*grams/100),[0,0,0,0]).map(value=>Math.round(value*10)/10);
const readNumbers=values=>metric.map((_,i)=>values.get('n'+i)===''?null:Number(values.get('n'+i)));
function macro(values){
 return values.map((value,i)=>value===null?'':format.format(i===0?Math.round(value):value)+(i===0?' kcal':i===1?' g proteína':i===2?' g hidratos':' g grasa')).filter(Boolean).join(' · ');
}
function weightPrompt(){
 return Object.keys(data.weights).some(day=>day>=sunday(today)&&day<=today)?'':'<section class="card row spread"><span>¿Quieres anotar tu peso esta semana?</span>'+btn('Registrar peso','weight')+'</section>';
}
function menu(){
 const days=Array.from({length:7},(_,i)=>move(week,i));
 main.innerHTML='<h1>Cenas de la semana</h1>'+weightPrompt()+'<section class="card row spread">'+btn('Anterior','week',-7)+'<span>Del '+esc(displayDay(week))+'</span>'+btn('Siguiente','week',7)+'</section>'+
 days.map(day=>{
  const recipe=plan(day);
  const dinners=(data.logs[day]||[]).filter(entry=>entry.slot===4);
  return '<article class="card '+(day===today?'featured':'')+'"><div class="row spread"><div><small class="muted">'+(day===today?'Hoy · ':day===move(today,1)?'Mañana · ':'')+esc(displayDay(day))+'</small><h2>'+esc(recipe?.name||'Cena libre')+'</h2>'+(recipe?'<p>'+recipe.minutes+' min · 1 persona</p>':'')+(dinners.length?'<p>Registrado · '+esc(dinners.map(item=>item.name).join(', '))+'</p>':'')+'</div><div class="row">'+(recipe?btn('Ver receta','recipe',day,true):btn('Anotar cena','dinner',day,true))+btn(recipe?'Cambiar':'Elegir receta','choose',day)+'</div></div></article>';
 }).join('')+'<details class="card"><summary>Preferencias de las propuestas</summary><p>Escribe ingredientes que quieres evitar, separados por comas. Las propuestas se eligen de un recetario de cenas de hasta 30 minutos.</p><form><label>Ingredientes a evitar<input name="hide" value="'+esc(data.hidden.join(', '))+'" placeholder="Ej. champiñones"></label><button>Guardar preferencias</button></form></details>';
 bind(main.querySelector('form'),values=>{
  save(next=>next.hidden=String(values.get('hide')).split(',').map(value=>value.trim()).filter(Boolean));
  menu();inform('Preferencias guardadas.');
 });
}
function recipeDetail(day){
 const recipe=plan(day);
 if(!recipe)return;
 const already=(data.logs[day]||[]).some(entry=>entry.recipe===recipe.id);
 show(recipe.name,'<p class="muted">'+recipe.minutes+' minutos · 1 persona</p><p class="macro">'+esc(macro(nutrition(recipe)))+' <small class="muted">Estimación por ración</small></p><h3>Ingredientes</h3><ul>'+Object.entries(recipe.items).map(([id,g])=>'<li>'+g+' g de '+esc(ingredients[id][0])+'</li>').join('')+'</ul><p class="muted">Revisa las etiquetas y posibles trazas en los productos envasados si tienes alergias.</p><h3>Preparación</h3><ol>'+recipe.steps.map(step=>'<li>'+esc(step)+'</li>').join('')+'</ol><div class="row">'+(already?btn('Ver cena registrada','diary-date',day):btn('Registrar esta ración','log-recipe',day,true))+'</div>');
}
function choose(day){
 show('Elegir cena','<form><label>Receta para el '+esc(displayDay(day))+'<select name="recipe"><option value="">Cena libre</option>'+recipes.filter(r=>!blocked(r)).map(r=>'<option value="'+r.id+'" '+(plan(day)?.id===r.id?'selected':'')+'>'+esc(r.name)+'</option>').join('')+'</select></label><p class="muted">La propuesta guarda lo que planeas cenar. El diario refleja lo que realmente comiste.</p><button class="primary">Guardar</button></form>');
 bind(dialog.querySelector('form'),values=>{
  save(next=>next.choices[day]=values.get('recipe'));
  dialog.close();changes();
 });
}
function insert(day,entry){
 save(next=>{const entries=next.logs[day]||[];next.logs[day]=[...entries.filter(item=>item.id!==entry.id),entry];});
}
function diary(){
 const entries=data.logs[selected]||[];
 const totals=metric.map((_,i)=>entries.some(entry=>entry.numbers[i]!==null)?entries.reduce((sum,entry)=>sum+(entry.numbers[i]??0),0):null);
 const incomplete=entries.some(entry=>entry.numbers.some(value=>value===null));
 main.innerHTML='<h1>Diario</h1><section class="card"><label>Fecha<input id="diary-date" type="date" value="'+esc(selected)+'" required></label><p class="macro">'+esc(macro(totals)||'Sin valores nutricionales registrados')+'</p><small class="muted">'+(incomplete?'Hay alimentos con datos pendientes. ':'')+'Los totales incluyen solo lo que hayas registrado.</small></section>'+
 slots.map((slot,i)=>'<section class="card"><div class="row spread"><h2>'+slot+'</h2>'+btn('Añadir','add',i)+'</div>'+entries.filter(entry=>entry.slot===i).map(entry=>'<div class="row spread"><div><b>'+esc(entry.name)+'</b><small class="muted">'+esc([entry.amount===null?'':format.format(entry.amount)+' '+entry.unit,macro(entry.numbers)].filter(Boolean).join(' · ')||'Sin valores')+'</small></div>'+btn('Editar','edit',entry.id)+'</div>').join('')+(staples[i].length?'<div class="row">'+staples[i].map(([name],j)=>btn(name,'usual',i+'-'+j)).join('')+'</div>':'')+'</section>').join('');
 main.querySelector('#diary-date').onchange=event=>{if(event.target.value){selected=event.target.value;diary();}};
}
function foodEntry(slot,entry,template){
 const suggested=template&&(data.usual[template[0]]||{name:template[0],amount:template[1],unit:template[2]});
 const item=entry||suggested;
 show(entry?'Editar registro':slots[slot],'<form><label>Alimento o plato<input name="name" required value="'+esc(item?.name)+'"></label><div class="fields"><label>Cantidad<input name="amount" type="number" step="any" min="0" value="'+esc(item?.amount)+'"></label><label>Unidad<select name="unit">'+['g','ml','ración'].map(unit=>'<option '+(unit===item?.unit?'selected':'')+'>'+unit+'</option>').join('')+'</select></label></div><label>Valores nutricionales<select name="basis"><option value="total">De toda la cantidad</option><option value="100" '+(item?.basis==='100'?'selected':'')+'>Por 100 g o 100 ml (según etiqueta)</option></select></label><div class="fields">'+metric.map((label,i)=>'<label>'+label+'<input name="n'+i+'" type="number" step="any" min="0" value="'+esc((item?.raw||item?.numbers)?.[i])+'"></label>').join('')+'</div><p class="muted">Puedes guardar el alimento y completar los valores más tarde.</p><div class="row"><button class="primary">Guardar</button>'+(entry?btn('Eliminar','delete',entry.id):'')+'</div></form>');
 bind(dialog.querySelector('form'),values=>{
  const name=String(values.get('name')).trim();
  if(!name)throw Error('Escribe un nombre.');
  const raw=readNumbers(values),basis=values.get('basis'),unit=values.get('unit');
  const amount=values.get('amount')===''?null:Number(values.get('amount'));
  if(basis==='100'&&raw.some(value=>value!==null)&&(amount===null||unit==='ración'))throw Error('Introduce la cantidad en gramos o mililitros.');
  const numbers=basis==='100'?raw.map(value=>value===null?null:Math.round(value*amount/10)/10):raw;
  const record={id:entry?.id||crypto.randomUUID(),slot,recipe:entry?.recipe,name,amount,unit,raw,basis,numbers};
  insert(selected,record);
  if(template)save(next=>next.usual[template[0]]={name,amount,unit,raw,basis});
  dialog.close();changes();
 });
}
function weights(){
 const weekRecords=Object.entries(data.weights).sort(([a],[b])=>b.localeCompare(a));
 main.innerHTML='<h1>Peso semanal</h1><section class="card"><form><div class="fields"><label>Fecha<input type="date" name="date" value="'+today+'" max="'+today+'" required></label><label>Peso (kg)<input type="number" name="kg" min="1" step="0.1" required></label></div><button class="primary">Guardar peso</button></form></section><section class="card"><h2>Historial</h2>'+(weekRecords.length?'<ul>'+weekRecords.map(([day,kg])=>'<li>'+esc(displayDay(day))+' · '+format.format(kg)+' kg</li>').join('')+'</ul>':'<p class="muted">Puedes registrar una medida por semana cuando te apetezca.</p>')+'</section>';
 bind(main.querySelector('form'),values=>{
  const day=values.get('date'),kg=Number(values.get('kg'));
  save(next=>{
   for(const date of Object.keys(next.weights))if(sunday(date)===sunday(day))delete next.weights[date];
   next.weights[day]=kg;
  });
  changes();inform('Peso guardado.');
 });
}
function go(next,day){
 if(day)selected=day;
 page=next;changes();
}
document.addEventListener('click',event=>{
 const button=event.target.closest('button');
 if(!button)return;
 try{
  if(button.dataset.page)return go(button.dataset.page);
  const {action,value}=button.dataset;
  switch(action){
   case 'close':dialog.close();break;
   case 'week':week=move(week,Number(value));menu();break;
   case 'recipe':recipeDetail(value);break;
   case 'choose':choose(value);break;
   case 'diary-date':dialog.close();go('diary',value);break;
   case 'log-recipe':{
    const recipe=plan(value);
    if(!(data.logs[value]||[]).some(entry=>entry.recipe===recipe.id))
     insert(value,{id:crypto.randomUUID(),slot:4,recipe:recipe.id,name:recipe.name,amount:1,unit:'ración',numbers:nutrition(recipe)});
    dialog.close();go('diary',value);inform('Cena registrada.');break;
   }
   case 'dinner':go('diary',value);foodEntry(4);break;
   case 'weight':go('weight');break;
   case 'add':foodEntry(Number(value));break;
   case 'edit':{
    const entry=data.logs[selected]?.find(item=>item.id===value);
    if(entry)foodEntry(entry.slot,entry);
    break;
   }
   case 'usual':{
    const [slot,index]=value.split('-').map(Number);
    foodEntry(slot,undefined,staples[slot][index]);break;
   }
   case 'delete':
    if(confirm('¿Eliminar este registro del diario?')){
     save(next=>next.logs[selected]=next.logs[selected].filter(item=>item.id!==value));
     dialog.close();changes();
    }
    break;
  }
 }catch(error){inform(error.message);}
});
try{data=JSON.parse(localStorage.getItem(storage)||'null')||structuredClone(initial);changes();}
catch{main.textContent='El navegador no ha podido abrir los datos de Mi menú.';}
