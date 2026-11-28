const singleVerse = (key, chapter, start) => ({key, chapter, start, end:start});
const devotionalPairs = [
    ['Cuidado',singleVerse('salmos',23,1),singleVerse('joao',10,11),'Salmos apresenta o Senhor como pastor. Em João, Jesus descreve o cuidado do bom pastor que dá a vida pelas ovelhas.'],
    ['Descanso',singleVerse('salmos',46,10),singleVerse('mateus',11,28),'O salmo convida a aquietar-se diante de Deus. Jesus convida os cansados a encontrarem descanso nele.'],
    ['Esperança',singleVerse('lamentacoes',3,22),singleVerse('romanos',15,13),'Lamentações encontra misericórdia em meio à dor. Romanos transforma essa esperança em oração pela comunidade.'],
    ['Perdão',singleVerse('efesios',4,32),singleVerse('colossenses',3,13),'As duas cartas ligam o perdão entre as pessoas ao perdão que receberam de Deus.']
];

const devotionalReadings = [
    ['Aquietar o coração','salmos',46,10,'Qual preocupação você pode entregar a Deus hoje?','Senhor, aquieta meu coração e me ajuda a confiar em ti hoje.',1],
    ['O cuidado do Pastor','salmos',23,1,'Onde você precisa reconhecer o cuidado de Deus?','Meu Pastor, guia meus passos e ensina-me a perceber teu cuidado.',0],
    ['Descanso para quem está cansado','mateus',11,28,'Que peso você precisa admitir que está carregando?','Jesus, acolhe meu cansaço e ensina-me a descansar em ti.',1],
    ['Misericórdia a cada manhã','lamentacoes',3,22,'Que pequeno sinal de misericórdia você percebeu hoje?','Senhor, dá-me olhos para reconhecer tua misericórdia também nos dias difíceis.',2],
    ['Paz e esperança','romanos',15,13,'Em que situação você pode levar esperança a alguém?','Deus da esperança, enche-me de paz e ajuda-me a compartilhá-la.',2],
    ['Um gesto de perdão','efesios',4,32,'Que gesto concreto de bondade cabe no seu dia?','Senhor, dá-me um coração bondoso e coragem para perdoar.',3],
    ['Receber e oferecer perdão','colossenses',3,13,'Como seria dar um primeiro passo de reconciliação com segurança?','Deus, dá-me sabedoria e paciência ao lidar com as feridas e diferenças.',3],
    ['Sabedoria para decidir','tiago',1,5,'Qual decisão você deseja colocar diante de Deus antes de agir?','Senhor, concede-me sabedoria para escolher com honestidade e cuidado.'],
    ['Entregar a ansiedade','1pedro',5,7,'Qual preocupação está ocupando mais espaço na sua mente?','Deus, recebo teu cuidado e te entrego o que foge ao meu controle.'],
    ['Amar de forma concreta','1joao',3,18,'Quem pode receber hoje uma ajuda concreta sua?','Senhor, transforma minhas boas intenções em atitudes de amor.'],
    ['Caminhar com humildade','miqueias',6,8,'Onde você pode agir com justiça e misericórdia hoje?','Deus, ajuda-me a praticar a justiça e a caminhar com humildade.'],
    ['Coragem para seguir','josue',1,9,'O que você pode fazer hoje mesmo sentindo medo?','Senhor, fortalece meu coração e acompanha-me no próximo passo.'],
    ['Oração e gratidão','filipenses',4,6,'Pelo que você agradece enquanto apresenta suas necessidades?','Pai, receba minha gratidão e minhas preocupações nesta oração.'],
    ['Luz para o caminho','salmos',119,105,'Que decisão de hoje pode ser iluminada pela Palavra?','Senhor, ilumina meus passos e dá-me disposição para obedecer.']
];

