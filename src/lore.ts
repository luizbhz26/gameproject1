// As histórias de Vhar: de onde veio cada personagem e o que ele perdeu.
import { STAGES_PER_ZONE, ZONES, type EnemyId, type HeroId, type Mods, type PathId } from './data';

export const WORLD = 'Quando a Primeira Chama de Vhar começou a minguar, o rei Oswin decretou que ela fosse alimentada. Primeiro com lenha, depois com condenados, depois com quem estivesse perto. A Chama aceitou tudo, menos apagar. Hoje os mortos marcham sem dono, e o que arde no fundo do Abismo já não é fogo.';

/** Nível em que cada capítulo se revela. */
export const CHAPTER_LEVELS = [1, 15, 35, 60];

export interface HeroStory { title: string; origin: string; chapters: [string, string][] }

export const HERO_STORIES: Record<HeroId, HeroStory> = {
  knight: { title: 'O último da guarda', origin: 'Sala do trono de Vhar', chapters: [
    ['O portão', 'Aldric era capitão da guarda quando a Chama fraquejou. Recebeu uma ordem só: que ninguém saísse da cidade. Cumpriu por onze noites. Na décima segunda, percebeu que não havia mais ninguém batendo do outro lado.'],
    ['O elmo', 'Desde então não tira o elmo. Diz que a fivela emperrou. Morwen, que lhe trata as feridas, sabe que a fivela funciona e que não há espelho no acampamento por pedido dele.'],
    ['O nome na lista', 'Entre os papéis do rei, Vesper encontrou a lista dos primeiros entregues à Chama. O terceiro nome era o do irmão mais novo de Aldric. A assinatura que autorizava a passagem pelo portão era a do próprio capitão.'],
    ['O que ainda guarda', 'Ele não marcha para salvar Vhar. Marcha porque jurou guardar o rei até o túmulo, e Oswin continua de pé. É a única ordem que Aldric ainda pretende cumprir.'],
  ] },
  priestess: { title: 'A que rezou errado', origin: 'Capela profana da Catedral do Véu', chapters: [
    ['A aprendiz', 'Morwen foi a melhor aluna de Irmã Ysolde. Aprendeu com ela as preces de cura e, mais tarde, a prece que ninguém ensinava: a que tira a ferida de um corpo e a põe em outro.'],
    ['O preço', 'Toda cura de Morwen vem de algum lugar. No começo ela anotava de onde. O caderno acabou no segundo inverno, e ela não comprou outro.'],
    ['A noite do véu', 'Quando Ysolde cobriu o rosto e mandou os fiéis descerem até a Chama cantando, Morwen conduziu a primeira fila. Voltou sozinha, com o turíbulo ainda aceso. A brasa que carrega nele é a mesma até hoje.'],
    ['A resposta', 'Por anos ela perguntou se o deus de Vhar existia. Ele respondeu uma vez, com a voz da própria Ysolde: "Continue". Morwen quer chegar ao altar para perguntar quem disse aquilo.'],
  ] },
  pyromancer: { title: 'A brasa de Cárdia', origin: 'Cárdia, a cidade queimada', chapters: [
    ['O forneiro', 'Ignar acendia os fornos de pão em Cárdia, a um dia de Vhar. Quando os soldados do rei vieram buscar fogo novo para a Chama, levaram o dos fornos, o das lareiras e, por fim, o que havia nas pessoas.'],
    ['Uma brasa só', 'Ele fechou a mão sobre o último carvão e não abriu até o amanhecer. A mão nunca cicatrizou, e o carvão nunca apagou. Nas noites frias o grupo dorme em volta dele, e Ignar finge que não percebe.'],
    ['Quem responde', 'O fogo fala com ele em vozes que conhece: o vizinho, a parteira, um menino que roubava pão. Todos pedem a mesma coisa. Ele ainda não decidiu se é vingança ou descanso.'],
    ['O forno frio', 'Azgaroth nasceu do que Cárdia tinha de quente. Matá-lo é apagar a cidade de vez. Ignar já assou o pão que pretende deixar na porta do Abismo quando acabar.'],
  ] },
  huntress: { title: 'O rosto que fugiu', origin: 'Bosque ao norte do Brejo', chapters: [
    ['Duas irmãs', 'Sylva e Senna caçavam juntas à beira do Brejo. Numa noite sem lua, algo saiu da água e vestiu Senna como quem veste um casaco. Agora anda por aí com o rosto dela, que é também o de Sylva.'],
    ['O capuz', 'Ela não caça por comida nem por dinheiro. Caça pegadas do próprio tamanho. Usa o capuz baixo porque, duas vezes, viajantes a atacaram gritando que ela já tinha estado ali.'],
    ['A mordida', 'A fera a mordeu no ombro na última vez que se encontraram. Desde então Sylva enxerga no escuro e ouve batimentos a cem passos. Prefere não comentar a fome.'],
    ['A última flecha', 'Guarda uma flecha que não usa, talhada por Senna. Disse a Kael para qual das duas ela é, caso no fim não dê mais para distinguir. Ele prometeu não errar.'],
  ] },
  necromancer: { title: 'O arquivista dos mortos', origin: 'Ossuário real de Vhar', chapters: [
    ['O escriba', 'Vesper registrava os óbitos da corte. Nome, idade, causa. Quando os mortos passaram de mil por dia, ele parou de escrever e começou a pedir desculpas em voz alta. Alguém respondeu.'],
    ['Os que ficaram', 'Não os controla, como todos pensam. Apenas os ouve, e eles, agradecidos por serem ouvidos, fazem o que ele pede. Há sempre um lugar vago ao lado dele na fogueira. Ninguém se senta ali.'],
    ['A página arrancada', 'No livro dos óbitos falta uma página, a do rei. Oswin mandou arrancá-la no dia em que morreu, para que a morte não constasse. Por isso não tem túmulo, e por isso ainda reina.'],
    ['A última linha', 'Vesper carrega a página em branco e um resto de tinta. Quando o rei cair de vez, vai escrever o nome dele. Depois pretende escrever o próprio, com a data de muitos anos atrás.'],
  ] },
  executioner: { title: 'Mil e doze', origin: 'Cadafalso da praça de Vhar', chapters: [
    ['O ofício', 'Kael herdou o machado do pai, que o herdou da mãe. Era um trabalho silencioso: três ou quatro por ano, e uma vela acesa por cada um. Então vieram os decretos da Chama, e as velas acabaram.'],
    ['A conta', 'Foram mil e doze. Ele lembra de todos, não por remorso, mas porque ninguém mais lembra. À noite recita os nomes. Os outros aprenderam a dormir com isso.'],
    ['O que não caiu', 'O milésimo décimo terceiro era o rei. Kael ergueu o machado contra Oswin e acertou. A cabeça caiu, o corpo se abaixou e a pôs de volta. Foi a primeira vez que o carrasco correu.'],
    ['O capuz', 'O saco que usa no rosto não é de carrasco, é de condenado. Vestiu-o ao voltar para Vhar. Quando a conta fechar com Oswin, restará um nome na lista, e ele diz que já está pronto.'],
  ] },
};

