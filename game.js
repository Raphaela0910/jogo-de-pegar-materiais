
// Configurações principais do jogo Chuva de Tabuada
const TOTAL_RODADAS = 10;
const PONTOS_POR_ACERTO = 10;
const PONTUACAO_MAXIMA = TOTAL_RODADAS * PONTOS_POR_ACERTO;
const NOMES_PISTAS = ["Esquerda", "Meio", "Direita"];
const TIPOS_MATERIAIS = [
  { classe: "icone-lapis", nome: "Lápis" },
  { classe: "icone-caderno", nome: "Caderno" },
  { classe: "icone-estojo", nome: "Estojo" }
];

// Estado atual da partida
let rodadaAtual = 1;
let pontos = 0;
let pistaMochila = 1; // 0 = Esquerda, 1 = Meio, 2 = Direita
let jogoAtivo = false;
let rodadaEmAndamento = false;
let tempoInicioJogo = 0;
let animacaoId = null;
let ultimoTempoFrame = 0;

// Dados da conta atual
let contaAtual = null;
let itensCaindo = [];

// Elementos da tela
const textoRodada = document.getElementById("texto-rodada");
const textoConta = document.getElementById("texto-conta");
const textoPontos = document.getElementById("texto-pontos");
const arena = document.getElementById("arena");
const camadaItens = document.getElementById("camada-itens");
const mochilaJogador = document.getElementById("mochila-jogador");
const avisoFeedback = document.getElementById("aviso-feedback");
const textoFeedback = document.getElementById("texto-feedback");
const telaInicio = document.getElementById("tela-inicio");
const telaFim = document.getElementById("tela-fim");
const pontosFinais = document.getElementById("pontos-finais");
const pontosMaximos = document.getElementById("pontos-maximos");
const mensagemFinal = document.getElementById("mensagem-final");
const btnIniciar = document.getElementById("btn-iniciar");
const btnReiniciar = document.getElementById("btn-reiniciar");
const btnTema = document.getElementById("btn-tema");
const botoesPista = [
  document.getElementById("btn-pista-0"),
  document.getElementById("btn-pista-1"),
  document.getElementById("btn-pista-2")
];

// Verifica se o jogador prefere menos animação no aparelho
const prefereMenosAnimacao = window.matchMedia("(prefers-reduced-motion: reduce)");

// Envia o tamanho atual da página para o portal escolar
function avisarTamanhoPortal() {
  const altura = document.documentElement.scrollHeight;
  window.parent.postMessage({ type: "vrgame:resize", height: altura }, "*");
}

// Aplica tema claro ou escuro
function aplicarTema(tema) {
  if (tema === "light" || tema === "dark") {
    document.documentElement.setAttribute("data-theme", tema);
  }
}

// Alterna manualmente entre claro e escuro
function alternarTema() {
  const temaAtual = document.documentElement.getAttribute("data-theme");
  const novoTema = temaAtual === "dark" ? "light" : "dark";
  aplicarTema(novoTema);
}

// Move a mochila para a pista escolhida (0, 1 ou 2)
function moverMochila(novaPista) {
  if (novaPista < 0 || novaPista > 2) return;
  pistaMochila = novaPista;
  mochilaJogador.setAttribute("data-pista", String(pistaMochila));
  mochilaJogador.setAttribute("aria-label", "Mochila na pista " + NOMES_PISTAS[pistaMochila]);

  botoesPista.forEach((botao, indice) => {
    if (indice === pistaMochila) {
      botao.classList.add("ativo");
    } else {
      botao.classList.remove("ativo");
    }
  });
}

