const missions = [
    {
        key:'arca', region:'Origens', name:'Noé e a arca', mode:'Ordem dos acontecimentos', art:'arca',
        intro:'A história de Noé tem três cenas. Você consegue colocá-las na ordem certa?',
        prompt:'Toque nas cartas ou arraste cada uma para sua posição.',
        hint:'A arca já estava construída quando a chuva começou.',
        options:[['diluvio','O dilúvio'],['arco','O arco-íris'],['arca','A arca']],
        solution:['arca','diluvio','arco'], ref:['genesis','Gênesis',6,14], extra:[['genesis','Gênesis',7,17],['genesis','Gênesis',9,13]],
        explanation:'Noé recebeu a instrução de construir a arca. Depois veio o dilúvio. O arco-íris apareceu como sinal da aliança.'
    },
    {
        key:'travessia', region:'Êxodo', name:'A travessia', mode:'Monte a cena', art:'travessia',
        intro:'O povo chegou ao mar. O que aconteceu em seguida?',
        prompt:'Toque no elemento e depois no lugar onde ele entra na cena.',
        hint:'As águas ficaram dos dois lados, e o povo atravessou pelo meio.',
        options:[['agua','Águas'],['povo','Povo de Israel'],['chao','Caminho seco']],
        spots:[['lado','Às margens da passagem'],['solo','No meio do mar'],['travessa','Sobre o caminho']],
        solution:['agua','chao','povo'], ref:['exodo','Êxodo',14,22],
        explanation:'Os israelitas entraram pelo meio do mar em terra seca, com as águas à direita e à esquerda.'
    },
    {
        key:'ester', region:'Pérsia', name:'A rainha da Pérsia', mode:'Quem sou eu?', art:'ester',
        intro:'Uma jovem tornou-se rainha e teve um papel decisivo na história do seu povo.',
        prompt:'Tornei-me rainha da Pérsia. Quem sou eu?',
        hint:'Antes de se tornar rainha, ela foi criada por Mardoqueu.',
        options:[['rute','Rute'],['ester','Ester'],['debora','Débora']], solution:'ester', ref:['esther','Ester',2,17],
        explanation:'Ester recebeu a coroa real e foi feita rainha no lugar de Vasti.'
    },
    {
        key:'paulo', region:'Viagens de Paulo', name:'Rumo à Macedônia', mode:'Mapa de Paulo', art:'paulo',
        intro:'De Trôade, Paulo e seus companheiros seguiram em direção à Macedônia.',
        prompt:'Depois de Neápolis, qual foi a próxima parada de Atos 16?',
        hint:'Foi nessa cidade que o grupo encontrou Lídia.',
        options:[['atenas','Atenas'],['corinto','Corinto'],['filipos','Filipos']], solution:'filipos', ref:['atos','Atos',16,12],
        explanation:'O relato passa por Samotrácia e Neápolis antes de chegar a Filipos, onde Paulo encontrou Lídia.'
    },
    {
        key:'pastor', region:'Evangelhos', name:'O bom pastor', mode:'Ligue as histórias', art:'joao',
        intro:'Uma imagem de cuidado liga um salmo a um ensinamento de Jesus.',
        prompt:'Associe cada passagem ao trecho correspondente.',
        hint:'Davi fala do cuidado que recebe. Jesus fala do cuidado que oferece.',
        options:[['bom','O bom pastor dá a vida pelas ovelhas'],['meu','O Senhor é o meu pastor']],
        spots:[['salmo','Salmos 23:1'],['joao','João 10:11']], solution:['meu','bom'],
        ref:['salmos','Salmos',23,1],extra:[['joao','João',10,11]],
        explanation:'Salmos descreve o Senhor como pastor. Em João, Jesus se apresenta como o bom pastor que dá a vida pelas ovelhas.'
    }
];

const scripture = {
    "genesis/6/14": "Faze-te uma arca de madeira de gôfer: farás aposentos na arca e a selarás com betume por dentro e por fora.",
    "genesis/7/17": "E foi o dilúvio quarenta dias sobre a terra; e as águas cresceram, e levantaram a arca, e se elevou sobre a terra.",
    "genesis/9/13": "Meu arco porei nas nuvens, o qual será por sinal de aliança entre mim e a terra.",
    "exodo/14/22": "Então os filhos de Israel entraram por meio do mar em seco, tendo as águas como muro à sua direita e à sua esquerda;",
    "esther/2/17": "E o rei amou a Ester mais que todas as mulheres, e alcançou diante dele favor e benevolência mais que todas as virgens; e ele pôs a coroa real em sua cabeça, e a fez rainha em lugar de Vasti.",
    "atos/16/12": "E dali a Filipos, que é a primeira cidade desta parte da Macedônia, [e é] uma colônia; e estivemos naquela cidade [por] alguns dias.",
    "salmos/23/1": "Salmo de Davi:O SENHOR é meu pastor, nada me faltará.",
    "joao/10/11": "Eu sou o bom Pastor; o bom Pastor dá sua vida pelas ovelhas."
};