const dayMillis = 86400000;
const devotionalEpoch = Date.UTC(2026,10,28);
function devotionalToday() {
    const now = new Date();
    return Date.UTC(now.getFullYear(),now.getMonth(),now.getDate());
}
function openDevotional(day = devotionalToday()) {
    const index = Math.floor((day - devotionalEpoch) / dayMillis);
    const [title,key,chapter,verse,prompt,prayer,pair] = devotionalReadings[
        ((index % devotionalReadings.length) + devotionalReadings.length) % devotionalReadings.length
    ];
    const dateKey = new Date(day).toISOString().slice(0,10);
    const ref = singleVerse(key,chapter,verse);
    openArea('Devocional do dia');
    area.dataset.view = 'devotional';
    restoreNavigation();
    const controls = group(areaBody);
    const dateLabel = document.createElement('label');
    const date = document.createElement('select');
    dateLabel.append('Histórico ',date);
    const formatter = new Intl.DateTimeFormat('pt-BR',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
    const today = devotionalToday();
    const history = new Set(Array.from({length:30},(_,offset)=>today - offset*dayMillis));
    for (const savedDate of Object.keys(journey.devotions)) {
        const entry = Date.parse(savedDate + 'T00:00:00Z');
        if (Number.isFinite(entry) && entry <= today) history.add(entry);
    }
    for (const entry of Array.from(history).sort((a,b)=>b-a)) {
        date.add(new Option((entry === today ? 'Hoje · ' : '') + formatter.format(entry),String(entry)));
    }
    date.value = String(day);
    date.addEventListener('change',()=>openDevotional(Number(date.value)));
    controls.append(dateLabel);
    const cover = document.createElement('div');
    cover.className = 'daily-cover';
    if (key === 'salmos' && chapter === 46) {
        const image = new Image();
        image.alt = '';
        image.src = './assets/devocional-jardim.webp';
        cover.append(image);
    } else cover.append(biblicalArt.frame(biblicalArt.book(key),true));
    appendTitle(cover,referenceText(ref),'span');
    areaBody.append(cover);
    const reading = areaCard(title);
    const excerpt = document.createElement('blockquote');
    reading.append(excerpt);
    fetchBible().then(bible => {
        excerpt.textContent = bible[key]?.[chapter-1]?.find(([number])=>number === verse)?.[1] || '';
    }).catch(()=>{excerpt.textContent = 'Não foi possível carregar o versículo.';});
    reading.append(action('Ler o versículo',()=>goToBible(key,chapter,verse)));
    const prayerCard = areaCard('Oração');
    appendTitle(prayerCard,prayer,'p');
    const listen = action('Ouvir a oração',()=>{
        const play = () => startAudio(title,[prayer]);
        if (reader.open) {
            reader.addEventListener('close',play,{once:true});
            goStudy();
        } else {
            area.close();
            play();
        }
    });
    prayerCard.append(listen);
    const reflection = areaCard('Escrever reflexão');
    appendTitle(reflection,prompt,'p');
    const field = document.createElement('textarea');
    field.setAttribute('aria-label','Sua reflexão');
    field.rows = 4; field.maxLength = 2000; field.value = journey.devotions[dateKey] || '';
    const status = document.createElement('p');
    status.setAttribute('role','status');
    field.addEventListener('input', () => { status.textContent = ''; });
    reflection.append(field,action('Guardar reflexão',()=>{
        const value = field.value.trim();
        if (value) journey.devotions[dateKey] = value;
        else delete journey.devotions[dateKey];
        persistJourney();
        status.textContent = value ? 'Reflexão guardada.' : 'Reflexão removida.';
    }),status);
    if (pair !== undefined) {
        const [,left,right] = devotionalPairs[pair];
        areaBody.append(action('Abrir estudo lado a lado',()=>openReadingTable(left,right)));
    }
}

const paulPlaces = {
    antioquia:['Antioquia da Síria',36.16,36.20],
    salamina:['Salamina',33.90,35.18],
    pafos:['Pafos',32.41,34.76],
    perge:['Perge',30.85,36.96],
    pisidia:['Antioquia da Pisídia',31.19,38.31],
    iconio:['Icônio',32.49,37.87],
    listra:['Listra',32.33,37.56],
    derbe:['Derbe',33.36,37.33],
    atalia:['Atália',30.70,36.89],
    troade:['Trôade',26.15,39.76],
    filipos:['Filipos',24.29,41.01],
    tessalonica:['Tessalônica',22.94,40.64],
    bereia:['Bereia',22.20,40.52],
    atenas:['Atenas',23.73,37.98],
    corinto:['Corinto',22.88,37.91],
    efeso:['Éfeso',27.34,37.94],
    mileto:['Mileto',27.28,37.53],
    tiro:['Tiro',35.20,33.27],
    cesareia:['Cesareia',34.89,32.50],
    jerusalem:['Jerusalém',35.23,31.78]
};
// Selected stops in the narrative order, including the return when explicit.
const paulRoutes = [
    ['Atos 13–14', [
        ['antioquia',13,1,'A igreja separa Barnabé e Saulo para a missão.'],
        ['salamina',13,5,'Eles anunciam a Palavra nas sinagogas de Chipre.'],
        ['pafos',13,6,'Atravessam a ilha e encontram o procônsul Sérgio Paulo.'],
        ['perge',13,13,'João Marcos deixa o grupo e volta a Jerusalém.'],
        ['pisidia',13,14,'Paulo fala na sinagoga e relembra a história de Israel.'],
        ['iconio',14,1,'Paulo e Barnabé ensinam na sinagoga.'],
        ['listra',14,8,'Paulo encontra um homem que não podia andar.'],
        ['derbe',14,21,'Os missionários anunciam o evangelho e fazem discípulos.'],
        ['atalia',14,25,'Depois de voltar pelas cidades, seguem para o porto.'],
        ['antioquia',14,26,'A igreja ouve o relato da viagem.']
    ], ['antioquia','salamina','pafos','perge','pisidia','iconio','listra','derbe','listra','iconio','pisidia','perge','atalia','antioquia']],
    ['Atos 15:36–18:22', [
        ['antioquia',15,40,'Paulo escolhe Silas para acompanhá-lo.'],
        ['derbe',16,1,'Paulo volta à região de Derbe e Listra.'],
        ['listra',16,1,'Timóteo se junta à equipe.'],
        ['troade',16,9,'Paulo recebe a visão do chamado à Macedônia.'],
        ['filipos',16,12,'O grupo chega a Filipos e conhece Lídia.'],
        ['tessalonica',17,1,'Paulo dialoga nas Escrituras com os ouvintes.'],
        ['bereia',17,10,'Os bereanos examinam as Escrituras.'],
        ['atenas',17,22,'Paulo fala no Areópago.'],
        ['corinto',18,2,'Paulo encontra Áquila e Priscila.'],
        ['efeso',18,19,'Paulo faz uma breve passagem por Éfeso.'],
        ['cesareia',18,22,'O relato registra a chegada à costa e o retorno a Antioquia.']
    ], ['antioquia','derbe','listra','troade','filipos','tessalonica','bereia','atenas','corinto','efeso','cesareia','antioquia']],
    ['Atos 18:23–21:17', [
        ['antioquia',18,23,'Paulo parte e fortalece discípulos na Galácia e na Frígia.'],
        ['efeso',19,1,'Paulo ministra em Éfeso.'],
        ['filipos',20,6,'O grupo volta a sair de Filipos em direção a Trôade.'],
        ['troade',20,7,'A comunidade se reúne para partir o pão.'],
        ['mileto',20,17,'Paulo se despede dos presbíteros de Éfeso.'],
        ['tiro',21,3,'Os viajantes desembarcam em Tiro e encontram discípulos.'],
        ['cesareia',21,8,'O grupo fica na casa de Filipe, o evangelista.'],
        ['jerusalem',21,17,'Os irmãos recebem Paulo e seus companheiros.']
    ], ['antioquia','efeso','filipos','troade','mileto','tiro','cesareia','jerusalem']]
];

function drawPaulMap(canvas, path, selectedPlace) {
    const ctx = canvas.getContext('2d');
    const xy = (longitude,latitude) => [(longitude-19)*36,(42.8-latitude)*40];
    ctx.fillStyle = '#93bbb4';
    ctx.fillRect(0,0,680,470);
    const land = [
        [[19,42.8],[38,42.8],[38,42.1],[32,42],[29,41.2],[28.2,41.1],[26.4,40.6],[26,40.2],[24.2,40.6],[23,40.5],[22.8,39.4],[23.8,38.7],[24,38],[23.2,37.6],[23.5,36.5],[22.1,36.4],[21.4,37.2],[21.7,38.2],[20.7,39],[19,40]],
        [[38,42.4],[38,31],[34,31],[34.4,31.6],[34.9,32.8],[35.8,34.3],[35.8,35.8],[36.15,36.8],[34,36.1],[32.4,36.1],[31,36.8],[29,36.6],[28.3,36.8],[27.2,37.7],[27.1,38.4],[26.4,39.2],[26.1,39.8],[26.7,40.5],[28.4,40.7],[29.1,41.2],[32,41.7],[35.1,42.1]],
        [[32.3,35.1],[33.1,35.3],[34.5,35.7],[34.3,35.4],[33.7,35],[32.7,34.6],[32.3,34.7]],
        [[23.5,35.6],[24.3,35.4],[26.3,35.3],[25.8,35],[24.6,35],[23.6,35.2]],
        [[19,32.3],[22,32.8],[24,31.8],[27,31.4],[30,31.5],[33,31.1],[35,31],[19,31]]
    ];
    ctx.fillStyle = '#ead5a5'; ctx.strokeStyle = '#aa8c60'; ctx.lineWidth = 2;
    for (const coast of land) {
        ctx.beginPath(); coast.forEach(([lon,lat],i)=>ctx[i ? 'lineTo' : 'moveTo'](...xy(lon,lat)));
        ctx.closePath();ctx.fill();ctx.stroke();
    }
    ctx.fillStyle = '#2d5d58';
    ctx.font = 'italic 23px Georgia';
    ctx.fillText('Mar Mediterrâneo',140,355);
    ctx.strokeStyle = '#254e39';ctx.lineWidth = 4;
    ctx.setLineDash([9,7]);ctx.beginPath();
    path.forEach((key,i)=>ctx[i ? 'lineTo' : 'moveTo'](...xy(...paulPlaces[key].slice(1))));
    ctx.stroke();ctx.setLineDash([]);
    for (const key of new Set(path)) {
        const [x,y] = xy(...paulPlaces[key].slice(1));
        ctx.beginPath();ctx.arc(x,y,key===selectedPlace?11:5,0,Math.PI*2);
        ctx.fillStyle = key===selectedPlace ? '#ac641b' : '#224737';ctx.fill();
    }
    return xy;
}

function openBibleMap() {
    openArea('Mapa bíblico');
    area.dataset.view = 'bible-map';
    restoreNavigation();
    appendTitle(areaBody,'Viagens de Paulo');
    const journeyTabs = group(areaBody);
    journeyTabs.classList.add('map-journeys');
    const map = document.createElement('div');
    map.className = 'paul-map';
    const canvas = document.createElement('canvas');
    canvas.width = 680;canvas.height = 470;canvas.setAttribute('aria-hidden','true');
    const pins = document.createElement('div');
    pins.className = 'paul-map-pins';
    map.append(canvas,pins);
    const legend = document.createElement('p');
    legend.textContent = 'Mapa esquemático. O traçado liga pontos selecionados e indica o percurso aproximado.';
    legend.className = 'map-legend';
    const details = document.createElement('div');
    details.className = 'map-stop area-card';
    details.setAttribute('aria-live','polite');
    const stopsBox = document.createElement('ol');
    stopsBox.className = 'map-stops';
    const list = document.createElement('details');
    appendTitle(list,'Todas as paradas selecionadas','summary');
    list.append(stopsBox);
    let routeIndex = 0, stopIndex = 0;
    const tabs = paulRoutes.map((_,i)=>action((i+1)+'ª viagem',()=>selectRoute(i)));
    journeyTabs.append(...tabs);
    areaBody.append(map,legend,details,list);
    function selectRoute(index) {
        routeIndex = index;stopIndex = 0;
        tabs.forEach((tab,i)=>tab.setAttribute('aria-pressed',String(i===index)));
        renderRoute();
    }
    function selectStop(index) {
        const focused = document.activeElement?.dataset.mapDirection;
        stopIndex = index;
        renderRoute();
        if (focused) {
            (details.querySelector('[data-map-direction="' + focused + '"]:not(:disabled)') ||
                details.querySelector('button')).focus({preventScroll:true});
        }
    }
    function renderRoute() {
        const [reference,stops,path] = paulRoutes[routeIndex];
        const [place,chapter,verse,description] = stops[stopIndex];
        const xy = drawPaulMap(canvas,path,place);
        const available = new Map(stops.map(([key],i)=>[key,i]));
        // Pin shows the first narrative occurrence; the list also exposes the return.
        for(const [i,[key]] of stops.entries()) if (available.get(key)>i) available.set(key,i);
        if (pins.dataset.route !== String(routeIndex)) {
            pins.dataset.route = String(routeIndex);
            pins.replaceChildren();stopsBox.replaceChildren();
            for(const [key,i] of available) {
                const [label,lon,lat] = paulPlaces[key];
                const pin = action(label,()=>selectStop(i));
                pin.className = 'paul-pin';
                pin.dataset.place = key;
                const [x,y] = xy(lon,lat);
                pin.style.left = x/6.8+'%';pin.style.top = y/4.7+'%';
                pins.append(pin);
            }
            for(const [i,[key,c,v]] of stops.entries()) {
                const line = document.createElement('li');
                const pick = action(paulPlaces[key][0]+' · Atos '+c+':'+v,()=>selectStop(i));
                line.append(pick);stopsBox.append(line);
            }
        }
        for(const pin of pins.children) pin.setAttribute('aria-pressed',String(pin.dataset.place===place));
        Array.from(stopsBox.children).forEach((line,i)=>line.firstChild.setAttribute('aria-pressed',String(i===stopIndex)));
        details.replaceChildren();
        appendTitle(details,reference+' · '+(stopIndex+1)+' de '+stops.length,'p');
        appendTitle(details,paulPlaces[place][0]);
        appendTitle(details,description,'p');
        const row = group(details);
        const back = action('← Parada anterior',()=>selectStop(stopIndex-1));
        const next = action('Próxima parada →',()=>selectStop(stopIndex+1));
        back.dataset.mapDirection = 'back'; next.dataset.mapDirection = 'next';
        back.disabled = stopIndex===0;next.disabled = stopIndex===stops.length-1;
        row.append(action('Ler Atos '+chapter+':'+verse,()=>goToBible('atos',chapter,verse)),back,next);
    }
    selectRoute(0);
}
j('open-bible-map').addEventListener('click',openBibleMap);
