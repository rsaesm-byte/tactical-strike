# CHANGELOG

## 0.14.0 — 15/12/2026 — Rastreio de mira, efeito Matrix e headshot de 1 tiro
- **Rastreio de mira:** depois de um abate a mira passa a "seguir" o inimigo visível mais próximo do centro da tela.
  A cada abate da sequência ela gruda mais forte e sobe do peito para a cabeça. A mira fica laranja enquanto
  rastreia. Pode desligar em Configurações → Jogo.
- **Precisão:** cada nível da sequência reduz mais a dispersão dos tiros (15% por abate, antes 12%).
- **Efeito Matrix:** quanto mais você mata sem morrer, mais lentos ficam os inimigos (10% por abate, até 50%):
  tela esverdeada, chuva de código nas bordas e uma linha + anel mostrando onde cada inimigo vai estar em 0,4 s.
  Pode desligar em Configurações → Jogo.
- **Headshot de 1 tiro:** qualquer arma sua (inclusive arco, besta e faca arremessada) mata na hora com tiro na
  cabeça, mesmo com capacete. Vale só para os seus tiros.
- **Som de melancia explodindo** no headshot: pancada grave, estalo da casca, esguicho molhado e pedaços caindo.
- **Snipers com som de trovão:** estalo de relâmpago, boom grave e trovão rolando pelo mapa por 2–3 s.

## 0.13.0 — 15/12/2026 — Modo treino
- **Jogar → Modo → Treino:** campo de tiro fechado e pequeno (40 × 26 m) com linha de tiro, marcações de distância
  a cada 5 m, coberturas baixas, pilares e caixotes.
- Os alvos (bots) **não atiram**: andam de um lado para o outro, vão para frente e para trás, fazem zigue-zague,
  pulam, agacham e andam agachados, sempre virados para você e sem chegar perto demais.
- Dinheiro e munição infinitos e compra liberada o tempo todo (B): dá para testar **qualquer arma**, mira, munição
  especial, granadas e facas. Alvo morto renasce em 1,6 s; não existe fim de round.
- Placar de treino no topo: abates, % de headshots, precisão e abates por minuto. Escolha quantos alvos com
  "Adversários" (padrão 6).

## 0.12.0 — 15/12/2026 — Minhas vozes
- **Configurações → Minhas vozes:** grave a própria voz pelo microfone (até 8 s, PC ou celular) ou envie um arquivo de
  áudio para 10 momentos: matar, headshot, faca/execução, 2+ kills em 4 s, morrer, plantar, desarmar, ganhar round,
  perder round e ganhar a partida. Vários áudios no mesmo momento = o jogo sorteia (sem repetir o último).
- Ouvir, testar e apagar cada áudio; liga/desliga e volume próprio. Ficam salvos só no aparelho (IndexedDB), continuam
  depois de fechar o jogo. Se houver voz própria de headshot ela substitui o "HEAD SHOT uhuuu" padrão.

## 0.11.0 — 15/12/2026 — Loja em roda 3D e tiro automático no celular
- **Loja do celular em roda 3D:** anel externo com as categorias (ícones), anel interno com os itens (nome curto + preço,
  verde = já tem, apagado = sem dinheiro), centro com a prévia 3D girando, dinheiro e botão PRONTO. Abre com animação
  girando, inclinada em 3D com profundidade e brilho; balança ao comprar e treme se não der (com vibração).
  - **Um toque compra.** Comprar arma fecha a loja sozinha (opção "Loja do celular fecha sozinha" nas configurações);
    granadas/equipamentos deixam aberta para comprar vários.
  - **Fechar fácil:** X vermelho grande, PRONTO no centro, tocar fora da roda ou arrastar para baixo. Botão Recompra.
- **Tiro automático:** com a mira em cima de um inimigo visível (sem parede/fumaça na frente), a arma atira sozinha
  depois de 0,09 s de reação; automáticas seguram o gatilho, semiautomáticas atiram no ritmo da arma; a mira fica
  vermelha quando trava no alvo. Botão AUTO na tela para ligar/desligar na hora e opção em Configurações (Só no
  celular / Sempre / Desligado). Não vale para granadas, facas de arremesso e arco.

