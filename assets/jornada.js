const j = id => document.getElementById(id);
const journeyKey = 'biblioteca-jornada-v4';
let journey = {marks: {}, days: {}, comparisons: [], devotions: {}, theme: 'sepia', spacing: 'normal'};
try { mergeJourneyBackup(JSON.parse(localStorage.getItem(journeyKey))); } catch {}
function persistJourney() { try { localStorage.setItem(journeyKey, JSON.stringify(journey)); } catch {} }
function readJourneyBackup() { return {...journey, lastRead, fontStep, voice:voiceInput.value, rate:rateInput.value}; }
function mergeJourneyBackup(input) {
    if (!input || typeof input !== 'object') return;
    for (const [key, value] of Object.entries(input.marks || {})) {
        if (/^[a-z0-9]+\/\d+\/\d+$/.test(key) && value && typeof value === 'object' && !Object.hasOwn(journey.marks, key)) {
            journey.marks[key] = {highlight: value.highlight === true, color: Object.hasOwn(verseColors,value.color) ? value.color : undefined, note: typeof value.note === 'string' ? value.note.slice(0, 12000) : '', tags: cleanTags(value.tags)};
        }
    }
    for (const [key, value] of Object.entries(input.days || {})) {
        if (/^[a-z]+-[1-7]$/.test(key) && value === true) journey.days[key] = true;
    }
    mergeComparisons(input.comparisons);
    for (const [date, reflection] of Object.entries(input.devotions || {}).slice(0, 1000)) {
        if (/^\d{4}-\d{2}-\d{2}$/.test(date) && typeof reflection === 'string' &&
            !Object.hasOwn(journey.devotions, date)) journey.devotions[date] = reflection.slice(0, 2000);
    }
    if (['light','sepia','dark','almond'].includes(input.theme)) journey.theme = input.theme;
    if (typeof input.reducedMotion === 'boolean') journey.reducedMotion = input.reducedMotion;
    if (['normal','amplo'].includes(input.spacing)) journey.spacing = input.spacing;
    if (['oracao','perdao','perseveranca'].includes(input.plan)) journey.plan = input.plan;
    if (!lastRead && input.lastRead && /^[a-z0-9]+$/.test(input.lastRead.book) &&
        Number.isInteger(input.lastRead.chapter) && Number.isInteger(input.lastRead.verse)) {
        lastRead = input.lastRead;
        try { localStorage.setItem('biblioteca-biblia-v1', JSON.stringify(lastRead)); } catch {}
    }
    if (Number.isInteger(input.fontStep) && sizes[input.fontStep]) {
        fontStep = input.fontStep; reflectFont();
        try { localStorage.setItem('biblioteca-letra-v3', String(fontStep)); } catch {}
    }
    if (Array.from(rateInput.options).some(option => option.value === input.rate)) rateInput.value = input.rate;
    if (Array.from(voiceInput.options).some(option => option.value === input.voice)) voiceInput.value = input.voice;
    if (input.rate || input.voice) saveAudioPreferences();
    persistJourney();
    applyAppearance();
}
function applyAppearance() {
    document.documentElement.toggleAttribute('data-bible-reduced-motion', journey.reducedMotion === true);
    document.documentElement.dataset.bibleTheme = journey.theme;
    document.documentElement.dataset.bibleSpacing = journey.spacing;
}
applyAppearance();
const area = j('app-area'), areaBody = j('area-body'), navigation = j('app-nav');
const navHome = navigation.parentNode;
function setArea(name) {
    for (const button of navigation.querySelectorAll('button')) {
        if (button.dataset.area === name) button.setAttribute('aria-current','page');
        else button.removeAttribute('aria-current');
    }
}
setArea('study');
function restoreNavigation() {
    if (cardDialog.open) {
        if (navigation.parentNode !== cardDialog) cardDialog.append(navigation);
        return;
    }
    if (area.open && ['journey','settings','chapter-study','reading-table','notebook','bible-map','devotional','bible-about'].includes(area.dataset.view)) {
        if (navigation.parentNode !== area) area.append(navigation);
        setArea(['notebook','devotional'].includes(area.dataset.view) ? 'journey' : area.dataset.view === 'bible-about' ? 'settings' : ['journey','settings'].includes(area.dataset.view) ? area.dataset.view : 'study');
        return;
    }
    if (reader.open) reader.querySelector('.reader-shell').append(navigation);
    else navHome.insertBefore(navigation, area);
    setArea(reader.open ? 'bible' : 'study');
}
reader.addEventListener('close', restoreNavigation);
const readerObserver = new MutationObserver(restoreNavigation);
readerObserver.observe(reader, {attributes:true, attributeFilter:['open']});
area.addEventListener('close', restoreNavigation);
function activeBook() { return selected || books[0]; }
function resumeBible() {
    const previous = lastRead && bookByKey.get(lastRead.book);
    const book = previous || activeBook();
    if (book) openBible(book, previous ? lastRead.chapter : 1, previous ? lastRead.verse : 1);
}
function goStudy(search = false) {
    if (area.open) area.close();
    if (reader.open) reader.close();
    setArea('study');
    if (search) {
        j('global-search').open = true;
        scrollTo({top:0,behavior:'instant'});
    }
}
function openArea(title) {
    area.dataset.view = '';
    j('area-title').textContent = title;
    areaBody.replaceChildren();
    areaBody.scrollTo({top:0,left:0,behavior:'instant'});
    if (!area.open) area.showModal();
    restoreNavigation();
}
function appendTitle(parent, title, tag = 'h3') {
    const h = document.createElement(tag);
    h.textContent = title;
    parent.append(h);
}
function group(parent) {
    const div = document.createElement('div');
    div.className = 'v4-controls';
    parent.append(div);
    return div;
}
function preference(parent, title, options, value, update) {
    const label = document.createElement('label');
    label.textContent = title + ' ';
    const select = document.createElement('select');
    select.replaceChildren(...options.map(([key,text]) => new Option(text,key)));
    select.value = value;
    select.addEventListener('change', () => update(select.value));
    label.append(select);
    parent.append(label);
}
function areaCard(title) {
    const section = document.createElement('section');
    section.className = 'area-card';
    appendTitle(section,title);
    areaBody.append(section);
    return section;
}
function settings() {
    openArea('Ajustes');
    setArea('settings');
    area.dataset.view = 'settings';
    area.append(navigation);
    const visual = areaCard('Aparência');
    const appearance = group(visual);
    const themeOptions = [['light','Claro'],['sepia','Sépia'],['dark','Escuro'],['almond','Jardim de Amendoeiras']];
    const themes = group(appearance);
    themes.className = 'appearance-themes';
    for (const [key,label] of themeOptions) {
        const item = action(label, () => {
            journey.theme = key; applyAppearance(); persistJourney();
            for (const button of themes.children) button.setAttribute('aria-pressed',String(button === item));
        });
        item.setAttribute('aria-pressed', String(key === journey.theme));
        item.dataset.themeChoice = key;
        themes.append(item);
    }
    const motionLabel = document.createElement('label');
    motionLabel.className = 'illustrated-motion';
    const motion = document.createElement('input');
    motion.type = 'checkbox';
    const systemMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const reflectMotion = () => {
        motion.checked = !!journey.reducedMotion || systemMotion.matches;
        motion.disabled = systemMotion.matches;
    };
    reflectMotion();
    systemMotion.addEventListener('change', reflectMotion);
    area.addEventListener('close', () => systemMotion.removeEventListener('change', reflectMotion), {once:true});
    motion.addEventListener('change', () => {
        journey.reducedMotion = motion.checked;
        applyAppearance();
        persistJourney();
    });
    motionLabel.append(motion, 'Reduzir animações');
    visual.append(motionLabel);
    preference(appearance, 'Espaçamento', [['normal','Normal'],['amplo','Amplo']], journey.spacing, value => {
        journey.spacing = value; applyAppearance(); persistJourney();
    });
    preference(appearance, 'Letra', sizes.map((_,i) => [String(i), ['Normal','Grande','Extra grande'][i]]), String(fontStep), value => {
        fontStep = Number(value); reflectFont();
        try { localStorage.setItem('biblioteca-letra-v3', value); } catch {}
    });
    const audio = areaCard('Narração');
    const sound = group(audio);
    const voiceStatus = document.createElement('p');
    function updateVoiceStatus() {
        const voice = preferredVoice();
        voiceStatus.textContent = voice ? (voice.localService ? 'Voz local informada pelo aparelho.' : 'Esta voz pode precisar de internet.') :
            'A disponibilidade offline da voz padrão depende do aparelho.';
    }
    preference(sound, 'Voz', Array.from(voiceInput.options, o => [o.value,o.textContent]), voiceInput.value, value => {
        voiceInput.value = value; saveAudioPreferences(); updateVoiceStatus();
    });
    preference(sound, 'Velocidade', Array.from(rateInput.options, o => [o.value,o.textContent]), rateInput.value, value => {
        rateInput.value = value; saveAudioPreferences();
    });
    preference(sound, 'Temporizador', Array.from(j('audio-timer').options,o=>[o.value,o.textContent]), j('audio-timer').value, value => {
        j('audio-timer').value = value;
        j('audio-timer').dispatchEvent(new Event('change'));
    });
    updateVoiceStatus();
    audio.append(voiceStatus);
    const exportAudio = areaCard('Áudio compartilhável');
    const tip = document.createElement('p');
    tip.textContent = 'Gere um WAV em português para escutar, baixar ou enviar. O texto é processado neste aparelho.';
    exportAudio.append(tip, action('Testar áudio narrado', () => {
        openShare('Teste de narração','Bem-vindo à Biblioteca Bíblica. Você pode ouvir e compartilhar este áudio.');
        setShareTab('audio');
        j('audio-preview').click();
    }));
    window.bibliotecaUpdates?.mount(areaCard('Atualizações'), areaCard('Leitura offline'));
    const about = areaCard('Sobre a Bíblia');
    about.append(action('Edição, créditos e licença', openBibleAbout));
    const storage = areaCard('Dados e backup');
    group(storage).append(action('Exportar backup', () => j('export').click()), action('Importar backup', () => {
        area.close();
        goStudy();
        j('personal').open = true;
        j('import-button').click();
    }));
}
function preferredVoice() {
    return voices.find(item => item.voiceURI === voiceInput.value) ||
        voices.find(item => /^pt[-_]BR$/i.test(item.lang) && item.localService) ||
        voices.find(item => /^pt[-_]BR$/i.test(item.lang)) || voices[0];
}
const plans = {
    oracao: ['Oração', [
        ['mateus',6,'Que parte da oração ensinada por Jesus você gostaria de praticar hoje?'],
        ['salmos',63,'Que palavras expressam sua sede de Deus?'],
        ['jonas',2,'O que você pode dizer a Deus quando se sente sem saída?'],
        ['daniel',9,'Por quem você pode interceder esta semana?'],
        ['lucas',18,'Em que situação você precisa persistir em oração?'],
        ['filipenses',4,'Que preocupação você quer apresentar a Deus com gratidão?'],
        ['tiago',5,'Como você pode orar com alguém que precise de apoio?']
    ]],
    perdao: ['Perdão', [
        ['mateus',18,'O que a parábola revela sobre receber e oferecer perdão?'],
        ['lucas',15,'Que gesto de acolhimento mais chama sua atenção?'],
        ['genesis',45,'Como José recebe os irmãos que o feriram?'],
        ['salmos',51,'O que diferencia arrependimento de uma desculpa superficial?'],
        ['efesios',4,'Que palavra ou atitude pode ajudar a reparar um vínculo?'],
        ['colossenses',3,'Como a paciência e a compaixão ajudam a perdoar?'],
        ['filemom',1,'Que passo de reconciliação seria possível e responsável?']
    ]],
    perseveranca: ['Perseverança', [
        ['tiago',1,'O que pode amadurecer em você durante uma dificuldade?'],
        ['romanos',5,'Como a perseverança se relaciona com a esperança?'],
        ['hebreus',12,'Que peso você precisa deixar para seguir em frente?'],
        ['salmos',27,'Como esperar sem abandonar a confiança?'],
        ['galatas',6,'Que bem você pode continuar fazendo esta semana?'],
        ['2timoteo',4,'Que compromisso vale conservar até o fim?'],
        ['apocalipse',2,'Que encorajamento você encontra nas mensagens às igrejas?']
    ]]
};
function bibleLink(key, chapter, verse) { return '#' + key + '/biblia/' + chapter + (verse ? '/' + verse : ''); }
function goToBible(key, chapter, verse) {
    if (area.open) area.close();
    const target = bibleLink(key, chapter, verse);
    if (location.hash === target) openBible(bookByKey.get(key), chapter, verse);
    else location.hash = target;
}
function renderJourney() {
    openArea('Minha jornada');
    setArea('journey');
    area.dataset.view = 'journey';
    area.append(navigation);
    const place = lastRead;
    const book = place && bookByKey.get(place.book);
    const resume = action('', () => {
        if (book) goToBible(place.book, place.chapter, place.verse);
        else { area.close(); resumeBible(); }
    });
    resume.className = 'journey-resume';
    appendTitle(resume, book ? 'Continuar leitura' : 'Começar leitura','span');
    appendTitle(resume, book ? book.label + ' ' + place.chapter + ' · Versículo ' + place.verse : 'Abra a Bíblia no seu ritmo','strong');
    areaBody.append(resume);
    const devotional = action('Devocional do dia', () => openDevotional());
    devotional.className = 'journey-devotional';
    areaBody.append(devotional);
    const quick = group(areaBody);
    quick.classList.add('journey-quick');
    quick.append(action('Ler a Bíblia', () => { area.close(); if (!reader.open) resumeBible(); }),
        action('Buscar estudos', () => { goStudy(true); j('global-query').focus(); }));
    const planCard = areaCard('Leitura de 7 dias');
    const controls = group(planCard);
    preference(controls,'Plano', Object.entries(plans).map(([key,[label]]) => [key,label]), journey.plan || 'oracao', value => {
        journey.plan = value; persistJourney(); renderJourney();
    });
    const plan = journey.plan || 'oracao';
    addWeeklyCard(planCard, plan);
    const days = plans[plan][1];
    const done = days.filter((_, i) => journey.days[plan + '-' + (i+1)]).length;
    const summary = document.createElement('p');
    summary.textContent = done === 7 ? 'Plano concluído · 7 de 7 dias' : done + ' de 7 dias concluídos · próximo dia: ' +
        (days.findIndex((_,i) => !journey.days[plan + '-' + (i+1)]) + 1);
    planCard.append(summary);
    const markers = document.createElement('div'); markers.className = 'journey-markers';
    const details = document.createElement('details');
    const disclosure = document.createElement('summary'); disclosure.textContent = 'Ver leituras do plano';
    details.append(disclosure);
    planCard.append(markers,details);
    const list = document.createElement('ol');
    for (const [i,[key,chapter,question]] of days.entries()) {
        const marker = action(String(i + 1), () => { details.open = true; list.children[i].querySelector('button').focus(); });
        marker.setAttribute('aria-label','Dia ' + (i + 1) + (journey.days[plan + '-' + (i+1)] ? ' concluído' : ''));
        if (journey.days[plan + '-' + (i+1)]) marker.dataset.complete = 'true';
        markers.append(marker);
        const item = document.createElement('li');
        const check = document.createElement('input');
        check.type = 'checkbox';
        check.checked = !!journey.days[plan + '-' + (i+1)];
        check.setAttribute('aria-label','Dia ' + (i+1) + ' concluído');
        check.addEventListener('change', () => {
            journey.days[plan + '-' + (i+1)] = check.checked; persistJourney(); renderJourney();
            areaBody.querySelector('details').open = true;
            areaBody.querySelectorAll('input[type=checkbox]')[i].focus();
        });
        item.append(check, action(bookByKey.get(key).label + ' ' + chapter, () => goToBible(key,chapter)), document.createTextNode(' ' + question));
        list.append(item);
    }
    details.append(list);
    const notebook = areaCard('Caderno por tema');
    notebook.append(action('Abrir caderno',() => {
        openArea('Caderno por tema');area.dataset.view='notebook';restoreNavigation();
        renderNotebook(areaBody);
    }));
    renderNotebook(notebook);
    areaBody.append(action('Mesa de leitura', () => openReadingTable()));
    if (saved.favorites.length) {
        appendTitle(areaBody,'Capítulos guardados');
        for (const href of saved.favorites) {
            const [key,,n] = href.slice(1).split('/');
            areaBody.append(action((bookByKey.get(key)?.label || key) + ' ' + n, () => {
                goStudy(); if (location.hash === href) openRoute({focus:true}); else location.hash = href;
            }));
        }
    }
}
async function linkedStudy() {
    if (!displayedBook || !displayedVerses.length) return;
    const book = displayedBook, chapter = displayedChapter, verse = currentVerse;
    openArea('Estudo do capítulo');
    area.dataset.view = 'chapter-study';
    restoreNavigation();
    appendTitle(areaBody, book.label + ' ' + chapter);
    areaBody.lastElementChild.className = 'editorial-reference';
    const container = areaBody;
    const notice = document.createElement('p');
    notice.textContent = 'Carregando estudo…'; container.append(notice);
    try { await loadBook(book); }
    catch { notice.textContent = 'Estudo indisponível. Tente novamente online.'; return; }
    if (!notice.isConnected || !area.open) return;
    notice.remove();
    const doc = document.createElement('div');
    doc.innerHTML = book.content;
    const card = Array.from(doc.querySelectorAll('.psalm-card')).find(c => Number(c.querySelector('.psalm-num')?.textContent) === chapter);
    const prayer = doc.querySelector('#oracoes');
    const passages = doc.querySelector('#passagens');
    if (card) {
        const context = areaCard('Leia no contexto');
        context.dataset.editorialIcon = 'livro';
        const p = document.createElement('p'); p.textContent = card.querySelector('p')?.textContent; context.append(p);
        studyContextActions(context, book, chapter);
        editorialCollapsible(context,'Veja o contexto e navegue entre os capítulos.');
    }
    const chapterReference = normalize(book.label) + ' ' + chapter + ':';
    const matchingPassages = Array.from(passages?.querySelectorAll('.passage-ref') || [])
        .filter(ref => normalize(ref.textContent).includes(chapterReference));
    if (matchingPassages.length) {
        appendTitle(container,'Passagens deste capítulo');
        for (const ref of matchingPassages) {
            const item = document.createElement('p');
            const excerpt = ref.nextElementSibling?.matches('.verse') ? ref.nextElementSibling.textContent.trim() : '';
            item.textContent = ref.textContent.trim() + (excerpt ? ' · ' + excerpt : '');
            container.append(item);
        }
    }
    const prayers = Array.from(prayer?.querySelectorAll('.prayer-card') || []);
    const matchingPrayers = prayers.filter(item => normalize(item.querySelector('.inspiration')?.textContent || '').includes(chapterReference));
    if (matchingPrayers.length) {
        appendTitle(container,'Orações inspiradas neste capítulo');
        const prayerLinks = group(container);
        for (const item of matchingPrayers) {
            const label = item.querySelector('h3')?.textContent || 'Abrir oração';
            prayerLinks.append(action(label, () => {
                const target = '#' + book.key + '/oracoes/oracao-' + (prayers.indexOf(item) + 1);
                goStudy();
                if (location.hash === target) openRoute({focus:true}); else location.hash = target;
            }));
        }
    }
    enrichChapterStudy(book,chapter,verse);
    const controls = group(container);
    const backToVerse = action('Voltar à leitura', () => { area.close(); highlightVerse(verse,true); });
    backToVerse.className = 'studio-primary editorial-return';
    controls.append(backToVerse);
    for (const [section,label] of [[passages,'Passagens do livro'],[prayer,'Orações do livro']]) {
        if (section) controls.append(action(label, () => {
            goStudy(); location.hash = '#' + book.key + '/' + section.id;
        }));
    }
}
navigation.addEventListener('click', event => {
    const target = event.target.closest('[data-area]')?.dataset.area;
    if (target && cardDialog.open) cardDialog.close();
    if (target === 'bible') { if (area.open) area.close(); if (!reader.open) resumeBible(); }
    if (target === 'study') goStudy(true);
    if (target === 'journey') renderJourney();
    if (target === 'settings') settings();
});
j('reader-settings').addEventListener('click', settings);
j('reader-search').addEventListener('click', () => { goStudy(true); j('global-query').focus(); });
j('linked-study').addEventListener('click', linkedStudy);
function markKey(book, chapter, verse) { return book.key + '/' + chapter + '/' + verse; }
function openBibleAbout() {
    openArea('Sobre a Bíblia');
    area.dataset.view = 'bible-about';
    restoreNavigation();
    const rows = document.createElement('div');
    rows.className = 'bible-about-list';
    for (const [title,icon,value,url] of [
        ['Edição bíblica','book','Tradução utilizada no leitor da Biblioteca Bíblica.'],
        ['Bíblia Livre (BLIVRE)','layers','Versão em português.'],
        ['Textus Receptus 2018.2.0','source','Identificação da edição distribuída neste aplicativo.'],
        ['Créditos e licença','note','© Diego Santos, Mario Sérgio e Marco Teles. Distribuída sob CC BY 3.0 Brasil.'],
        ['Fonte do texto','book',null,'https://github.com/blivre/BibliaLivre/releases/tag/2018.2.0'],
        ['CC BY 3.0 Brasil','source',null,'https://creativecommons.org/licenses/by/3.0/br/']
    ]) {
        const row = document.createElement(url ? 'a' : 'summary');
        row.textContent = title;
        setReaderIcon(row,icon);
        const chevron = document.createElement('span');
        setReaderIcon(chevron,'right');
        row.append(chevron);
        if (url) {
            row.href = url;row.target = '_blank';row.rel = 'noopener';
            rows.append(row);
        } else {
            const details = document.createElement('details');
            details.append(row);
            appendTitle(details,value,'p');
            rows.append(details);
        }
    }
    const project = areaCard('Criador do projeto');
    project.classList.add('project-credit');
    appendTitle(project,'NetGames Mundial','strong');
    appendTitle(project,'Conhecido como Jose Willame','p');
    const edition = document.createElement('h3');
    edition.textContent = 'Texto bíblico';
    areaBody.append(edition,rows,action('Voltar aos Ajustes',settings));
}
function applyVerseMark(row, book, chapter, verse) {
    const mark = journey.marks[markKey(book, chapter, verse)];
    row.classList.toggle('verse-marked', !!mark?.highlight);
    if (mark?.highlight && Object.hasOwn(verseColors,mark.color)) row.dataset.verseColor = mark.color;
    else delete row.dataset.verseColor;
}
function showVerseActions(row, number, value) {
    const existing = j('bible-verses').querySelector('.verse-actions');
    if (existing?.parentNode === row) { existing.remove(); return; }
    existing?.remove();
    const book = displayedBook, chapter = displayedChapter;
    const key = markKey(book,chapter,number);
    const title = book.label + ' ' + chapter + ':' + number + ' · BLIVRE';
    const record = journey.marks[key] || {highlight:false,note:'',tags:[]};
    const controls = group(row);
    controls.classList.add('verse-actions');
    const toolbar = document.createElement('div');
    toolbar.className = 'verse-tools';
    const palette = document.createElement('div');
    palette.className = 'verse-colors';
    palette.id = 'verse-colors-active';
    palette.hidden = true;
    palette.setAttribute('role','group');
    palette.setAttribute('aria-label','Cores do destaque');
    const marker = readerIconAction('Destacar versículo','marker',()=>{
        palette.hidden = !palette.hidden;
        marker.setAttribute('aria-expanded',String(!palette.hidden));
    });
    marker.setAttribute('aria-expanded','false');
    marker.setAttribute('aria-controls',palette.id);
    const remove = readerIconAction('Remover destaque','remove',()=>setColor(null));
    function reflect() {
        for (const button of palette.querySelectorAll('[data-color]')) {
            button.setAttribute('aria-pressed',String(record.highlight && button.dataset.color === (record.color || 'green')));
        }
        remove.disabled = !record.highlight;
    }
    function setColor(color) {
        record.highlight = !!color;
        if (color) record.color = color;
        else delete record.color;
        journey.marks[key] = record;
        persistJourney();applyVerseMark(row,book,chapter,number);reflect();
        if (!color) marker.focus({preventScroll:true});
    }
    for (const [key,label] of Object.entries(verseColors)) {
        const dot = action('',()=>setColor(key));
        dot.title = label;dot.setAttribute('aria-label',label);dot.dataset.color = key;
        palette.append(dot);
    }
    palette.append(remove);reflect();
    toolbar.append(readerIconAction('Ouvir','sound',()=>speakFrom(number)),marker,
        readerIconAction('Anotar','note',()=>openVerseNote(book,chapter,number,record)),
        readerIconAction('Copiar','copy',()=>copyPlain(value + ' — ' + title,j('bible-status'))),
        readerIconAction('Compartilhar','share',()=>openShare(title,value)));
    controls.append(toolbar,palette);
}
async function findBibleReference(raw, directory) {
    const match = raw.match(/^(.+?)\s+(\d+)(?:\s*[:.]\s*(\d+))?$/);
    if (!match) return;
    const book = directory.find(item => normalize(item.label) === match[1]);
    const chapter = Number(match[2]), verse = Number(match[3]) || 1;
    if (!book || chapter < 1 || chapter > book.chapters) return;
    const payload = await fetchBible();
    if (!payload[book.key][chapter-1].some(([n]) => n === verse)) return;
    return {title: book.label + ' ' + chapter + (match[3] ? ':' + verse : ''), href:bibleLink(book.key,chapter,verse)};
}
async function findBibleText(query, directory) {
    const payload = await fetchBible();
    const words = query.split(/\s+/);
    const found = [];
    for (const book of directory) {
        for (const [index, chapter] of payload[book.key].entries()) {
            for (const [verse,text] of chapter) {
                const normalized = normalize(text);
                if (!words.every(term => normalized.includes(term))) continue;
                found.push({title:book.label + ' ' + (index+1) + ':' + verse + ' · Bíblia',text,href:bibleLink(book.key,index+1,verse)});
                if (found.length >= 20) return found;
            }
        }
    }
    return found;
}
let playbackTimer;
function clearPlaybackTimer() { clearTimeout(playbackTimer); playbackTimer = undefined; }
j('audio-timer').addEventListener('change', event => {
    clearPlaybackTimer();
    const minutes = Number(event.target.value);
    if (minutes) playbackTimer = setTimeout(() => {
        stopAudio(false);
        event.target.value = '';
        audioStatus.textContent = 'Narração encerrada pelo temporizador.';
    }, minutes * 60000);
});