/** Texto longo de cada especialização, mostrado ao escolher o juramento. */
export const PATH_STORIES: Record<HeroId, Record<PathId, string>> = {
  knight: {
    a: 'Os guardiões do túmulo eram enterrados em pé, de escudo erguido, para que a morte precisasse pedir licença. Aldric aprende a ficar entre o golpe e quem está atrás.',
    b: 'No dia em que a Chama piscou, o sol também se apagou por um instante. Quem olhava para cima viu o que havia por trás. Aldric olhava para cima.',
    c: 'Antes dos reis, Vhar pagava tributo a algo que dormia nas nuvens. A guarda ainda ensina os golpes de lança, sem lembrar para que servem. Aldric descobre para que servem.' },
  priestess: {
    a: 'As santas das chagas não curam: recolhem. Morwen passa a carregar no próprio corpo o que tira dos outros, e descobre que até a morte aceita ser recolhida.',
    b: 'O oráculo não prevê a ruína, apenas a lê em voz alta antes dos outros. As palavras de Morwen passam a apodrecer aquilo que descrevem.',
    c: 'As irmãs do flagelo foram expulsas da Catedral por rezarem alto demais. Morwen encontra o açoite delas onde o deixaram, e entende que a ferida também pode ser dada.' },
  pyromancer: {
    a: 'Os arautos dizem que o mundo foi uma fagulha e que voltará a ser. Ignar para de segurar a brasa e deixa que ela o segure.',
    b: 'Em Cárdia, o último ferreiro temperava o aço com o nome de quem o usaria. Ignar faz o mesmo com os companheiros, e a lâmina deles passa a lembrar.',
    c: 'O que sobrou de Cárdia não foi cinza, foi fumaça, e ela nunca se dispersou. Ignar aprende a respirá-la. Quem entra nela ouve o próprio nome e para de atacar.' },
  huntress: {
    a: 'Os corvos pousam onde alguém vai cair. Sylva aprende a olhar para onde eles olham, e a só soltar a corda quando já acabou.',
    b: 'O Brejo não corre atrás de ninguém. Espera. Sylva bebe da mesma água que levou a irmã e devolve o veneno, flecha por flecha.',
    c: 'A mordida no ombro nunca fechou. Sylva para de trocar o curativo. Na primeira noite sem ele, acorda a dez léguas do acampamento, descalça, e pela primeira vez em anos sem fome.' },
  necromancer: {
    a: 'Os ossos do ossuário real pedem um nome para seguir. Vesper empresta o seu, e a corte inteira se levanta para servi-lo como nunca serviu ao rei.',
    b: 'Entre uma alma e outra há um escuro que não é de ninguém. Vesper puxa um fio dele e descobre que o escuro também puxa.',
    c: 'Vesper volta ao ofício. Descobre que riscar um nome antes da hora funciona tão bem quanto depois, e que os mortos têm pressa de ver a página virada.' },
  executioner: {
    a: 'Quando as velas acabaram, sobrou o vermelho. Kael para de lavar o machado e passa a beber do que ele colhe.',
    b: 'Se já não há juiz em Vhar, que a sentença ande sozinha. Kael veste o ferro do tribunal e volta a julgar um de cada vez.',
    c: 'Nos porões do cadafalso ficavam os que esperavam. Kael guardou todas as chaves, mil e uma a mais do que portas havia. Passa a procurar o que a última tranca.' },
};