## 0.10.0 — 15/12/2026 — Mapa Rio de Janeiro (morro e orla)
- **Novo mapa: Rio de Janeiro** (escolha em Jogar → Mapa; o fundo do menu já mostra o mapa escolhido).
  - **Favela no morro:** casas coloridas descascadas e de tijolo baiano aparente, becos estreitos, escadaria, lajes com
    caixa d'água, ferros de espera, parabólicas, varais, barracos de madeirite com telha de zinco e pneus em cima,
    toldos de telha ondulada, botijões, fios emaranhados ("gatos") entre postes com transformador, pichações,
    marcas de tiro nas paredes, sacos de lixo, entulho, latinhas e sujeira no chão.
  - **Futebol:** quadra (bombsite A) com traves, rede, alambrado e arquibancada, mural "Futebol é vida", bolas pelo morro
    e na praia, gol improvisado de chinelos no beco, traves de bambu na areia, varais com camisas de futebol, bandeiras do
    Brasil e de torcidas (listras genéricas) nas janelas, bandeirão sobre a Rua do Morro e bandeirinhas de festa.
  - **Avenida da orla:** asfalto com faixas e manchas de óleo, carros abandonados (táxi amarelo, viatura, carro capotado,
    carros queimados), carros roubados e depenados em cima de tijolos (sem rodas, sem portas, capô aberto, vidro no chão,
    marcas de tiro), ônibus queimado, barricadas de pneus pegando fogo (fogo e fumaça preta de verdade), barreiras de
    concreto, sacos de areia, caçambas de entulho.
  - **Orla:** calçadão de ondas pretas e brancas, quiosques (bombsite B no Quiosque do Zé), coqueiros, guarda-sóis,
    posto de salva-vidas, barco na areia, rede de vôlei, mar com ondas em movimento e espuma na beira.
  - **Ao fundo:** Pão de Açúcar com o bondinho, Corcovado com o Cristo, morros verdes cobertos de casinhas, prédios da orla.
- Bots com rotas próprias do Rio (morro, beco alto, avenida, praia, orla): testado em partidas completas, plantam e desarmam.
- Mapa otimizado: malhas estáticas fundidas por material (cerca de 160 draw calls para o mapa inteiro).

## 0.9.0 — 15/12/2026 — Recuo de verdade, recarga animada, fúria e dano na tela
- **Recuo:** todas as armas chutam 1,7x mais, com variação aleatória por tiro, mais do recuo vai para a mira e a tela
  treme; o K-47 ficou bem mais forte (padrão 2x vertical e 2,6x lateral). Escopetas e snipers dão tranco maior.
- **Recarga 15% mais rápida e animada em etapas:** a arma inclina, o carregador sai e cai no chão de verdade (fica no
  mapa), a mão esquerda vai ao colete e traz outro, encaixa com um tapa, puxa a alavanca/ferrolho e volta. Pistola:
  ferrolho fica aberto, carregador novo, ferrolho fecha. Escopeta: a mão traz cada cartucho e empurra na janela.
- **Sequência de kills (até 5):** cada kill dá recarga +16%, recuo −17%, precisão +12% e velocidade +7% por nível
  (no máximo: recarga 1,8x, quase sem recuo, +35% de velocidade).
- **Fúria da faca:** matar na faca (ou execução) põe tudo no máximo por 4 s.
- **Tomar tiro:** a mira dá um tranco, a tela inclina e treme, respingos e gotas de sangue escorrendo na tela e a visão
  fica embaçada e sem cor; com pouca vida o embaçado e o sangue nas bordas ficam.

## 0.8.0 — 15/12/2026 — Red dot de pistola e tipos de munição
- **Red Dot de pistola ($150, categoria Miras):** janela inclinada montada no ferrolho (anda junto no tiro), lente e
  ponto vermelho; mirando com o botão direito a pistola alinha pelo red dot.
- **Nova categoria "Munição" (tecla 7 na loja):** vale para a arma principal e a pistola, enche a reserva e fica até trocar.
  - **Traçante ($150):** todo tiro risca vermelho, grosso e comprido — dá para corrigir a mira vendo o risco; em compensação
    os inimigos escutam/veem sua posição de mais longe.
  - **Perfurante AP ($450):** +20% de penetração no colete e atravessa paredes finas e caixas (até 45 cm), com 55% do
    dano do outro lado e marca de tiro nos dois lados.
  - **Expansiva HP ($300):** +25% de dano em quem está sem colete, pior contra colete.
  - **Incendiária ($550):** risca laranja e põe fogo no alvo por 3 s (6 de dano por segundo, chamas e fumaça no corpo).
  - **Comum FMJ ($0)** volta ao padrão; **Munição extra ($100)** continua enchendo a reserva.
