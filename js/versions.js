// A mais nova fica no topo.
export const VERSIONS = [
  { version: '0.59.0', date: '2027-01-02', title: 'Alternar entre frase e sinais', changes: [
    'Quem fala o idioma toca duas vezes na frase para ver os sinais, e mais duas para voltar a ler.',
    'Os sinais aparecem sem a cor do idioma; a cor volta na frase legível.',
  ] },
  { version: '0.58.1', date: '2027-01-02', title: 'Hiragana com marcas e combinações', changes: [
    'A imagem de “ga, gi, gu… kya, kyu, kyo” agora é reconhecida: 58 sinais, sem o romaji.',
  ] },
  { version: '0.58.0', date: '2027-01-02', title: 'Sons por sinal e ordem das palavras', changes: [
    'Cada sinal de várias letras tem o seu som: toque nele na página do idioma.',
    'Quem não fala o idioma lê só esses sons; sem eles, aparece “Idioma desconhecido”.',
    'Cada idioma pode ter uma ordem de palavras própria, em 5 modelos de línguas reais.',
  ] },
  { version: '0.57.0', date: '2027-01-01', title: 'Kanji N5', changes: [
    'A imagem “N5 Kanji” em português agora é reconhecida: 100 sinais, já com as palavras e os números.',
  ] },
  { version: '0.56.1', date: '2027-01-01', title: 'Idiomas maiores', changes: [
    'Um idioma agora guarda muito mais sinais, como hiragana, katakana e kanji juntos.',
    'Se uma ficha ficar grande demais, a mensagem diz o motivo.',
    'Marcar Apagar num campo não apaga mais o que outro campo acabou de enviar.',
  ] },
  { version: '0.56.0', date: '2027-01-01', title: 'Fala dos idiomas e imagens japonesas', changes: [
    'As imagens de hiragana, katakana e kanji básico agora são reconhecidas sem legendas dentro dos sinais.',
    'Quem fala o idioma vê a frase real na cor do idioma; passando o mouse ou tocando, vê o som e como os outros veem.',
    'Quem não fala vê só os sinais e, passando o mouse ou tocando, só o som.',
    'Nova janela “Fala e escrita”: cor, sons e troca de pontuação por sinais do idioma.',
    'Nova janela “Palavras dos sinais”: várias palavras ou frases para o mesmo sinal.',
    'Letra sem sinal continua como letra comum.',
  ] },
  { version: '0.55.0', date: '2027-01-01', title: 'Maiúsculas, uniões de letras e palavras de fora', changes: [
    'O idioma aceita um conjunto próprio de letras maiúsculas.',
    'Aceita sinais para 2 ou mais letras juntas: sílabas, palavras ou ligaduras.',
    'Há um campo para palavras de outro idioma; no texto, ponha essas palavras entre *asteriscos*.',
    'O que não estiver registrado é ignorado, e vale a letra comum do idioma.',
  ] },
  { version: '0.53.0', date: '2027-01-01', title: 'Juntar sinais ao idioma', changes: [
    'Enviar uma imagem sem marcar Apagar mantém os sinais atuais e adiciona os novos.',
    'A prévia diz se cada sinal é novo ou se já existe; nos que já existem dá para escolher trocar.',
  ] },
  { version: '0.52.1', date: '2027-01-01', title: 'Sinal gigante', changes: [
    'Um sinal muito maior que os outros, como um zero enorme, agora aparece na altura dos demais.',
  ] },
  { version: '0.52.0', date: '2027-01-01', title: 'Tamanho das letras e dos números', changes: [
    'Em cada idioma, o botão Ajustar tamanho muda o tamanho das letras e dos números, com prévia.',
  ] },
  { version: '0.51.1', date: '2026-12-31', title: 'Números sem sinal acima de 9', changes: [
    'Se o sistema numérico só vai até 9, os números maiores ficam em algarismos comuns.',
  ] },
  { version: '0.51.0', date: '2026-12-31', title: 'Números de até 5 casas', changes: [
    'Sistemas numéricos aceitam sinais para 10, 100, 1000 e 10000, além de 0 a 9.',
    'Ao escrever um número no idioma, como 2500, o site monta sozinho com esses sinais.',
    'Quem já salvou a tabela japonesa precisa enviar a imagem de novo.',
  ] },
  { version: '0.50.0', date: '2026-12-31', title: 'Moedas e personagem atual', changes: [
    'A ficha mostra de quem é o personagem atual. O mestre ou adm marca em Editar → Dados da ficha, e cada jogador fica com um só.',
    'Moedas com quantia e tipo, tiradas dos sistemas da aba Economia. O mestre altera as de qualquer personagem em Alterar moedas.',
    'Vida e vida máxima saíram da ficha.',
  ] },
  { version: '0.49.0', date: '2026-12-31', title: 'Mutações, evoluções e elementos em destaque', changes: [
    'Elementos aparecem em destaque, com ícone grande, nas fichas e nas raças.',
    'A árvore das raças separa evoluções, sub-raças e versão inferior em blocos.',
    'Uma evolução também pode valer para sub-raças que você marcar.',
    'A raça principal pode ter uma versão inferior, que tira status da original.',
    'Raças podem ser uma bênção ou maldição (mutação), com status somados ou multiplicados sobre a raça, até em híbridos. Escolha nos dados da ficha.',
    'Maldição exige uma passiva negativa. Bênção e maldição podem ter evoluções.',
    'Status acima de 10 aparecem como Lendário+.',
    'O texto de como evoluir só aparece ao editar uma evolução.',
  ] },
  { version: '0.48.0', date: '2026-12-31', title: 'Duas ou três moedas', changes: [
    'Cada sistema econômico pode ter 2 ou 3 moedas. Escolha em Definir moedas.',
  ] },
  { version: '0.47.0', date: '2026-12-31', title: 'Símbolos redesenhados', changes: [
    'O texto comum da imagem (letras e números) serve só de legenda e não entra mais como símbolo.',
    'Os símbolos agora são redesenhados em traço limpo, em vez de recortados da foto.',
    'Idiomas já salvos continuam com o recorte antigo: envie a imagem de novo para redesenhar.',
    'Letras escritas à mão ou muito enfeitadas podem não ser lidas. Confira sempre a prévia.',
  ] },
  { version: '0.46.1', date: '2026-12-31', title: 'Acentos nos alfabetos', changes: [
    'Os acentos e o ç aparecem junto dos sinais, em qualquer alfabeto. Antes, sumiam.',
    'Se a sua imagem tiver um sinal próprio para uma letra acentuada, escreva a letra na prévia e ele é usado.',
  ] },
  { version: '0.46.0', date: '2026-12-31', title: 'Alfabetos e números com o seu nome', changes: [
    'Os alfabetos e sistemas numéricos não têm mais nomes prontos: cada um é uma ficha com o nome que você der, quantas quiser.',
    'É só enviar a imagem: o site acha as letras ou os números sozinho. Em imagens novas, confira e corrija na prévia.',
    'Um idioma pode usar os números de um sistema numérico à parte.',
  ] },
  { version: '0.45.0', date: '2026-12-30', title: 'Economia e idiomas', changes: [
    'Nova aba Economia: cada sistema tem três moedas, a relação entre elas, câmbio com outros sistemas e um conversor.',
    'Nova aba Idiomas: o mestre dá nome ao idioma e escolhe o alfabeto. Para os alfabetos de imagem, envie a imagem do modelo.',
    'Escreva =Idioma: frase= em textos, títulos e nomes. Quem conhece o idioma passa o mouse (ou toca) e lê.',
    'Personagens e NPCs têm Idiomas conhecidos e Personagem atual de. A raça principal dá um idioma e os reinos têm um idioma padrão.',
  ] },
  { version: '0.44.0', date: '2026-12-30', title: 'Status das raças e do híbrido', changes: [
    'O status base da raça vai até 10.',
    'A evolução só soma em cima da raça original; a sub-raça tem os mesmos status dela.',
    'No híbrido, valores diferentes dão a média sem quebrados; iguais somam a média e a mediana, até 10.'] },
  { version: '0.43.0', date: '2026-12-30', title: 'Formas só pela raça e liberadas pelo mestre', changes: [
    'Só se transforma quem tem isso pela raça.',
    'Cada forma fica oculta dos jogadores até o mestre tocar em “Mostrar aos jogadores”.',
    'Na raça, os campos de transformação só aparecem com a opção marcada.'] },
  { version: '0.42.0', date: '2026-12-30', title: 'Árvore da família e linha do tempo por ano', changes: [
    'Na página da família ou do clã, a árvore mostra só quem tem a marca dela.',
    'A linha do tempo conta apenas o ano: mês e dia saíram.',
    'Nascimentos aparecem como marcas menores, e um evento também pode ser marcado como menor.',
    'Um evento ou uma história pode ocupar o lugar da troca de contagem (A.C e D.C).',
    'O status a mais de uma forma vai de +1 até +5.'] },
  { version: '0.41.0', date: '2026-12-29', title: 'Reinos, Lorde e menu Editar', changes: [
    'Nova aba Reinos, com localização, família real, sistema de governo e cargos de cada sistema.',
    'Na realeza, o líder do clã é Lorde ou Lady.',
    'Os botões de edição ficam juntos, separados por assunto, no botão “Editar”.',
    'A origem do personagem usa os locais da aba Localização, e reconhece um nome já escrito.'] },
  { version: '0.40.0', date: '2026-12-29', title: 'Patriarca, Matriarca e herança da realeza', changes: [
    'No patriarcado o líder se chama Patriarca; no matriarcado, Matriarca.',
    'Habilidade de clã ou família pode ser herança: só o líder e os descendentes diretos, ou só uma certa raça.'] },
  { version: '0.39.1', date: '2026-12-29', title: 'Nome do nível 8', changes: [
    'O nível 8 de status agora se chama Heroico. Neste mundo, Comum é o nível de um humano.'] },
  { version: '0.39.0', date: '2026-12-29', title: 'Status até 10 e bônus de transformação', changes: [
    'Os níveis de status vão até 10: Excepcional, Extraordinário, Heroico, Épico e Lendário.',
    'Raças que transformam e habilidades de transformação podem dar status a mais.',
    'Na forma transformada, a ficha mostra o status somado, até o limite de 10.'] },
  { version: '0.38.0', date: '2026-12-29', title: 'Altura e status', changes: [
    'As raças têm status base (Força, Velocidade, Inteligência, Resistência e Magia, de 0 a 5) e altura mínima e máxima.',
    'Personagens e NPCs mostram o status base da raça ao lado do atual. O híbrido fica com o melhor das duas.',
    'Personagens e NPCs ganham altura, dentro do limite da raça.',
    'Cada forma transformada tem altura e descrição. O limite vem da raça ou da habilidade de transformação.'] },
  { version: '0.37.0', date: '2026-12-29', title: 'Graus de primo e título de NPC', changes: [
    'O grau do primo, de 1º a 6º, conta as gerações da pessoa abaixo do tio ou tio-avô: filho do meu primo é de 2º grau; filho da minha tia-avó é de 1º.',
    'Os descendentes de um primo marcado à mão continuam a contagem sozinhos.',
    'O título do NPC agora pode ser escrito e alterado no botão “Editar”.'] },
  { version: '0.36.0', date: '2026-12-29', title: 'Locais dentro de locais', changes: [
    'Na aba Localização, cada superior vira a divisória do que está dentro dele.',
    'A ficha de um local tem o botão “+ Local aqui dentro”.'] },
  { version: '0.35.0', date: '2026-12-29', title: 'Divisões da localização', changes: [
    'Cada local pode ser continente, país, região, reino, acampamento ou vilarejo.',
    'A aba Localização separa os locais por divisão e permite filtrar por ela.'] },
  { version: '0.34.0', date: '2026-12-29', title: 'Extintas, desfeitas e nascidos na família', changes: [
    'Famílias, clãs e afiliações podem ser marcados como extintos ou desfeitos.',
    'Família ou clã sem nenhum membro vivo fica extinto sozinho.',
    'Os filhos de quem é de uma família ou clã passam a fazer parte automaticamente.'] },
  { version: '0.33.0', date: '2026-12-29', title: 'Raça superior e linhagem real', changes: [
    'Cada família ou clã pode ter uma raça superior: só ela entra na lista de sucessão.',
    'Também pode ter uma linhagem real: só descendentes diretos da pessoa escolhida entram na sucessão.'] },
  { version: '0.32.0', date: '2026-12-29', title: 'Família de casamento e buscas', changes: [
    'A ficha do personagem não tem mais nível nem XP.',
    'A árvore ganhou viúvo, sogro, ex-sogro, cunhado e ex-cunhado. Sogros, genros, noras e cunhados também aparecem sozinhos a partir dos casais.',
    'As opções de parentesco ficam no masculino e a árvore ajusta pelo sexo de cada um.',
    'Na criação, raças e criaturas ficam numa lista separada.',
    'Listas com muitos itens têm um campo para escrever quem você procura.'] },
  { version: '0.31.0', date: '2026-12-29', title: 'Elemento Primordial', changes: [
    'O centro da runa agora é o elemento Primordial.',
    'As técnicas primordiais aparecem em todos os elementos.'] },
  {
    version: '0.30.0', date: '2026-12-29', title: 'Arcanos, feitiços e elementos das raças',
    changes: ['Os elementos ganharam a aba Arcanos, com a runa e o grau de complexidade (1 a 10). Elemento não tem tipo nem conta como magia aprendida.',
      'As habilidades mágicas agora são feitiços e pedem um elemento base. Os antigos, sem elemento, ficam em “A classificar”.',
      'A raça pode definir quantos e quais elementos iniciais personagens e NPCs escolhem.',
      'O mestre e o adm podem dar elementos além dos que a raça permite.'],
  },
  { version: '0.29.0', date: '2026-12-28', title: 'Janelas mais limpas', changes: [
    'Salvar e Cancelar ficam num bloco ao lado, sempre à vista.',
    'Listas longas viram grupos que abrem e fecham, com contagem e pesquisa.',
    'Chefe e fundador só aparecem para quem tem família ou clã.',
  ] },
  { version: '0.28.0', date: '2026-12-28', title: 'Imagens e títulos no meio do texto', changes: [
    'Digite <> na descrição ou numa história para pôr uma imagem naquele ponto.',
    'Uma linha no formato # Título # vira título.',
  ] },
  { version: '0.27.0', date: '2026-12-28', title: 'Runa em forma de sistema solar', changes: [
    'A runa mostra os elementos como planetas em órbita, com ícone ou imagem, e o que está dentro deles como luas.',
    'Dá para criar elementos dentro de elementos (botão “+ Subelemento”).',
    'Uma magia livre pode ser marcada como elemento.',
  ] },
  { version: '0.26.0', date: '2026-12-27', title: 'Vários pets e NPC híbrido', changes: [
    'Personagens e NPCs podem ter mais de um pet.',
    'NPC pode ser híbrido: a segunda raça é escolhida ao criar ou editar.',
    'Famílias, clãs e pets são marcados no botão “Famílias, pets e vínculos”.',
  ] },
  { version: '0.25.0', date: '2026-12-27', title: 'Imagens como pintura na página', changes: [
    'Imagem deitada ocupa o alto da página, com o texto em duas colunas embaixo.',
    'No computador, a imagem encosta na borda do papel e se desfaz como tinta nos lados voltados para o texto.',
  ] },
  { version: '0.24.0', date: '2026-12-27', title: 'Nova organização das habilidades', changes: [
    'As abas de poderes viraram Habilidades aprendidas, Habilidade Genética, Bênçãos e Maldições.',
    'Aprendidas: mágicas (runa de elementos, com feitiços e magias livres), físicas (artes marciais, com técnicas e estilos) e de profissão.',
    'Quem tem a profissão recebe as habilidades dela na ficha.',
    'Habilidade genética pode ser ligada a raças e personagens.',
    'Novo tipo Transformação, que dá mais uma forma a quem a aprende; Suporte passou a se chamar Auxiliar.',
  ] },
  { version: '0.23.0', date: '2026-12-27', title: 'Parentesco em cadeia e criações na árvore', changes: [
    'Avós e tios marcados à mão agora se somam aos pais cadastrados: o parentesco continua sozinho.',
    'Na árvore de uma criação aparece só o criador; na do criador, as criações aparecem no ponto de vista dele.',
  ] },
  { version: '0.22.0', date: '2026-12-27', title: 'Avós na árvore', changes: [
    'Dá para marcar avô e avó, bisavô e bisavó, tataravô e tataravó, mesmo sem os pais cadastrados.',
  ] },
  { version: '0.21.0', date: '2026-12-27', title: 'Várias formas', changes: [
    'A raça metamorfa define o número de formas, e cada personagem ou NPC dela já começa com ele.',
    'No botão Formas dá para pôr título e imagem em cada uma. O número de um personagem só o mestre ou adm muda.',
  ] },
  { version: '0.20.0', date: '2026-12-27', title: 'Tios, raças metamorfas e lista de raças', changes: [
    'Na árvore genealógica dá para marcar tio e tia.',
    'Se a raça é metamorfa, a criação e a edição de NPCs e personagens aceitam a segunda imagem.',
    'Evoluções e subdivisões ficam dentro da raça principal; a pesquisa ainda as encontra.',
  ] },
  { version: '0.19.0', date: '2026-12-27', title: 'Magias, estilos, armas, dádivas e elementos', changes: [
    'A origem de uma habilidade só pode ser raça, clã ou família, personagem, NPC, equipamento, magia, arte marcial, combate armado ou dádiva/maldição.',
    'Magia maior com sub-magias, estilo maior com subdivisões, gênero de arma e dádiva superior: o que nasce neles ganha a categoria sozinho.',
    'Personagens e NPCs podem ter elementos (uma magia maior ou sub-magia).',
    'Resumos longos na ficha terminam numa vírgula ou num ponto.',
  ] },
  { version: '0.18.0', date: '2026-12-27', title: 'Eventos na linha do tempo', changes: [
    'Eventos têm data (ou antes/depois de outro acontecimento) e aparecem na linha do tempo.',
    'Na importação do Kanka, todas as linhas do tempo são juntadas numa só, respeitando o que é antes e depois.',
  ] },
  { version: '0.17.0', date: '2026-12-27', title: 'Exportar e importar em arquivo', changes: [
    'Em Exportar dá para baixar um .json com o mundo (com imagens) e mandar a outro mestre.',
    'Em Importar, o mestre ou adm escolhe esse arquivo para trazer o conteúdo para o RPG dele.',
  ] },
  { version: '0.16.0', date: '2026-12-27', title: 'Localizações com mapa', changes: [
    'A aba Mapa virou Localizações: cada local pode ter o seu mapa e ficar dentro de outro.',
    'Nos mapas, qualquer participante põe pins com tipo, texto e ligação com uma ficha; o mestre pode escondê-los.',
    'A importação do Kanka passa a trazer locais e mapas, com os pins.',
  ] },
  { version: '0.15.0', date: '2026-12-27', title: 'Eventos, Missões e mais histórias', changes: [
    'Novas abas Eventos e Missões, logo abaixo de História.',
    'Na ficha do personagem dá para escrever várias histórias, além de Origem, Passado e Trajetória.',
    'Eventos que citam um personagem aparecem na ficha dele.',
    'A importação do Kanka passa a trazer eventos e missões.',
  ] },
  { version: '0.14.0', date: '2026-12-27', title: 'Vínculos, árvore, transformação e cópia entre mundos', changes: [
    'O que está oculto numa ficha mostra o nome sem link, com “?” ao passar o mouse; o resto mostra ícone e nome.',
    'Sub-raça como subtítulo da raça; clã antes do nome e família depois, na cor do ícone.',
    'Várias afiliações, famílias e clãs; com dois clãs, o fundo na árvore é dividido.',
    'Na árvore: irmãos, Criador e Criação; raças e criaturas têm árvore própria.',
    'Habilidades podem mudar de categoria e ser reaproveitadas; nova aba Dádivas e Maldições.',
    'NPCs recebem equipamentos; raças transformadoras têm imagem e título alternativos.',
    'Pesquisa nas abas, acesso de uma ficha a um jogador e cópia para outro RPG.',
  ] },
  { version: '0.13.0', date: '2026-12-26', title: 'Criação pelos jogadores, miniaturas e importação do Kanka', changes: [
    'Jogadores criam NPCs, clãs e famílias, equipamentos, afiliações e livros de história, e cuidam do que criaram.',
    'Ao escolher a foto, dá para ajustar o foco e o zoom da miniatura, usada nos itens e nas menções.',
    'O mestre e o adm importam do Kanka (.json ou .zip) o que tem lugar no site.',
    'Evoluções e subdivisões só aparecem quando existem, e o mestre escolhe se os jogadores as veem.',
  ] },
  { version: '0.12.0', date: '2026-12-26', title: 'Afiliações, histórias e linha do tempo', changes: [
    'Aba Afiliações, ligada à ficha de personagens e NPCs.',
    'Aba História com livros, e Origem, Passado e Trajetória na ficha do personagem.',
    'Digite { num texto para mencionar o que está cadastrado.',
    'Linha do tempo com marco divisor e momento atual do mundo.',
    'Símbolo da família ou do clã atrás dos membros na árvore.',
  ] },
  { version: '0.11.0', date: '2026-12-26', title: 'Cargos, casais e linhagem de raças', changes: [
    'O mestre define Jogador, Auxiliar ou Adm em Participantes. Jogadores criam só o próprio personagem.',
    'Árvore com irmãos ligados, esposo, esposa, ex e amante.',
    'Raças com evoluções, subdivisões e habilidades herdadas.',
    'A raça escolhida não aparece de novo no híbrido.',
  ] },
  { version: '0.10.1', date: '2026-12-26', title: 'Ajuste na sucessão', changes: [
    'Hermafroditas entram no Patriarcado e no Matriarcado; assexuais não entram nesses dois sistemas.',
  ] },
  { version: '0.10.0', date: '2026-12-26', title: 'Sistemas de sucessão', changes: [
    'Clãs e famílias podem ser Patriarcado, Matriarcado ou Realeza.',
    'Hermafroditas e assexuais são tratados no masculino.',
    'Na raça, masculino e feminino agora se chamam Dioica.',
  ] },
  { version: '0.9.0', date: '2026-12-26', title: 'Idade, sexo e liderança', changes: [
    'Cada raça define idade máxima, imortalidade e sexos.',
    'Personagens e NPCs mostram idade e sexo ao lado do estado.',
    'A árvore usa o sexo cadastrado (pai, mãe, avó, tia) e vai até tataravô e tataravó.',
    'Chefe, ex-chefe, fundador e linha de sucessão nos clãs e famílias.',
  ] },
  { version: '0.8.0', date: '2026-12-26', title: 'Árvore genealógica', changes: [
    'Ligue pais, mães, filhos e primos entre personagens e NPCs, inclusive por adoção.',
    'Irmãos, avós, tios, sobrinhos e primos de 1º a 6º grau aparecem sozinhos.',
    'Cada item pode ser Clã ou Família, com a árvore vista a partir de qualquer membro.',
    'Edição da ficha dividida em abas, numa janela maior.',
  ] },
  { version: '0.7.0', date: '2026-12-26', title: 'Equipamentos', changes: [
    'A aba Armas virou Equipamentos, com armas, armaduras e artefatos.',
    'O personagem pode usar duas armaduras e dois artefatos.',
    'Novos símbolos de raça e hibridismo.',
    'A ficha mostra só a primeira estrofe das descrições.',
    'Clicar fora de uma janela cancela.',
  ] },
  { version: '0.6.0', date: '2026-12-25', title: 'Habilidades por origem', changes: [
    'Habilidades agrupadas pela origem (raça, clã, magia, arma e outras).',
    'No personagem, as habilidades de raça entram sozinhas e as demais são escolhidas numa lista.',
    'Raça, clã, arma e pet da ficha são preenchidos a partir do cadastro.',
  ] },
  { version: '0.5.0', date: '2026-12-25', title: 'Nova ficha de personagem', changes: [
    'Quadros de raça, profissão, classe, afiliação e outros em volta do personagem; só aparecem os preenchidos.',
    'Título e estado (vivo, morto ou desconhecido).',
    'Mochila e números em blocos separados, abaixo.',
  ] },
  { version: '0.4.0', date: '2026-12-25', title: 'Páginas de livro e ficha de jogador', changes: [
    'Raças e outros itens abrem como página de livro de RPG.',
    'Personagens têm ficha com equipamentos, mochila, nível e vida.',
    'Listas em quadros maiores com a imagem.',
  ] },
  { version: '0.3.0', date: '2026-12-25', title: 'Fichas e painel giratório', changes: [
    'Criar fichas com imagem ou GIF e habilidades dos quatro tipos.',
    'Painel com displays que se alternam; o dono escolhe o conteúdo, a ordem e o tema.',
    'Nome do mundo centralizado.',
  ] },
  { version: '0.2.0', date: '2026-12-24', title: 'Tema escuro e novo menu', changes: [
    'O site agora usa tema escuro.',
    'Cada mundo tem menu lateral, painel e troca rápida de RPG.',
    'O botão de criar RPG ficou mais discreto.',
  ] },
  { version: '0.1.1', date: '2026-12-24', title: 'Novo nome', changes: [
    'O site agora se chama Livro dos Mundos.',
  ] },
  { version: '0.1.0', date: '2026-12-23', title: 'Primeira versão', changes: [
    'Entrar com a conta Google.',
    'Criar seus RPGs; quem cria é o dono.',
    'Convidar amigos por link, trocar o link e remover participantes.',
    'Lista de RPGs e de participantes atualizada em tempo real.',
  ] },
];