export const ENEMY_STORIES: Record<EnemyId, string> = {
  hollow: 'Recebeu ordem de defender a muralha e ninguém veio revogá-la. Esqueceu o rosto da mãe, mas não a posição do turno.',
  hound: 'Cão de caça do rei. Quando a comida acabou, os tratadores abriram os canis. Ele ainda abana o que sobrou da cauda ao ouvir um sino.',
  archer: 'Os arqueiros furaram os próprios olhos para não ver em quem atiravam do alto do portão. A pontaria não piorou.',
  gravedigger: 'Cavou um túmulo para cada habitante de Vhar, inclusive para o rei. Um continua vazio, e ele procura quem o ocupe. Leva o caixão nas costas para poupar viagem.',
  hanged: 'Pendurado por esconder os filhos dos soldados. A corda apodreceu antes dele. Abraça quem encontra, à procura do tamanho certo.',
  leech: 'Já foi um cavalo, dizem uns. Já foram três, dizem outros. Bebe de tudo o que passa pela água, e lembra um pouco de cada coisa.',
  witch: 'As filhas de Helga trocaram os olhos por poções que deixassem ver a Chama de longe. Viram, e desde então amaldiçoam quem caminha na direção dela.',
  drowned: 'Uma companhia inteira de cavaleiros tentou atravessar o Brejo de armadura. Ele foi o que quase chegou. Não pergunte pelos outros: respondem de dentro do elmo dele.',
  acolyte: 'Entrou no coro aos sete anos. Canta a mesma ladainha há tanto tempo que as feridas em volta se fecham só para ouvir o fim.',
  wraith: 'Um fiel que desceu até a Chama cantando e, no último degrau, quis voltar. O corpo seguiu. Ele ficou.',
  sentinel: 'A armadura guarda a nave há duzentos anos. Quem a vestia saiu para jantar no primeiro.',
  bellringer: 'Tocava o sino a cada morto. Quando eram tantos que o som não parava mais, cortaram-lhe a língua por engano, em vez da corda. Arrancou o sino e o levou consigo.',
  ashborn: 'Cinza que se lembra de ter sido gente e insiste no formato. A cada passo perde um pouco e recolhe outro tanto do chão.',
  hellhound: 'Nasceu da mesma ninhada dos cães da muralha. Só que este encontrou calor.',
  demon: 'Nenhum demônio subiu para Vhar. Foram pessoas que desceram, e a Chama lhes deu o que a raiva delas pedia.',
  pyreknight: 'Ofereceu-se para entrar no fogo no lugar da família. O fogo levou todos e o deixou de guarda. A espada nunca mais esfriou.',
  frozen: 'Caminhava até a Chama para se aquecer quando ela se apagou. Continua na mesma direção, por hábito, e quebra um pouco a cada passo.',
  frostwolf: 'Seguia as caravanas para comer o que elas deixavam. Agora as caravanas não andam, e ele não precisa mais seguir ninguém.',
  widow: 'Chorou o marido ao relento por uma noite inteira. As lágrimas não chegaram ao chão. Ela as recolhe uma a uma e procura a quem devolvê-las.',
  rimeguard: 'Os guardas do passo bebiam para não sentir o frio. Funcionou. Ainda não perceberam que pararam de sentir o resto.',
  faceless: 'Olhou para a própria imagem na água e a imagem foi embora. Pede desculpas antes de atacar, com a voz de quem encontrou por último.',
  stag: 'Os caçadores do bosque tiravam só a galhada e deixavam o resto viver. O resto viveu.',
  maskwitch: 'Talha um rosto para cada pessoa que se perde no bosque. Diz que é para que as famílias possam enterrar alguma coisa.',
  woodwose: 'Veio derrubar a árvore mais velha e deu o primeiro golpe. Ela retribuiu com raízes. Entraram num acordo, e os dois andam juntos.',
  courtier: 'Foi enterrado com as joias, o título e a certeza de que o chamariam de volta. Faz uma mesura antes de cada golpe.',
  mourner: 'Pagavam-na para chorar nos enterros de quem não tinha ninguém. No último, não havia quem pagasse. Ela chorou assim mesmo, e não parou.',
  pikeman: 'Guarda a porta do ossário pelo lado de dentro. Ninguém lhe explicou o que não deve sair, então ele não deixa sair nada.',
  mason: 'Quando faltou pedra para alargar a cripta, usou o que havia em abundância. Ainda acha que a parede do fundo ficou torta.',
  cinderlord: 'Houve reis antes de Oswin. Todos desceram até o altar para perguntar como se alimenta um fogo, e todos receberam a mesma resposta.',
  squire: 'Carregou a armadura de doze senhores até aqui embaixo. Quando o último queimou, vestiu o que sobrou de cada um.',
  seer: 'Pediu para ver o começo do mundo e viu. Os olhos ficaram lá. Ela olha para as coisas de agora com o que lhe resta daquela luz.',
  torchbearer: 'Leva o fogo de um altar a outro para que nunca se apague. Não há outro altar há muito tempo, mas ele volta sempre ao mesmo e comemora ter chegado.',
};