- O tipo de munição aparece ao lado do nome da arma no HUD. Tecla 0 abre a 10ª categoria da loja (Facas).

## 0.7.0 — 15/12/2026 — Loja de miras
- **Nova categoria "Miras" na loja (B):** Red Dot T-1 ($200), Holográfica EX-3 ($300, janela larga e anel de 65 MOA),
  Luneta 4x Prisma ($650, retículo em divisa com régua de queda, fibra ótica verde, +12% de precisão extra mirando),
  Luneta 8x Longa ($950, luneta de atirador com tela de mira, 2º clique 16x) e Mira de ferro rebatível ($0).
- A mira vai na arma principal (submetralhadoras, escopetas, fuzis, M-60 e lança-granadas) e fica com ela: troca a
  qualquer momento, aparece na arma em 1ª pessoa, na prévia 3D da loja e na arma caída no chão.
- Snipers e G-3 já têm luneta própria e não aceitam outra.
- Mirando, a sensibilidade acompanha o zoom (mira 4x = mouse 4x mais fino).

## 0.6.0 — 15/12/2026 — Miras nas armas e mirar pela mira (ADS)
- **Mirar pela mira:** segure o botão direito (no celular, o botão de mira liga/desliga). A arma vem para o centro,
  a linha de mira alinha com o olho, a visão aproxima (pistola 12%, armas longas 20%), a dispersão cai 55–65%,
  o recuo cai 30%, a sensibilidade baixa 25% e você anda 25% mais devagar. A cruz da tela some enquanto mira.
- **Miras de verdade:** red dot compacta (corpo tubular aberto, anéis, base com trava, botão de brilho, lente
  esverdeada e retículo com ponto + anel) nas armas longas com trilho; mira holográfica do AR-7 agora com retículo;
  alça e maça de ferro no K-47 e nas escopetas; pistolas miram pela alça do ferrolho; trilho sobe acima de tampas
  (M-60) para a mira não ficar escondida.
- Lentes translúcidas (dá para ver através), sem cobrir o alvo.

## 0.5.1 — 15/12/2026 — Detalhes, luz e sombra nas armas
- **Detalhes 3D em todas as armas de fogo:** furo escuro do cano, quebra-chamas com 4 fendas e anel, janela de ejeção com
  ferrolho de aço aparecendo e tampa contra poeira aberta, pinos e parafusos com fenda dos dois lados, seletor de tiro,
  retém do carregador e trilho picatinny com ranhuras nas armas longas.
- **Texturas:** pontilhado fino nas empunhaduras, desgaste mais fino no metal, madeira com veios e verniz acetinado.
- **Luz do disparo:** o clarão agora ilumina paredes, chão e aliados ao redor (luz no mundo), e a luz na arma varia de
  cor e força a cada tiro.
- **Sombras:** a arma e as mãos fazem sombra nelas mesmas (sombra própria em 1ª pessoa) e o seu corpo projeta sombra
  no chão, acompanhando os movimentos, a arma e o agachar.
- **Cano quente:** depois de rajadas, sai fumaça fina da boca do cano.

## 0.5.0 — 15/12/2026 — Armas e personagens mais realistas
- **Personagens (CT e Terroristas) refeitos:** proporções humanas (coxas, panturrilhas, braços e ombros com volume), tronco com
  peito/abdômen/gola, colete porta-placas arredondado com fitas MOLLE em relevo, cinta lateral, alças acolchoadas,
  porta-carregadores com aba e elástico, patch da equipe, cinto com fivela, bolsos cargo, coldre de perna, joelheiras e
  cotoveleiras de verdade (não bolinhas), calça dobrada na bota, botas com cano, couro granulado, cadarço e sola com cravos.
  Rosto com crânio, mandíbula, queixo, maçãs, nariz, olhos com íris, sobrancelhas, lábios, orelhas e barba em alguns.
- **Tecidos com relevo real:** texturas procedurais viram normal maps (sarja do uniforme com costuras, nylon MOLLE, couro, pele).
- **Armas:** metal com desgaste (riscos e pontos polidos), verniz de óleo (clearcoat), polímero pontilhado, madeira com veios e
  verniz, luvas de couro, mangas camufladas do time em 1ª pessoa e luz de contorno que destaca as arestas da arma.
