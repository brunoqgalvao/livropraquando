// Casos tirados de páginas reais (colhidas em 18/09/2026). Se um deles quebrar,
// alguma loja mudou o layout e a extração virou chute.
import { semEndereco, idadeDaEditora, idadeDaAmazon, faixaDoTexto, estoqueDaPagina, valorBr, precoDaLoja, paginasDaFicha, ilustradorDaFicha, rotuloIdadeAusente, isbnDaPagina, SELETOR_BOTOES } from './ficha.mjs';
import assert from 'node:assert/strict';

let ok = 0, falhou = 0;
const t = (nome, f) => { try { f(); ok++; } catch (e) { falhou++; console.log(`FALHOU  ${nome}\n        ${e.message}`); } };

t('faixa "4 - 10 anos"', () => assert.equal(faixaDoTexto('4 - 10 anos'), '4 a 10'));
t('faixa "12 anos e acima"', () => assert.equal(faixaDoTexto('12 anos e acima'), '12+'));
t('faixa "+ 4 anos"', () => assert.equal(faixaDoTexto('+ 4 anos'), '4+'));
t('faixa vazia', () => assert.equal(faixaDoTexto('Livro capa dura'), null));

t('Cia das Letras: a partir de 0 ano', () =>
  assert.equal(idadeDaEditora('Além de Bibo na escola, conheça também a nova edição. Indicado para leitores a partir de 0 ano. FICHA TÉCNICA Páginas: 32').valor, '0+'));

t('Aletria: pré-leitores', () =>
  assert.equal(idadeDaEditora('Indicado para pré-leitores (a partir de 0 anos) Título original: El Monstruo').valor, '0+'));

t('Ciranda: Faixa Etária: + 4 anos', () =>
  assert.equal(idadeDaEditora('Linha Editorial: Ciranda na Escola Faixa Etária: + 4 anos Assuntos (tags): Família').valor, '4+'));

t('indicação dupla não vira faixa', () => {
  const r = idadeDaEditora('Indicado para bebês e crianças pequenas (leitura compartilhada); e a partir de 5 anos (leitura independente)');
  assert.equal(r.ambigua, true);
  assert.equal(r.valor, undefined);
});

t('sinopse solta não vira idade', () =>
  assert.equal(idadeDaEditora('A autora escreveu o livro a partir de 3 anos de conversas com professores.'), null));

t('menu de loja não vira idade', () =>
  assert.equal(idadeDaEditora('COMPRE POR CATEGORIAS FICÇÃO INFANTIL JOVEM PRÉ-VENDA AUDIOBOOKS Frete grátis para todo o Brasil'), null));

t('Amazon: metadado da editora', () => {
  const r = idadeDaAmazon({ ficha: ['Editora ‏ : ‎ Paginas', 'Idade de leitura ‏ : ‎ 4 - 10 anos'] });
  assert.equal(r.valor, '4 a 10');
  assert.equal(r.deLeitores, false);
});

t('Amazon: enquete de comprador vem marcada', () => {
  const r = idadeDaAmazon({ ficha: ['Idade de leitura ‏ : ‎ Idade sugerida pelo cliente: 2 - 6 anos'] });
  assert.equal(r.valor, '2 a 6');
  assert.equal(r.deLeitores, true);
});

t('Amazon em estoque', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Somente 5 em estoque.' } }).ok, true));

t('Amazon sem bloco = não sei', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: {} }).ok, null));

t('Ciranda: indisponível ganha do carrinho', () =>
  assert.equal(estoqueDaPagina({ host: 'cirandacultural.com.br', titulo: 'Livro Mas e eu?',
    texto: 'R$ 34,90 Quantidade - + Adicionar ao carrinho Produto Indisponível Consulte frete e prazo de entrega. '.repeat(6) }).ok, false));

t('403 não é esgotado', () =>
  assert.equal(estoqueDaPagina({ host: 'editoratexugo.com.br', titulo: '403 Forbidden', texto: '' }).ok, null));

