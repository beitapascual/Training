'use strict';
const main = document.querySelector('#main');
const nav = document.querySelector('#nav');
const dialog = document.querySelector('#detail');
const status = document.querySelector('#status');
const categories = ['Pierna','Flexibilidad','Abdominales','Escalada'];
const catalog = {
  'Sentadilla':'Coloca los pies a una anchura cómoda. Flexiona caderas y rodillas con los pies apoyados y vuelve a subir de forma controlada.',
  'Peso muerto rumano':'Con una pequeña flexión de rodillas, lleva la cadera hacia atrás y mantén la carga cerca de las piernas. Vuelve a erguirte extendiendo la cadera.',
  'Zancada':'Da un paso amplio, flexiona ambas rodillas con control y vuelve a la posición inicial. Alterna lados.',
  'Plancha':'Apoya antebrazos y puntas de los pies. Mantén el tronco alineado y respira de forma regular.',
  'Dead bug':'Túmbate boca arriba con rodillas y brazos elevados. Extiende un brazo y la pierna contraria con control y alterna.',
  'Flexores de cadera':'Adopta una posición de zancada con una rodilla apoyada. Lleva la pelvis suavemente hacia delante sin arquear la espalda.'
};
const escape = value => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const format = (date,options) => new Intl.DateTimeFormat('es-ES',options).format(date);
const key = date => [date.getFullYear(),date.getMonth()+1,date.getDate()].map(n=>String(n).padStart(2,'0')).join('-');
const fromKey = value => new Date(value+'T12:00:00');
const today = () => key(new Date());
const shift = (value,days) => {const date=fromKey(value);date.setDate(date.getDate()+days);return key(date);};
const monday = value => shift(value,-((fromKey(value).getDay()+6)%7));
const lastMonth = () => {const now=new Date();return key(new Date(now.getFullYear(),now.getMonth()-1,1)).slice(0,7);};
const monthLabel = value => format(fromKey(value+'-01'),{month:'long',year:'numeric'});
const nameKey = name => name.trim().toLocaleLowerCase('es');
const personalMode = window.FIT_MODE === 'personal';
const storageKey = 'mi-ritmo-personal:' + new URL('.',location.href).pathname;
const freshData = () => ({goals:[2,3,2,3],sessions:[],meals:[],dinners:{},recipes:[],routines:[],calorieGoal:null,reviews:{}});
let token = localStorage.getItem('mi-ritmo-session') || '';
let data, email, page='Hoy', date=today(), signup=false;
let noticeTimer;
function notify(message) {
  status.textContent=message;
  clearTimeout(noticeTimer);
  noticeTimer=setTimeout(()=>status.textContent='',6500);
}
async function api(path,method='GET',value) {
  if (!window.FIT_API && location.hostname.endsWith('.github.io'))
    throw Error('El servidor de cuentas todavía no está conectado.');
  const response=await fetch((window.FIT_API || '')+'/api/'+path,{
    method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(value?{'Content-Type':'application/json'}:{})},
    body:value?JSON.stringify(value):undefined
  });
  const result=await response.json();
  if (!response.ok) throw Error(result.error);
  return result;
}
async function save(change) {
  const next=structuredClone(data);
  change(next);
  if (personalMode) {
    const current=localStorage.getItem(storageKey);
    if(current!==null && JSON.stringify(data)!==current)
      throw Error('Hay cambios de otra pestaña. Recarga antes de guardar.');
    try {localStorage.setItem(storageKey,JSON.stringify(next));}
    catch {throw Error('El navegador no pudo guardar los cambios. Comprueba el espacio disponible.');}
  } else await api('data','PUT',{data:next,previous:data});
  data=next;
}
const submit = (form,action) => form.addEventListener('submit',async event=>{
  event.preventDefault();
  const button=event.submitter;
  if (button) button.disabled=true;
  const values=new FormData(form);
  try {await action(values,button);}
  catch(error) {notify(error.message);}
  finally {if(button) button.disabled=false;}
});
const button = (text,action,style='') => '<button type="button" class="'+style+'" data-action="'+action+'">'+text+'</button>';
function draw() {
  const account=document.querySelector('#account');
  account.innerHTML=personalMode?button('Copias','copies'):data?'<small>'+escape(email)+'</small>'+button('Salir','logout'):'';
  nav.innerHTML=data?['Hoy','Calendario','Rutinas','Comidas','Estadísticas','Revisión'].map(label=>'<button type="button" data-action="page" data-value="'+label+'" '+(page===label?'aria-current="page"':'')+'>'+label+'</button>').join(''):'';
  if (!data) return login();
  if (page==='Hoy' || page==='Calendario') return calendar();
  if (page==='Rutinas') return routinesPage();
  if (page==='Comidas') return meals();
  if (page==='Estadísticas') return statistics();
  review();
}
function validBackup(state) {
  const object = value => value && typeof value==='object' && !Array.isArray(value);
  const number = value => typeof value==='number' && Number.isFinite(value) && value>=0;
  const optionalNumber = value => value===null || number(value);
  const text = value => typeof value==='string';
  const dateValue = value => text(value) && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(fromKey(value).valueOf()) && key(fromKey(value))===value;
  const categoryList = value => Array.isArray(value) && value.every(i=>Number.isInteger(i)&&i>=0&&i<categories.length);
  const exercises = value => Array.isArray(value)&&value.every(item=>object(item)&&text(item.name)&&Array.isArray(item.sets)&&item.sets.every(set=>object(set)&&['kg','reps','rest'].every(field=>optionalNumber(set[field]))));
  return object(state)&&Array.isArray(state.goals)&&state.goals.length===4&&state.goals.every(n=>Number.isInteger(n)&&n>=0&&n<=7)&&
    Array.isArray(state.sessions)&&state.sessions.every(item=>object(item)&&text(item.id)&&dateValue(item.date)&&categoryList(item.categories)&&exercises(item.exercises))&&
    Array.isArray(state.meals)&&state.meals.every(item=>object(item)&&text(item.id)&&dateValue(item.date)&&text(item.name)&&optionalNumber(item.kcal))&&
    Array.isArray(state.recipes)&&state.recipes.every(item=>object(item)&&text(item.id)&&text(item.name)&&text(item.ingredients)&&text(item.steps))&&
    Array.isArray(state.routines)&&state.routines.every(item=>object(item)&&text(item.title)&&categoryList(item.categories)&&exercises(item.exercises))&&
    object(state.dinners)&&Object.values(state.dinners).every(text)&&object(state.reviews)&&Object.values(state.reviews).every(object)&&optionalNumber(state.calorieGoal);
}
function copies() {
  open('Copias de tus datos','<p>Los registros se guardan en este navegador. Exporta una copia para conservarlos si cambias de móvil o borras los datos del sitio.</p>'+button('Descargar copia','export-copy','primary')+'<form><label>Archivo de copia<input type="file" name="copy" accept=".json,application/json" required></label><p class="muted">Restaurar una copia sustituye los datos de este navegador.</p><button>Restaurar copia</button></form>');
  submit(dialog.querySelector('form'),async values=>{
    const file=values.get('copy');
    if(file.size>5_000_000) throw Error('La copia supera el tamaño permitido.');
    let copy;
    try {copy=JSON.parse(await file.text());} catch {throw Error('El archivo no contiene una copia válida.');}
    if(copy?.format!=='mi-ritmo' || copy.version!==1 || !validBackup(copy.data)) throw Error('El archivo no contiene una copia válida.');
    if(!confirm('¿Sustituir los datos de este navegador por los de esta copia?')) return;
    await save(next=>Object.assign(next,copy.data));
    dialog.close();draw();notify('Copia restaurada.');
  });
}
function exportCopy() {
  const blob=new Blob([JSON.stringify({format:'mi-ritmo',version:1,data},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob);
  const link=document.createElement('a');
  link.href=url;link.download='mi-ritmo-'+today()+'.json';
  document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function login() {
  main.innerHTML='<section class="login"><div class="hero"><h1>Tu entreno. Tu ritmo.</h1><p class="muted">Lleva tus entrenamientos, cenas y objetivos en un solo sitio.</p></div><form class="card"><h2>'+(signup?'Crear cuenta':'Iniciar sesión')+'</h2>'+(!window.FIT_API&&location.hostname.endsWith('.github.io')?'<p class="muted">El servidor de cuentas todavía no está conectado.</p>':'')+'<label>Correo electrónico<input name="email" type="email" autocomplete="email" required></label><label>Contraseña<input name="password" type="password" minlength="10" maxlength="256" autocomplete="'+(signup?'new-password':'current-password')+'" required></label>'+(signup?'<label>Código de invitación<input name="invite" required></label>':'')+'<div class="row actions"><button class="primary">'+(signup?'Crear cuenta':'Entrar')+'</button>'+button(signup?'Ya tengo cuenta':'Tengo una invitación','signup')+'</div></form></section>';
  submit(main.querySelector('form'),async values=>{
    const result=await api(signup?'signup':'login','POST',Object.fromEntries(values));
    token=result.token; email=result.email; data=result.data;
    localStorage.setItem('mi-ritmo-session',token);
    draw();
  });
}
function totals(value) {
  const start=monday(value), end=shift(start,7);
  return categories.map((_,i)=>new Set(data.sessions.filter(item=>!item.planned&&item.date>=start&&item.date<end&&item.categories.includes(i)).map(item=>item.date)).size);
}
function calendar() {
  const start=monday(date);
  const counts=totals(date);
  const days=Array.from({length:7},(_,i)=>shift(start,i));
  const sessions=data.sessions.filter(item=>item.date===date);
  const pending=page==='Hoy'&&!data.reviews[lastMonth()];
  const dinner=data.recipes.find(item=>item.id===data.dinners[date]);
  main.innerHTML='<section class="hero"><p class="muted">'+escape(format(fromKey(date),{weekday:'long',day:'numeric',month:'long'}))+'</p><h1>'+page+'</h1></section>'+(pending?'<div class="card row spread"><span>Ya puedes revisar '+escape(monthLabel(lastMonth()))+'</span><button data-action="page" data-value="Revisión">Abrir revisión</button></div>':'')+'<div class="row spread"><h2>Objetivos de la semana</h2>'+button('Editar objetivos','goals')+'</div><div class="grid goals">'+categories.map((name,i)=>'<article class="card"><h3>'+name+'</h3><div class="count">'+counts[i]+' <small>/ '+data.goals[i]+' días</small></div><progress aria-label="'+name+'" value="'+counts[i]+'" max="'+Math.max(1,data.goals[i])+'"></progress></article>').join('')+'</div>'+(page==='Calendario'?'<section class="card"><div class="row spread">'+button('Anterior','prev')+'<b>Semana del '+escape(format(fromKey(start),{day:'numeric',month:'long'}))+'</b>'+button('Siguiente','next')+'</div><div class="daybar">'+days.map(day=>'<button data-action="day" data-value="'+day+'" class="'+(day===date?'primary':'')+'"><small>'+escape(format(fromKey(day),{weekday:'short'}))+'</small>'+fromKey(day).getDate()+(data.sessions.some(item=>item.date===day)?' ·':'')+'</button>').join('')+'</div><label>Ir a una fecha<input id="goto" type="date" value="'+date+'"></label></section>':'')+
    '<section class="card"><div class="row spread"><h2>Actividades</h2>'+button('Añadir actividad','activity','primary')+'</div>'+(sessions.length?sessions.map(session=>'<article class="item"><div class="row spread"><b>'+session.categories.map(i=>categories[i]).join(' · ')+(session.planned?' · Prevista':'')+'</b><button data-action="activity" data-value="'+escape(session.id)+'">Editar</button></div><div class="row">'+session.exercises.map(exercise=>'<button data-action="exercise" data-value="'+escape(exercise.name)+'">'+escape(exercise.name)+'</button>').join('')+'</div>'+(session.notes?'<p>'+escape(session.notes)+'</p>':'')+'</article>').join(''):'<p class="muted">Aún no has registrado actividad este día.</p>')+'</section><section class="card"><div class="row spread"><h2>Cena</h2>'+button(dinner?'Cambiar cena':'Elegir cena','dinner')+'</div>'+(dinner?'<button data-action="recipe-detail" data-value="'+escape(dinner.id)+'">'+escape(dinner.name)+'</button>':'<p class="muted">Todavía no hay una cena elegida.</p>')+'</section>';
  main.querySelector('#goto')?.addEventListener('change',event=>{if(event.target.value){date=event.target.value;draw();}});
}
function open(title,contents) {
  dialog.innerHTML='<div class="row spread"><h2>'+title+'</h2>'+button('Cerrar','close')+'</div>'+contents;
  if(!dialog.open) dialog.showModal();
}
function goals() {
  open('Objetivos semanales','<form>'+categories.map((name,i)=>'<label>'+name+' (días)<input type="number" min="0" max="7" name="goal" value="'+data.goals[i]+'" required></label>').join('')+'<button class="primary">Guardar</button></form>');
  submit(dialog.querySelector('form'),async values=>{await save(next=>next.goals=values.getAll('goal').map(Number));dialog.close();draw();});
}
function setRow(set={}) {
  return '<div class="set-entry"><div class="set">'+[['Reps','reps',1],['Kg','kg',0],['Descanso (s)','rest',0]].map(([label,field,min])=>'<label>'+label+'<input type="number" min="'+min+'" step="'+(field==='kg'?'any':'1')+'" data-field="'+field+'" value="'+escape(set[field])+'"></label>').join('')+button('Quitar','remove-set')+'</div><label>Formato o duración de la serie<input type="text" class="set-target" value="'+escape(set.target)+'" placeholder="p. ej. 30–40 s por lado"></label></div>';
}
function exerciseRow(exercise={name:'',guide:'',sets:[{}]}) {
  return '<fieldset class="exercise"><legend>Ejercicio</legend><label>Nombre<input class="exercise-name" list="catalog" required value="'+escape(exercise.name)+'"></label><label>Bloque<input class="block" value="'+escape(exercise.block)+'"></label><label>Formato de carga<input class="load" value="'+escape(exercise.load)+'" placeholder="p. ej. kg por lado"></label><label>Cómo se realiza o notas de técnica<textarea class="guide">'+escape(exercise.guide)+'</textarea></label><div class="sets">'+exercise.sets.map(setRow).join('')+'</div><div class="row">'+button('Añadir serie','add-set')+button('Ver ficha','active-exercise')+button('Quitar ejercicio','remove-exercise')+'</div></fieldset>';
}
function activities(id,template) {
  const session=data.sessions.find(item=>item.id===id);
  const preset=session||template;
  const names=[...new Set([...Object.keys(catalog),...data.sessions.flatMap(item=>item.exercises.map(exercise=>exercise.name)),...(data.routines||[]).flatMap(item=>item.exercises.map(exercise=>exercise.name))])];
  open(session?'Editar actividad':template?escape(template.title):'Añadir actividad','<form><label>Fecha<input type="date" name="date" required value="'+(session?.date||date)+'"></label><label>Estado<select name="state"><option value="done">Hecha</option><option value="planned" '+((session?.planned||template)?'selected':'')+'>Prevista</option></select></label><fieldset><legend>Actividad</legend><div class="row">'+categories.map((name,i)=>'<label class="row"><input style="width:auto" type="checkbox" name="category" value="'+i+'" '+(preset?.categories.includes(i)?'checked':'')+'>'+name+'</label>').join('')+'</div></fieldset><datalist id="catalog">'+names.map(name=>'<option value="'+escape(name)+'"></option>').join('')+'</datalist><div id="exercise-rows">'+(preset?.exercises||[]).map(exerciseRow).join('')+'</div>'+button('Añadir ejercicio','add-exercise')+'<label>Notas de la sesión<textarea name="notes">'+escape(preset?.notes)+'</textarea></label><div class="row"><button class="primary">Guardar actividad</button>'+(session?'<button type="button" data-action="delete-session" data-value="'+escape(id)+'">Eliminar actividad</button>':'')+'</div></form>');
  submit(dialog.querySelector('form'),async values=>{
    const selected=values.getAll('category').map(Number);
    if(!selected.length) throw Error('Elige al menos una actividad.');
    const exercises=[...dialog.querySelectorAll('.exercise')].map(field=>({
      name:field.querySelector('.exercise-name').value.trim(),guide:field.querySelector('.guide').value.trim(),
      block:field.querySelector('.block').value.trim(),load:field.querySelector('.load').value.trim(),
      sets:[...field.querySelectorAll('.set-entry')].map(row=>({
        ...Object.fromEntries([...row.querySelectorAll('input[data-field]')].map(input=>[input.dataset.field,input.value===''?null:Number(input.value)])),
        target:row.querySelector('.set-target').value.trim()
      })).filter(set=>set.target||[set.reps,set.kg,set.rest].some(value=>value!==null))
    }));
    if(exercises.some(exercise=>!exercise.name)) throw Error('Escribe un nombre para cada ejercicio.');
    const record={id:session?.id || crypto.randomUUID(),date:values.get('date'),categories:selected,planned:values.get('state')==='planned',notes:values.get('notes'),exercises};
    await save(next=>{next.sessions=next.sessions.filter(item=>item.id!==record.id);next.sessions.push(record);});
    date=record.date;
    if(page==='Rutinas'||(page==='Hoy'&&date!==today()))page='Calendario';
    dialog.close();draw();notify('Actividad guardada.');
  });
}
function routinesPage() {
  const routines=data.routines||[];
  main.innerHTML='<section class="hero"><h1>Rutinas</h1></section><section class="card"><div class="row spread"><h2>Mis plantillas</h2>'+button('Importar rutinas','import-routines')+'</div>'+
    (routines.length?routines.map((routine,index)=>'<div class="item row spread"><div><b>'+escape(routine.title)+'</b><p class="muted">'+routine.exercises.length+' ejercicios · '+routine.exercises.reduce((total,exercise)=>total+exercise.sets.length,0)+' series</p></div><button data-action="routine" data-value="'+index+'">Usar rutina</button></div>').join(''):'<p class="muted">Importa tus plantillas para elegirlas al registrar una actividad.</p>')+'</section>';
}
function importRoutines() {
  open('Importar rutinas','<form><label>Archivo de rutinas<input type="file" name="routines" accept=".json,application/json" required></label><p class="muted">Se guardarán en tu cuenta. Puedes volver a importar el archivo para actualizar las plantillas con el mismo nombre.</p><button class="primary">Importar</button></form>');
  submit(dialog.querySelector('form'),async values=>{
    const file=values.get('routines');
    if(file.size>500000) throw Error('El archivo supera el tamaño permitido.');
    const incoming=parseRoutines(await file.text());
    await save(next=>{
      const byName=new Map((next.routines||[]).map(routine=>[nameKey(routine.title),routine]));
      for(const routine of incoming) byName.set(nameKey(routine.title),routine);
      next.routines=[...byName.values()];
    });
    dialog.close();draw();notify('Rutinas importadas.');
  });
}
function exerciseDetail(name,inside=false) {
  if(!name.trim()) return notify('Escribe el nombre del ejercicio.');
  const history=data.sessions.filter(session=>!session.planned).flatMap(session=>session.exercises.filter(exercise=>nameKey(exercise.name)===nameKey(name)).map(exercise=>({...exercise,date:session.date}))).sort((a,b)=>a.date.localeCompare(b.date));
  const guide=[...history].reverse().find(item=>item.guide)?.guide || Object.entries(catalog).find(([label])=>nameKey(label)===nameKey(name))?.[1];
  const weightFormat=[...history].reverse().find(item=>item.sets.some(set=>set.kg!==null))?.load||'';
  const weights=new Map();
  for(const entry of history) for(const set of entry.sets) if(set.kg!==null && (entry.load||'')===weightFormat) weights.set(entry.date,Math.max(weights.get(entry.date)??0,set.kg));
  const points=[...weights].slice(-12);
  const max=Math.max(1,...points.map(([,kg])=>kg));
  const coordinates=points.map(([,kg],i)=>[points.length===1?150:12+i*276/(points.length-1),105-90*kg/max]);
  const content='<p>'+escape(guide||'Puedes añadir indicaciones de técnica al guardar este ejercicio en una actividad.')+'</p><h3>Evolución del peso máximo por día</h3>'+(points.length?'<svg class="trend" viewBox="0 0 300 115" role="img" aria-label="Gráfico del peso máximo por día"><path d="M12 105H288" stroke="#b8c8bb"/><polyline fill="none" stroke="#226341" stroke-width="2" points="'+coordinates.map(pair=>pair.join(',')).join(' ')+'"/>'+coordinates.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="4" fill="#226341"/>').join('')+'</svg><ul class="entries">'+points.map(([day,kg])=>'<li>'+day+' · '+kg+' kg '+escape(weightFormat)+'</li>').join('')+'</ul>':'<p class="muted">Todavía no hay series con peso registrado.</p>')+
    '<h3>Últimos registros</h3>'+(history.length?'<ul class="entries">'+history.slice(-6).reverse().map(entry=>'<li>'+entry.date+' · '+(entry.sets.map(set=>[[set.reps===null?'':set.reps+' reps',set.target?escape(set.target):''].filter(Boolean).join(' · '),set.kg===null?'':set.kg+' kg '+escape(entry.load),set.rest===null?'':set.rest+' s de descanso'].filter(Boolean).join(' / ')).join(' · ')||'Sin series')+'</li>').join('')+'</ul>':'<p class="muted">Aún no has registrado este ejercicio.</p>');
  if(inside) {
    dialog.querySelector('#inline-exercise')?.remove();
    dialog.querySelector('form').insertAdjacentHTML('beforeend','<section id="inline-exercise" class="card"><h3>'+escape(name)+'</h3>'+content+'</section>');
    dialog.querySelector('#inline-exercise').scrollIntoView({block:'nearest'});
  } else open(escape(name),content);
}
function meals() {
  const logged=data.meals.filter(item=>item.date===date);
  const known=logged.filter(item=>item.kcal!==null);
  const kcal=known.reduce((sum,item)=>sum+item.kcal,0);
  main.innerHTML='<section class="hero"><h1>Comidas</h1><label>Fecha<input id="meal-date" type="date" value="'+date+'"></label></section><section class="card"><div class="row spread"><h2>Diario</h2>'+button('Añadir comida','meal','primary')+'</div><p>'+(known.length?kcal+' kcal registradas':'Sin calorías registradas')+(data.calorieGoal?' · objetivo '+data.calorieGoal+' kcal':'')+'</p><p class="muted">El total incluye solo las entradas con calorías. Puede ser un registro parcial del día.</p>'+logged.map(item=>'<div class="item row spread"><span>'+escape(item.name)+' · '+(item.kcal===null?'sin estimación':item.kcal+' kcal'+(item.estimated?' estimadas':''))+'</span><button data-action="meal" data-value="'+escape(item.id)+'">Editar</button></div>').join('')+'</section><section class="card"><div class="row spread"><h2>Recetas</h2>'+button('Añadir receta','recipe')+'</div>'+data.recipes.map(recipe=>'<div class="item row spread"><button data-action="recipe-detail" data-value="'+escape(recipe.id)+'">'+escape(recipe.name)+'</button><button data-action="recipe" data-value="'+escape(recipe.id)+'">Editar</button></div>').join('')+'</section>';
  main.querySelector('#meal-date').onchange=event=>{if(event.target.value){date=event.target.value;draw();}};
}
function meal(id) {
  const item=data.meals.find(entry=>entry.id===id);
  open(item?'Editar comida':'Añadir comida','<form><label>Plato y cantidad<input name="name" required value="'+escape(item?.name)+'" placeholder="Arroz del trabajo, un plato"></label><label>Calorías totales (opcional)<input name="kcal" type="number" min="0" value="'+escape(item?.kcal)+'"></label><div class="row"><label>Cantidad (g)<input name="grams" type="number" min="0" step="any"></label><label>Calorías por 100 g<input name="per100" type="number" min="0" step="any"></label></div><label class="row"><input style="width:auto" name="estimated" type="checkbox" '+(item?.estimated||!item?'checked':'')+'> Calorías estimadas</label><div class="row"><button class="primary">Guardar</button>'+(item?'<button type="button" data-action="delete-meal" data-value="'+escape(id)+'">Eliminar</button>':'')+'</div></form>');
  submit(dialog.querySelector('form'),async values=>{
    const manual=values.get('kcal'), grams=values.get('grams'), per100=values.get('per100');
    if((grams==='')!==(per100==='')) throw Error('Para calcular calorías, añade los gramos y las calorías por 100 g.');
    const record={id:item?.id||crypto.randomUUID(),date,name:values.get('name').trim(),kcal:grams!==''?Math.round(Number(grams)*Number(per100)/100):manual!==''?Number(manual):null,estimated:values.has('estimated')};
    if(!record.name)throw Error('Escribe el nombre del plato.');
    await save(next=>{next.meals=next.meals.filter(entry=>entry.id!==record.id);next.meals.push(record);});
    dialog.close();draw();
  });
}
function recipe(id) {
  const item=data.recipes.find(entry=>entry.id===id);
  open(item?'Editar receta':'Añadir receta','<form><label>Nombre<input name="name" required value="'+escape(item?.name)+'"></label><label>Raciones<input name="portions" type="number" min="1" value="'+(item?.portions||1)+'" required></label><label>Ingredientes y cantidades<textarea name="ingredients" required>'+escape(item?.ingredients)+'</textarea></label><label>Preparación<textarea name="steps" required>'+escape(item?.steps)+'</textarea></label><button class="primary">Guardar receta</button></form>');
  submit(dialog.querySelector('form'),async values=>{
    const record={id:item?.id||crypto.randomUUID(),...Object.fromEntries(values)};
    await save(next=>{next.recipes=next.recipes.filter(entry=>entry.id!==record.id);next.recipes.push(record);});
    dialog.close();draw();
  });
}
function dinner() {
  open('Elegir cena','<p class="muted">'+escape(format(fromKey(date),{weekday:'long',day:'numeric',month:'long'}))+'</p>'+(data.recipes.length?'<form><label>Receta<select name="recipe"><option value="">Sin cena planificada</option>'+data.recipes.map(item=>'<option value="'+escape(item.id)+'" '+(data.dinners[date]===item.id?'selected':'')+'>'+escape(item.name)+'</option>').join('')+'</select></label><button class="primary">Guardar</button></form>':'<p>Añade una receta para poder elegirla.</p>'+button('Añadir receta','recipe','primary')));
  const form=dialog.querySelector('form');
  if(form) submit(form,async values=>{
    await save(next=>{if(values.get('recipe'))next.dinners[date]=values.get('recipe');else delete next.dinners[date];});
    dialog.close();draw();
  });
}
function statistics() {
  const weeks=Array.from({length:6},(_,i)=>shift(monday(today()),-7*i));
  const names=[...new Set(data.sessions.flatMap(session=>session.exercises.map(exercise=>exercise.name)))].sort((a,b)=>a.localeCompare(b,'es'));
  main.innerHTML='<section class="hero"><h1>Estadísticas</h1></section><section class="card"><h2>Días de actividad por semana</h2>'+weeks.map(week=>'<div class="item"><b>'+escape(format(fromKey(week),{day:'numeric',month:'long'}))+'</b><p>'+totals(week).map((count,i)=>categories[i]+' '+count).join(' · ')+'</p></div>').join('')+'</section><section class="card"><h2>Historial por ejercicio</h2><div class="row">'+(names.length?names.map(name=>'<button data-action="exercise" data-value="'+escape(name)+'">'+escape(name)+'</button>').join(''):'<p class="muted">Añade ejercicios a tus actividades para ver su evolución.</p>')+'</div></section><section class="card"><h2>Calorías registradas</h2><form class="row"><label>Objetivo diario (kcal)<input type="number" name="goal" min="1" value="'+escape(data.calorieGoal)+'"></label><button>Guardar</button></form><p class="muted">Últimos siete días. Los totales pueden ser parciales.</p>'+Array.from({length:7},(_,i)=>shift(today(),-i)).map(day=>{
    const entries=data.meals.filter(item=>item.date===day && item.kcal!==null);
    return '<div class="item">'+escape(format(fromKey(day),{day:'numeric',month:'short'}))+' · '+(entries.length?entries.reduce((sum,item)=>sum+item.kcal,0)+' kcal'+(entries.some(item=>item.estimated)?' (incluye estimaciones)':''):'Sin dato')+'</div>';
  }).join('')+'</section>';
  submit(main.querySelector('form'),async values=>{await save(next=>next.calorieGoal=values.get('goal')?Number(values.get('goal')):null);draw();notify('Objetivo guardado.');});
}
function review() {
  const month=lastMonth(), saved=data.reviews[month]||{};
  const selected=data.sessions.filter(item=>!item.planned&&item.date.startsWith(month));
  const counts=categories.map((category,i)=>[category,new Set(selected.filter(item=>item.categories.includes(i)).map(item=>item.date)).size]);
  main.innerHTML='<section class="hero"><h1>Revisión mensual</h1><p class="muted">'+escape(monthLabel(month))+'</p></section><section class="card"><h2>Tu actividad</h2><p>'+counts.map(([name,count])=>name+' '+count+' días').join(' · ')+'</p></section><form class="card"><h2>Qué quieres mantener o cambiar</h2><label>¿Qué ejercicios quieres repetir o cambiar?<textarea name="exercise">'+escape(saved.exercise)+'</textarea></label><label>¿Te encajan tus objetivos semanales?<textarea name="frequency">'+escape(saved.frequency)+'</textarea></label><label>¿Qué cenas quieres mantener o sustituir?<textarea name="food">'+escape(saved.food)+'</textarea></label><label>Borrador editable<textarea id="draft" name="draft">'+escape(saved.draft)+'</textarea></label><div class="row"><button class="primary" value="save">Guardar revisión</button>'+(personalMode?'':'<button value="generate">Compartir resumen y generar borrador</button>')+'</div><p class="muted">'+(personalMode?'Escribe y guarda aquí los cambios que quieras probar el próximo mes.':'Al generar se comparten con el modelo los totales de actividad y tus respuestas. El borrador queda disponible para consultar y editar.')+'</p></form>';
  submit(main.querySelector('form'),async(values,clicked)=>{
    const record=Object.fromEntries(values);
    if(clicked.value==='generate') {
      const result=await api('review','POST',{month,counts,goals:data.goals,exercise:record.exercise,frequency:record.frequency,food:record.food});
      main.querySelector('#draft').value=result.draft;
      notify('Borrador generado. Puedes editarlo y guardarlo.');
      return;
    }
    await save(next=>next.reviews[month]=record);
    notify('Revisión guardada.');
  });
}
document.addEventListener('click',async event=>{
  const target=event.target.closest('button[data-action]');
  if(!target) return;
  const {action,value}=target.dataset;
  try {
    switch(action) {
      case 'copies': copies();break;
      case 'export-copy': exportCopy();break;
      case 'signup': signup=!signup;draw();break;
      case 'logout':
        await api('logout','POST').catch(()=>{});
        localStorage.removeItem('mi-ritmo-session');data=null;token='';email='';date=today();page='Hoy';signup=false;draw();break;
      case 'page': page=value;if(value==='Hoy')date=today();draw();break;
      case 'day': date=value;draw();break;
      case 'prev': case 'next': date=shift(date,action==='prev'?-7:7);draw();break;
      case 'close': dialog.close();break;
      case 'goals': goals();break;
      case 'routine': activities(undefined,data.routines?.[Number(value)]);break;
      case 'import-routines': importRoutines();break;
      case 'activity': activities(value);break;
      case 'exercise': exerciseDetail(value);break;
      case 'active-exercise': exerciseDetail(target.closest('fieldset').querySelector('.exercise-name').value,true);break;
      case 'add-exercise': dialog.querySelector('#exercise-rows').insertAdjacentHTML('beforeend',exerciseRow());break;
      case 'add-set': target.closest('fieldset').querySelector('.sets').insertAdjacentHTML('beforeend',setRow());break;
      case 'remove-set': target.closest('.set-entry').remove();break;
      case 'remove-exercise': target.closest('fieldset').remove();break;
      case 'delete-session':
        if(confirm('¿Eliminar esta actividad?')){await save(next=>next.sessions=next.sessions.filter(item=>item.id!==value));dialog.close();draw();}
        break;
      case 'meal': meal(value);break;
      case 'delete-meal':
        if(confirm('¿Eliminar esta comida?')){await save(next=>next.meals=next.meals.filter(item=>item.id!==value));dialog.close();draw();}
        break;
      case 'recipe': recipe(value);break;
      case 'dinner': dinner();break;
      case 'recipe-detail': {
        const item=data.recipes.find(entry=>entry.id===value);
        open(escape(item.name),'<p>'+escape(item.portions)+' raciones</p><h3>Ingredientes</h3><pre>'+escape(item.ingredients)+'</pre><h3>Preparación</h3><pre>'+escape(item.steps)+'</pre>');
        break;
      }
    }
  } catch(error) {notify(error.message);}
});
(async()=>{
  if(personalMode) {
    try {
      const stored=localStorage.getItem(storageKey);
      data=stored?JSON.parse(stored):freshData();
    } catch {
      main.textContent='No se han podido leer los registros de este navegador.';
      return;
    }
  } else if(token) {
    try {const result=await api('data');data=result.data;email=result.email;}
    catch(error){notify(error.message);}
  }
  draw();
})();