- `src/core/fabric.js` novo (texturas e caixas arredondadas). Custo: ~450 mil triângulos no 7v7 (antes ~300 mil), CPU 1,2 ms/quadro.

## 0.4.2 — 15/12/2026 — Miolos no headshot
- **Crânio estourando:** no headshot fatal o crânio estoura em lascas curvas (osso por fora, vermelho por dentro) e o cérebro
  sai em pedaços rosados com sulcos, que voam girando, pingam sangue, quicam, amassam e ficam no chão manchando por ~12 s.
  Névoa rosada de miolos junto do sangue. O boneco cartoon do canto também solta lascas de crânio e miolos.

## 0.4.1 — 15/12/2026 — Execução pelas costas
- **Execução com a faca:** chegando por trás de um inimigo (até 1,6 m, pelas costas) e atacando com a faca, você agarra
  a pessoa, puxa a cabeça para trás e corta o pescoço — a artéria jorra sangue em pulsos para o lado até parar.
  Mata na hora (ignora colete e capacete) e conta como kill de faca ($1500). De frente continua sendo facada normal.

## 0.4.0 — 15/12/2026 — Teclas 1–5, facas, arco, besta, lança-granadas e headshot explosivo
- **Teclas novas:** 1 pistola · 2 arma principal · 3 faca · 4 granadas · 5 facas de arremesso (scroll na mesma ordem).
- **Facas escolhíveis (grátis):** Tática, Karambit, Baioneta, Canivete Borboleta e Facão — no menu Jogar ou na loja (categoria Facas);
  a escolha fica salva. Inspecionar (F) faz floreio; o canivete borboleta abre e fecha. Bots usam facas sorteadas.
- **Facas de arremesso (tecla 5):** pacote de 3 ($300, até 5), voo girando com queda, **1 acerto mata**, cravam na parede
  e podem ser recuperadas passando por cima. Recompensa $1500.
- **Categoria Especiais na loja:** Arco Recurvo (segure para puxar a corda, força conforme a puxada, silencioso, não aparece
  no minimapa), Besta de Repetição (automática, 10 virotes) e Lança-granadas de tambor (6 tiros, explode no impacto, arma após 3 m).
  Projéteis reais com gravidade e tempo de voo; flechas e virotes cravam nas superfícies.
- **Headshot fatal:** a cabeça do bot explode (pedaços de pele, carne, osso, cabelo voando, névoa vermelha, respingos na parede
  e jato de sangue do pescoço). O boneco cartoon do canto agora também tem a cabeça explodindo, com olho, dentes, ossos e sangue.
  Com sangue desativado, só o capacete voa.
- **Snipers com zoom duplo:** botão direito 1× zoom, 2× zoom maior, 3× sai (S-08 e LR-50).
- **Sequência de kills:** cada kill (até 5) dá +5% de velocidade e +9% de precisão (menos recuo); perde ao morrer. Selo no HUD.
- **Munição:** a reserva enche sozinha no começo de cada round (como no CS2) e há "Munição extra" ($100) na loja.
- **Ctrl+W:** ao iniciar a partida o jogo entra em tela cheia com o teclado travado (Keyboard Lock), então Ctrl+W vai para o jogo;
  fora da tela cheia o navegador pergunta antes de fechar a aba.

## 0.3.0 — 15/12/2026 — Compra estilo CS, granadas, bomba e headshot
- **Menu de compra (B):** 6 categorias, preços, atributos, prévia 3D girando, recompra, atalhos numéricos e toque.
- **Arsenal (17 armas):** pistolas (K-17, P-9, M-18 automática, R-50 Magnum), submetralhadoras (U-45, V-9, K-90),
  escopetas (S-12 de bomba com recarga cartucho a cartucho, A-8 semiautomática), fuzis (F-2, K-47, AR-7, G-3 com luneta 2x),
  snipers (S-08 leve, LR-50) e metralhadora M-60 — cada uma com modelo, som, recuo e balanceamento próprios.
- **Economia competitiva:** $800 inicial, recompensa por eliminação conforme a arma, $3250 por vitória, bônus de derrota
  crescente ($1400→$3400), bônus de plantar, teto $16.000, 20 s de compra; sobreviventes mantêm armas e colete.
  Opção "dinheiro infinito". Colete, colete+capacete e kit de desarme (CT).