t('página vazia não é esgotado', () =>
  assert.equal(estoqueDaPagina({ host: 'editorapeiropolis.com.br', titulo: 'Peirópolis', texto: '' }).ok, null));

t('sem sinal nenhum = não sei', () =>
  assert.equal(estoqueDaPagina({ host: 'aletria.com.br', titulo: 'O monstro das cores',
    texto: 'Título original: El Monstruo de Colores va al cole. Autora: Anna Llenas. '.repeat(8) }).ok, null));


t('"12 anos e acima" e capturado inteiro, nao truncado em "12 anos"', () =>
  assert.equal(idadeDaEditora('Idade de leitura : 12 anos e acima Numero de paginas 24 paginas').valor, '12+'));

t('Amazon "12 anos e acima"', () =>
  assert.equal(idadeDaAmazon({ ficha: ['Idade de leitura \u200f : \u200e 12 anos e acima'] }).valor, '12+'));


t('Amazon: "Estimativa de envio" e livro comprável', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Estimativa de envio de 2 a 3 dias' } }).ok, true));

t('Amazon: fora de estoque ganha, mesmo com prazo de envio na mesma frase', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Temporariamente fora de estoque. Estimativa de envio de 2 a 3 dias.' } }).ok, false));

// Caso real do "Mas e eu?" em 20/09: quando o item não é comprável, a Amazon não
// renderiza `#availability` nenhum — o aviso vai pro `#outOfStockBuyBox`. A gente
// lia `null` ("não consegui olhar") onde a loja estava dizendo, com todas as
// letras, que não tem. Livro só-Amazon nunca chegava a esgotado por isso.
t('Amazon: "não temos previsão" e esgotado, nao "nao sei"', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque:
    'Não disponível. Não temos previsão de quando este produto estará disponível novamente.' } }).ok, false));

// A mesma frase vale em loja de editora, onde a leitura e o texto inteiro.
t('frase de sem-previsao tambem vale fora da Amazon', () =>
  assert.equal(estoqueDaPagina({ host: 'cirandacultural.com.br', titulo: 'Mas e eu?',
    texto: 'Não temos previsão de quando este produto estará disponível novamente. '.repeat(6) }).ok, false));

