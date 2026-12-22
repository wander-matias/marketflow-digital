(function () {
  'use strict';
  // === BLOCO 1 ===

  const chat = document.getElementById('chat');
  const opcoesEl = document.getElementById('opcoes');
  const btnReiniciar = document.getElementById('reiniciar');
  if (!chat || !opcoesEl || !btnReiniciar) return;

  const reduzirMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let fluxo = null;
  let estado = {};
  let sessao = 0; // muda a cada reinício, para cancelar mensagens antigas

  const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  function buscar(caminho, objeto) {
    return caminho.split('.').reduce(function (atual, chave) {
      return atual && atual[chave] !== undefined ? atual[chave] : undefined;
    }, objeto);
  }

  // Troca {{produto.preco}}, {{nivel}} etc. pelos valores reais
  function preencher(texto) {
    const dados = Object.assign({ produto: fluxo.produto }, estado);
    return texto.replace(/\{\{\s*([\w.]+)\s*\}\}/g, function (_, caminho) {
      const valor = buscar(caminho, dados);
      return valor !== undefined ? valor : '';
    });
  }

  function rolarParaOFim() {
    chat.scrollTop = chat.scrollHeight;
  }

  // Cria a bolha de mensagem. Usa textContent (nunca innerHTML) por segurança.
  function criarMensagem(texto, tipo) {
    const el = document.createElement('div');
    el.className = 'msg ' + tipo;
    texto.split(/(https?:\/\/\S+)/g).forEach(function (parte) {
      if (/^https?:\/\//.test(parte)) {
        const link = document.createElement('a');
        link.href = parte;
        link.textContent = parte;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        el.appendChild(link);
      } else if (parte) {
        el.appendChild(document.createTextNode(parte));
      }
    });
    chat.appendChild(el);
    rolarParaOFim();
  }

  function criarDigitando() {
    const el = document.createElement('div');
    el.className = 'msg bot digitando';
    el.setAttribute('aria-label', 'Digitando');
    ['', '', ''].forEach(function () {
      el.appendChild(document.createElement('span'));
    });
    chat.appendChild(el);
    rolarParaOFim();
    return el;
  }

  // === BLOCO 2 ===
  async function mostrarMensagens(lista, idSessao) {
    for (const texto of lista) {
      const digitando = criarDigitando();
      await esperar(reduzirMovimento ? 0 : 700 + Math.min(texto.length * 15, 900));
      digitando.remove();
      if (idSessao !== sessao) return false; // a conversa foi reiniciada
      criarMensagem(preencher(texto), 'bot');
    }
    return true;
  }

  // Junta as mensagens variáveis (por nível, etc.) com as mensagens fixas do nó
  function coletarMensagens(no) {
    let lista = [];
    if (no.mensagens_por) {
      const blocos = Array.isArray(no.mensagens_por) ? no.mensagens_por : [no.mensagens_por];
      blocos.forEach(function (bloco) {
        const escolhidas = bloco[estado[bloco.chave]] || bloco.padrao || [];
        lista = lista.concat(escolhidas);
      });
    }
    return lista.concat(no.mensagens || []);
  }

  async function irPara(id) {
    const idSessao = sessao;
    const no = fluxo.nos[id];
    if (!no) {
      console.error('Nó não encontrado no fluxo:', id);
      return;
    }
    opcoesEl.replaceChildren();

    const continuar = await mostrarMensagens(coletarMensagens(no), idSessao);
    if (!continuar || idSessao !== sessao) return;
    if (no.fim || !no.opcoes) return;

    no.opcoes.forEach(function (opcao) {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.textContent = opcao.texto;
      botao.addEventListener('click', function () { escolher(opcao); });
      opcoesEl.appendChild(botao);
    });
  }

  // === BLOCO 3 ===
  function escolher(opcao) {
    opcoesEl.replaceChildren();
    criarMensagem(opcao.texto, 'eu');
    if (opcao.salvar) Object.assign(estado, opcao.salvar);
    irPara(opcao.proximo);
  }

  function iniciar() {
    sessao += 1;
    estado = {};
    chat.replaceChildren();
    opcoesEl.replaceChildren();
    irPara(fluxo.inicio);
  }

  async function carregar() {
    try {
      const resposta = await fetch('fluxo/fluxo.json');
      if (!resposta.ok) throw new Error('HTTP ' + resposta.status);
      fluxo = await resposta.json();
      iniciar();
    } catch (erro) {
      console.error('Erro ao carregar o fluxo:', erro);
      criarMensagem('Não foi possível carregar o fluxo. Abra a página por um servidor (http://localhost:8000), não pelo arquivo direto.', 'bot');
    }
  }

  btnReiniciar.addEventListener('click', function () {
    if (fluxo) iniciar();
  });

  carregar();
})();