// Gera um número inteiro aleatório entre min e max (incluindo os dois)
function sortearInteiro(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

// Cria uma conta de tabuada que aumenta de dificuldade conforme a rodada
function gerarContaDaRodada(numeroRodada) {
  let fatorA = 2;
  let fatorB = 2;

  if (numeroRodada <= 3) {
    // Rodadas 1 a 3: tabuadas mais fáceis (2, 3, 4, 5 e 10)
    const faceis = [2, 3, 4, 5, 10];
    fatorA = faceis[sortearInteiro(0, faceis.length - 1)];
    fatorB = sortearInteiro(1, 10);
  } else if (numeroRodada <= 7) {
    // Rodadas 4 a 7: tabuadas intermediárias (3 a 8)
    fatorA = sortearInteiro(3, 8);
    fatorB = sortearInteiro(3, 10);
  } else {
    // Rodadas 8 a 10: tabuadas mais desafiadoras (6 a 9)
    fatorA = sortearInteiro(6, 9);
    fatorB = sortearInteiro(6, 10);
  }

  const respostaCerta = fatorA * fatorB;

  // Cria duas respostas erradas parecidas para testar a atenção
  const opcoesErradas = new Set();
  while (opcoesErradas.size < 2) {
    const variacao = sortearInteiro(-6, 6);
    const candidato = respostaCerta + variacao;
    if (candidato > 0 && candidato !== respostaCerta) {
      opcoesErradas.add(candidato);
    }
  }

  const listaErradas = Array.from(opcoesErradas);
  const pistaCerta = sortearInteiro(0, 2);

  // Distribui os 3 valores nas 3 pistas
  const valoresPistas = [0, 0, 0];
  let indiceErrada = 0;
  for (let p = 0; p < 3; p++) {
    if (p === pistaCerta) {
      valoresPistas[p] = respostaCerta;
    } else {
      valoresPistas[p] = listaErradas[indiceErrada];
      indiceErrada++;
    }
  }

  return {
    texto: `${fatorA} × ${fatorB}`,
    fatorA,
    fatorB,
    respostaCerta,
    pistaCerta,
    valoresPistas
  };
}

// Limpa os materiais da rodada anterior
function limparArena() {
  camadaItens.innerHTML = "";
  itensCaindo = [];
}

// Prepara e inicia uma nova rodada
function iniciarRodada() {
  limparArena();
  avisoFeedback.classList.add("escondido");

  contaAtual = gerarContaDaRodada(rodadaAtual);
  textoRodada.textContent = `${rodadaAtual} / ${TOTAL_RODADAS}`;
  textoConta.textContent = `${contaAtual.texto} = ?`;

  // Cria os 3 materiais escolares (um em cada pista)
  const ordemMateriais = [...TIPOS_MATERIAIS].sort(() => Math.random() - 0.5);

  for (let pista = 0; pista < 3; pista++) {
    const material = ordemMateriais[pista];
    const valor = contaAtual.valoresPistas[pista];

    const elemento = document.createElement("div");
    elemento.className = "material-caindo";
    elemento.style.left = `${pista * 33.33}%`;
    elemento.style.top = "-40px";

    elemento.innerHTML = `
      <div class="material-etiqueta">
        <span class="${material.classe}" aria-hidden="true"></span>
        <span>${valor}</span>
      </div>
    `;

    camadaItens.appendChild(elemento);

    itensCaindo.push({
      pista,
      valor,
      elemento,
      posicaoY: -40
    });
  }

  rodadaEmAndamento = true;
  ultimoTempoFrame = performance.now();
  animacaoId = requestAnimationFrame(atualizarQueda);
}

// Faz os materiais descerem pela tela a cada quadro
function atualizarQueda(tempoAtual) {
  if (!jogoAtivo || !rodadaEmAndamento) return;

  const deltaSegundos = Math.min((tempoAtual - ultimoTempoFrame) / 1000, 0.1);
  ultimoTempoFrame = tempoAtual;

  // Velocidade aumenta devagar conforme as rodadas avançam
  const velocidadeBase = prefereMenosAnimacao.matches ? 55 : 72;
  const velocidade = velocidadeBase + rodadaAtual * 4;

  const alturaArena = arena.clientHeight;
  const linhaMochila = alturaArena - 78;

  let chegouNaMochila = false;

  for (const item of itensCaindo) {
    item.posicaoY += velocidade * deltaSegundos;
    item.elemento.style.top = `${item.posicaoY}px`;

    if (item.posicaoY >= linhaMochila) {
      chegouNaMochila = true;
    }
  }

  if (chegouNaMochila) {
    verificarResultadoRodada();
  } else {
    animacaoId = requestAnimationFrame(atualizarQueda);
  }
}

// Verifica se a mochila estava na pista certa quando os materiais chegaram
function verificarResultadoRodada() {
  rodadaEmAndamento = false;
  cancelAnimationFrame(animacaoId);

  const valorPego = contaAtual.valoresPistas[pistaMochila];
  const acertou = pistaMochila === contaAtual.pistaCerta;

  avisoFeedback.classList.remove("escondido", "acerto", "erro");

  if (acertou) {
    pontos += PONTOS_POR_ACERTO;
    textoPontos.textContent = String(pontos);
    avisoFeedback.classList.add("acerto");
    textoFeedback.textContent = `Acertou! ${contaAtual.texto} = ${contaAtual.respostaCerta}. (+${PONTOS_POR_ACERTO} pontos)`;
  } else {
    avisoFeedback.classList.add("erro");
    textoFeedback.textContent = `Você pegou ${valorPego}, mas ${contaAtual.texto} = ${contaAtual.respostaCerta}.`;
  }

  // Aguarda um instante para o jogador ler a explicação e avança
  setTimeout(() => {
    if (rodadaAtual < TOTAL_RODADAS) {
      rodadaAtual++;
      iniciarRodada();
    } else {
      finalizarJogo();
    }
  }, 1900);
}

// Inicia uma nova partida do zero
function iniciarJogo() {
  rodadaAtual = 1;
  pontos = 0;
  textoPontos.textContent = "0";
  moverMochila(1);

  telaInicio.classList.add("escondido");
  telaFim.classList.add("escondido");

  jogoAtivo = true;
  tempoInicioJogo = Date.now();
  avisarTamanhoPortal();
  iniciarRodada();
}

// Encerra o jogo e avisa o portal com a pontuação final
function finalizarJogo() {
  jogoAtivo = false;
  rodadaEmAndamento = false;
  limparArena();
  avisoFeedback.classList.add("escondido");
  textoConta.textContent = "Concluído!";

  const tempoTotalMs = Date.now() - tempoInicioJogo;

  pontosFinais.textContent = String(pontos);
  pontosMaximos.textContent = String(PONTUACAO_MAXIMA);

  if (pontos === PONTUACAO_MAXIMA) {
    mensagemFinal.textContent = "Incrível! Você acertou todas as tabuadas sem errar nenhuma!";
  } else if (pontos >= 70) {
    mensagemFinal.textContent = "Mandou muito bem! Você já domina grande parte da tabuada.";
  } else {
    mensagemFinal.textContent = "Bom treino! Jogue mais uma vez para melhorar ainda mais sua pontuação.";
  }

  telaFim.classList.remove("escondido");
  avisarTamanhoPortal();

  // Envia o resultado final para o portal escolar
  window.parent.postMessage(
    {
      type: "vrgame:finish",
      score: pontos,
      maxScore: PONTUACAO_MAXIMA,
      timeMs: tempoTotalMs,
      detail: { jogo: "chuva-de-tabuada" }
    },
    "*"
  );
}

// Eventos de clique nos botões
btnIniciar.addEventListener("click", iniciarJogo);
btnReiniciar.addEventListener("click", iniciarJogo);
btnTema.addEventListener("click", alternarTema);

botoesPista.forEach((botao, indice) => {
  botao.addEventListener("click", () => {
    moverMochila(indice);
  });
});

// Controles pelo teclado (setas ou teclas A, S, D / 1, 2, 3)
window.addEventListener("keydown", (evento) => {
  if (!jogoAtivo) return;

  if (evento.key === "ArrowLeft" || evento.key === "a" || evento.key === "A" || evento.key === "1") {
    moverMochila(0);
  } else if (evento.key === "ArrowDown" || evento.key === "s" || evento.key === "S" || evento.key === "2") {
    moverMochila(1);
  } else if (evento.key === "ArrowRight" || evento.key === "d" || evento.key === "D" || evento.key === "3") {
    moverMochila(2);
  }
});

// Comunicação com o portal escolar (tema e tela cheia)
window.addEventListener("message", (evento) => {
  const dados = evento.data;
  if (!dados || typeof dados !== "object") return;

  if (dados.type === "vrgame:theme" && dados.theme) {
    aplicarTema(dados.theme);
  }

  if (dados.type === "vrgame:fullscreen") {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }
});

// Avisa o portal sempre que o tamanho da tela mudar
window.addEventListener("resize", avisarTamanhoPortal);

// Avisa o portal assim que o jogo terminar de carregar
window.addEventListener("DOMContentLoaded", () => {
  avisarTamanhoPortal();
  window.parent.postMessage({ type: "vrgame:ready" }, "*");
});