// Guarda contra o oposto: "Imagem não disponível" e placeholder de foto e
// aparece em pagina de livro a venda. Nao pode virar esgotado.
t('"Imagem nao disponivel" nao e sinal de estoque', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Imagem não disponível Em estoque' } }).ok, true));


// --- preço: casos reais de 18/09, todos da mesma pagina ------------------
const CIA = 'BIBO NA ESCOLA Autor/Ilustrador: Silvana Rando Livro fisico R$ 67,90 / A vista Comprar agora '
  + 'COMPRADOS JUNTOS Bibo na escola R$ 67,90 Bibo no sitio R$ 67,90 Bibo no mercado R$ 67,90 PRECO TOTAL DE R$ 203,70 '
  + 'O CONTINENTE Erico Verissimo R$ 107,90';

t('valorBr le "R$ 67,90"', () => assert.equal(valorBr('R$ 67,90'), 67.9));
t('valorBr le preco quebrado em elementos', () => assert.equal(valorBr('R$ 47 , 90'), 47.9));
t('valorBr le milhar', () => assert.equal(valorBr('R$ 1.203,70'), 1203.7));
t('valorBr recusa R$ 0,00 do Kindle', () => assert.equal(valorBr('Kindle R$ 0,00'), null));

t('Cia das Letras: pega o livro, nao o combo de tres volumes', () => {
  const r = precoDaLoja({ host: 'companhiadasletras.com.br', texto: CIA });
  assert.equal(r.valor, 67.9);
  assert.equal(r.formato, 'impresso');
});

t('Amazon: buy box, nao Kindle nem marketplace nem parcela', () => {
  const r = precoDaLoja({ host: 'amazon.com.br', amazon: { core: 'R$ 47,90\nR$47\n,\n90 ' },
    texto: 'Kindle R$ 0,00 ou R$ 7,90 para comprar Novo a partir de R$ 36,90 Em ate 2x R$ 23,95' });
  assert.equal(r.valor, 47.9);
});

t('schema.org ganha da leitura de texto', () => {
  const r = precoDaLoja({ host: 'cirandacultural.com.br',
    jsonld: [{ '@type': 'Product', offers: { '@type': 'Offer', price: '31.41', priceCurrency: 'BRL' } }],
    texto: 'De R$ 34,90 por R$ 31,41' });
  assert.equal(r.valor, 31.41);
});

t('microdado da Aletria', () => {
  const r = precoDaLoja({ host: 'aletria.com.br', micro: { price: '88.90', priceCurrency: 'BRL' }, texto: '' });
  assert.equal(r.valor, 88.9);
});

t('moeda estrangeira nao entra', () =>
  assert.equal(precoDaLoja({ host: 'x.com', jsonld: [{ offers: { price: '9.99', priceCurrency: 'USD' } }], texto: '' }), null));

t('loja sem ancora nenhuma nao devolve preco', () =>
  assert.equal(precoDaLoja({ host: 'coletivoleitor.com.br', texto: 'Comprar Agora Ler na Integra' }), null));

t('paginas da ficha da Amazon', () =>
  assert.equal(paginasDaFicha({ amazon: { ficha: ['Numero de paginas \u200f : \u200e 40 paginas'] } }).valor, 40));

t('paginas da ficha da editora', () =>
  assert.equal(paginasDaFicha({ texto: 'FICHA TECNICA Paginas: 32 Formato: 21.10 X 21.10 cm' }).valor, 32));

t('paginas: sem ficha, nada', () =>
  assert.equal(paginasDaFicha({ texto: 'Um livro sobre 32 maneiras de brincar' }), null));


// --- ilustrador: strings reais das fichas de 18/09 -----------------------
t('Ciranda: corta no rotulo seguinte, nao engole "Idioma"', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Autor: Emily Johnson Ilustrador: Spike Maguire Idioma Portugues Paginas 24' }).valor, 'Spike Maguire'));

t('Cia das Letras: "Ilustra\u00e7\u00e3o: X" seguido de "Tradu\u00e7\u00e3o:" (string real da p\u00e1gina)', () =>
  assert.equal(ilustradorDaFicha({ texto: 'ISBN: 978-65-565-4072-6 Selo: Brinque-Book Capa: Silvana Rando Ilustra\u00e7\u00e3o: Silvana Rando Tradu\u00e7\u00e3o:' }).valor, 'Silvana Rando'));

t('mesma ficha sem acento (loja escreve dos dois jeitos)', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Capa: Silvana Rando Ilustracao: Silvana Rando Traducao:' }).valor, 'Silvana Rando'));

t('Amazon: "(Ilustrador)" no byline', () =>
  assert.equal(ilustradorDaFicha({ amazon: { byline: 'por Danielle Graf (Autor), Gunther Jakobs (Ilustrador) Formato: Capa comum' } }).valor, 'Gunther Jakobs'));

t('Amazon so com "(Autor)" nao inventa ilustrador', () =>
  assert.equal(ilustradorDaFicha({ amazon: { byline: 'por Emily Johnson (Autor) Formato: Capa comum' }, texto: 'Com ilustracoes delicadas e um texto curto' }), null));

t('mencao em prosa nao e credito', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Com ilustracoes delicadas e um texto escrito com palavras-chave, este livro' }), null));

t('rotulo vazio nao vira nome', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Ilustracao: Traducao: Capa: Fulano' }), null));

// Strings que as lojas serviram em 18/09 quando fui atras dos 7 livros sem
// ilustrador. Seis das sete paginas nao creditam ninguem -- o que essas paginas
// tem e mencao em resenha e anuncio de outro livro. Os testes negativos aqui
// valem mais que o positivo: e deles que depende a diferenca entre "a fonte nao
// diz" e credito inventado.
t('byline com papeis juntos: quem escreveu tambem desenhou', () =>
  assert.equal(ilustradorDaFicha({ amazon: { byline: "por Anna Llenas (Autor, Ilustrador), Rosana Mont'Alverne (Tradutor), & 2 mais Formato: Capa dura" } }).valor, 'Anna Llenas'));

t('"imagem ilustrativa" nao e credito', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Foto do produto: imagem ilustrativa. Estante Virtual' }), null));

t('anuncio de outro livro na mesma pagina nao e credito', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Presente Chamado Irmao, Livro Infantil Ilustrado, Capa Dura, OrvalhoKids' }), null));

t('resenha de comprador elogiando arte nao e credito', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Maravilhoso! Ilustracoes lindas que conversam de uma maneira fofa com texto.' }), null));

t('resenha negativa citando ilustracoes nao e credito', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Qualidade do material e ilustracoes nao muito boas.' }), null));

t('bio do autor na Amazon nao vira credito de ilustrador de outro livro', () =>
  assert.equal(ilustradorDaFicha({ texto: 'Sou autora e ilustradora e exploro o mundo das emocoes atraves de imagens e historias.' }), null));


// A nota vira evidência na página do livro esgotado. Cortar no seco produzia
// "…estará disponível nova", que é o tipo de frase que ninguém relê.
t('nota longa corta em palavra inteira, com reticencia', () => {
  const n = estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque:
    'Não disponível. Não temos previsão de quando este produto estará disponível novamente.' } }).nota;
  assert.ok(n.endsWith('…'), n);
  assert.ok(!/\bnova$/.test(n.replace('…', '')), n);
  assert.ok(n.length <= 81, n);
});

t('nota curta fica inteira, sem reticencia', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Em estoque' } }).nota, 'Em estoque'));


// A linha "Idade indicada" não pode desmentir o parágrafo que explica por que
// ela está vazia.
t('sem recusa, a linha diz que a editora calou', () =>
  assert.equal(rotuloIdadeAusente({ isbn13: '1' }), 'a editora não indica'));

t('com recusa, a linha nao afirma que ninguem indicou', () =>
  assert.equal(rotuloIdadeAusente({ idade_recusada: [{ valor: '0 a 3' }] }), 'a única indicação que achamos não confere'));

t('lista de recusa vazia volta pro caso comum', () =>
  assert.equal(rotuloIdadeAusente({ idade_recusada: [] }), 'a editora não indica'));


// O botão de compra da Ciranda é um <input>: o rótulo mora no value e nunca
// chega ao innerText. Sem isto, "Tempo de escola" voltava `null` com o botão
// Comprar desenhado na tela — e `null` trava a regra dos 3 (item 17 do diário).
const PAGINA_CIRANDA = 'Livro Tempo de escola SKU 9786553843578 Avalie R$ 39,90 Quantidade - + Consulte frete e prazo de entrega Não sabe o CEP? INFORMAÇÕES Escrevi este texto para apresentar às crianças um pouco dos medos e das alegrias que senti quando criança, ao ter de ir para a escola pela primeira vez. Editora: Ciranda na Escola Edição: 1, 2024 Páginas: 32 ISBN: 9786553843578 Faixa Etária: + 4 anos';

t('Ciranda: botão Comprar na tela vale como à venda', () => {
  const r = estoqueDaPagina({ host: 'cirandacultural.com.br', texto: PAGINA_CIRANDA, botoes: 'Comprar | Ok' });
  assert.equal(r.ok, true);
  assert.match(r.nota, /botão de compra na tela/);
});

t('Ciranda: sem os botões, a mesma página segue ilegível', () =>
  assert.equal(estoqueDaPagina({ host: 'cirandacultural.com.br', texto: PAGINA_CIRANDA }).ok, null));

// O mesmo <input value="Comprar"> existe no DOM da página esgotada, escondido
// em 0x0. Quem manda é o texto negativo, que é checado antes.
t('Produto Indisponível ganha do botão de compra', () => {
  const r = estoqueDaPagina({
    host: 'cirandacultural.com.br',
    texto: PAGINA_CIRANDA + ' Produto Indisponível Avisar por e-mail',
    botoes: 'Avisar por e-mail | Ok',
  });
  assert.equal(r.ok, false);
  assert.match(r.nota, /Produto Indispon/i);
});

t('botão de avisar sozinho não vira à venda', () =>
  assert.equal(estoqueDaPagina({ host: 'cirandacultural.com.br', texto: PAGINA_CIRANDA, botoes: 'Avisar por e-mail | Ok' }).ok, null));

t('botão não mexe na Amazon, que tem bloco próprio', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: {}, botoes: 'Comprar agora' }).ok, null));

// Terceira casa do aviso, achada em 24/09 em "Tem alguém na barriga da mamãe":
// a Amazon não renderizou #availability nem #outOfStockBuyBox, e a frase estava
// solta no #desktop_buybox — junto do endereço de entrega, que vem depois. Ler
// `null` ali seria repetir o buraco do item 17 do diário uma camada mais fundo.
t('Amazon: aviso solto no buy box, com o endereço de entrega colado, e esgotado', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque:
    'Não disponível. Não temos previsão de quando este produto estará disponível novamente. Entregando em Bela Vista, 01319900. Atualizar local Adicionar à Lista' } }).ok, false));