- **Granadas:** HE (dano em área com linha de visão), flashbang (cega por ângulo e distância — jogador e bots, com zumbido),
  fumaça volumétrica (bloqueia a visão dos bots, apaga fogo), incendiária (fogo com dano contínuo, bots evitam) e chamariz
  (tiros falsos que atraem bots). Física com quique; arremesso forte (esquerdo) ou por baixo (direito). Até 4 por jogador.
- **Modo bomba:** bombsites A e B pintados no mapa, bomba sorteada para um Terrorista (aparece nas costas), plantar
  segurando E (3,2 s), bipes que aceleram, 40 s para explodir, desarme em 10 s (5 s com kit), bomba cai quando o portador morre.
  Bots carregam, plantam, protegem, retomam e desarmam.
- **Headshot:** capacete voa, explosão de sangue e manchas; voz cômica "HEAD SHOT, uhuuu!" (síntese de fala do navegador)
  e cartoon do soldado (TR ou CT) levando o tiro.
- **Minimapa:** inimigos aparecem quando atiram (e granadas chamariz também), bombsites e bomba.
- Armas no chão: mortos derrubam a arma; pegar com E ou passando por cima com slot vazio; soltar com G.
- Times renomeados para Terroristas e Contra-Terroristas.

## 0.2.1 — 15/12/2026 — Botão Atualizar
- Botão "⟳ Atualizar jogo" no menu principal e na pausa: compara com `version.json` publicado, avisa quando há
  versão nova (botão destacado) e baixa de novo todos os arquivos ignorando o cache antes de recarregar.
- Verificação automática ao abrir o jogo, ao voltar ao menu e a cada 5 minutos fora da partida.
- `tools/make_version.py` gera `version.json`; versão definida em `src/core/updater.js`.

## 0.2.0 — 15/12/2026 — Armas, efeitos de tiro e personagens
- Armas: modelos novos com perfis extrudados e bisel (receptor, guarda-mão com rasgos, carregador curvo,
  mira holográfica, lanterna, coronha thumbhole, luneta torneada, bipé), texturas de rugosidade.
- Mãos em 1ª pessoa com dedos articulados, luvas, punho, relógio; braços orientados ao ombro; manga por equipe.
- Tiro: clarão 3D (estrela + chamas laterais + luz), recuo com giro aleatório, ciclo do ferrolho da sniper (animação e som).
- Efeitos: fumaça/poeira/névoa de sangue texturizadas com rotação, lascas 3D com física (InstancedMesh),
  faíscas aditivas, traçantes que viajam a 420 m/s, furos e manchas de sangue redesenhados, gotas no chão.
- Som: estalo + corpo + grave + cauda + eco (slapback), atraso real pela velocidade do som, tilintar das cápsulas.
- Personagens: uniforme camuflado procedural por equipe, colete com placas e porta-carregadores, rádio com antena,
  mochila, capacete com trilhos/fone/montagem NVG, shemagh/balaclava, rosto, joelheiras, botas; 4 tons de pele.
- Animação: IK de dois ossos (mãos presas à arma, pés plantados no chão), postura de tiro de lado, recarga com a mão
  no carregador, reação a impacto, respiração, queda em duas fases com arma caindo no chão.
- Otimização: junção automática de malhas estáticas (`src/core/merge.js`).

## 0.1.0 — 15/12/2026 — Vertical slice jogável
- Fundação: estrutura modular, documentação, testes automatizados, Git.
- Decisão: WebGL/three.js no lugar de Godot (PC + celular, sem instalação).
- Controlador FPS completo, câmera, viewmodel com animações procedurais.
- Armas: K-17 Sentinel, AR-7 Vanguard, LR-50 Longbow (luneta), faca TS-1.
- Sistema de dano por zonas, colete/capacete, assistências.
- IA tática com percepção, memória, blackboard, utility AI, 7 dificuldades e 7 personalidades.
- Mapa Desert Compound com navegação A*, texturas PBR procedurais, iluminação, sombras, poeira.
- Efeitos: sangue configurável, marcas, fragmentos por material, traçantes, cápsulas, queda dos corpos.
- Áudio 3D sintetizado com barramentos e reverberação.
- HUD, placar, minimapa, kill feed, rádio dos bots, espectador.
- Configurações persistentes (vídeo, áudio, mira, teclas) e estatísticas locais.
- Controles de toque para celular.
