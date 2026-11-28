function studioEl(id) { return document.getElementById(id); }
function cleanTags(value) {
    const tags = (Array.isArray(value) ? value : typeof value === 'string' ? value.split(',') : [])
        .filter(tag => typeof tag === 'string').map(tag => tag.trim().slice(0,32)).filter(Boolean);
    return [...new Map(tags.map(tag => [tag.toLocaleLowerCase('pt-BR'),tag])).values()].slice(0,8);
}
function mergeComparisons(items) {
    if (!Array.isArray(items)) return;
    for (const item of items.slice(0,60)) {
        if (!item || typeof item !== 'object' || !validPassageShape(item.left) || !validPassageShape(item.right)) continue;
        if (journey.comparisons.some(saved => comparisonKey(saved) === comparisonKey(item))) continue;
        if (journey.comparisons.length >= 60) break;
        journey.comparisons.push({left:item.left,right:item.right,note:typeof item.note === 'string' ? item.note.slice(0,2000) : ''});
    }
}
function validPassageShape(ref) {
    return ref && /^[a-z0-9]{1,30}$/.test(ref.key) && [ref.chapter,ref.start,ref.end].every(n => Number.isInteger(n) && n > 0 && n <= 200) && ref.start <= ref.end;
}
function comparisonKey(item) {
    return [item.left,item.right].map(r => [r.key,r.chapter,r.start,r.end].join('/')).join('|');
}
function referenceText(ref) {
    return (bookByKey.get(ref.key)?.label || ref.key) + ' ' + ref.chapter + ':' + ref.start + (ref.end === ref.start ? '' : '–' + ref.end);
}
function openVerseNote(book, chapter, verse, record, returnTo) {
    openArea('Minha anotação');
    area.dataset.view = 'verse-note';
    appendTitle(areaBody,book.label + ' ' + chapter + ':' + verse);
    const field = document.createElement('textarea');
    field.setAttribute('aria-label','Sua anotação');
    field.maxLength = 12000; field.rows = 5; field.value = record.note;
    const tags = document.createElement('input');
    tags.type = 'text'; tags.maxLength = 300; tags.value = cleanTags(record.tags).join(', ');
    tags.placeholder = 'Oração, Família, Esperança';
    const label = document.createElement('label');
    label.className = 'studio-field'; label.append('Etiquetas separadas por vírgula',tags);
    areaBody.append(field,label,action('Salvar anotação', () => {
        record.note = field.value.trim();
        record.tags = cleanTags(tags.value);
        journey.marks[markKey(book,chapter,verse)] = record; persistJourney();
        if (returnTo) returnTo();
        else area.close();
    }));
    field.focus();
}
function renderNotebook(notebook) {
    const input = document.createElement('input');
    input.type = 'search'; input.placeholder = 'Buscar por nota ou referência';
    input.setAttribute('aria-label','Buscar anotações');
    input.className = 'notebook-search';
    const topics = group(notebook); topics.className = 'notebook-tabs topic-tabs';
    const tags = cleanTags(Object.values(journey.marks).flatMap(record => cleanTags(record.tags)));
    const entries = document.createElement('div');
    notebook.append(input,entries);
    let topic = '';
    function display() {
        entries.replaceChildren();
        const query = normalize(input.value);
        for (const [key,record] of Object.entries(journey.marks)) {
            if (!record.note && !record.highlight) continue;
            const [code,chapter,verse] = key.split('/');
            const book = bookByKey.get(code);
            if (!book) continue;
            const ref = book.label + ' ' + chapter + ':' + verse;
            const entryTags = cleanTags(record.tags);
            if (topic && !entryTags.some(tag => normalize(tag) === normalize(topic))) continue;
            if (query && !normalize([ref,record.note,...entryTags].join(' ')).includes(query)) continue;
            const card = document.createElement('article'); card.className = 'v4-note notebook-entry';
            card.append(action((record.highlight ? '★ ' : '') + ref, () => goToBible(code,+chapter,+verse)),
                action('Editar nota', () => openVerseNote(book,+chapter,+verse,record,renderJourney)));
            if (record.note) {
                const p = document.createElement('p'); p.textContent = record.note; card.append(p);
            }
            if (entryTags.length) {
                const chips = document.createElement('small'); chips.textContent = entryTags.join(' · '); card.append(chips);
            }
            entries.append(card);
        }
        if (!entries.children.length) {
            const empty = document.createElement('p');
            empty.textContent = query || topic ? 'Nenhuma anotação para esta busca.' : 'Toque em um versículo para destacar ou anotar.';
            entries.append(empty);
        }
    }
    for (const tag of ['',...tags]) {
        const button = action(tag || 'Todos', () => {
            topic = tag;
            for (const chip of topics.children) chip.setAttribute('aria-pressed',String(chip === button));
            display();
        });
        button.setAttribute('aria-pressed',String(!tag));
        topics.append(button);
    }
    input.addEventListener('input',display);
    display();
}
const questionsByPassage = {
    'mateus/6':['O que Jesus ensina sobre orar sem buscar aprovação?','Como a confiança em Deus muda a forma de lidar com as preocupações?'],
    'salmos/23':['Quais imagens descrevem o cuidado do Senhor?','Em que situação você precisa lembrar da presença de Deus?'],
    'joao/10':['O que distingue o bom pastor dos outros personagens?','Como ouvir e conhecer o pastor aparecem no texto?']
};
function studyContextActions(parent, book, chapter) {
    const controls = group(parent);
    function jumpChapter(n) {
        area.close();
        openBible(book,n,1);
    }
    if (chapter > 1) controls.append(action('← Capítulo anterior',() => jumpChapter(chapter-1)));
    if (chapter < book.chapters) controls.append(action('Próximo capítulo →',() => jumpChapter(chapter+1)));
}
function editorialCollapsible(section,description) {
    const heading = section.querySelector('h3');
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const title = document.createElement('strong'); title.textContent = heading.textContent;
    const caption = document.createElement('span'); caption.textContent = description;
    summary.append(title,caption);
    heading.remove();
    const body = document.createElement('div'); body.className='editorial-detail';
    while (section.firstChild) body.append(section.firstChild);
    details.append(summary,body);
    section.append(details);
}
function enrichChapterStudy(book,chapter,verse) {
    const reflection = areaCard('Perguntas para refletir');
    reflection.dataset.editorialIcon = 'reflexao';
    const readings = questionsByPassage[book.key+'/'+chapter] || [
        'Que ideia, acontecimento ou imagem organiza este capítulo?',
        'Que versículo ajuda você a sustentar sua interpretação?',
        'Que aplicação concreta você levaria para hoje?'
    ];
    const list = document.createElement('ol');
    for (const prompt of readings) {const li=document.createElement('li');li.textContent=prompt;list.append(li);}
    reflection.append(list);
    editorialCollapsible(reflection,'Observe o texto e pense em uma aplicação.');
    const notes = areaCard('Minha anotação');
    notes.dataset.editorialIcon = 'nota';
    const number = verse || displayedVerses[0]?.[0] || 1;
    const record = journey.marks[markKey(book,chapter,number)] || {note:'',highlight:false,tags:[]};
    if (record.note) {const p=document.createElement('p');p.textContent=record.note;notes.append(p);}
    notes.append(action('Anotar sobre o versículo ' + number, () => openVerseNote(book,chapter,number,record,linkedStudy)),
        action('Comparar com outra passagem',() => openReadingTable({key:book.key,chapter,start:number,end:number})));
    editorialCollapsible(notes,'Registre suas reflexões e aplicações.');
}
function addWeeklyCard(parent, plan) {
    const box = document.createElement('section');
    box.className = 'week-overview';
    appendTitle(box,'Minha semana','h4');
    const marker = plan + '-';
    const days = plans[plan][1];
    const done = days.filter((_,index) => journey.days[marker+(index+1)]).length;
    const bar = document.createElement('progress'); bar.max=7;bar.value=done;
    bar.setAttribute('aria-label','Dias concluídos no plano');
    const completed = document.createElement('p'); completed.textContent=done+' de 7 dias';
    box.append(completed,bar);
    const next = days.findIndex((_,index) => !journey.days[marker+(index+1)]);
    const controls = group(box);
    if (next >= 0) {
        const [book,chapter] = days[next];
        controls.append(action('Ler o dia '+(next+1),() => goToBible(book,chapter)));
    }
    const favorite = saved.favorites.at(-1);
    if (favorite) controls.append(action('Revisitar favorito',() => {
        goStudy(); if (location.hash===favorite) openRoute({focus:true}); else location.hash=favorite;
    }));
    controls.append(action('Ouvir uma oração', async () => {
        const book = activeBook();
        if (!book) return;
        try {
            await loadBook(book);
            if (!box.isConnected || !area.open) return;
            const doc = document.createElement('div'); doc.innerHTML=book.content;
            const prayer = doc.querySelector('.prayer-card');
            const paragraphs = [...(prayer?.querySelectorAll('p:not(.inspiration)') || [])].map(p=>p.textContent.trim()).filter(Boolean);
            if (!paragraphs.length) throw Error('Sem texto');
            area.close();
            openShare(prayer.querySelector('h3')?.textContent || 'Oração',paragraphs.join('\n\n'));
            setShareTab('audio');
        } catch { if (box.isConnected) completed.textContent='Não foi possível abrir a oração.'; }
    }));
    parent.append(box);
}
async function resolveComparison(text) {
    const match = normalize(text).match(/^(.+?)\s+(\d+)(?:\s*[:.]\s*(\d+)(?:\s*[-–—]\s*(\d+))?)?$/);
    const book=match && books.find(b=>normalize(b.label)===match[1]);
    const chapter=match && Number(match[2]);
    if (!book || chapter<1 || chapter>book.chapters) throw Error('Use uma referência como Salmos 23:1–4.');
    const verses=(await fetchBible())[book.key][chapter-1];
    const start=match[3]?Number(match[3]):verses[0][0];
    const end=match[4]?Number(match[4]):match[3]?start:verses.at(-1)[0];
    if (start>end || !verses.some(([n])=>n===start) || !verses.some(([n])=>n===end)) throw Error('Confira o intervalo de versículos.');
    return {key:book.key,chapter,start,end};
}
function openReadingTable(leftSeed, rightSeed, savedNote = '') {
    openArea('Estudo lado a lado'); area.dataset.view='reading-table';
    restoreNavigation();
    const first=leftSeed || {key:'salmos',chapter:23,start:1,end:1};
    const second=rightSeed || {key:'joao',chapter:10,start:11,end:11};
    const form=document.createElement('form');form.className='comparison-form';
    const inputs=[['Primeira passagem',referenceText(first)],['Segunda passagem',referenceText(second)]].map(([name,value])=>{
        const label=document.createElement('label');label.className='studio-field';
        const input=document.createElement('input');input.required=true;input.maxLength=80;input.value=value;
        label.append(name,input);form.append(label);return input;
    });
    const submit=document.createElement('button');submit.type='submit';submit.textContent='Comparar passagens';form.append(submit);
    const status=document.createElement('p');status.setAttribute('role','status');
    const cards=document.createElement('div');cards.className='comparison-grid';
    const notes=document.createElement('textarea');notes.rows=3;notes.maxLength=2000;notes.value=savedNote;
    const noteLabel=document.createElement('label');noteLabel.className='studio-field';noteLabel.append('Nota da comparação',notes);
    const passageControls=document.createElement('details'); passageControls.className='comparison-chooser';
    const changeReferences=document.createElement('summary'); changeReferences.textContent='Alterar referências';
    passageControls.append(changeReferences,form);
    const theme = document.createElement('p'); theme.className = 'comparison-theme';
    const suggestions = group(document.createDocumentFragment());
    for (const [label,left,right] of devotionalPairs) {
        suggestions.append(action(label, () => {
            inputs[0].value = referenceText(left);
            inputs[1].value = referenceText(right);
            compare();
        }));
    }
    suggestions.setAttribute('aria-label','Comparações sugeridas');
    let pair, noteKey;
    const savePair=action('Guardar comparação',()=>{
        if (!pair) return;
        const item={left:pair[0],right:pair[1],note:notes.value.trim()};
        const index=journey.comparisons.findIndex(saved=>comparisonKey(saved)===comparisonKey(item));
        if(index<0 && journey.comparisons.length>=60){status.textContent='Remova uma comparação antes de guardar outra.';return;}
        if(index<0)journey.comparisons.unshift(item);else journey.comparisons[index]=item;
        persistJourney();status.textContent='Comparação guardada.';showSaved();
    });
    savePair.disabled=true;savePair.className='studio-primary';
    const stored=document.createElement('details');
    const summary=document.createElement('summary');summary.textContent='Comparações guardadas';
    const list=document.createElement('div'); stored.append(summary,list);
    function showSaved(){
        list.replaceChildren();
        for(const item of journey.comparisons){
            const row=group(list);
            row.append(action(referenceText(item.left)+' + '+referenceText(item.right),()=>openReadingTable(item.left,item.right,item.note)),
                action('Remover',()=>{journey.comparisons=journey.comparisons.filter(saved=>saved!==item);persistJourney();showSaved();}));
        }
        if(!list.children.length)list.textContent='Nenhuma comparação guardada.';
    }
    let request=0;
    async function compare(event){
        event?.preventDefault();
        const ticket=++request;pair=undefined;savePair.disabled=true;cards.replaceChildren();
        status.textContent='Abrindo passagens…';
        try{
            const refs=await Promise.all(inputs.map(input=>resolveComparison(input.value)));
            const bible=await fetchBible();
            if(ticket!==request||!cards.isConnected||!area.open)return;
            for(const ref of refs){
                const card=document.createElement('article');card.className='area-card';
                card.prepend(biblicalArt.frame(biblicalArt.book(ref.key), true));
                appendTitle(card,referenceText(ref));
                const excerpt=document.createElement('div');excerpt.className='comparison-text';
                for(const [n,text] of bible[ref.key][ref.chapter-1]){
                    if(n<ref.start||n>ref.end)continue;
                    const p=document.createElement('p');p.textContent=n+' '+text;excerpt.append(p);
                }
                card.append(excerpt,action('Abrir na Bíblia',()=>goToBible(ref.key,ref.chapter,ref.start)));
                cards.append(card);
            }
            const match = devotionalPairs.find(([,left,right]) =>
                comparisonKey({left,right}) === comparisonKey({left:refs[0],right:refs[1]}) ||
                comparisonKey({left,right}) === comparisonKey({left:refs[1],right:refs[0]}));
            theme.textContent = match?.[3] || '';
            theme.hidden = !theme.textContent;
            const key = comparisonKey({left:refs[0],right:refs[1]});
            if (noteKey !== key) {
                notes.value = journey.comparisons.find(item=>comparisonKey(item)===key)?.note || '';
                noteKey = key;
            }
            pair=refs;savePair.disabled=false;status.textContent='';
        }catch(error){if(ticket===request)status.textContent=error.message||'Não foi possível abrir a passagem.';}
    }
    form.addEventListener('submit',compare);
    theme.hidden = true;
    areaBody.append(suggestions,theme,passageControls,status,cards,noteLabel,savePair,stored);
    showSaved();compare();
}