// O outro lado do mesmo fallback: numa página à venda o buy box inteiro traz
// preço, entrega e o botão. Não pode virar `null` nem, pior, esgotado por causa
// de alguma palavra solta.
t('Amazon: buy box de página à venda continua lendo à venda', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque:
    'R$ 29,94 Entrega GRÁTIS quinta-feira, 1 de outubro Em estoque Quantidade: 1 Adicionar ao carrinho Comprar agora' } }).ok, true));

t('nota ilegível da Amazon não leva o endereço de entrega', () => {
  const r = estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Enviar para Fulano - São Sebastião 11624218\u200c Ver todas as opções de compra' } });
  assert.equal(r.ok, null);
  assert.doesNotMatch(r.nota, /Fulano|Sebasti|11624218/);
  assert.match(r.nota, /Ver todas as opções/);
});
t('"Entregando em <bairro>" também sai', () =>
  assert.equal(semEndereco('Entregando em Bela Vista, . Atualizar local Ver todas as opções'), 'Ver todas as opções'));
t('CEP solto também sai', () => assert.equal(semEndereco('Enviar para 11624-218 Ver opções'), 'Ver opções'));
t('só endereço vira nota sem trecho', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Enviar para Fulano - Cidade 01234567' } }).nota, 'disponibilidade ilegível'));

// O Play da VM (IP dos EUA) diz "não está disponível no seu país" pra e-book à
// venda no Brasil. Isso é bloqueio de região, não esgotado (O gatinho Pete, 13/10).
const PLAY = 'O gatinho Pete e o primeiro dia de aula. Este item não está disponível no seu país. ' + 'O Gatinho Pete está pronto para o seu primeiro dia de aula! '.repeat(6);
t('Play bloqueado por região não é esgotado', () => {
  const r = estoqueDaPagina({ host: 'play.google.com', texto: PLAY });
  assert.equal(r.ok, null);
  assert.match(r.nota, /região/);
});
t('"não está disponível" sem país continua sendo esgotado', () =>
  assert.equal(estoqueDaPagina({ host: 'loja.com.br', texto: PLAY.replace(' no seu país', '') }).ok, false));

// Apple Books, Play e Ubook só vendem e-book. Com a Amazon fora do ar, o render
// caía no preço do Apple Books e a página dizia "impresso" (Tina, 01/11).
t('preço do Apple Books é e-book', () =>
  assert.equal(precoDaLoja({ host: 'books.apple.com', jsonld: [{ '@type': 'Book', offers: { price: '27.90', priceCurrency: 'BRL' } }] })?.formato, 'e-book'));
t('preço de loja de livro físico continua sem formato e-book', () =>
  assert.notEqual(precoDaLoja({ host: 'cirandacultural.com.br', jsonld: [{ '@type': 'Product', offers: { price: '39.90', priceCurrency: 'BRL' } }] })?.formato, 'e-book'));

// Planeta e Companhia imprimem "ISBN 978-85-…", sem o "13" (Kiki, 02/11).
t('ficha da Planeta: "ISBN 978-85-422-4283-6"', () =>
  assert.equal(isbnDaPagina({ host: 'planetadelivros.com.br', texto: 'Editorial tatu-bola ISBN 978-85-422-4283-6 Páginas 32' }), '9788542242836'));
t('ISBN-10 sem "13" não vira ISBN-13', () =>
  assert.equal(isbnDaPagina({ host: 'x.com.br', texto: 'ISBN 85-7406-226-1 Páginas 32' }), null));
t('Amazon continua lendo só a ficha', () =>
  assert.equal(isbnDaPagina({ host: 'amazon.com.br', texto: 'ISBN 978-85-422-4283-6', amazon: { ficha: [] } }), null));

// Panda, 22/11: "Esgotado!" era de outro livro, no "Leia também".
const PANDA = 'Vou ganhar um irmãozinho Autor: Kes Gray e Sarah Nayler Disponibilidade: Imediata R$ 65,90 Quantidade: Comprar ' + 'A chegada de um novo bebê na família muda a vida de todos. '.repeat(5) + 'Leia também Tem gente nova no pedaço Esgotado! Comprar A árvore da família R$65,90 Comprar';
t('"Esgotado!" na vitrine "Leia também" não esgota o livro da página', () =>
  assert.notEqual(estoqueDaPagina({ host: 'pandabooks.com.br', titulo: 'Vou ganhar um irmãozinho', texto: PANDA }).ok, false));
t('"Esgotado" antes da vitrine continua esgotando', () =>
  assert.equal(estoqueDaPagina({ host: 'pandabooks.com.br', titulo: 'x', texto: 'Produto esgotado ' + PANDA }).ok, false));

const PAGINA_MF = 'ATÉ AS PRINCESAS FAZEM COCÔ! Favoritar Autor: CREESE, SARAH Editora: CIRANDA CULTURAL De: R$ 69,90 Por: R$ 45,44 Parcelamento Valor Valor Total Juros 1x R$ 45,44 R$ 45,44 sem juros Opções de parcelamento COMPRAR Compartilhar: Calcule o frete: Para envios internacionais, simule o frete no carrinho de compras. Não sei meu CEP EDITORA CIRANDA CULTURAL ISBN 9788538061922 PÁGINAS 8 IDIOMA PORTUGUÊS';

t('Martins Fontes: o seletor de botões pega o <a class="buy-button">', () =>
  assert.match(SELETOR_BOTOES, /a\.buy-button/));

t('Martins Fontes: COMPRAR visível vale como à venda', () =>
  assert.equal(estoqueDaPagina({ host: 'martinsfontespaulista.com.br', texto: PAGINA_MF, botoes: 'COMPRAR' }).ok, true));

t('Martins Fontes: "Produto Esgotado" na tela ganha do botão', () =>
  assert.equal(estoqueDaPagina({ host: 'martinsfontespaulista.com.br', texto: PAGINA_MF.replace('COMPRAR', 'Produto Esgotado Avise-me'), botoes: 'COMPRAR' }).ok, false));

const PAGINA_CIA = 'Home Infantil Relações, Emoções e Sociedade Marco queria dormir Gabriela Keselman Ilustração: Noemí Villamuza | Tradução: Mell Brites À noite, parece que tudo se transforma: o que é pequeno fica grande, o que é concreto vira abstrato e as coisas são engolidas pela escuridão. Livro E-book R$ 62,90 Comprar Você também encontra em: Selecione uma loja Sinopse';

t('Companhia: o seletor de botões pega o <button data-testid="buy-button">', () =>
  assert.match(SELETOR_BOTOES, /button\[data-testid="buy-button"\]:not\(\[disabled\]\)/));

t('Companhia: Comprar visível vale como à venda', () =>
  assert.equal(estoqueDaPagina({ host: 'companhiadasletras.com.br', texto: PAGINA_CIA, botoes: 'Comprar' }).ok, true));

t('Companhia: "Livro Indisponível" é fora de estoque', () =>
  assert.equal(estoqueDaPagina({ host: 'companhiadasletras.com.br', texto: PAGINA_CIA.replace('E-book R$ 62,90 Comprar', 'Indisponível'), botoes: '' }).ok, false));

t('Companhia: "Livro E-book Indisponível" também é', () =>
  assert.equal(estoqueDaPagina({ host: 'companhiadasletras.com.br', texto: PAGINA_CIA.replace('R$ 62,90 Comprar', 'Indisponível'), botoes: '' }).ok, false));

t('"Livro Indisponível" em outra loja não vira esgotado', () =>
  assert.equal(estoqueDaPagina({ host: 'exemplo.com.br', texto: PAGINA_CIA.replace('E-book R$ 62,90 Comprar', 'Indisponível'), botoes: '' }).ok, null));

const PAGINA_PANDA = 'Página Inicial/Panda Books/Infantil/O penico do bebê O penico do bebê Autora: Josca Ailine Baroukh R$ 71,90 Quantidade: Comprar CEP: - Calcular frete Sinopse Avaliações Ficha Técnica E-book Saiba mais e-book Certo dia, o bebê percebe que os bichos não usam fralda, e que crianças de sua idade já estão usando o penico. Leia também O bloco R$71,90 Comprar';

t('Panda: o seletor de botões pega o <button class="botao-comprar">', () =>
  assert.match(SELETOR_BOTOES, /button\.botao-comprar:not\(\[disabled\]\)/));

t('Panda: Comprar visível vale como à venda, e sem botão continua sem leitura', () => {
  assert.equal(estoqueDaPagina({ host: 'pandabooks.com.br', texto: PAGINA_PANDA, botoes: 'Comprar' }).ok, true);
  assert.equal(estoqueDaPagina({ host: 'pandabooks.com.br', texto: PAGINA_PANDA, botoes: '' }).ok, null);
});

t('Aletria: "Esse produto encontra-se indisponível" é fora de estoque', () =>
  assert.equal(estoqueDaPagina({ host: 'aletria.com.br', texto: 'Assistir Vídeo IRMÃO, IRMÃOZINHO, IRMÃOZÃO Código: GL5ZWZVJK Ops! Esse produto encontra-se indisponível. Deixe seu e-mail que avisaremos quando chegar. Meu irmão chegou causando muita confusão. Roubou tudo o que era meu: espaço, brinquedos e atenção. E agora, o que eu faço?! Indicado para pré-leitores (a partir de 0 anos) ISBN: 9786586881578 32 páginas', botoes: '' }).ok, false));

const SEM_OFERTA = 'Enviar para Fulano - São Sebastião 11624218\u200c Ver todas as opções de compra Adicionar à Lista';
t('Amazon sem oferta própria, com novo de vendedor parceiro, está à venda', () => {
  const r = estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: SEM_OFERTA, outros: 'Outros Novo a partir de R$ 59,90' } });
  assert.equal(r.ok, true);
  assert.equal(r.nota, 'sem oferta da Amazon; Novo a partir de R$ 59,90 de outros vendedores');
});
t('Amazon sem oferta própria e só usado segue ilegível', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: SEM_OFERTA, outros: 'Outros Usado a partir de R$ 30,00' } }).ok, null));
t('Amazon "Não disponível" no buy box ganha do bloco de outros vendedores', () =>
  assert.equal(estoqueDaPagina({ host: 'amazon.com.br', amazon: { estoque: 'Não disponível. Não temos previsão de quando este produto estará disponível novamente.', outros: 'Outros Novo a partir de R$ 59,90' } }).ok, false));

console.log(`${ok} passaram, ${falhou} falharam`);
process.exit(falhou ? 1 : 0);