const cardDialog = j('share-card');
const cardCanvas = j('card-canvas');
let cardContent, cardPages = [], cardIndex = 0, cardRevision = 0;
let voiceWorker, voiceJob, narrationPreview;
const cardBackgrounds = {
    ilustracao: ['#153729','#fff9ed'],
    biblia: ['#153729','#fff9ed','./assets/hero.webp'],
    luz: ['#291b10','#fff4d8','./assets/prayer.webp'],
    verde: ['#173a30','#fff8e8','./assets/cartao-floresta.webp'],
    marfim: ['#f6eee0','#24372e','./assets/cartao-marfim.webp']
};
async function copyPlain(value, status) {
    try {
        await navigator.clipboard.writeText(value);
        status.textContent = 'Texto copiado.';
    } catch {
        const field = document.createElement('textarea');
        field.value = value; field.readOnly = true;
        status.replaceChildren('Selecione ou copie o texto abaixo.',field);
        field.select();
    }
}
function openShare(title, content, illustration) {
    if (!content.trim()) return;
    cardContent = {title, content, illustration};
    const selection = j('card-theme');
    const artOption = selection.querySelector('[value=ilustracao]');
    artOption.hidden = artOption.disabled = !illustration;
    const artSwatch = j('card-swatches').querySelector('[data-theme=ilustracao]');
    artSwatch.hidden = !illustration;
    artSwatch.replaceChildren('Ilustração da oração');
    if (illustration) {
        artSwatch.prepend(biblicalArt.frame(illustration, true));
        selection.value = 'ilustracao';
        j('card-format').value = 'story';
    } else if (selection.value === 'ilustracao') selection.value = 'biblia';
    cardIndex = 0;
    j('card-status').textContent = '';
    resetGeneratedAudio();
    if (!cardDialog.open) cardDialog.showModal();
    restoreNavigation();
    j('share-reference').textContent = title;
    j('share-text-preview').value = content + '\n\n— ' + title;
    setShareTab('card');
    prepareCard();
}
function wrapCardText(text, maxWidth, measure) {
    const lines = [];
    for (const paragraph of text.trim().split(/\n+/)) {
        let line = '';
        for (const word of paragraph.trim().split(/\s+/).filter(Boolean)) {
            if (measure(word) > maxWidth) {
                if (line) lines.push(line);
                line = '';
                for (const char of Array.from(word)) {
                    if (line && measure(line + char) > maxWidth) { lines.push(line); line = ''; }
                    line += char;
                }
                continue;
            }
            const next = line ? line + ' ' + word : word;
            if (line && measure(next) > maxWidth) { lines.push(line); line = word; }
            else line = next;
        }
        if (line) lines.push(line);
        lines.push('');
    }
    lines.pop();
    return lines;
}
let cardPaint;
async function prepareCard() {
    if (!cardContent) return;
    const version = ++cardRevision;
    cardFile = undefined;
    const W = 1080;
    const H = j('card-format').value === 'story' ? 1920 : 1080;
    const theme = j('card-theme').value;
    const [background,ink,regularUrl] = cardBackgrounds[theme];
    const illustration = theme === 'ilustracao' ? cardContent.illustration : null;
    const url = illustration?.url || regularUrl;
    for (const swatch of j('card-swatches').children) swatch.setAttribute('aria-pressed',String(swatch.dataset.theme === theme));
    let image;
    if (url) {
        const candidate = new Image();
        candidate.src = url;
        try { await candidate.decode(); image = candidate; } catch {}
    }
    if (version !== cardRevision || !cardDialog.open) return;
    j('card-background-status').textContent = url && !image ? 'A imagem deste fundo não carregou. O cartão está usando a cor de reserva.' : '';
    cardCanvas.width = W; cardCanvas.height = H;
    const ctx = cardCanvas.getContext('2d');
    if (!ctx) { j('card-status').textContent = 'A prévia de imagem não está disponível neste navegador.'; return; }
    const measure = value => ctx.measureText(value).width;
    const titleSize = 37;
    ctx.font = '700 ' + titleSize + 'px Georgia';
    const titles = wrapCardText(cardContent.title, W-192, measure);
    const headingHeight = 210 + titles.length * 48;
    let size;
    let lines;
    let capacity;
    const fonts = {normal:[58,52,46,40,35],grande:[68,62,56],compacta:[46,40,35]};
    for (size of fonts[j('card-font').value]) {
        ctx.font = size + 'px Georgia';
        lines = wrapCardText(cardContent.content,W-192,measure);
        capacity = Math.max(1, Math.floor((H-headingHeight-120)/(size*1.38)));
        if (lines.length <= capacity) break;
    }
    cardPages = [];
    for (let i=0;i<lines.length;i+=capacity) cardPages.push(lines.slice(i,i+capacity));
    cardIndex = Math.min(cardIndex,cardPages.length-1);
    cardPaint = () => {
        ctx.fillStyle = background;
        ctx.fillRect(0,0,W,H);
        if (image) {
            const sourceWidth = illustration ? image.width / 4 : image.width;
            const sourceHeight = image.height;
            const scale = Math.max(W/sourceWidth,H/sourceHeight);
            const scaledWidth = sourceWidth * scale, scaledHeight = sourceHeight * scale;
            ctx.drawImage(image, illustration ? illustration.index * sourceWidth : 0, 0, sourceWidth, sourceHeight,
                (W-scaledWidth)/2,(H-scaledHeight)/2,scaledWidth,scaledHeight);
            const wash = ctx.createLinearGradient(0,0,0,H);
            const ivory = j('card-theme').value === 'marfim';
            wash.addColorStop(0,ivory ? 'rgba(250,241,223,.18)' : 'rgba(7,20,13,.39)');
            wash.addColorStop(.45,ivory ? 'rgba(252,243,226,.45)' : 'rgba(7,20,13,.58)');
            wash.addColorStop(1,ivory ? 'rgba(249,239,216,.10)' : 'rgba(7,20,13,.23)');
            ctx.fillStyle = wash; ctx.fillRect(0,0,W,H);
        }
        ctx.strokeStyle = '#a78a50';ctx.lineWidth = 3;ctx.strokeRect(40,40,W-80,H-80);
        ctx.textAlign = 'center';ctx.fillStyle = ink;
        ctx.font = '700 30px system-ui';ctx.fillText('BIBLIOTECA BÍBLICA',W/2,128);
        ctx.font = '700 37px Georgia';titles.forEach((title,i) => ctx.fillText(title,W/2,192+i*48));
        ctx.font = size + 'px Georgia';
        const linesOnPage = cardPages[cardIndex];
        const spare = Math.max(0,H-120-headingHeight-(linesOnPage.length-1)*size*1.38);
        const ratio = {top:0,middle:.45,bottom:.82}[j('card-position').value];
        linesOnPage.forEach((line,i) => ctx.fillText(line,W/2,headingHeight+spare*ratio+i*size*1.38));
        if (cardPages.length>1) {
            ctx.font = '26px system-ui';ctx.fillText((cardIndex+1)+' / '+cardPages.length,W/2,H-76);
        }
        j('card-page').textContent = (cardIndex+1)+' / '+cardPages.length;
        j('card-prev').disabled = cardIndex === 0;
        j('card-next').disabled = cardIndex + 1 === cardPages.length;
    };
    cardPaint();
}
for (const option of j('card-theme').options) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.textContent = option.textContent;
    swatch.addEventListener('click', () => {
        j('card-theme').value = option.value; cardIndex = 0; prepareCard();
    });
    const [color,,url] = cardBackgrounds[option.value];
    const thumbnail = document.createElement('span');
    thumbnail.style.backgroundColor = color;
    if (url) thumbnail.style.backgroundImage = 'url("' + url + '")';
    thumbnail.setAttribute('aria-hidden','true');
    if (option.value !== 'ilustracao') swatch.prepend(thumbnail);
    swatch.hidden = option.hidden;
    swatch.dataset.theme = option.value;
    j('card-swatches').append(swatch);
}
for (const id of ['card-theme','card-format','card-font','card-position']) j(id).addEventListener('change',() => {cardIndex=0;prepareCard();});
j('card-prev').addEventListener('click',() => {if (cardIndex>0){cardIndex--;cardPaint?.();}});
j('card-next').addEventListener('click',() => {if (cardIndex+1<cardPages.length){cardIndex++;cardPaint?.();}});
function downloadFile(file) {
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url; link.download = file.name; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
}
let cardFile;
// Warm the PNG before the share click so mobile browsers retain the user's activation.
function makeCardFile() {
    cardFile = undefined;
    if (!cardPages.length || !cardPaint) return;
    const version = cardRevision, page = cardIndex;
    cardCanvas.toBlob(blob => {
        if (blob && version === cardRevision && page === cardIndex) cardFile = new File([blob],'biblioteca-biblica-'+(page+1)+'.png',{type:'image/png'});
    },'image/png');
}
const cardObserver = new MutationObserver(makeCardFile);
cardObserver.observe(j('card-page'),{childList:true});
async function shareFile(file) {
    if (navigator.canShare?.({files:[file]})) {
        try { await navigator.share({files:[file]}); return; }
        catch (error) { if (error.name === 'AbortError') return; }
    }
    downloadFile(file);
    j('card-status').textContent = 'Arquivo baixado. Você pode anexá-lo onde quiser.';
}
j('card-download').addEventListener('click',() => {
    if (cardFile) downloadFile(cardFile);
    else j('card-status').textContent = 'Aguarde a prévia do cartão.';
});
j('card-share').addEventListener('click',() => {
    if (cardFile) return shareFile(cardFile);
    j('card-status').textContent = 'Aguarde a prévia do cartão.';
});
j('card-text').addEventListener('click',async () => {
    const value = cardContent.content + '\n\n— ' + cardContent.title;
    if (navigator.share) {
        try { await navigator.share({text:value}); return; }
        catch (error) { if (error.name === 'AbortError') return; }
    }
    await copyPlain(value,j('card-status'));
});
function resetGeneratedAudio() {
    if (voiceJob) {
        clearTimeout(voiceJob.timeout);
        voiceJob = undefined;
        voiceWorker?.terminate();
        voiceWorker = undefined;
    }
    if (narrationPreview) URL.revokeObjectURL(narrationPreview);
    narrationPreview = undefined;
    j('studio-output').replaceChildren();
    j('card-audio').textContent = 'Gerar áudio completo';
    j('audio-preview').disabled = false;
    j('card-audio').disabled = false;
}
function generateAudio(preview = false) {
    if (!cardContent || voiceJob) return;
    const status = j('card-status');
    if (!('Worker' in window) || !isSecureContext) {
        status.textContent = 'Abra a Biblioteca pelo endereço publicado para gerar o áudio.';
        return;
    }
    if (cardContent.content.length > 24000) {
        status.textContent = 'O texto é longo demais para um único áudio. Escolha uma oração, um capítulo ou um resumo.';
        return;
    }
    resetGeneratedAudio();
    stopAudio(false);
    j('card-audio').disabled = true;
    j('audio-preview').disabled = true;
    status.textContent = 'Preparando a narração brasileira. O primeiro download pode levar alguns minutos.';
    const request = {text:preview ? audioExcerpt(cardContent.content) : cardContent.content, rate:j('studio-rate').value, pause:j('studio-pause').value};
    try { voiceWorker ??= new Worker('./assets/voz-worker.js'); }
    catch { resetGeneratedAudio(); status.textContent = 'Não foi possível iniciar a narração.'; return; }
    const job = {};
    voiceJob = job;
    function finish(error, bytes, voice) {
        if (job !== voiceJob) return;
        clearTimeout(job.timeout);
        voiceJob = undefined;
        j('card-audio').disabled = false;
        j('audio-preview').disabled = false;
        if (error) {
            if (voiceWorker) { voiceWorker.terminate(); voiceWorker = undefined; }
            status.textContent = error;
            return;
        }
        const file = new File([bytes],'biblioteca-biblica.wav',{type:'audio/wav'});
        narrationPreview = URL.createObjectURL(file);
        const player = document.createElement('audio');
        player.controls = false;
        player.preload = 'metadata';
        player.src = narrationPreview;
        status.textContent = preview ? 'Prévia pronta.' : 'Áudio pronto · ' + voice + '.';
        renderStudioAudio(player, bytes, preview ? undefined : file);
        player.play().catch(() => {});
    }
    function watch() {
        clearTimeout(job.timeout);
        job.timeout = setTimeout(() => finish('O preparo demorou demais. Confira a conexão e tente novamente.'),120000);
    }
    watch();
    voiceWorker.onmessage = ({data}) => {
        if (data.progress) { if (voiceJob === job) {status.textContent = data.progress; watch();} }
        else finish(data.error,data.bytes,data.voice);
    };
    voiceWorker.onerror = () => finish('Não foi possível carregar a voz exportável. Confira a conexão.');
    voiceWorker.postMessage(request);
}
j('card-audio').addEventListener('click',() => generateAudio());
j('audio-preview').addEventListener('click',() => generateAudio(true));
j('audio-export').disabled = true;
j('audio-export').addEventListener('click',() => {
    const selection = reader.open && displayedBook && currentVerse ? {
        title: displayedBook.label + ' ' + displayedChapter,
        text: displayedVerses.filter(([number])=>number>=currentVerse).map(([,text])=>text).join('\n')
    } : exportableNarration;
    if (!selection?.text.trim()) return;
    openShare(selection.title,selection.text);
    setShareTab('audio');
    generateAudio();
});
cardDialog.addEventListener('close',() => {
    resetGeneratedAudio();
    cardRevision++; cardFile = undefined;
    restoreNavigation();
});

for (const shortcuts of document.querySelectorAll('.study-quick')) shortcuts.addEventListener('click', event => {
    const target = event.target.closest('[data-study-destination]')?.dataset.studyDestination;
    if (target === 'books') {
        if (getComputedStyle(j('library-button')).display !== 'none') {
            if (!j('library').classList.contains('open')) j('library-button').click();
        } else j('book-search').focus();
    }
    if (target === 'trails') renderJourney();
    if (target === 'prayers' && activeBook()) selectStudySection('oracoes');
    if (target === 'summary' && activeBook()) {
        const section = activeBook().sections.find(item => item.searchable);
        if (section) selectStudySection(section.id);
    }
});
document.querySelector('.study-topics').addEventListener('click', event => {
    const button = event.target.closest('[data-study-query]');
    if (!button) return;
    j('global-query').value = button.dataset.studyQuery;
    j('search-domain').value = button.dataset.topic === 'prayer' ? 'prayer' : 'all';
    j('search-form').requestSubmit();
});

function selectStudySection(section) {
    const anchor = '#' + activeBook().key + '/' + section;
    if (location.hash === anchor) openRoute({focus:true}); else location.hash = anchor;
}