/** [antes da vitória, revelado ao derrotar] */
export const BOSS_STORIES: Record<string, [string, string]> = {
  bossKing: ['Oswin governou bem por trinta anos e mal por uma noite. Com medo de morrer junto com a Chama, assinou o primeiro decreto. Os outros vieram fáceis.',
    'Tinha uma costura no pescoço, feita às pressas por ele mesmo. Na mão fechada, um papel: a página do livro dos óbitos com o próprio nome. Não a destruiu. Só não teve coragem de devolver.'],
  bossWitch: ['Parteira do Brejo, Helga trouxe ao mundo metade de Vhar. Quando a lenha do rei passou a ser gente, escondeu trezentos deles no lodo. Foi enforcada na própria árvore, e o Brejo não aceitou.',
    'Debaixo das raízes havia berços, todos vazios e todos limpos. Ela atacava quem chegava com fogo nas mãos, qualquer que fosse o motivo.'],
  bossSeraph: ['A mais santa das irmãs do Véu. Convenceu cada fiel de que a Chama era o céu visto de baixo. Depois cobriu os olhos, para continuar acreditando.',
    'Por baixo do véu não havia queimadura nem monstro, só alguém que chorava fazia muito tempo. Reconheceu a voz de Morwen antes de cair.'],
  bossDemon: ['Alimente um fogo com medo por tempo suficiente e ele aprende a sentir fome. Azgaroth é a Primeira Chama, feita de tudo o que lhe deram.',
    'Apagou-se com o suspiro de uma cidade inteira. Por um instante ficou escuro, e em paz. Então, debaixo do Abismo, onde nada tinha sido frio, começou a nevar.'],
  bossFrost: ['O gigante Bjarn carregou nas costas as pedras de Vhar e pediu em troca um lugar perto do fogo. Deram-lhe o mais distante. Ele não reclamou. Sentou-se e esperou esquentar.',
    'Dentro do gelo, na altura do peito, havia uma vela acesa do tamanho de um dedo. Era dela que ele se protegia do vento, e não o contrário.'],
  bossBeast: ['O que saiu da água do Brejo não tinha rosto e gostou do primeiro que vestiu. Desde então experimentou centenas, mas volta sempre ao de Senna quando alguém a chama pelo nome.',
    'No fim ela tirou todos os rostos, um por um, até sobrar o da irmã. Sorriu do jeito que Senna sorria. Se era a fera lembrando ou Senna se despedindo, Sylva nunca disse.'],
  bossScribe: ['Mestre de Vesper e dono da letra mais bonita da corte. Quando os mortos passaram de mil por dia, pediu mais mãos. Trouxeram-lhe as dos próprios mortos, e ele aceitou todas.',
    'O último livro estava em branco, exceto pela primeira linha: o nome dele, riscado e reescrito tantas vezes que o papel furou. Vesper fechou o volume sem corrigir nada.'],
  bossFirst: ['Vhar não era uma cidade, era um homem. Num inverno sem fim, acendeu o próprio corpo para que os outros passassem a noite. De manhã, pediram que continuasse.',
    'Perguntou se ainda fazia frio lá em cima. Disseram que não, e ele se apagou sem pressa. Muito acima, na muralha, um sino tocou. Alguém tinha frio de novo, e o ciclo recomeçou um pouco mais fundo.'],
};

