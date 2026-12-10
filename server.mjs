import http from 'node:http';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const db = new DatabaseSync(process.env.FIT_DB || 'fit.sqlite');
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,password TEXT,salt TEXT,data TEXT);
CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,user_id INTEGER,expires INTEGER);
CREATE TABLE IF NOT EXISTS invites(code TEXT PRIMARY KEY);`);
for (const code of (process.env.FIT_INVITES || '').split(',').filter(Boolean))
  db.prepare('INSERT OR IGNORE INTO invites VALUES(?)').run(code);
db.exec('CREATE TABLE IF NOT EXISTS used_invites(code TEXT PRIMARY KEY)');
const hash = value => createHash('sha256').update(value).digest('hex');
const assets = {'/':'index.html','/index.html':'index.html','/app.js':'app.js','/routines.js':'routines.js','/style.css':'style.css','/config.js':'config.js','/manifest.webmanifest':'manifest.webmanifest','/icon.svg':'icon.svg'};
const types = {html:'text/html',js:'text/javascript',css:'text/css',webmanifest:'application/manifest+json',svg:'image/svg+xml'};
const empty = () => ({goals:[2,3,2,3],sessions:[],meals:[],dinners:{},recipes:[],calorieGoal:null,reviews:{}});
async function body(req) {
  let data = '';
  for await (const chunk of req) {
    data += chunk;
    if (data.length > 3_000_000) throw Error('La petición es demasiado grande.');
  }
  return JSON.parse(data || '{}');
}
const attempts = new Map();
const reviewRequests = new Map();
http.createServer(async (req,res) => {
  const path = new URL(req.url,'http://localhost').pathname;
  const send = (status,value) => { res.writeHead(status,{'Content-Type':'application/json','Cache-Control':'no-store'}); res.end(JSON.stringify(value)); };
  res.setHeader('X-Content-Type-Options','nosniff');
  const origin = req.headers.origin;
  if (origin && origin === process.env.FIT_ORIGIN) {
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods','GET, POST, PUT, OPTIONS');
    res.setHeader('Vary','Origin');
  }
  if (req.method==='OPTIONS') return send(204,null);
  try {
    if (req.method==='GET' && Object.hasOwn(assets,path)) {
      const file = assets[path];
      res.writeHead(200,{'Content-Type':types[file.split('.').at(-1)],'Cache-Control':'no-cache'});
      return res.end(await readFile(new URL('./app/'+file,import.meta.url)));
    }
    if (req.method==='POST' && ['/api/login','/api/signup'].includes(path)) {
      const {email,password,invite} = await body(req);
      const address = String(email || '').trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 254 || typeof password!=='string' || password.length<10 || password.length>256)
        return send(400,{error:'Introduce un correo válido y una contraseña de 10 a 256 caracteres.'});
      const now = Date.now();
      for (const [key,value] of attempts) if (value.until < now) attempts.delete(key);
      const key = req.socket.remoteAddress + '|' + address;
      const attempt = attempts.get(key) || {until:now+600_000,count:0};
      if (++attempt.count > 10) return send(429,{error:'Demasiados intentos. Prueba en unos minutos.'});
      attempts.set(key,attempt);
      if (path.endsWith('signup')) {
        if (typeof invite!=='string' || !db.prepare('SELECT code FROM invites WHERE code=? AND code NOT IN (SELECT code FROM used_invites)').get(invite))
          return send(403,{error:'La invitación no es válida o ya se usó.'});
        if (db.prepare('SELECT id FROM users WHERE email=?').get(address)) return send(409,{error:'Ese correo ya tiene una cuenta.'});
        const salt = randomBytes(16).toString('hex');
        db.exec('BEGIN');
        try {
          db.prepare('INSERT INTO users(email,password,salt,data) VALUES(?,?,?,?)').run(address,scryptSync(password,salt,64).toString('hex'),salt,JSON.stringify(empty()));
          db.prepare('INSERT INTO used_invites VALUES(?)').run(invite);
          db.exec('COMMIT');
        } catch (error) { db.exec('ROLLBACK'); throw error; }
      }
      const user = db.prepare('SELECT * FROM users WHERE email=?').get(address);
      const candidate = scryptSync(password,user?.salt || 'unknown-account',64);
      if (!user || !timingSafeEqual(candidate,Buffer.from(user.password,'hex'))) return send(401,{error:'Correo o contraseña incorrectos.'});
      attempts.delete(key);
      const token = randomBytes(32).toString('hex');
      db.prepare('DELETE FROM sessions WHERE expires<?').run(now);
      db.prepare('INSERT INTO sessions VALUES(?,?,?)').run(hash(token),user.id,now+30*86400000);
      return send(200,{token,email:user.email,data:JSON.parse(user.data)});
    }
    const token = /^Bearer ([a-f0-9]{64})$/.exec(req.headers.authorization || '')?.[1];
    const user = token && db.prepare('SELECT u.* FROM users u JOIN sessions s ON u.id=s.user_id WHERE s.token=? AND s.expires>?').get(hash(token),Date.now());
    if (!user) return send(401,{error:'Inicia sesión para continuar.'});
    if (path==='/api/data' && req.method==='GET') return send(200,{email:user.email,data:JSON.parse(user.data)});
    if (path==='/api/data' && req.method==='PUT') {
      const {data, previous} = await body(req);
      if (JSON.stringify(previous)!==user.data) return send(409,{error:'Hay cambios más recientes en otra sesión. Recarga antes de guardar.'});
      if (!data || !Array.isArray(data.sessions) || !Array.isArray(data.meals) || !Array.isArray(data.recipes) || data.goals?.length!==4 || !data.reviews || !data.dinners)
        return send(400,{error:'Los datos no tienen el formato esperado.'});
      const result = db.prepare('UPDATE users SET data=? WHERE id=? AND data=?').run(JSON.stringify(data),user.id,user.data);
      return result.changes ? send(200,{ok:true}) : send(409,{error:'Los datos cambiaron. Recarga antes de guardar.'});
    }
    if (path==='/api/logout' && req.method==='POST') {
      db.prepare('DELETE FROM sessions WHERE token=?').run(hash(token));
      return send(200,{ok:true});
    }
    if (path==='/api/review' && req.method==='POST') {
      if (!process.env.OPENAI_API_KEY) return send(503,{error:'El modelo todavía no está conectado. Puedes guardar tu revisión manualmente.'});
      const input = await body(req);
      if (JSON.stringify(input).length > 15000) return send(400,{error:'Acorta las respuestas antes de generar el borrador.'});
      const now = Date.now();
      if ((reviewRequests.get(user.id) || 0) > now-30000) return send(429,{error:'Espera unos segundos antes de generar otro borrador.'});
      reviewRequests.set(user.id,now);
      const result = await fetch('https://api.openai.com/v1/responses',{method:'POST',signal:AbortSignal.timeout(30000),headers:{Authorization:'Bearer '+process.env.OPENAI_API_KEY,'Content-Type':'application/json'},body:JSON.stringify({
        model:process.env.FIT_MODEL || 'gpt-4.1-mini',store:false,max_output_tokens:1300,
        instructions:'Responde en español. Redacta un borrador de entrenamiento y cenas para el nuevo mes según este resumen y estas respuestas. Mantén libertad de fechas. Respeta las preferencias de conservar rutinas o cenas. Presenta sugerencias concretas para que la persona las revise. No cambies objetivos calóricos.',
        input:JSON.stringify(input)
      })});
      if (!result.ok) return send(502,{error:'El modelo no respondió. Puedes volver a intentarlo.'});
      const answer = await result.json();
      const draft = answer.output?.flatMap(item=>item.content||[]).filter(item=>item.type==='output_text').map(item=>item.text).join('\n');
      return draft ? send(200,{draft}) : send(502,{error:'El modelo no devolvió un borrador.'});
    }
    send(404,{error:'Ruta no encontrada.'});
  } catch (error) {
    console.error(error.message);
    send(400,{error:'No se pudo completar la petición.'});
  }
}).listen(Number(process.env.PORT || 3000),'0.0.0.0');