function setShareTab(active) {
    studioEl('share-title').textContent = active === 'audio' ? 'Estúdio de áudio' : 'Compartilhar leitura';
    for (const button of document.querySelectorAll('[data-share-tab]')) button.setAttribute('aria-pressed',String(button.dataset.shareTab===active));
    for (const panel of document.querySelectorAll('[data-share-panel]')) panel.hidden = panel.dataset.sharePanel!==active;
}
for(const button of document.querySelectorAll('[data-share-tab]')) button.addEventListener('click',()=>setShareTab(button.dataset.shareTab));
studioEl('open-reading-table').addEventListener('click',()=>openReadingTable());
studioEl('card-copy-text').addEventListener('click',()=>copyPlain(studioEl('share-text-preview').value,studioEl('card-status')));
function audioExcerpt(text) {
    const normalized=text.trim().replace(/\s+/g,' ');
    if(normalized.length<=165)return normalized;
    const sentence=normalized.match(/^.{25,150}?[.!?](?:\s|$)/u)?.[0];
    if(sentence)return sentence.trim();
    const boundary=normalized.lastIndexOf(' ',155);
    return normalized.slice(0,boundary>30?boundary:155).trim()+'…';
}
function renderStudioAudio(player,buffer,file) {
    const output=studioEl('studio-output');
    output.replaceChildren();
    const wave=document.createElement('div');wave.className='studio-wave';wave.setAttribute('aria-hidden','true');
    const pcm=new DataView(buffer);
    const samples=Math.max(0,Math.floor((pcm.byteLength-44)/2));
    for(let i=0;i<44;i++){
        const start=Math.floor(i*samples/44), end=Math.floor((i+1)*samples/44);
        let peak=0;
        for(let cursor=start;cursor<end;cursor+=Math.max(1,Math.floor((end-start)/220)))peak=Math.max(peak,Math.abs(pcm.getInt16(44+cursor*2,true))/32768);
        const bar=document.createElement('span');bar.style.setProperty('--amplitude',String(Math.max(.08,peak)));wave.append(bar);
    }
    const transport = document.createElement('div');
    transport.className = 'studio-transport';
    const slider = document.createElement('input');
    slider.type = 'range'; slider.min='0'; slider.max='0'; slider.step='.01'; slider.value='0';
    slider.setAttribute('aria-label','Posição do áudio');
    const times = document.createElement('div');
    times.className = 'studio-times';
    const elapsed = document.createElement('span'), total = document.createElement('span');
    times.append(elapsed,total);
    const buttons = document.createElement('div'); buttons.className = 'studio-playback';
    function timeLabel(value) {
        const seconds=Number.isFinite(value)?Math.floor(value):0;
        return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
    }
    const toggle = action('▶', () => {
        if (player.paused) player.play().catch(()=>{studioEl('card-status').textContent='Toque novamente para reproduzir o áudio.';});
        else player.pause();
    });
    toggle.className = 'studio-play';
    const behind = action('↶ 10 s',()=>jump(-10)), ahead = action('10 s ↷',()=>jump(10));
    behind.setAttribute('aria-label','Voltar 10 segundos');
    ahead.setAttribute('aria-label','Avançar 10 segundos');
    function jump(delta) {
        if (Number.isFinite(player.duration)) player.currentTime=Math.max(0,Math.min(player.duration,player.currentTime+delta));
    }
    slider.addEventListener('input',()=>{if(Number.isFinite(player.duration))player.currentTime=Number(slider.value);});
    buttons.append(behind,toggle,ahead);
    transport.append(slider,times,buttons);
    function update(){
        const available=Number.isFinite(player.duration)&&player.duration>0;
        const fraction=available?player.currentTime/player.duration:0;
        slider.disabled=!available;
        slider.max=available?String(player.duration):'0';
        slider.value=String(player.currentTime);
        slider.style.setProperty('--fill',fraction*100+'%');
        elapsed.textContent=timeLabel(player.currentTime);
        total.textContent=timeLabel(player.duration);
        toggle.textContent=player.paused?'▶':'Ⅱ';
        toggle.setAttribute('aria-label',player.paused?'Reproduzir áudio':'Pausar áudio');
        [...wave.children].forEach((bar,i)=>bar.classList.toggle('heard',i/44<fraction));
    }
    for(const event of ['timeupdate','loadedmetadata','durationchange','pause','play','ended'])player.addEventListener(event,update);
    player.hidden=true;
    output.append(wave,transport,player);
    update();
    if(file) group(output).append(action('Baixar áudio',()=>downloadFile(file)),action('Compartilhar áudio',()=>shareFile(file)));
}
