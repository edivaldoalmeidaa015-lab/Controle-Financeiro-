#!/usr/bin/env node
// Índice dos relatórios em PDF, trancado com senha, para a Consulta de OMs buscar sozinha.
// O repositório é público: aqui só entram arquivos cifrados. A senha nunca entra no repositório.
//
// Como funciona:
//  - chave-publica.pem: tranca os lotes (quem acrescenta relatórios não precisa da senha);
//  - chave-privada.enc: chave que destranca os lotes, ela mesma trancada com a senha (PBKDF2 + AES-GCM);
//  - indice.json: lista dos lotes e as "impressões" (SHA-256) dos arquivos já lidos, para não ler de novo;
//  - lote-NNNN.enc: relatórios {at, dt, om, tp, nm, url}, cifrados com AES-GCM; a chave AES vai cifrada com RSA-OAEP.
//
// Uso:
//   node relatorios-cifra.js chaves <pasta> <senha>          cria o par de chaves (uma vez só)
//   node relatorios-cifra.js novos <pasta> <ids.txt>          mostra os ids (um por linha) que ainda não foram lidos
//   node relatorios-cifra.js lote <pasta> <relatorios.json>   acrescenta um lote ([{id, at, dt, om, tp, nm, url}])
//   node relatorios-cifra.js ler <pasta> <senha>              destranca tudo e mostra (para conferir)
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var ITER = 310000;
var b64 = function (b) { return Buffer.from(b).toString('base64'); }, de64 = function (s) { return Buffer.from(s, 'base64'); };
var marca = function (id) { return crypto.createHash('sha256').update('rel:' + String(id).trim()).digest('hex').slice(0, 24); };

function lerIndice(p) {
  var f = path.join(p, 'indice.json');
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : { versao: 1, lotes: [], vistos: [] };
}
function gravarIndice(p, ix) { ix.atualizado = new Date().toISOString(); fs.writeFileSync(path.join(p, 'indice.json'), JSON.stringify(ix, null, 1) + '\n'); }

var cmd = process.argv[2], pasta = process.argv[3], arg = process.argv[4];
if (!cmd || !pasta) { console.error('uso: chaves|novos|lote|ler <pasta> <arg>'); process.exit(1); }
fs.mkdirSync(pasta, { recursive: true });

if (cmd === 'chaves') {
  if (!arg || arg.length < 8) throw new Error('senha curta demais');
  if (fs.existsSync(path.join(pasta, 'chave-privada.enc'))) throw new Error('as chaves já existem');
  var par = crypto.generateKeyPairSync('rsa', { modulusLength: 3072 });
  var pkcs8 = par.privateKey.export({ type: 'pkcs8', format: 'der' });
  var sal = crypto.randomBytes(16), iv = crypto.randomBytes(12);
  var k = crypto.pbkdf2Sync(arg, sal, ITER, 32, 'sha256');
  var c = crypto.createCipheriv('aes-256-gcm', k, iv), d = Buffer.concat([c.update(pkcs8), c.final(), c.getAuthTag()]);
  fs.writeFileSync(path.join(pasta, 'chave-publica.pem'), par.publicKey.export({ type: 'spki', format: 'pem' }));
  fs.writeFileSync(path.join(pasta, 'chave-privada.enc'), JSON.stringify({ alg: 'PBKDF2-SHA256/AES-256-GCM', iter: ITER, sal: b64(sal), iv: b64(iv), d: b64(d) }) + '\n');
  gravarIndice(pasta, lerIndice(pasta));
  console.log('chaves criadas');
} else if (cmd === 'novos') {
  var vistos = new Set(lerIndice(pasta).vistos);
  fs.readFileSync(arg, 'utf8').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean)
    .forEach(function (id) { if (!vistos.has(marca(id))) console.log(id); });
} else if (cmd === 'lote') {
  var ix = lerIndice(pasta), vis = new Set(ix.vistos);
  var lista = JSON.parse(fs.readFileSync(arg, 'utf8'));
  var novos = [], marcas = [];
  lista.forEach(function (r) {
    var m = r.id ? marca(r.id) : null;
    if (m) { if (vis.has(m)) return; vis.add(m); marcas.push(m); }
    if (r.url) novos.push({ at: r.at || '', dt: r.dt || '', om: +r.om || 0, tp: r.tp || '', nm: r.nm || '', url: r.url });
  });
  if (novos.length) {
    var pub = crypto.createPublicKey(fs.readFileSync(path.join(pasta, 'chave-publica.pem')));
    var chave = crypto.randomBytes(32), iv2 = crypto.randomBytes(12);
    var c2 = crypto.createCipheriv('aes-256-gcm', chave, iv2);
    var dd = Buffer.concat([c2.update(JSON.stringify(novos)), c2.final(), c2.getAuthTag()]);
    var kc = crypto.publicEncrypt({ key: pub, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, chave);
    var n = ix.lotes.length + 1, nome = 'lote-' + String(n).padStart(4, '0') + '.enc';
    while (ix.lotes.indexOf(nome) >= 0 || fs.existsSync(path.join(pasta, nome))) nome = 'lote-' + String(++n).padStart(4, '0') + '.enc';
    fs.writeFileSync(path.join(pasta, nome), JSON.stringify({ k: b64(kc), iv: b64(iv2), d: b64(dd) }) + '\n');
    ix.lotes.push(nome);
  }
  ix.vistos = ix.vistos.concat(marcas);
  gravarIndice(pasta, ix);
  console.log(novos.length + ' relatórios novos; ' + marcas.length + ' arquivos marcados como lidos');
} else if (cmd === 'ler') {
  var e = JSON.parse(fs.readFileSync(path.join(pasta, 'chave-privada.enc'), 'utf8'));
  var kk = crypto.pbkdf2Sync(arg, de64(e.sal), e.iter, 32, 'sha256'), bb = de64(e.d);
  var dc = crypto.createDecipheriv('aes-256-gcm', kk, de64(e.iv)); dc.setAuthTag(bb.subarray(bb.length - 16));
  var priv = crypto.createPrivateKey({ key: Buffer.concat([dc.update(bb.subarray(0, bb.length - 16)), dc.final()]), format: 'der', type: 'pkcs8' });
  var tudo = [];
  lerIndice(pasta).lotes.forEach(function (nm) {
    var L = JSON.parse(fs.readFileSync(path.join(pasta, nm), 'utf8'));
    var ch = crypto.privateDecrypt({ key: priv, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING, oaepHash: 'sha256' }, de64(L.k));
    var b2 = de64(L.d), d2 = crypto.createDecipheriv('aes-256-gcm', ch, de64(L.iv)); d2.setAuthTag(b2.subarray(b2.length - 16));
    tudo = tudo.concat(JSON.parse(Buffer.concat([d2.update(b2.subarray(0, b2.length - 16)), d2.final()]).toString('utf8')));
  });
  console.log(JSON.stringify(tudo));
} else { console.error('comando desconhecido'); process.exit(1); }