// ---------- Elos ----------

/** Dois heróis com passado em comum fortalecem o grupo todo ao lutar juntos. */
export interface Bond { heroes: [HeroId, HeroId]; name: string; text: string; mods: Partial<Mods> }
export const BONDS: Bond[] = [
  { heroes: ['knight', 'priestess'], name: 'O Portão e o Altar', text: 'Ele barrou a saída, ela conduziu a fila. Nenhum dos dois precisa explicar.', mods: { guard: 0.03 } },
  { heroes: ['knight', 'executioner'], name: 'Ordens do Mesmo Rei', text: 'Obedeceram ao mesmo homem e agora marcham para desobedecê-lo juntos.', mods: { boss: 0.1 } },
  { heroes: ['knight', 'necromancer'], name: 'O Terceiro Nome', text: 'Vesper ouve o irmão de Aldric. Ainda não contou o que ele diz.', mods: { regen: 0.002 } },
  { heroes: ['priestess', 'pyromancer'], name: 'A Mesma Brasa', text: 'O fogo do turíbulo dela saiu de um forno que ele acendia.', mods: { skill: 0.08 } },
  { heroes: ['priestess', 'necromancer'], name: 'Dois Lados da Prece', text: 'Ela pergunta aos deuses, ele aos mortos. Comparam as respostas.', mods: { heal: 0.1 } },
  { heroes: ['pyromancer', 'executioner'], name: 'Velas Acesas', text: 'Toda noite Ignar acende uma vela para um nome da lista de Kael.', mods: { atk: 0.05 } },
  { heroes: ['huntress', 'executioner'], name: 'A Promessa', text: 'Ele sabe para quem é a última flecha.', mods: { critDmg: 0.15 } },
  { heroes: ['huntress', 'necromancer'], name: 'Rastro de Senna', text: 'Ela segue pegadas, ele segue vozes. As duas levam ao mesmo lugar.', mods: { crit: 0.03 } },
  { heroes: ['huntress', 'pyromancer'], name: 'Fogueira no Bosque', text: 'O único fogo de que a fera nela não foge.', mods: { haste: 0.05 } },
];
export const activeBonds = (party: HeroId[]) => BONDS.filter((b) => b.heroes.every((id) => party.includes(id)));

// ---------- Onde cada criatura aparece ----------

/** Primeira fase em que o inimigo surge. */
export function firstSeen(id: EnemyId): number {
  const zone = ZONES.findIndex((z) => z.enemies.includes(id) || z.heavy === id);
  return zone * STAGES_PER_ZONE + (ZONES[zone].heavy === id ? 6 : 1);
}

/** Em poucas palavras, para que serve cada caminho. */
export const PATH_ROLES: Record<HeroId, Record<PathId, string>> = {
  knight: { a: 'Protege o grupo', b: 'Ataca todos e se cura', c: 'Dano forte em um alvo' },
  priestess: { a: 'Cura e protege', b: 'Dano e enfraquece inimigos', c: 'Bate e cura junto' },
  pyromancer: { a: 'Fogo em todos', b: 'Fortalece o grupo', c: 'Enfraquece todos os inimigos' },
  huntress: { a: 'Dano em um alvo e em chefes', b: 'Veneno em todos', c: 'Golpes rápidos e sangramento' },
  necromancer: { a: 'Escudos para o grupo', b: 'Dano em todos e cura', c: 'Acaba com os feridos' },
  executioner: { a: 'Ataca todos e se cura', b: 'Golpe pesado contra chefes', c: 'Resiste e trava inimigos' },
};
