/*
 * Consulta de OMs: monta os dados do painel a partir das planilhas do Manusis
 * (OMs, consumo de materiais e pendências; base única ou arquivos separados, de um ou vários anos).
 * Roda no navegador (window.ConsultaDados) e no Node (scripts/gerar-consulta.js).
 * Arquivos depois na lista prevalecem: a OM e a pendência pelo número, o consumo pela OM inteira.
 */
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.ConsultaDados = fabrica();
})(this, function () {
  'use strict';

  // ---- segunda leitura do serviço executado -----------------------------------------
  // A conferência do Painel de Turbinas lê "substituído / trocado". Aqui, para cada peça consumida que
  // ficou sem troca no texto, procura a peça (pelo nome ou apelido: anel coletor = slip) com um verbo
  // de troca ou instalação na mesma frase ("instalar um slip novo", "instalado botoeiras").
  // Segunda leitura do serviço executado: a peça consumida aparece no texto junto de um verbo de troca/instalação?
  function semAc(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
  // apelidos: o nome do almoxarifado × como o técnico escreve
  var APELIDOS = [
    [/ANEL COLETOR|SLIP/, ['slip', 'anel coletor', 'coletor']],
    [/ESCOVA/, ['escova']],
    [/BATERIA/, ['bateria', 'banco de bateria', 'baterias']],
    [/ENCODER|CODIFICADOR/, ['encoder', 'enconder', 'encorder', 'encolder', 'encode', 'codificador']],
    [/MANG|HOSE/, ['mangueira', 'mangote', 'hose']],
    [/ACELEROMETRO|ACCLRM/, ['acelerometro', 'sensor de vibracao']],
    [/BOTOEIRA/, ['botoeira', 'botoeiras', 'controle da talha']], [/GUINCHO|TALHA/, ['talha', 'guincho']],
    [/FUSIVEL/, ['fusivel', 'fusiveis']], [/PORTA[- ]?FUSIVE/, ['porta fusivel', 'porta-fusivel', 'porta fusiveis', 'porta-fusiveis', 'portas fusiveis', 'portas-fusiveis', 'portas fusivel', 'porta fusives']],
    [/DISJUNTOR/, ['disjuntor']],
    [/CONTATOR|CONTACTOR/, ['contator', 'contatora', 'contactor', 'contactora']], [/CHAVE AUXILIAR|CONTATO AUXILIAR/, ['contato auxiliar', 'chave auxiliar']], [/CABO BAT|JUMPER/, ['jump', 'jumper']],
    [/RELE\b/, ['rele']],
    [/FILTRO|FILTER|ELEMENTO FILTRANTE/, ['filtro', 'filter', 'elemento filtrante']],
    [/ROLAMENTO|BEARING/, ['rolamento', 'bearing']],
    [/MOTOR/, ['motor']],
    [/PASTILHA|PUCK|LONA/, ['pastilha', 'pucks', 'puck', 'lona']],
    [/FREIO|BRAKE/, ['freio', 'brake']],
    [/RESPIRADOR|RESPIRO|DESSECANTE/, ['respirador', 'respiro', 'dessecante', 'silica']],
    [/CARREGADOR/, ['carregador']],
    [/FONTE/, ['fonte']],
    [/ANEMOMETRO|ULTRASS/, ['anemometro', 'sensor de vento', 'ultrassonico']],
    [/BIRUTA|WIND VANE/, ['biruta', 'wind vane']],
    [/LAMPADA|LUMINARIA|REFLETOR|AVIATION|BALIZAMENTO/, ['lampada', 'luminaria', 'refletor', 'aviation', 'balizamento', 'iluminacao']],
    [/VALVULA/, ['valvula']],
    [/BOMBA/, ['bomba']],
    [/VENTILADOR|VENTOINHA|EXAUSTOR/, ['ventilador', 'ventoinha', 'exaustor', 'cooler']],
    [/TERMOSTATO/, ['termostato']], [/PRESSOSTATO/, ['pressostato']], [/RESISTENCIA|AQUECEDOR/, ['resistencia', 'aquecedor']],
    [/UPS|NOBREAK/, ['ups', 'nobreak']], [/TOMADA/, ['tomada']], [/CABO/, ['cabo', 'chicote']], [/CONECTOR/, ['conector']],
    [/PLACA|CARTAO|\bW[A-Z]{3}\b|\bAE[A-Z]{2}\b/, ['placa', 'cartao']],
    [/SHUNT/, ['shunt']], [/TIRISTOR|THYRISTOR/, ['tiristor', 'thyristor']], [/IGBT/, ['igbt']],
    [/ACUMULADOR/, ['acumulador']], [/HIDRAUL|UNIDADE POTENCIA HID|HPU/, ['hpu', 'unidade hidraulica']],
    [/TRAVA/, ['trava']], [/PARAFUSO/, ['parafuso']], [/VEDA|O RING|ORING|RETENTOR|GAXETA/, ['vedacao', 'o-ring', 'oring', 'retentor', 'gaxeta', 'anel de vedacao']],
    [/SENSOR/, ['sensor']], [/CHAVE FIM|FIM DE CURSO|LIMIT SWITCH/, ['fim de curso', 'limit switch', 'chave fim']],
    [/TRANSFORMADOR|TOROID/, ['transformador', 'trafo', 'toroide', 'toroidal']], [/FIM CURSO.*DESG|INDICADOR (DE )?DESGASTE|SENSOR.*(PASTILHA|DESGASTE)/, ['sensor de pastilha', 'sensor da pastilha', 'sensor das pastilhas', 'sensor de desgaste', 'sensor da brake pad', 'sensor de brake pad', 'sensor brake pad']], [/ESCOTILHA/, ['escotilha', 'tampa de acesso', 'tampa do hub', 'tampa de acesso ao hub']], [/TRAVA DISCO|ROTOR LOCK/, ['rotor lock', 'trava do rotor']]
  ];
  var GENERICAS = /^(motor|sensor|placa|cabos|rotor|disco|eixo|axis|blade|flange|gearbox|multiplicadora|conversor|motores|eletrico|eletrica|conjunto|conj|kit|para|com|sem|unidade|peca|pecas|material|modulo|tipo|modelo|ref|cod|novo|nova|preto|branco|vermelho|azul|base|alta|baixa|media|pol|mm|metro|metros|gerador|pitch|sistema|drive|tamanho|temperatura|topbox|classe|protecao|elemento|eletrico|reparo|vermelho|preto|import|controle|control|comunic|tensao|kcmil|montagem|direcao|linha|energia|plana|inferior|superior|lenta|sintetica|sintetico|microns|pressao|corrente|nominal|longo|auxiliar|refrig|polos|assem|universal|potencia|externo|interno|graus|metal|power|fluido|painel|montado|montada|angular|angulo|alimen|instalacao|barra|fixacao|cobertura|curso|central|progresivo|alivio|programavel|bypass|porta|portas|plugue|eletr|cable|abertura|guinada|ferro|folha|curto|haste|branca|ceramico|atraso|diametro|quatro|alcas|fileiras|chave|chaves|queda|falha|pontos|direito|esquerdo|traseiro|dianteiro|tempo|formato|multipla|aplic|completo|mudanca|contra|plastico|borracha|espuma|nylon|water|suporte|caixa|torre|reposicao|galvanizado|aplicacao)$/;
  // verbos e marcas de troca/instalação (com erros comuns de digitação)
  var VERBO = /substitu|subistitu|sustitu|troc(?!ador)|instal|(?<!re)colocad|coloquei|colocamos|(?<!re)colocac|aplicad|aplicamos|repost|reposic|inserid|swap|efetuad[oa] a troca|feit[oa] a troca|realizad[oa] a troca/;
  // apelidos genéricos só valem quando são o nome principal da peça (as 2 primeiras palavras):
  // "ENCODER CODIFICADOR MOTOR PITCH" não é motor
  var CABECA = /^(MOTOR|SENSOR|CABO|CONECTOR|FREIO|VALVULA|BOMBA|FONTE|FILTRO|FUSIVEL|PARAFUSO|TRAVA|RELE)/;
  function apelidosDe(nome) {
    var N = String(nome || '').toUpperCase(), desc = N.replace(/^[A-Z0-9_.]+(?:-\d{3,5}[A-Z]?)?-/, '').trim();
    var cab = desc.split(/\s+/).slice(0, 2).join(' '), out = [];
    var add = function (w) { if (out.indexOf(w) < 0) out.push(w); };
    // placa com código (AEPS, WEPA, WECA…): só o código identifica a peça certa
    var cod = desc.match(/\b(W[A-Z]{3}|AE[A-Z]{2})\b/g);
    if (cod && /PLACA|MODULO|CARTAO|CONJUNTO PLACA/.test(desc)) { cod.forEach(function (c) { add(c.toLowerCase()); }); return out; }
    APELIDOS.forEach(function (a) {
      if (!a[0].test(desc)) return;
      var src = a[0].source.replace(/\\b/g, '');
      if (CABECA.test(src) && !a[0].test(cab)) return;
      a[1].forEach(add);
    });
    // palavras do nome, no singular também ("FUSIVEIS" acha "fusível", "ROLAMENTOS" acha "rolamento")
    semAc(desc).split(/[^a-z]+/).forEach(function (w) {
      if (w.length < 5 || GENERICAS.test(w)) return;
      if (PECAS_TODAS.indexOf(w) >= 0 && out.indexOf(w) < 0 && semAc(cab).split(/[^a-z]+/).indexOf(w) < 0) return; // "CONJ MANG … FILTRO": filtro não é esta peça
      add(w);
      var sg = w.replace(/eis$/, 'el').replace(/ais$/, 'al').replace(/oes$/, 'ao').replace(/([^s])s$/, '$1');
      if (sg !== w && sg.length >= 5 && !GENERICAS.test(sg)) add(sg);
    });
    // código do modelo: "MONITOR VIBRACAO PCH1026" — o técnico escreve "a PCH"
    (desc.match(/\b[A-Z]{3,}(?=\d)/g) || []).forEach(function (c) { if (!/^(DIN|ISO|NBR|AWG|MOM|MRE|MCO|BAT)$/.test(c)) add(c.toLowerCase() + '#'); });
    // disjuntor principal (690 V, milhares de ampères) é o Q1
    if (/DISJUNTOR/.test(desc) && /\b\d{4}\s?A\b/.test(desc)) add('q1');
    return out;
  }
  // nomes que só indicam que a peça pode ter sido citada (não confirmam troca): "módulo do guincho" × botoeira
  var APELIDOS_CITA = [[/BOTOEIRA/, ['guincho', 'talha']], [/\bRET\b/, ['retentor', 'retencao']], [/ESCOVA/, ['slip', 'anel coletor']], [/ANEL COLETOR|SLIP/, ['escova']]];
  function apelidosCita(nome) {
    var N = String(nome || '').toUpperCase(), out = apelidosDe(nome).slice();
    APELIDOS_CITA.forEach(function (a) { if (a[0].test(N)) a[1].forEach(function (w) { if (out.indexOf(w) < 0) out.push(w); }); });
    return out;
  }
  // grande corretiva (troca de HSS, gearbox, gerador, pós-work): as peças vão no pacote, sem nome no texto
  var GRANDE = /substitui\w*\s+(d[oa]s?\s+)?(eixo\s+(d[oa]\s+)?)?(hss|gearbox|gbx|gerador|main\s?shaft|main\s?bearing|pitch\s?bearing|multiplicadora|rolamento principal|eixo principal|blade|pa)\b|troca\s+d[eo]\s+(hss|gearbox|gbx|gerador)|grande corretiva|p[oó]s[- ]?work|pr[eé][- ]?work|\bhtn\b/i;
  // o texto cita a peça (apelido) num trecho que também tem verbo de troca/instalação?
  var PECAS_TODAS = [];
  APELIDOS.forEach(function (a) { a[1].forEach(function (w) { if (PECAS_TODAS.indexOf(w) < 0) PECAS_TODAS.push(w); }); });
  ['pino', 'retentor', 'eixo', 'tampa', 'case', 'redutor', 'acoplamento', 'mola', 'sapata', 'caliper', 'disco'].forEach(function (w) { if (PECAS_TODAS.indexOf(w) < 0) PECAS_TODAS.push(w); });
  PECAS_TODAS.sort(function (a, b) { return b.length - a.length; });
  // coisas que não são peça mas podem ser "o mesmo / a mesma" (máquina, turbina, sistema…)
  var BLOQ = /^(maquina|turbina|wtg|sistema|axis|axi|falha|atividade|equipe|tecnico|hub|nacele|torre|area|plataforma)s?$/;
  var PECA_RE = new RegExp('\\b(?:maquina|turbina|wtg|sistema|axis|axi|falha|atividade|equipe|tecnico|hub|nacele|torre|area|plataforma|w[a-z]{3}|ae[a-z]{2}|' + PECAS_TODAS.map(function (w) { return w.replace(/[-]/g, '\\$&'); }).join('|') + ')s?\\b', 'g');
  // posição da palavra no texto só no começo de palavra ("cabo" não acha "acabou")
  function achar(t, w, de) {
    var p = de == null ? -1 : de - 1, exato = w.charAt(w.length - 1) === '#';
    if (exato) w = w.slice(0, -1); // código de modelo ("pch#"): palavra inteira
    while ((p = t.indexOf(w, p + 1)) >= 0) if ((!p || !/[a-z]/.test(t.charAt(p - 1))) && (!exato || !/[a-z]/.test(t.charAt(p + w.length)))) return p;
    return -1;
  }
  // frases do texto com a posição de cada uma (para mostrar o trecho original)
  function frasesDe(t) {
    var out = [], re = /[.;!?\n|]+|(?=usuario:)|(?=utilizador:)|(?=user:)/g, a = 0, m;
    while ((m = re.exec(t))) { if (m.index > a) out.push([a, m.index]); a = m.index + m[0].length; if (!m[0].length) re.lastIndex++; }
    if (a < t.length) out.push([a, t.length]);
    return out;
  }
  // trecho do texto original em volta da posição p (no máximo ~220 letras), sem o cabeçalho "Usuário… Data…"
  function trechoDe(orig, a, b, p) {
    var ini = a, fim = b;
    if (fim - ini > 220) {
      ini = Math.max(a, p - 100); fim = Math.min(b, ini + 220);
      // corta em espaço, sem partir palavra
      if (ini > a) { var e1 = orig.indexOf(' ', ini); if (e1 > 0 && e1 < p) ini = e1 + 1; }
      if (fim < b) { var e2 = orig.lastIndexOf(' ', fim); if (e2 > p) fim = e2; }
    }
    var s = orig.slice(ini, fim).replace(/^\s*(usu[aá]rio|utilizador|user)\s*:.*?data\s*:\s*\d{2}\/\d{2}\/\d{4}\s*\d{2}:\d{2}/i, '').replace(/\s+/g, ' ').trim();
    return (ini > a ? '…' : '') + s + (fim < b ? '…' : '');
  }
  /**
   * Lê o serviço executado para uma peça consumida. Devolve { s, tx }:
   *  s = 'troca'  o texto cita a peça com verbo de troca/instalação (tx: o trecho)
   *      'citada' o texto cita a peça, mas sem dizer claramente que trocou (tx: o trecho) — conferir
   *      'nao'    o texto não cita a peça
   *      'vazio'  serviço executado em branco
   *      'semNome' o nome do material não permite procurar no texto — conferir
   */
  // O verbo de troca perto da peça é mesmo dela? Não vale quando:
  //  - o verbo vem antes e tem outro objeto: "substituição do graxeiro do pitch bearing", "instalado meia lua no rolamento"
  //  - o verbo vem depois e tem objeto próprio: "vazamento pela base do manômetro e substituição do porta fusível"
  var VERBO_G = new RegExp('(?:' + VERBO.source + ')[a-z]*', 'g');
  var ARTIGOS = /^(d?[oa]s?|de|que|um|uma|uns|umas|\d+|\d+[a-z]?|todos|todas|todo|toda|novo|nova|novos|novas|seu|sua|seus|suas|ambos|ambas|01|02|03|04|05|06)$/;
  var QUALIF_OBJ = /^(pitch|yaw|main|hss|axis|axi|gbx|gearbox|gerador|hub|nacele|top|box|topbox|power|potencia|comunicacao|fase|terra|linha|ups)$/;
  var NAO_OBJ = /^(e|ou|na|no|nas|nos|em|com|sem|pois|que|foi|foram|apos|mas|porem|porque|devido|para|pela|pelo|ja|onde|quando|novamente|tambem|realizad\w*|feit[oa]s?|sanad\w*|ok|normal\w*|corretamente|com|sendo|ficou|ficando|a|o|as|os|no|na)$/;
  var CONTEM = /^(banco|bancos|conjunto|conjuntos|kit|kits|jogo|jogos|par|pares|set|unidade|unidades)$/;
  // há outra ação no trecho? ("fitado", "encontrado", "inspecionar"…) — então não é uma lista de peças do mesmo verbo
  var SUBST_CAO = /^(alimentacao|comunicacao|protecao|refrigeracao|ventilacao|lubrificacao|vedacao|fixacao|posicao|iluminacao|rotacao|isolacao|tensao|conexao|direcao|instalacao|substituicao)$/;
  function temAcao(seg) {
    return seg.split(/[^a-z]+/).some(function (x) { return x.length > 5 && (/(ado|ada|ados|adas|ido|ida|idos|idas|ando|endo|indo)$/.test(x) || (/(cao|coes)$/.test(x) && !SUBST_CAO.test(x)) || /^(inspecion|verific|encontr|identific|constat)/.test(x)); });
  }
  function verboDaPeca(fr, p, w, r, ap) {
    var ini = Math.max(0, p - r), fim = Math.min(fr.length, p + w.length + r), m;
    VERBO_G.lastIndex = ini;
    while ((m = VERBO_G.exec(fr)) && m.index < fim) {
      var v = m.index, ve = v + m[0].length;
      var ehDela = function (x) { return ap.some(function (a) { var a1 = a.split(' ')[0]; return x === a1 || x.indexOf(a1) === 0 || a1.indexOf(x) === 0; }); };
      if (ve <= p) {
        var seg = fr.slice(ve, p);
        if (/\b(no|na|nos|nas|em|ao|aos|pelo|pela|sobre|entre|para|com)\s*$/.test(seg)) continue; // a peça é o lugar
        if (/,|\be\b/.test(seg) && !temAcao(seg)) return true; // lista: "substituição do motor e do encoder"
        var ws = seg.split(/[^a-z0-9-]+/).filter(Boolean), obj = null;
        for (var x = 0; x < ws.length; x++) if (!ARTIGOS.test(ws[x]) && !QUALIF_OBJ.test(ws[x])) { obj = ws[x]; break; }
        if (!obj || CONTEM.test(obj) || ehDela(obj)) return true;
      } else {
        // a peça vem antes: o verbo não pode ter outro objeto logo depois ("substituição do porta fusível")
        var dep = fr.slice(ve, ve + 40).split(/[^a-z0-9-]+/).filter(Boolean), o2 = null;
        if (dep.length && !NAO_OBJ.test(dep[0])) for (var y = 0; y < dep.length; y++) if (!ARTIGOS.test(dep[y])) { o2 = dep[y]; break; }
        // entre a peça e o verbo, outra peça e outra ação ("IGBTs, … placa AEPS … FU10 aberto, substituído o mesmo"): o verbo é da outra
        var entre = fr.slice(p + w.length, v), outra = false, mo;
        PECA_RE.lastIndex = 0;
        while ((mo = PECA_RE.exec(entre))) if (!ehDela(mo[0].replace(/s$/, ''))) outra = true;
        if (outra && temAcao(entre)) continue;
        if (!o2 || /^mesm[oa]s?$/.test(o2) || ehDela(o2) || CONTEM.test(o2)) return true;
      }
    }
    return false;
  }
  function trocaNoTexto(exec, nome, desc) {
    var orig = String(exec || '').normalize('NFC'), t0 = semAc(orig);
    if (!t0.trim()) return { s: 'vazio', tx: '' };
    if (t0.length !== orig.length) orig = t0;
    var branco = function (m) { return new Array(m.length + 1).join(' '); };
    // frases de rotina que citam a peça sem trocar: "teste de baterias", "sem necessidade de troca"
    var t = t0.replace(/(realizad[oa]s? )?(o |os )?testes? (de|das|nas|com as) bateria\w*/g, branco).replace(/(sem|nao|n[aã]o houve|nao foi) (necessidade de )?(substitu|troc)\w*/g, branco);
    var ap = apelidosDe(nome);
    if (!ap.length) return { s: 'semNome', tx: '' };
    // palavras genéricas (placa, cabo, sensor…) pedem o verbo bem colado; negações anulam o trecho
    var GENERICO = /^(placa|cartao|cabo|sensor|motor|fusivel|fusiveis|conector|parafuso|freio|valvula|bomba|fonte|filtro)$/;
    var NEGA = /nao (foi|temos|tem|ha|havia|houve|possui)|sem (estoque|disponibilidade|peca)|aguardando|falta de|faltando|nao disponivel|pendente (substitu|troc)|necessario (substitu|troc)|necessidade de (substitu|troc)|programar|solicitad|ja (havia|haviam|tinha|tinham) (sido )?(substitu|troc|instal)/;
    var frases = frasesDe(t), achou = null;
    for (var f = 0; f < frases.length && !achou; f++) {
      var A = frases[f][0], fr = t.slice(A, frases[f][1]);
      // lista depois de "Instalado:" / "Substituído:" — vale para todas as peças até o fim da frase
      var lst = /(substitu|subistitu|troc|instal|repost)\w*\s*:/.exec(fr);
      for (var j = 0; j < ap.length && !achou; j++) {
        var p = -1, r = GENERICO.test(ap[j]) ? 35 : 70;
        while ((p = achar(fr, ap[j], p + 1)) >= 0) {
          var jan = fr.slice(Math.max(0, p - r), p + ap[j].length + r);
          if ((verboDaPeca(fr, p, ap[j], r, ap) && !NEGA.test(jan)) || (lst && p > lst.index && !NEGA.test(fr))) { achou = [f, A + p]; break; }
        }
      }
    }
    // "foi realizada a substituição da mesma": vale se a última peça citada antes de "mesma" (na frase ou na anterior) é esta
    var MESMO = /\b(d?[oa]s? mesm[oa]s?|est[ea]s?|dest[ea]s?)\b/;
    for (var f2 = 0; f2 < frases.length && !achou; f2++) {
      var fr2 = t.slice(frases[f2][0], frases[f2][1]), mm = MESMO.exec(fr2);
      if (!mm || NEGA.test(fr2)) continue;
      // o verbo de troca colado no "mesmo": "substituição do mesmo", "o mesmo foi substituído"
      if (!VERBO.test(fr2.slice(Math.max(0, mm.index - 35), mm.index + mm[0].length + 35))) continue;
      var antes = (f2 ? t.slice(frases[f2 - 1][0], frases[f2 - 1][1]) + ' ' : '') + fr2.slice(0, mm.index), ultima = null, um;
      PECA_RE.lastIndex = 0;
      while ((um = PECA_RE.exec(antes))) ultima = um[0];
      if (ultima && !BLOQ.test(ultima) && ap.some(function (w) { return w === ultima || ultima === w + 's' || w === ultima + 's' || (w.length >= 5 && ultima.indexOf(w) === 0); })) achou = [f2, frases[f2][0] + mm.index];
    }
    // a descrição da OM pede a troca da peça ("Trocar a bomba de lubrificação") e o serviço executado diz que substituiu
    if (!achou) {
      var d = semAc(desc), citaEsta = ap.some(function (w) { return achar(t, w) >= 0; });
      PECA_RE.lastIndex = 0;
      var citaOutra = (t.match(PECA_RE) || []).some(function (w) { return !ap.some(function (a) { return a === w || w.indexOf(a) === 0 || a.indexOf(w) === 0; }); });
      if (d && VERBO.test(t) && !NEGA.test(t) && (citaEsta || !citaOutra)) {
        for (var j2 = 0; j2 < ap.length && !achou; j2++) {
          var q = achar(d, ap[j2]);
          if (q >= 0 && VERBO.test(d.slice(Math.max(0, q - 40), q + ap[j2].length + 40))) {
            var mv = VERBO.exec(t);
            for (var f3 = 0; f3 < frases.length; f3++) if (mv.index >= frases[f3][0] && mv.index < frases[f3][1]) { achou = [f3, mv.index]; break; }
          }
        }
      }
    }
    if (achou) return { s: 'troca', tx: trechoDe(orig, frases[achou[0]][0], frases[achou[0]][1], achou[1]) };
    // o texto cita a peça (mesmo sem verbo de troca): não dá para dizer que não trocou
    var apc = apelidosCita(nome);
    for (var j3 = 0; j3 < apc.length; j3++) {
      var p3 = achar(t0, apc[j3]);
      if (p3 < 0) continue;
      var fz = frasesDe(t0);
      for (var f4 = 0; f4 < fz.length; f4++) if (p3 >= fz[f4][0] && p3 < fz[f4][1]) return { s: 'citada', tx: trechoDe(orig, fz[f4][0], fz[f4][1], p3) };
    }
    // a descrição da OM cita a peça: também não se afirma que o texto não cita
    var dd = String(desc || '').normalize('NFC'), d0 = semAc(dd);
    if (d0.length !== dd.length) dd = d0;
    for (var j4 = 0; j4 < apc.length; j4++) {
      var p4 = achar(d0, apc[j4]);
      if (p4 >= 0) return { s: 'citada', tx: 'Descrição da OM: ' + trechoDe(dd, 0, d0.length, p4) };
    }
    var g = GRANDE.exec(d0) ? ['Descrição da OM: ', dd, d0, GRANDE.exec(d0).index] : GRANDE.exec(t0) ? ['', orig, t0, GRANDE.exec(t0).index] : null;
    if (g) return { s: 'citada', tx: g[0] + trechoDe(g[1], 0, g[2].length, g[3]) };
    return { s: 'nao', tx: '' };
  }

  // versão das regras de leitura: quando muda, o aplicativo relê a base guardada no aparelho
  var REGRAS = 2;

  /** livros: planilhas já abertas com XLSX.read. Devolve { D, resumo }. */
  function montar(livros, XLSX, Modelo) {
  function numOM(v) {
    var d = String(v == null ? '' : v).replace(/\D/g, '');
    return d ? parseInt(d, 10) : 0;
  }
  function numBR(v) {
    if (v == null || v === '') return 0;
    if (typeof v === 'number') return v;
    var s = String(v).trim();
    if (/,/.test(s)) s = s.replace(/\./g, '').replace(',', '.');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }
  function texto(v) { return v == null ? '' : String(v).trim(); }
  function dataISO(v) {
    var m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(texto(v));
    return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  }
  function curtoAtivo(a) {
    a = texto(a);
    var m = /Aerogerador\s+(.+)$/i.exec(a);
    if (m) return m[1].trim();
    return a.replace(/^[A-Z0-9]+-\d{3,4}-[A-Z]{2,4}-/, '') || a;
  }
  function curtoParque(p) {
    p = texto(p);
    return p ? p.replace(/^SITE-[A-Z]+-/, '').replace(/^EOL\s+/, '').replace(/Piaui$/, 'Piauí') : '(sem parque)';
  }

  // ---- leitura -------------------------------------------------------------------------
  var linhasOM = {}, linhasCons = {}, linhasPend = {}, linhasRel = {};
  livros.forEach(function (wb) {
    wb.SheetNames.forEach(function (nome) {
      var rows = XLSX.utils.sheet_to_json(wb.Sheets[nome], { defval: null, raw: true });
      if (/^Ordens de manuten/i.test(nome)) rows.forEach(function (r) { var n = numOM(r['Número de ordem']); if (n) linhasOM[n] = r; });
      else if (/^Consumo de materiais/i.test(nome)) {
        // o consumo de cada OM vem inteiro do arquivo mais recente que a cita
        var porOM = {};
        rows.forEach(function (r) { var n = numOM(r['Ordem de manutenção']); if (n) (porOM[n] = porOM[n] || []).push(r); });
        Object.keys(porOM).forEach(function (n) { linhasCons[n] = porOM[n]; });
      } else if (/^Pend/i.test(nome)) rows.forEach(function (r) { var n = texto(r['Número']); if (n) linhasPend[n] = r; });
      // índice de relatórios em PDF (turbina, data, tipo, nome, link): fica só no aparelho
      else if (/^Relat/i.test(nome)) rows.forEach(function (r) { var u = texto(r['Link']); if (/^https:\/\//i.test(u)) linhasRel[u] = r; });
    });
  });
  var nums = Object.keys(linhasOM).map(Number).sort(function (a, b) { return a - b; });
  if (!nums.length) throw new Error('Nenhuma OM encontrada. Escolha a exportação de ordens de manutenção do Manusis (aba "Ordens de manutenção") ou a base única.');

  // ---- dicionários ---------------------------------------------------------------------
  function Dic() { this.lista = []; this.idx = {}; }
  Dic.prototype.id = function (v) { if (!(v in this.idx)) { this.idx[v] = this.lista.length; this.lista.push(v); } return this.idx[v]; };
  var dStatus = new Dic(), dParque = new Dic(), dAtivo = new Dic(), dAtivoNome = {}, dTipo = new Dic(), dMat = new Dic(), dStPend = new Dic();

  var O = { om: [], st: [], pq: [], at: [], dt: [], dp: [], df: [], tp: [], desc: [], exec: [], fl: [], cmCol: [] };
  var posOM = {};
  nums.forEach(function (n, i) {
    var r = linhasOM[n];
    posOM[n] = i;
    O.om.push(n);
    O.st.push(dStatus.id(texto(r['Status']) || '(sem status)'));
    O.pq.push(dParque.id(curtoParque(r['Localização 2'])));
    var curto = curtoAtivo(r['Ativo']) || '(sem ativo)';
    O.at.push(dAtivo.id(curto));
    dAtivoNome[curto] = texto(r['Ativo']);
    O.dt.push(dataISO(r['Data de abertura']));
    O.dp.push(dataISO(r['Data de início da programação']));
    O.df.push(dataISO(r['Data de fechamento']));
    O.tp.push(dTipo.id(texto(r['Tipo de serviço']) || '(sem tipo)'));
    O.desc.push(texto(r['Descrição']));
    O.exec.push(texto(r['Serviço executado']));
    O.cmCol.push(Math.round(numBR(r['Custo de material']) * 100) / 100);
  });
  var falhas = Modelo.extrairFalhas(O.desc);
  O.fl = falhas.falhas;

  // ---- consumo -------------------------------------------------------------------------
  var UN_GRANEL = /^(L|LT|LITRO|KG|ML|M|MT)$/i;
  var MATERIAL_GRANDE = /GERADOR|GEARBOX|MULTIPLICADORA|TRANSFORMADOR|MAIN ?BEARING|ROLAMENTO PRINCIPAL|MAIN ?SHAFT|EIXO PRINCIPAL|\bPAS?\b|BLADE|CONVERSOR|NACELE/i;
  // mesmas regras do Painel de Turbinas (modelo.js): material de consumo não é peça trocada
  var FAMILIA_CONSUMIVEL = /MATERIAL DE CONSUMO|CONSUMIVEL/i;
  var NOME_CONSUMIVEL = /LOCTITE|ADESIVO|\bFITA\b|SPRAY|COMPOSTO|\bARAME\b|SILICONE|DESENGRIP|TRAPO|GRAXA|[AÁ]LCOOL|LIMPA|\bCOLA\b|\bTINTA\b|\bLUVAS?\b/i;
  var C = { o: [], m: [], q: [], u: [], v: [], s: [], d: [], cf: [], pc: [] }; // pc: peça do texto que o consumo confirmou (-1 nenhuma, -2 achada na 2ª leitura, -3 troca geral)
  var cons = [];
  Object.keys(linhasCons).forEach(function (n) {
    if (!(n in posOM)) return;
    linhasCons[n].forEach(function (r) {
      var familia = texto(r['Família de materiais']) + ' ' + texto(r['Complemento']), nomeM = texto(r['Material']);
      cons.push({ o: posOM[n], nome: nomeM, q: numBR(r['Quantidade']), u: texto(r['Unidade de medida']),
        peca: (FAMILIA_CONSUMIVEL.test(familia) && !/MERCADORIA|GRANDE COMPONENTE/i.test(familia)) || NOME_CONSUMIVEL.test(nomeM) ? 0 : 1,
        vu: numBR(r['Custo unitário']), v: numBR(r['Custo total']), d: dataISO(r['Utilizado em']) });
    });
  });
  var precos = {};
  cons.forEach(function (c) { if (c.vu > 0) (precos[c.nome] = precos[c.nome] || []).push(c.vu); });
  var mediana = {};
  Object.keys(precos).forEach(function (m) { var a = precos[m].sort(function (x, y) { return x - y; }); mediana[m] = a[Math.floor((a.length - 1) / 2)]; });
  cons.sort(function (a, b) { return a.o - b.o; }).forEach(function (c) {
    var susp = (c.v >= 2e6 && !MATERIAL_GRANDE.test(c.nome)) || (UN_GRANEL.test(c.u) && c.vu >= 5000) ||
      (mediana[c.nome] > 0 && c.vu > 20 * mediana[c.nome] && c.v >= 50000);
    C.o.push(c.o); C.m.push(dMat.id(c.nome)); C.q.push(Math.round(c.q * 1000) / 1000); C.u.push(c.u);
    C.v.push(Math.round(c.v * 100) / 100); C.s.push(susp ? 1 : 0); C.d.push(c.d);
    C.pc.push(-1);
    C.cf.push(c.peca ? 0 : 2); // 0 confirmada · 1 peça sem troca no texto · 2 consumível/acessório · 3 tipo não reconhecido
  });

  // ---- conferência: peças que o serviço executado diz que trocou × peças consumidas ------
  // Peças do texto pelo modelo do Painel de Turbinas (já sem a mesma troca lançada em duas OMs).
  // todas as OMs (de um ou vários arquivos) numa planilha só, no formato da exportação do Manusis
  var livroOM = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(livroOM, XLSX.utils.json_to_sheet(nums.map(function (n) { return linhasOM[n]; })), 'Ordens de manutenção');
  var M = Modelo.montar(livroOM, XLSX);
  var COMP = M.componentes, OUTRAS = COMP.length - 1;
  var itensPorOM = {};
  M.ordens.om.forEach(function (n, j) { itensPorOM[n] = M.ordens.pecasItens[j]; });
  var ACESS = [COMP.indexOf('Parafusos / fixação'), COMP.indexOf('Óleo / graxa')];
  var JUNTOS = [['Slip ring', 'Escovas'], ['Bateria', 'Carregador / fonte', 'UPS / nobreak'], ['Linha de vida', 'Cabo / conector']];
  function junto(a, c) { return a === c || JUNTOS.some(function (g) { return g.indexOf(COMP[a]) >= 0 && g.indexOf(COMP[c]) >= 0; }); }
  var catCache = {};
  function catsBaixa(k) {
    var nome = dMat.lista[C.m[k]];
    if (/ESCOVA/i.test(nome)) return [COMP.indexOf('Escovas')];
    return catCache[nome] || (catCache[nome] = Modelo.categoriasMaterial(nome));
  }
  var porOMc = {};
  C.o.forEach(function (o, k) { (porOMc[o] = porOMc[o] || []).push(k); });
  var idxFech = dStatus.lista.indexOf('Fechadas');
  O.pi = []; O.se = [];
  var SELOS = ['', 'ok', 'parcial', 'diverge', 'soTexto', 'soBaixa'];
  nums.forEach(function (n, i) {
    var itens = itensPorOM[n] || [], ks = (porOMc[i] || []).filter(function (k) { return C.cf[k] === 0; });
    var fechada = O.st[i] === idxFech, texto = itens.length > 0, peloTitulo = false;
    var cod = itens.map(function () { return 1; }); // 0 confirmada · 1 sem consumo · 2 conferir
    var batem = 0, baixaOk = 0, semTexto = 0, semTipo = 0, acess = 0;
    if (!texto && ks.length && /substitui|\btroca|\btrocad/i.test(O.desc[i])) texto = peloTitulo = true;
    if (ks.length) {
      var tipados = itens.filter(function (it) { return it[0] !== OUTRAS; }), achados = [];
      var geral = peloTitulo || (texto && !tipados.length);
      ks.forEach(function (k) {
        var cb = catsBaixa(k).filter(function (c) { return c >= 0; });
        var ac = cb.length && cb.every(function (c) { return ACESS.indexOf(c) >= 0; });
        if (!texto) { if (ac) { C.cf[k] = 2; acess++; } else { C.cf[k] = 1; semTexto++; } return; }
        if (geral) { baixaOk++; C.pc[k] = -3; return; }
        if (!cb.length) { C.cf[k] = 3; semTipo++; return; }
        var bate = false;
        tipados.forEach(function (it) { if (cb.some(function (c) { return junto(it[0], c); })) { if (!bate) C.pc[k] = it[0]; bate = true; if (achados.indexOf(it[0]) < 0) achados.push(it[0]); } });
        if (bate) baixaOk++; else if (ac) { C.cf[k] = 2; acess++; } else { C.cf[k] = 1; semTexto++; }
      });
      itens.forEach(function (it, j) {
        if (geral) cod[j] = 0;
        else if (it[0] === OUTRAS) cod[j] = 2;
        else if (achados.indexOf(it[0]) >= 0) { cod[j] = 0; batem++; }
        else cod[j] = semTipo ? 2 : 1;
      });
    }
    var nb = ks.length - acess;
    if (!nb) cod = itens.map(function () { return 1; });
    var selo = !texto ? (nb ? 'soBaixa' : '') : !nb ? (fechada ? 'soTexto' : '') :
      (!batem && !baixaOk && semTexto) ? 'diverge' : (semTexto || (fechada && cod.indexOf(1) >= 0)) ? 'parcial' : 'ok';
    O.pi.push(itens.map(function (it, j) { return [it[0], it[1], cod[j]]; }));
    O.se.push(SELOS.indexOf(selo));
  });
  // segunda leitura do serviço executado, peça por peça consumida (ver trocaNoTexto).
  // Só se afirma "o texto não cita a peça" quando o nome dela (ou apelido) não aparece no texto;
  // se aparece sem verbo de troca claro, fica "conferir" com o trecho, para a pessoa ler.
  // C.cf: 0 troca confirmada · 1 texto não cita a peça · 2 material de consumo · 3 conferir · 4 sem serviço executado
  // C.tx: trecho do serviço executado que justifica (ou que precisa ser conferido)
  C.tx = C.o.map(function () { return ''; });
  // o nome da peça escrita no texto parece o do material? ("Cabo do encoder" × "CONDUITE CODIFICADOR")
  function nomeParece(itNome, matNome) {
    var txt = semAc(itNome);
    return apelidosDe(matNome).some(function (w) { return achar(txt, w) >= 0; }) ||
      txt.split(/[^a-z]+/).some(function (w) { return w.length >= 5 && !GENERICAS.test(w) && achar(semAc(matNome), w.replace(/s$/, '')) >= 0; });
  }
  var trechosPorOM = {};
  M.ordens.om.forEach(function (n, j) { trechosPorOM[n] = M.ordens.pecasTrecho[j] || []; });
  O.pi.forEach(function (itens, i) { var tr = trechosPorOM[O.om[i]] || []; itens.forEach(function (it, j) { it[3] = tr[j] || ''; it[4] = []; }); });
  C.cf.forEach(function (v, k) {
    var i = C.o[k];
    if (v === 0 && C.pc[k] >= 0) {
      // confirmada pela primeira leitura: o trecho é o da peça do texto que bateu
      // prefere a peça do texto do mesmo tipo exato (bateria com bateria), depois a do mesmo grupo (bateria com carregador)
      var cb = catsBaixa(k), nm = dMat.lista[C.m[k]], it = null, melhor = -9;
      O.pi[i].forEach(function (x) {
        if (x[0] !== C.pc[k] && !cb.some(function (c) { return c >= 0 && junto(x[0], c); })) return;
        var pts = (nomeParece(x[1], nm) ? 4 : 0) + (cb[0] === x[0] ? 2 : cb.indexOf(x[0]) >= 0 ? 1 : 0) - (x[4].length ? 1 : 0);
        if (pts > melhor) { melhor = pts; it = x; }
      });
      if (it) { C.tx[k] = it[3]; it[4].push(k); C.pc[k] = it[0]; }
      // bateu por um tipo secundário do nome ("FUSIVEL FU6 WEMA" × placa WEPA) e o texto não cita a troca dele: conferir
      if (!it || (cb[0] >= 0 && !junto(it[0], cb[0]) && !nomeParece(it[1], nm) && trocaNoTexto(O.exec[i], nm, O.desc[i]).s !== 'troca')) {
        C.cf[k] = 3; C.pc[k] = -1; if (it) it[4].splice(it[4].indexOf(k), 1);
        if (typeof DEBUG_REBAIXA !== 'undefined') DEBUG_REBAIXA.push(k);
      }
      return;
    }
    if (v !== 1 && v !== 3 && !(v === 0 && C.pc[k] === -3)) return;
    var r = trocaNoTexto(O.exec[i], dMat.lista[C.m[k]], O.desc[i]);
    if (r.s === 'vazio') { C.cf[k] = 4; return; }
    if (r.s === 'troca') { C.cf[k] = 0; C.tx[k] = r.tx; if (C.pc[k] !== -3) C.pc[k] = -2; return; }
    // "troca geral" (o texto diz que trocou, sem nomear a peça) sem a peça no texto: conferir
    C.cf[k] = r.s === 'nao' && v !== 0 ? 1 : 3; C.tx[k] = r.tx;
    if (v === 0 && !r.tx) { var mt = VERBO.exec(semAc(O.exec[i])); if (mt) C.tx[k] = trechoDe(semAc(O.exec[i]), Math.max(0, mt.index - 80), Math.min(O.exec[i].length, mt.index + 140), mt.index); }
    if (C.pc[k] === -3) C.pc[k] = -1;
  });
  // peça do texto × consumo: liga cada consumo confirmado na 2ª leitura à peça do texto com o mesmo nome
  O.pi.forEach(function (itens, i) {
    var ks = porOMc[i] || [];
    itens.forEach(function (it) {
      if (it[2] === 0 && it[4].length) return;
      ks.forEach(function (k) {
        if (it[4].indexOf(k) >= 0) return;
        var nm = dMat.lista[C.m[k]], cat = catsBaixa(k).some(function (c) { return c >= 0 && it[0] !== OUTRAS && junto(it[0], c); });
        if (!cat && !nomeParece(it[1], nm)) return;
        if (C.cf[k] === 0 && C.pc[k] < 0) { it[2] = 0; it[4].push(k); C.pc[k] = it[0]; }
        else if (C.cf[k] === 2 && cat) { it[2] = 0; it[4].push(k); } // filtro, óleo… lançado como material de consumo
        else if (C.cf[k] === 1 || C.cf[k] === 3) { if (it[2] === 1) it[2] = 2; it[4].push(k); C.cf[k] = 3; if (!C.tx[k]) C.tx[k] = it[3]; }
      });
    });
    var mesmoTrecho = function (a, b) {
      a = semAc(a).replace(/[^a-z0-9]+/g, ' ').trim(); b = semAc(b).replace(/[^a-z0-9]+/g, ' ').trim();
      if (!a || !b) return false;
      var n = Math.min(40, a.length, b.length);
      return b.indexOf(a.slice(0, n)) >= 0 || a.indexOf(b.slice(0, n)) >= 0 || b.indexOf(a.slice(-n)) >= 0;
    };
    itens.forEach(function (it) {
      // "confirmada" sem material ligado: a mesma peça já ligada em outro item do texto; senão, conferir
      if (it[2] === 0 && !it[4].length) {
        var irmao = itens.filter(function (x) { return x[0] === it[0] && x[4].length; })[0];
        if (irmao) it[4] = irmao[4].slice(); else it[2] = 2;
      }
      // "conferir" porque havia consumo de tipo não reconhecido, que a 2ª leitura já resolveu
      if (it[2] === 2 && it[0] !== OUTRAS && !it[4].length && !ks.some(function (k) { return C.cf[k] === 3; })) it[2] = 1;
      // consumo confirmado na mesma frase da peça do texto ("os freios dos motores… estes foram substituídos"):
      // a leitura do nome pode ter errado; não se afirma "sem consumo"
      if (it[2] === 1) ks.forEach(function (k) {
        if ((C.cf[k] === 0 && C.pc[k] === -2 || C.cf[k] === 3) && mesmoTrecho(C.tx[k], it[3])) { it[2] = C.cf[k] === 0 ? 0 : 2; it[4].push(k); if (C.cf[k] === 0) C.pc[k] = it[0]; }
      });
      // peça sem tipo conhecido ("Outras peças"): não dá para afirmar que falta consumo
      if (it[2] === 1 && it[0] === OUTRAS) it[2] = 2;
      // troca de antes ("o motor foi instalado recente", "já havia sido trocada") ou remontagem pós-work: conferir
      if (it[2] === 1 && (/recente|anteriormente|ja (havia|haviam|tinha|tinham|foi|foram) (sido )?(substitu|troc|instal)|ja e (o|a) (segund|terceir|quart|quint)|(instalad|substituid|trocad)\w* .{0,25}(na data|no dia) \d{1,2}\//.test(semAc(it[3])) || /p[oó]s[- ]?work|\bHTN\b|\bHEX\b/i.test(O.desc[i]))) it[2] = 2;
    });
  });
  // selo de cada OM, refeito com o resultado final
  SELOS.push('semExec', 'conferir');
  O.pi.forEach(function (itens, i) {
    var ks = (porOMc[i] || []).filter(function (k) { return C.cf[k] !== 2; }), fechada = O.st[i] === idxFech;
    var c = [0, 0, 0, 0, 0]; ks.forEach(function (k) { c[C.cf[k]]++; });
    var iOk = 0, iSem = 0, iConf = 0;
    itens.forEach(function (it) { if (it[2] === 0) iOk++; else if (it[2] === 2) iConf++; else if (fechada) iSem++; });
    var bom = c[0] + iOk, ruim = c[1] + iSem, conf = c[3] + iConf;
    var selo = '';
    if (!ks.length) selo = iSem ? 'soTexto' : (fechada && iConf) ? 'conferir' : '';
    else if (!bom && !ruim && !conf) selo = c[4] ? 'semExec' : '';
    else if (!bom && !ruim) selo = 'conferir';
    else if (!bom && c[1] && !itens.length && !conf) selo = 'soBaixa';
    else if (!bom && c[1] && itens.length) selo = 'diverge';
    else if (bom && !ruim && !conf && !c[4]) selo = 'ok';
    else selo = 'parcial';
    O.se[i] = SELOS.indexOf(selo);
  });

  // ---- pendências ----------------------------------------------------------------------
  var P = { n: [], desc: [], st: [], ori: [], exe: [], dt: [], at: [], us: [], dc: [], pq: [], eq: [] };
  Object.keys(linhasPend).sort(function (a, b) { return +a - +b; }).forEach(function (k) {
    var r = linhasPend[k];
    var ori = numOM(r['OM de origem']), exe = numOM(r['OM de execução']);
    P.n.push(k); P.desc.push(texto(r['Descrição'])); P.st.push(dStPend.id(texto(r['Status']) || '(sem status)'));
    P.ori.push(ori in posOM ? posOM[ori] : -1); P.exe.push(exe in posOM ? posOM[exe] : -1);
    P.dt.push(dataISO(r['Data de abertura'])); P.at.push(curtoAtivo(r['Ativo']));
    P.us.push(texto(r['Usuário']) || '(sem usuário)'); P.dc.push(dataISO(r['Data de conclusão']));
    P.pq.push(dParque.id(curtoParque(r['Localização 2'])));
    P.eq.push(texto(r['Equipe da OM de execução']) || texto(r['Equipe da OM de origem']));
  });

  var R = { at: [], dt: [], om: [], tp: [], nm: [], url: [] };
  Object.keys(linhasRel).forEach(function (u) {
    var r = linhasRel[u], d = r['Data'];
    d = typeof d === 'number' ? new Date(Math.round((d - 25569) * 864e5)).toISOString().slice(0, 10) : (dataISO(d) || texto(d).slice(0, 10));
    R.at.push(texto(r['Turbina'])); R.dt.push(d); R.om.push(numOM(r['OM'])); R.tp.push(texto(r['Tipo'])); R.nm.push(texto(r['Nome'])); R.url.push(u);
  });

  var datas = O.dt.filter(Boolean).sort();
  var D = {
    regras: REGRAS,
    gerado: new Date().toISOString().slice(0, 10),
    periodo: [datas[0], datas[datas.length - 1]],
    status: dStatus.lista, parques: dParque.lista, ativos: dAtivo.lista,
    ativosNome: dAtivo.lista.map(function (a) { return dAtivoNome[a] || a; }),
    tipos: dTipo.lista, falhas: falhas.rotulos, componentes: COMP, materiais: dMat.lista, statusPend: dStPend.lista,
    O: O, C: C, P: P, R: R
  };
    var resumo = { oms: O.om.length, consumo: C.o.length, suspeitos: C.s.reduce(function (a, b) { return a + b; }, 0), pendencias: P.n.length, periodo: D.periodo };
    return { D: D, resumo: resumo };
  }

  /** Abas que a planilha tem: para avisar quando o arquivo não é do Manusis. */
  function abasReconhecidas(wb) {
    return wb.SheetNames.filter(function (n) { return /^Ordens de manuten|^Consumo de materiais|^Pend|^Relat/i.test(n); });
  }

  return { montar: montar, abasReconhecidas: abasReconhecidas, trocaNoTexto: trocaNoTexto, REGRAS: REGRAS };
});
