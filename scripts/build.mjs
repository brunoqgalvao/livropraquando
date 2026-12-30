import { rotuloIdadeAusente } from './lib/ficha.mjs';
import { P, ROOT, lerTodos, gravar, dataBr } from './lib.mjs';
import { dimensao, mostrarInteira } from './lib/imagem.mjs';
import { faixaSchema, descricaoLivro, descricaoCurta, trilha, autorSchema, avisoEditoraPaga } from './lib/schema.mjs';
import { join } from 'node:path';
import { rmSync, existsSync, cpSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';

const nLivros = n => `${n} ${n === 1 ? 'livro' : 'livros'}`;

const SITE = process.env.SITE_URL || 'https://livropraquando.com';
const NOME = process.env.SITE_NOME || 'Livro pra quando';
const INDEXNOW = 'b7c4e19a52d84f0e9a3c6d1f28e5b0a4';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const ASSETS = join(ROOT, 'assets');
const VERSAO = createHash('sha1').update(readFileSync(join(ASSETS, 'site.css'))).digest('hex').slice(0, 8);
const temArte = (nome) => existsSync(join(ASSETS, 'img', `${nome}.webp`));
const arte = (nome, alt, { eager = false, sizes = '(min-width:860px) 480px, 100vw' } = {}) => temArte(nome)
  ? `<img src="/assets/img/${nome}.webp"${temArte(`${nome}-640`) ? ` srcset="/assets/img/${nome}-640.webp 640w, /assets/img/${nome}.webp 1200w" sizes="${sizes}"` : ''} width="1200" height="800" alt="${esc(alt)}"${eager ? ' fetchpriority="high"' : ' loading="lazy" decoding="async"'}>`
  : '';
const LOGO = readFileSync(join(ASSETS, 'favicon.svg'), 'utf8').trim().replace('<svg ', '<svg aria-hidden="true" focusable="false" ');
const SELO = LOGO.replace(/<rect[^>]*\/>/, '');
const nomeMarca = (() => { const p = NOME.split(' '); const u = p.pop(); return `${esc(p.join(' '))} <em>${esc(u)}…</em>`; })();
const MARCA = `<a class="marca" href="/">${LOGO}<span class="nome">${nomeMarca}</span></a>`;
const semArte = `<span class="sem-arte" aria-hidden="true">${SELO}</span>`;

const pagina = ({ titulo, desc, corpo, canon, imagem = 'capa', dados, migalhas }) => `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${esc(canon)}">
<meta property="og:title" content="${esc(titulo)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="${esc(canon)}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${esc(NOME)}">
${existsSync(join(ASSETS, 'img', `${imagem}-og.jpg`)) ? `<meta property="og:image" content="${SITE}/assets/img/${imagem}-og.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
` : ''}<meta name="theme-color" content="#fbf5ea" media="(prefers-color-scheme:light)">
<meta name="theme-color" content="#0f1c21" media="(prefers-color-scheme:dark)">
<link rel="icon" href="/assets/favicon.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/figtree.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/site.css?v=${VERSAO}">
${[dados, migalhas].filter(Boolean).map(d => `<script type="application/ld+json">${ld(d)}</script>\n`).join('')}</head>
<body>
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<header><div class="env">${MARCA}<nav aria-label="Principal"><a href="/#situacoes">Situações</a></nav></div></header>
<main class="env" id="conteudo">
${corpo}
</main>
<footer><div class="env">
  ${MARCA}
  <ul class="rodape-sit">${situacoes.filter(s => (porSit.get(s.slug) || []).length).map(s => `<li><a href="/s/${esc(s.slug)}">${esc(s.titulo.replace(/^Livro pra quando /, ''))}</a></li>`).join('')}</ul>
  <p>Cada afirmação sobre um livro aqui vem de uma fonte que dá pra abrir e conferir — ${FONTES_EM_USO}. O que a fonte não diz, a página diz que não sabe.</p>
  <p class="rodape-fim">Este site descreve livros. Não dá orientação psicológica nem recomendação clínica.</p>
</div></footer>
</body>
</html>
`;

const FORMA = { prosa: 'prosa', rimado: 'rimado', palavras_chave: 'palavras-chave', tete_beche: 'tête-bêche' };
const COLS = {
  idade_editora:  { cab: 'Idade<br>indicada', curto: 'Idade', cel: l => vv(l, 'idade_editora') === 'nao_coberto' ? '<span class="nao">n/i</span>' : esc(vv(l, 'idade_editora')) },
  paginas:        { cab: 'Págs.', curto: 'Págs.',             cel: l => l.paginas ? String(l.paginas) : '<span class="nao">n/i</span>' },
  forma:          { cab: 'Forma<br>do texto', curto: 'Forma', cel: l => FORMA[vv(l, 'forma')] || '<span class="nao">–</span>' },
  narrador:       { cab: 'Narrador<br>é criança', curto: 'Narra criança', cel: l => bin(vv(l, 'narrador'), 'crianca') },
  nomeia_evento:  { cab: 'Nomeia<br>o evento', curto: 'Nomeia', cel: l => bin(vv(l, 'nomeia_evento'), 'direto') },
  enquadramento:  { cab: 'Enquadr.<br>religioso', curto: 'Religioso', cel: l => vv(l, 'enquadramento') === 'religioso' ? SIM : NAO },
  material_adulto:{ cab: 'Material<br>pro adulto', curto: 'P/ adulto', cel: l => bin(vv(l, 'material_adulto'), 'sim') },
  disponibilidade:{ cab: 'À venda', curto: 'À venda',           cel: l => vendaCel(l) },
  preco:          { cab: 'Preço', curto: 'Preço',             cel: l => precoBr(l) ? `<span title="${esc(precoRotulo(l))}">${precoBr(l)}</span>${precoDe(l).formato === 'e-book' ? '<span class="selo"> e-book</span>' : ''}` : '<span class="nao">–</span>' },
  previa:         { cab: 'Dá pra<br>folhear', curto: 'Folhear',  cel: l => l.previa?.folheavel ? `<a class="folhear-link" href="https://books.google.com.br/books?id=${esc(l.previa.volume)}&printsec=frontcover" rel="noopener" target="_blank">ver ↗</a>` : NAO },
};
const SIM = '<span class="sim">sim</span>', NAO = '<span class="nao">–</span>';

// Esta coluna dizia "sim" pros catorze livros, sempre, porque "sim" era o valor
// padrão e ninguém tinha ido conferir. Agora ela só afirma o que o navegador
// leu numa loja hoje, e "não consegui ver" tem célula própria em vez de virar
// um "sim" de graça.
const venda = (l) => MERCADO[l.isbn13]?.estoque;
function vendaCel(l) {
  if (l.disponibilidade?.estado === 'esgotado') return '<span class="nao">esgotado</span>';
  const e = venda(l);
  if (!e) return '<span class="nao" title="Nenhuma loja respondeu de forma legível na última verificação.">não conferi</span>';
  const onde = esc((e.onde || []).join(' · '));
  return e.a_venda
    ? `<span class="sim" title="${onde} (${dataBr(e.em)})">sim</span>`
    : `<span class="nao" title="${onde} (${dataBr(e.em)})">não achei</span>`;
}
// Capa é como pai reconhece livro. Sem ela a tabela é um extrato bancário.
// Uma das capas e uma lombada inteira (300x150, Girassol). Num slot 2:3 com
// `object-fit:cover` ela vira uma tira vertical recortada do meio, que nao
// parece capa de nada. Capa que nao cabe no slot aparece inteira, menor —
// quem decide quais e o `mostrarInteira` de lib/imagem.mjs.
const FORMATO = (() => {
  const m = new Map();
  try {
    for (const f of readdirSync(join(ROOT, 'data/capas'))) {
      const d = dimensao(readFileSync(join(ROOT, 'data/capas', f)));
      if (d) m.set(f, d.w / d.h);
    }
  } catch (e) {
    console.log(`! nao consegui medir as capas (${e.message}) — capa deitada vai sair cortada`);
  }
  return m;
})();
// A regra mora em lib/imagem.mjs, com teste: ela decide o que o leitor vê da capa.
const inteira = (l) => mostrarInteira(FORMATO.get(l.capa?.arquivo));

// A capa do topo da pagina do livro esta acima da dobra e e o maior elemento:
// carregar preguicoso atrasa o LCP de proposito. Nao aparecia antes porque quase
// nenhum livro tinha capa -- o defeito nasceu junto com a correcao.
// O aviso de esgotado fica ACIMA dos links de compra, não no rodapé. Ele estava
// no fim da página, depois de todas as evidências: quem chegava em "Onde
// encontrar", lia "Links diretos" e clicava na loja nunca via que o livro não
// está à venda. Aviso que aparece depois da decisão não é aviso.
const esgotadoNota = (l) => l.disponibilidade?.estado !== 'esgotado' ? '' :
  `<p class="nota">Marcado como esgotado em ${dataBr(l.disponibilidade.mudou_em)}, depois de três verificações em dias distintos sem encontrar o livro à venda nas lojas que responderam: ${esc((l.disponibilidade.evidencia || []).join(' · '))}. Os links abaixo continuam aqui porque a loja pode repor; pode haver exemplar em sebo.</p>`;

const capa = (l, cls = '', { jaVisivel = false } = {}) => l.capa?.arquivo
  ? `<img class="capa-livro ${cls}${inteira(l) ? ' deitada' : ''}" src="/capas/${esc(l.capa.arquivo)}" alt="Capa de ${esc(l.titulo)}" ${jaVisivel ? 'fetchpriority="high" decoding="sync"' : 'loading="lazy" decoding="async"'} width="80" height="120">`
  : `<span class="capa-livro vazia ${cls}" aria-hidden="true"></span>`;
const bin = (v, quando) => v === quando ? SIM : (v === 'nao_coberto' || v === undefined ? NAO : NAO);
const vv = (l, campo) => { const v = (l.rubrica || {})[campo]; return typeof v === 'object' ? v?.valor : v; };
const val = (r, campo) => { const v = r?.[campo]; return typeof v === 'object' ? v?.valor : v; };
// A idade era o único campo da ficha sem link pra fonte — justo o que decide a
// compra. O site inteiro se sustenta em "toda afirmação aponta pra quem disse";
// deixar o campo mais consultado fora disso esvaziava a promessa.
const fonteDe = (r, campo, evs) => {
  const v = r?.[campo];
  return (typeof v === 'object' && v?.base !== undefined && evs[v.base]) ? ` <a class="selo" href="#ev${v.base}">fonte ↓</a>` : '';
};

const MERCADO = (() => {
  try { return JSON.parse(readFileSync(join(ROOT, 'data/mercado.json'), 'utf8')).livros || {}; }
  catch { return {}; }
})();
// O preço da tabela era o do e-book no Google Play, e a tabela não dizia isso.
// Num catálogo de livro ilustrado isso engana de verdade: o pai compara R$ 28
// com R$ 67,90 sem saber que um é arquivo e o outro é o livro na mão. Preço de
// loja manda; o e-book só aparece quando é tudo que existe, e rotulado.
// Em livro ilustrado é comum quem escreve também desenhar, e aí repetir o nome
// soa a erro de banco de dados: "Anna Llenas · ilustração de Anna Llenas".
const creditoIlustracao = (l) => {
  if (!l.ilustrador) return '';
  const norm = (x) => String(x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  return norm(l.ilustrador) === norm(l.autor)
    ? ' · texto e ilustração'
    : ` · ilustração de ${esc(l.ilustrador)}`;
};

const precoDe = (l) => {
  const m = MERCADO[l.isbn13];
  if (m?.loja?.preco !== undefined) {
    return { valor: m.loja.preco, onde: m.loja.onde, em: m.loja.em, formato: m.loja.formato || 'impresso', edicao: m.loja.edicao };
  }
  if (m?.preco !== undefined) return { valor: m.preco, onde: 'Google Play', em: m.em, formato: 'e-book' };
  return null;
};
const precoBr = (l) => { const p = precoDe(l); return p ? `R$ ${p.valor.toFixed(2).replace('.', ',')}` : ''; };
const precoRotulo = (l) => {
  const p = precoDe(l);
  if (!p) return '';
  const edicao = p.edicao ? `, edição ISBN ${p.edicao}` : '';
  return `${p.formato} ${p.formato === 'e-book' ? 'no' : 'na'} ${p.onde}${edicao}, conferido em ${dataBr(p.em)}`;
};

// A descrição da situação dizia "Nenhuma das nove editoras indica faixa etária".
// Era verdade até a extração renderizada preencher quatro delas — aí a frase
// virou mentira sozinha, sem ninguém escrever nada. Número escrito na mão em
// texto editorial é slop com data marcada, então a contagem sai do dado:
// {n_livros}, {n_idade}, {n_sem_idade}, em algarismo ou por extenso ({N_...}
// com maiúscula inicial). Se aparecer placeholder desconhecido, o validate
// recusa — melhor o deploy travar do que publicar "{n_livors}".
const EXTENSO = ['nenhum', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito',
                 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis',
                 'dezessete', 'dezoito', 'dezenove', 'vinte'];
const porExtenso = (n) => EXTENSO[n] ?? String(n);
export function contagens(livrosDaSit) {
  const comIdade = livrosDaSit.filter(l => (l.rubrica?.idade_editora?.valor ?? 'nao_coberto') !== 'nao_coberto').length;
  return { n_livros: livrosDaSit.length, n_idade: comIdade, n_sem_idade: livrosDaSit.length - comIdade };
}
export function preenche(texto, cont) {
  return String(texto ?? '').replace(/\{(n_[a-z_]+)\}/gi, (todo, chave) => {
    const v = cont[chave.toLowerCase()];
    if (v === undefined) return todo;
    const palavra = porExtenso(v);
    return /^N/.test(chave) ? palavra[0].toUpperCase() + palavra.slice(1) : palavra;
  });
}

// "sinopse da editora, ficha catalografica ou resenha assinada" era uma lista
// escrita na mao, e a ficha tecnica da loja -- que hoje sustenta idade, paginas
// e preco -- ficou de fora dela sem ninguem notar. Promessa de procedencia nao
// pode depender de alguem lembrar de editar um paragrafo: sai do dado.
const NOME_FONTE = {
  sinopse_editora: 'sinopse da editora',
  ficha_catalografica: 'ficha catalográfica',
  ficha_tecnica: 'ficha técnica da loja',
  resenha_assinada: 'resenha assinada',
  material_editora: 'material da editora',
};
function listaPt(itens) {
  if (itens.length <= 1) return itens[0] || '';
  return `${itens.slice(0, -1).join(', ')} ou ${itens.at(-1)}`;
}

// Dado estruturado. Sai só o que já foi verificado e já está impresso na
// página: nada de aggregateRating nem review, que é o slop clássico de SEO —
// este site não tem nota nem resenha, e inventar as duas no JSON-LD seria
// mentir exatamente onde ninguém olha.
//
// `typicalAgeRange` existe no schema.org e é a pergunta que traz a pessoa aqui
// ("livro pra criança de 4 anos"). É o campo que custou três passadas pra
// preencher; deixar ele só no HTML seria desperdiçar o trabalho.
const ld = (o) => JSON.stringify(o, null, 2).replace(/</g, '\\u003c');


const ESTOQUE_SCHEMA = { true: 'https://schema.org/InStock', false: 'https://schema.org/OutOfStock' };

function dadosDoLivro(l) {
  // Offer só com preço de loja. O único livro cujo preço é do e-book no Google
  // Play fica sem offer: a entidade Book aqui é o livro impresso, e anunciar o
  // preço do arquivo como preço dele repetiria, no JSON-LD, a imprecisão que
  // acabou de sair da coluna visível.
  const pr = MERCADO[l.isbn13]?.loja?.preco !== undefined ? precoDe(l) : null;
  const est = MERCADO[l.isbn13]?.estoque;
  const semVazio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
  return semVazio({
    '@context': 'https://schema.org',
    '@type': 'Book',
    name: l.titulo,
    url: `${SITE}/l/${l.isbn13}`,
    isbn: l.isbn13,
    inLanguage: 'pt-BR',
    author: autorSchema(l.autor, l.editora, l.autor_organizacao),
    illustrator: l.ilustrador ? { '@type': 'Person', name: l.ilustrador } : undefined,
    publisher: l.editora ? { '@type': 'Organization', name: l.editora } : undefined,
    datePublished: l.ano ? String(l.ano) : undefined,
    numberOfPages: l.paginas || undefined,
    image: l.capa?.arquivo ? `${SITE}/capas/${l.capa.arquivo}` : undefined,
    typicalAgeRange: faixaSchema(vv(l, 'idade_editora')),
    offers: pr ? semVazio({
      '@type': 'Offer',
      price: pr.valor,
      priceCurrency: 'BRL',
      url: MERCADO[l.isbn13]?.loja?.url,
      availability: est ? ESTOQUE_SCHEMA[String(est.a_venda)] : undefined,
    }) : undefined,
  });
}

const situacoes = lerTodos(P.situacoes);
const livros = lerTodos(P.livros);
const FONTES_EM_USO = listaPt([...new Set(livros.flatMap(l => (l.evidencias || []).map(e => e.tipo)))]
  .map(t => NOME_FONTE[t] || String(t).replace(/_/g, ' ')).sort());
const porSit = new Map(situacoes.map(s => [s.slug, []]));
for (const l of livros) for (const s of (l.situacoes || [])) if (porSit.has(s)) porSit.get(s).push(l);
for (const [, arr] of porSit) arr.sort((a, b) => {
  const ia = a.rubrica?.idade_editora?.valor ?? 'nao_coberto', ib = b.rubrica?.idade_editora?.valor ?? 'nao_coberto';
  if (ia === 'nao_coberto' && ib !== 'nao_coberto') return 1;
  if (ib === 'nao_coberto' && ia !== 'nao_coberto') return -1;
  return String(ia).localeCompare(String(ib)) || a.titulo.localeCompare(b.titulo, 'pt');
});

if (existsSync(P.site)) rmSync(P.site, { recursive: true });
cpSync(ASSETS, join(P.site, 'assets'), { recursive: true });
const urls = [];
const escreve = (rel, html, desde) => {
  gravar(join(P.site, rel), html);
  urls.push({ u: rel === 'index.html' ? '/' : '/' + rel.replace(/\.html$/, ''), desde });
};

// `lastmod` é o que o Google usa pra decidir quando voltar. Carimbar a data de
// hoje em todo build seria mentira — a página não mudou só porque o build
// rodou — e sitemap que diz "tudo novo todo dia" o Google aprende a ignorar.
// Então a data sai do dado: é a leitura mais recente que a própria página
// mostra ao leitor. Nas páginas de livro ela anda quase todo dia, porque a
// sondagem de estoque anda — e isso não é inflar o número: a página imprime
// "em 18/09/2026 um navegador abriu essas páginas e leu", esse texto muda, e
// saber quando alguém conferiu é o produto aqui. Se as sondas pararem, o
// lastmod para junto.
const maiorData = (...ds) => ds.flat().filter(d => /^\d{4}-\d{2}-\d{2}$/.test(d || '')).sort().at(-1);
const dataDoLivro = (l) => maiorData(
  l.verificado_em,
  (l.evidencias || []).map(e => e.acessado_em),
  MERCADO[l.isbn13]?.estoque?.em,
  MERCADO[l.isbn13]?.loja?.em,
);

// ---- home
const comLivro = situacoes.filter(s => (porSit.get(s.slug) || []).length);
escreve('index.html', pagina({
  titulo: `${NOME} — livro infantil pra cada momento difícil`,
  desc: 'Catálogo de livro infantil por situação da vida da criança. Cada indicação carrega a fonte que a sustenta.',
  canon: SITE + '/',
  corpo: `<section class="heroi">
  <div>
    <p class="olho">Livro infantil por situação</p>
    <h1>Tem um livro pra <em>essa conversa.</em></h1>
    <p class="sub">Escolha o momento que a sua casa está vivendo.<span class="so-largo"> A página diz qual livro, pra que idade, e de onde veio cada afirmação — com a fonte aberta do lado.</span></p>
    <ul class="atalhos" aria-label="Atalhos para as situações">${comLivro.map(s => `<li><a href="/s/${esc(s.slug)}">${esc(s.titulo.replace(/^Livro pra quando /, ''))}</a></li>`).join('')}</ul>
  </div>
  <figure class="arte arte-home">${arte('capa', 'Ilustração: um adulto e uma criança lendo juntos numa poltrona, à noite', { eager: true })}</figure>
</section>
<h2 id="situacoes">Escolha a situação</h2>
<ul class="grade">
${comLivro.map(s => `  <li class="cartao">${arte(s.slug, '', { sizes: '(min-width:700px) 330px, 100vw' }) || semArte}<div class="c"><a href="/s/${esc(s.slug)}">${esc(s.titulo)}</a><p><span class="n">${nLivros((porSit.get(s.slug) || []).length)}</span> · ${esc(s.pergunta)}</p></div></li>`).join('\n')}
</ul>
<h2>Como cada página é feita</h2>
<ol class="passos">
  <li><b>Por situação, não por título</b>Os livros ficam lado a lado numa tabela: tamanho, forma do texto, quem narra, se está à venda.</li>
  <li><b>Com a fonte à vista</b>Cada afirmação aponta pra ${FONTES_EM_USO}, com link e data.</li>
  <li><b>O que não sabemos, dizemos</b>Ninguém aqui finge ter lido o livro. Se a fonte não cobre, a página avisa.</li>
</ol>`,
}), maiorData(livros.map(dataDoLivro), situacoes.flatMap(s => (s.evidencias || []).map(e => e.acessado_em))));

// ---- situação: matriz, não lista
for (const s of situacoes) {
  const arr = porSit.get(s.slug) || [];
  if (!arr.length) continue;
  const cols = s.colunas?.length ? s.colunas : ['idade_editora', 'paginas', 'forma', 'narrador', 'disponibilidade'];
  const linhas = arr.map(l => `      <tr role="row">
        <td class="tit" role="cell"><a href="/l/${esc(l.isbn13)}">${capa(l, 'mini')}<span><b>${esc(l.titulo)}</b><br><span class="selo">${esc(l.autor)}</span></span></a></td>
${cols.map(c => `        <td class="c" role="cell" data-label="${esc(COLS[c].curto || COLS[c].cab.replace(/<br>/g, ' '))}">${COLS[c].cel(l)}</td>`).join('\n')}
      </tr>`).join('\n');
  const picks = (s.faixas || []).map(f => {
    const l = livros.find(x => x.isbn13 === f.isbn13);
    if (!l) return '';
    const ev = (l.evidencias || [])[f.base ?? 0];
    return `<div class="pick">${capa(l, 'media')}<div class="pick-c"><h3>Se for comprar um só${f.faixa ? ` · ${esc(f.faixa)}` : ''}</h3>
  <div class="t"><a href="/l/${esc(l.isbn13)}">${esc(l.titulo)}</a></div>
  <div class="por">${esc(l.autor)} · ${esc(l.editora)}</div>
  ${ev ? `<blockquote>“${esc(ev.trecho)}” — <a href="${esc(ev.url)}" rel="noopener">${esc(ev.veiculo || ev.tipo.replace(/_/g, ' '))} ↗</a></blockquote>` : ''}</div></div>`;
  }).join('\n');
  const descricao = preenche(s.descricao, contagens(arr));
  escreve(`s/${s.slug}.html`, pagina({
    titulo: `${s.h1 || s.titulo} — livro infantil por idade`,
    desc: descricaoCurta(descricao),
    canon: `${SITE}/s/${s.slug}`,
    migalhas: trilha(SITE, [{ nome: s.titulo, url: `/s/${s.slug}` }]),
    dados: {
      '@context': 'https://schema.org',
      '@type': 'CollectionPage',
      name: s.h1 || s.titulo,
      url: `${SITE}/s/${s.slug}`,
      inLanguage: 'pt-BR',
      mainEntity: {
        '@type': 'ItemList',
        numberOfItems: arr.length,
        itemListElement: arr.map((l, i) => ({
          '@type': 'ListItem', position: i + 1, url: `${SITE}/l/${l.isbn13}`, name: l.titulo,
        })),
      },
    },
    imagem: temArte(s.slug) ? s.slug : 'capa',
    corpo: `<section class="heroi sit">
  <div>
    <p class="olho"><a href="/#situacoes">Situações</a></p>
    <h1>${esc(s.h1 || s.titulo)}</h1>
    <p class="sub">${esc(descricao)}</p>
    <ul class="fatos"><li class="badge">${nLivros(arr.length)}</li><li class="badge${contagens(arr).n_idade ? ' idade' : ' nd'}">idade da editora em ${contagens(arr).n_idade} de ${arr.length}</li></ul>
  </div>
  ${temArte(s.slug) ? `<figure class="arte">${arte(s.slug, `Ilustração: ${s.titulo.toLowerCase()}`, { eager: true, sizes: '(min-width:860px) 420px, 100vw' })}</figure>` : ''}
</section>
<div class="estreito">
${picks}
</div>
<h2 class="matriz-tit" id="matriz-tit">${arr.length === 1 ? 'O livro' : `Os ${arr.length} livros, lado a lado`}</h2>
<p class="arrasta">Arraste a tabela pro lado pra ver todas as colunas →</p>
<div class="rolo"><table role="table" aria-labelledby="matriz-tit">
  <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">Livro</th>${cols.map(c => `<th class="c" role="columnheader" scope="col">${COLS[c].cab}</th>`).join('')}</tr></thead>
  <tbody role="rowgroup">
${linhas}
  </tbody>
</table></div>
${s.texto ? `<p>${esc(preenche(s.texto, contagens(arr)))}</p>` : ''}
${(s.veja || []).length ? `<h2>Veja também</h2>\n<ul class="grade">${s.veja.map(sl => situacoes.find(x => x.slug === sl)).filter(Boolean).map(v => `<li class="cartao mini">${arte(v.slug, '', { sizes: '112px' }) || semArte}<div class="c"><a href="/s/${esc(v.slug)}">${esc(v.titulo)}</a></div></li>`).join('')}</ul>` : ''}
${s.lacuna ? `<h2>O que falta nesta página</h2>\n<p class="aviso" data-rotulo="lacuna">${esc(preenche(s.lacuna, contagens(arr)))}</p>` : ''}
<p class="selo legenda">Coluna vazia quer dizer que a fonte não cobre aquilo — não que a resposta seja não.</p>`,
  }), maiorData((s.evidencias || []).map(e => e.acessado_em), arr.map(dataDoLivro)));
}

// Livro provado só pela ficha da loja (SPEC, anti-alucinação, segunda fonte).
// A página diz de onde veio a prova porque as duas não valem o mesmo: catálogo
// externo é um registro que qualquer um reconsulta pelo ISBN; ficha de loja
// sai do ar com o produto. Quem lê tem direito de saber em qual das duas o
// "este livro existe" desta página se apoia.
function provaDeLoja(l) {
  const res = (l.disponibilidade?.resolucoes || []).filter(r => r.titulo_bateu);
  if (!res.length || res.some(r => r.fonte !== 'ficha_loja')) return '';
  const r = res[0];
  return `<br><span class="selo">edição conferida na ficha de ${esc(r.host || 'loja')} em ${dataBr(r.em)}; nenhum catálogo externo registra este ISBN</span>`;
}

// Dois blocos que ainda não têm dado. O resumo fica DEPOIS das evidências e
// aponta pra elas pelo número: ele não pode parecer mais forte que as fontes
// que resume. Resenha de leitor é citação atribuída, nunca nota, e não entra
// no JSON-LD (ver dadosDoLivro).
function resumoIa(l, evs) {
  const r = l.resumo_ia;
  if (!r?.texto) return '';
  const fontes = (r.fontes || []).filter(i => evs[i]);
  return `<section class="resumo-ia" aria-labelledby="resumo-ia"><h2 id="resumo-ia">Resumo por IA das fontes</h2>
<p class="rotulo-ia"><span class="badge">gerado por IA</span>${r.gerado_em ? `<span class="badge">${dataBr(r.gerado_em)}</span>` : ''}${r.modelo ? `<span class="badge">${esc(r.modelo)}</span>` : ''}</p>
<p>${esc(r.texto)}</p>
<p class="selo">Resume só as fontes ${fontes.length ? fontes.map(i => `<a href="#ev${i}">${i + 1}</a>`).join(', ') : 'acima'}. Se algo aqui não estiver nelas, vale a fonte.</p></section>`;
}
function resenhas(l) {
  const rs = (l.reviews || []).filter(x => x?.texto && x?.url);
  if (!rs.length) return '';
  return `<h2>Resenhas de leitores</h2>
<ul class="reviews">${rs.map(x => `<li class="review"><blockquote><p>“${esc(x.texto)}”</p></blockquote><p class="de">— <b>${esc(x.autor || 'leitor')}</b>, <a href="${esc(x.url)}" rel="noopener nofollow">${esc(x.plataforma || 'fonte')} ↗</a>${x.data ? ` · ${dataBr(x.data)}` : ''}</p></li>`).join('')}</ul>
<p class="selo">Opinião de quem leu, citada como foi publicada. Não é avaliação deste site.</p>`;
}

// Botão de compra no topo: no celular "Onde encontrar" fica a uma tela e meia
// abaixo. Aponta pra loja onde o preço foi lido; se não há preço, pra primeira.
function atalhoCompra(l) {
  const lojas = l.disponibilidade?.compra || [];
  if (!lojas.length || l.disponibilidade?.estado === 'esgotado') return '';
  const onde = (precoDe(l)?.onde || '').toLowerCase();
  const c = lojas.find(x => onde && (x.loja.toLowerCase().includes(onde) || onde.includes(x.loja.toLowerCase()))) || lojas[0];
  return `<p class="comprar"><a class="comprar-btn" href="${esc(c.url)}" rel="noopener">Ver na ${esc(c.loja)} ↗</a>${lojas.length > 1 ? `<a class="comprar-mais" href="#onde-encontrar">mais ${lojas.length - 1} ${lojas.length > 2 ? 'lojas' : 'loja'} ↓</a>` : ''}</p>`;
}

// ---- livro
for (const l of livros) {
  const evs = l.evidencias || [];
  const r = l.rubrica || {};
  const rot = { idade_editora: 'Idade', nomeia_evento: 'Nomeia o evento', enquadramento: 'Enquadramento', narrador: 'Narrador', material_adulto: 'Material pro adulto' };
  const legivel = { direto: 'diz o nome', metafora: 'usa metáfora', religioso: 'religioso', secular: 'secular', ambiguo: 'ambíguo', crianca: 'criança', adulto: 'adulto', animal: 'animal', objeto: 'objeto', sim: 'sim', nao: 'não', nao_coberto: 'a fonte não diz' };
  escreve(`l/${l.isbn13}.html`, pagina({
    titulo: `${l.titulo}, de ${l.autor} — pra que idade e o que traz`,
    desc: descricaoLivro({ titulo: l.titulo, editora: l.editora, ano: l.ano, idade: val(r, 'idade_editora'), paginas: l.paginas, nomeia: val(r, 'nomeia_evento'), idadeContestada: (l.idade_recusada || []).length > 0 }),
    canon: `${SITE}/l/${l.isbn13}`,
    dados: dadosDoLivro(l),
    migalhas: trilha(SITE, [
      ...(l.situacoes || []).map(sl => situacoes.find(x => x.slug === sl)).filter(Boolean).slice(0, 1).map(s => ({ nome: s.titulo, url: `/s/${s.slug}` })),
      { nome: l.titulo, url: `/l/${l.isbn13}` },
    ]),
    imagem: (l.situacoes || []).find(temArte) || 'capa',
    corpo: `<div class="estreito" style="padding-top:20px">
<p class="olho">${(l.situacoes || []).map(sl => situacoes.find(x => x.slug === sl)).filter(Boolean).map(s => `<a href="/s/${esc(s.slug)}">${esc(s.titulo)}</a>`).join(' · ') || 'Livro'}</p>
<div class="topo-livro">${capa(l, 'grande', { jaVisivel: true })}<div><h1>${esc(l.titulo)}</h1>
<p class="sub">${esc(l.autor)}${creditoIlustracao(l)} · ${esc(l.editora)}${l.ano ? `, ${l.ano}` : ''}</p>
<ul class="fatos">${val(r, 'idade_editora') && val(r, 'idade_editora') !== 'nao_coberto' ? `<li class="badge idade">${esc(val(r, 'idade_editora'))}</li>` : `<li class="badge nd">idade: ${esc(rotuloIdadeAusente(l))}</li>`}${l.paginas ? `<li class="badge">${l.paginas} páginas</li>` : ''}${FORMA[val(r, 'forma')] ? `<li class="badge">${FORMA[val(r, 'forma')]}</li>` : ''}</ul>
${precoBr(l) ? `<p class="preco">${precoBr(l)} <span class="selo">${esc(precoRotulo(l))}</span></p>` : ''}
${atalhoCompra(l)}
${l.previa?.folheavel ? `<p><a class="folhear" href="https://books.google.com.br/books?id=${esc(l.previa.volume)}&printsec=frontcover" rel="noopener" target="_blank">Folhear as primeiras páginas ↗</a></p>
<p class="selo">Amostra no Google Livros, liberada pela editora. Abre em outra aba; nem todo o livro está disponível.</p>` : ''}</div></div>
<ul class="ficha">
  <li><b>Idade indicada</b> <span>${val(r, 'idade_editora') === 'nao_coberto' ? `<span class="nd">${esc(rotuloIdadeAusente(l))}</span>` : `${esc(val(r, 'idade_editora'))} <span class="selo">(pela editora)</span>${fonteDe(r, 'idade_editora', evs)}`}</span></li>
  ${Object.entries(rot).filter(([k]) => k !== 'idade_editora').map(([k, label]) => `<li><b>${label}</b> <span>${val(r, k) === 'nao_coberto' ? `<span class="nd">${legivel.nao_coberto}</span>` : esc(legivel[val(r, k)] ?? '—')}${fonteDe(r, k, evs)}</span></li>`).join('\n  ')}
  ${l.origem ? `<li><b>Origem</b> <span>${esc(l.origem === 'traducao' ? `tradução${l.ano_original ? `, original de ${l.ano_original}` : ''}` : 'nacional')}</span></li>` : ''}
  ${l.paginas ? `<li><b>Páginas</b> <span>${l.paginas}</span></li>` : ''}
  <li><b>ISBN</b> <span>${esc(l.isbn13)}${provaDeLoja(l)}${(l.outras_edicoes || []).map(o => `<br><span class="selo">edição ${esc(o.formato || 'alternativa')}: ${o.url ? `<a href="${esc(o.url)}" rel="noopener">${esc(o.isbn13)}</a>` : esc(o.isbn13)}</span>`).join('')}</span></li>
  <li><b>Conferido em</b> <span>${dataBr(l.verificado_em)}</span></li>
</ul>
${(l.disponibilidade?.compra || []).length ? `<h2 id="onde-encontrar">Onde encontrar</h2>
${esgotadoNota(l)}<ul class="lojas">${l.disponibilidade.compra.map(c => `<li><a href="${esc(c.url)}" rel="noopener">${esc(c.loja)} ↗</a>${c.edicao ? ` <span class="selo">${esc(c.edicao)}</span>` : ''}</li>`).join('')}</ul>
<p class="selo">Links diretos, sem comissão.${venda(l) ? ` Em ${dataBr(venda(l).em)} um navegador abriu essas páginas e leu: ${esc((venda(l).onde || []).join('; ').replace(/[.;\s]+$/, ''))}.` : ' Na última passagem nenhuma loja respondeu de forma legível, então não dá pra afirmar que está à venda hoje.'} Preço e estoque mudam.</p>` : ''}
<h2>De onde vem cada afirmação</h2>
<div class="evs">
${evs.map((e, i) => `<div class="ev" id="ev${i}"><div class="meta"><span class="n">fonte ${i + 1}</span><span class="tipo">${esc((e.veiculo || e.tipo).replace(/_/g, ' '))}</span>${e.autor ? `<span>· ${esc(e.autor)}</span>` : ''}<span>· acessado ${dataBr(e.acessado_em)}</span></div><q>${esc(e.trecho)}</q><a class="abrir" href="${esc(e.url)}" rel="noopener">abrir a fonte ↗</a></div>`).join('\n')}
</div>
${resumoIa(l, evs)}
${resenhas(l)}
${l.nota ? `<p class="nota">${esc(l.nota)}</p>` : ''}
${avisoEditoraPaga(l) ? `<p class="nota">${esc(avisoEditoraPaga(l))}</p>` : ''}
<h2>O que a evidência não cobre</h2>
<p class="aviso" data-rotulo="a fonte não diz">${esc(l.nao_coberto)}</p>
${l.nao_aborda ? `<h2>O que este livro não aborda</h2>\n<p class="aviso" data-rotulo="fora do livro">${esc(l.nao_aborda)}</p>` : ''}
${(l.situacoes || []).length ? `<h2>Aparece em</h2>\n<ul class="grade">${(l.situacoes || []).map(sl => { const s = situacoes.find(x => x.slug === sl); return s ? `<li class="cartao mini">${arte(s.slug, '', { sizes: '112px' }) || semArte}<div class="c"><a href="/s/${esc(s.slug)}">${esc(s.titulo)}</a></div></li>` : ''; }).join('')}</ul>` : ''}
</div>`,
  }), dataDoLivro(l));
}

gravar(join(P.site, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.map(({ u, desde }) => `  <url><loc>${SITE}${u}</loc>${desde ? `<lastmod>${desde}</lastmod>` : ''}</url>`).join('\n')}
</urlset>
`);
// capas versionadas -> site
{
  const dir = join(ROOT, 'data/capas');
  if (existsSync(dir)) cpSync(dir, join(P.site, 'capas'), { recursive: true });
}
gravar(join(P.site, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
gravar(join(P.site, 'llms.txt'), `# ${NOME}

> Catálogo de livros infantis com edição brasileira, organizado por situação da vida da criança. Cada livro tem ficha conferida (ISBN, editora, idade indicada pela editora) e cada afirmação cita a fonte com link e data de acesso.

## Situações
${situacoes.filter(s => (porSit.get(s.slug) || []).length).map(s => `- [${s.titulo}](${SITE}/s/${s.slug}): ${s.pergunta} ${nLivros((porSit.get(s.slug) || []).length)}.`).join('\n')}
`);
gravar(join(P.site, `${INDEXNOW}.txt`), INDEXNOW);

console.log(`gerado: ${urls.length} páginas (${situacoes.filter(s => (porSit.get(s.slug) || []).length).length} situações, ${livros.length} livros)`);
