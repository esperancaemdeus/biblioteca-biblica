const root = document.getElementById('game');
const reading = document.getElementById('reading');
const saveKey = 'caminhos-biblia-jornada-v1';
let progress = {completed:[],drafts:{}};
try {
    const saved = JSON.parse(localStorage.getItem(saveKey));
    if (Array.isArray(saved?.completed)) {
        progress.completed = missions.filter(m => saved.completed.includes(m.key)).map(m => m.key);
    }
    if (saved?.drafts && typeof saved.drafts === 'object') progress.drafts = saved.drafts;
} catch {}

function persist() {
    try { localStorage.setItem(saveKey, JSON.stringify(progress)); } catch {}
}
function node(tag, text, css) {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.className = css;
    return el;
}
function button(label, callback, css = 'btn') {
    const control = node('button',label,css);
    control.type = 'button';
    control.addEventListener('click',callback);
    return control;
}
function art(key) {
    const image = node('img');
    image.src = './assets/' + key + '.webp';
    image.alt = '';
    return image;
}
function showImage(key) {
    const frame = node('div','', 'hero');
    frame.append(art(key));
    return frame;
}
function panel(title) {
    const section = node('section','', 'panel');
    section.append(node('h1',title));
    root.append(section);
    return section;
}
function refLabel(ref, withVerse = true) {
    return ref[1] + ' ' + ref[2] + (withVerse ? ':' + ref[3] : '');
}
function showReading(mission) {
    const content = document.getElementById('reading-content');
    content.replaceChildren(node('h2','Leitura bíblica'));
    for (const ref of [mission.ref, ...(mission.extra || [])]) {
        content.append(node('strong',refLabel(ref)),node('blockquote',scripture[[ref[0],ref[2],ref[3]].join('/')]));
    }
    content.append(node('p','Bíblia Livre (BLIVRE), Textus Receptus 2018.2.0.'));
    const credit = node('a','Créditos e licença');
    credit.href = './LICENCA-BIBLIA-LIVRE.md';
    credit.target = '_blank';credit.rel = 'noopener';
    content.append(credit);
    if (!reading.open) reading.showModal();
}
function unlocked(index) {
    return index === 0 || progress.completed.includes(missions[index - 1].key);
}
function nextMission() {
    return missions.find((mission,index) => unlocked(index) && !progress.completed.includes(mission.key));
}
function mapView() {
    const section = panel('Mapa da jornada');
    section.firstChild.classList.add('bar-title','parchment');
    const map = node('div','', 'map');
    const ns = 'http://www.w3.org/2000/svg';
    const trail = document.createElementNS(ns,'svg');
    trail.classList.add('track');trail.setAttribute('viewBox','0 0 100 100');trail.setAttribute('preserveAspectRatio','none');
    trail.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d','M30 19 C40 27 58 24 65 34 S45 47 35 52 S58 63 68 70 S47 81 36 87');
    trail.append(path);map.append(trail);
    const positions = [[30,19],[65,34],[35,52],[68,70],[36,87]];
    const next = nextMission();
    missions.forEach((mission,index) => {
        const complete = progress.completed.includes(mission.key);
        const control = button('',()=>{location.hash = 'missao/' + mission.key;},'node');
        control.style.left = positions[index][0]+'%';control.style.top = positions[index][1]+'%';
        control.disabled = !unlocked(index);
        control.setAttribute('aria-label',mission.region + ' · ' + mission.name + (complete ? ' · concluída' : control.disabled ? ' · bloqueada' : ''));
        if (mission === next) control.setAttribute('aria-current','step');
        const glyph = node('span',complete ? '✓' : control.disabled ? '🔒' : '▶','node-dot');
        glyph.setAttribute('aria-hidden','true');
        control.append(node('span',mission.region,'parchment'),glyph);
        map.append(control);
    });
    section.append(map);
}
function launch(mission) {
    const section = panel(mission.name);
    section.prepend(node('p',mission.region + ' · ' + mission.mode,'mode'));
    section.append(showImage(mission.art),node('p',mission.intro,'parchment'));
    const controls = node('div','', 'controls');
    controls.append(button(progress.drafts[mission.key] ? 'Continuar missão' : 'Começar missão',()=>{location.hash = 'jogar/' + mission.key;}),
        button('Ler ' + refLabel(mission.ref,false),()=>showReading(mission),'btn secondary'));
    if ('speechSynthesis' in window && 'SpeechSynthesisUtterance' in window) {
        controls.append(button('Ouvir introdução',()=>{
            const utterance = new SpeechSynthesisUtterance(mission.intro);
            utterance.lang = 'pt-BR';
            speechSynthesis.cancel();speechSynthesis.speak(utterance);
        },'btn secondary'));
    }
    section.append(controls);
}
function victory(mission, section) {
    if (!progress.completed.includes(mission.key)) progress.completed.push(mission.key);
    delete progress.drafts[mission.key];persist();
    updateHud();
    section.replaceChildren(node('h1','Missão concluída'),showImage(mission.art),node('p',mission.explanation,'parchment'));
    const controls = node('div','', 'controls');
    const next = nextMission();
    if (next) controls.append(button('Próxima missão',()=>{location.hash = 'missao/' + next.key;}));
    controls.append(button('Ler a passagem',()=>showReading(mission),'btn secondary'),
        button('Abrir Álbum da Jornada',()=>{location.hash = 'conquistas';},'btn secondary'));
    section.append(controls);
    section.querySelector('h1').tabIndex = -1;
    section.querySelector('h1').focus();
}
function note(section, mission) {
    const text = node('p','', 'feedback');
    text.setAttribute('role','status');
    const help = node('div','', 'controls inline');
    help.append(button('Mostrar pista',()=>{text.textContent = mission.hint;},'btn secondary'),
        button('Consultar ' + refLabel(mission.ref,false),()=>showReading(mission),'btn secondary'));
    section.append(text,help);
    return text;
}
function placement(section, mission) {
    const board = node('div','', 'gameboard');
    const choices = node('div','', 'cards');
    const slots = node('div','', 'slots');
    const ids = new Map(mission.options);
    const placeNames = mission.spots?.map(([,name])=>name) || mission.solution.map((_,i)=>'Posição ' + (i+1));
    const saved = Array.isArray(progress.drafts[mission.key]) ? progress.drafts[mission.key] : [];
    const values = mission.solution.map((_,i)=>ids.has(saved[i]) && saved.indexOf(saved[i])===i ? saved[i] : null);
    let selected;
    for (const list of [choices,slots]) list.style.setProperty('--columns',String(placeNames.length));
    board.append(choices);
    if (mission.key === 'travessia') {
        const scene = node('div','', 'scene-board');
        scene.append(art(mission.art),slots);
        board.append(scene);
    } else board.append(slots);
    section.append(board);
    const confirm = button('Confirmar ' + (mission.spots ? 'escolhas' : 'ordem'),()=>{
        if (values.every((value,i)=>value===mission.solution[i])) victory(mission,section);
        else feedback.textContent = 'Ainda há elementos fora do lugar. Você pode mudar a ordem ou pedir uma pista.';
    });
    const reset = button('Limpar posições',()=>{
        values.fill(null);selected=undefined;save();
        feedback.textContent = 'Posições limpas.';
    },'btn secondary');
    const actions = node('div','', 'controls inline');
    actions.append(confirm,reset);section.append(actions);
    const feedback = note(section,mission);
    function save() {
        if (values.some(Boolean)) progress.drafts[mission.key] = [...values];
        else delete progress.drafts[mission.key];
        persist();render();
    }
    function assign(id,index) {
        if (!ids.has(id)) return;
        const former = values.indexOf(id);
        if (former >= 0 && former !== index) values[former] = values[index];
        values[index] = id;selected=undefined;
        save();slots.children[index].focus({preventScroll:true});
    }
    function choose(id) {
        if (!mission.spots && !values.includes(id) && values.includes(null)) {
            assign(id,values.indexOf(null));return;
        }
        selected = selected === id ? undefined : id;
        render();
        choices.querySelector('[data-id="' + id + '"]').focus({preventScroll:true});
    }
    function render() {
        choices.replaceChildren();slots.replaceChildren();
        for (const [id,label] of mission.options) {
            const card = button('',()=>choose(id),'card');
            card.draggable = true;card.dataset.id = id;
            card.dataset.selected = String(selected===id);
            card.setAttribute('aria-pressed',String(selected===id));
            if (!mission.spots) card.append(art(id));
            card.append(node('span',label));
            card.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',id);});
            choices.append(card);
        }
        placeNames.forEach((name,index)=>{
            const slot = button(name,()=>{
                if (selected) assign(selected,index);
                else if (values[index]) {values[index]=null;save();slots.children[index].focus({preventScroll:true});}
            },'slot');
            if (values[index]) slot.append(node('strong',ids.get(values[index])));
            slot.addEventListener('dragover',e=>e.preventDefault());
            slot.addEventListener('drop',e=>{e.preventDefault();assign(e.dataTransfer.getData('text/plain'),index);});
            slots.append(slot);
        });
        confirm.disabled = values.some(value=>!value);
    }
    render();
}
function quiz(section, mission) {
    if (mission.key === 'paulo') {
        const route = node('div','', 'route-map');
        for (const stop of ['Trôade','Samotrácia','Neápolis','?']) route.append(node('span',stop));
        section.append(route);
    }
    const answers = node('div','', 'controls');
    for (const [id,label] of mission.options) {
        answers.append(button(label,()=>{
            if (id===mission.solution) victory(mission,section);
            else feedback.textContent = 'Essa opção não corresponde à passagem. Tente novamente ou consulte o texto.';
        }));
    }
    section.append(answers);
    const feedback = note(section,mission);
}
function play(mission) {
    const section = panel(mission.mode);
    section.prepend(node('p',mission.name,'mode'));
    if (!['arca','travessia','paulo'].includes(mission.key)) section.append(showImage(mission.art));
    section.append(node('p',mission.prompt,'parchment'));
    if (Array.isArray(mission.solution)) placement(section,mission);
    else quiz(section,mission);
}
function home() {
    const section = panel('Caminhos da Bíblia');
    section.append(showImage('mapa'),node('p','Percorra histórias bíblicas, descubra personagens e abra novas regiões.','parchment'));
    const controls = node('div','', 'controls');
    controls.append(button(progress.completed.length || Object.keys(progress.drafts).length ? 'Continuar jornada' : 'Começar jornada',()=>{location.hash = 'jornada';}));
    section.append(controls);
}
function album() {
    const section = panel('Álbum da Jornada');
    const gallery = node('div','', 'album');
    for (const mission of missions) {
        if (!progress.completed.includes(mission.key)) continue;
        const card = node('article');card.append(art(mission.art),node('h2',mission.name));
        gallery.append(card);
    }
    section.append(gallery.childElementCount ? gallery : node('p','Conclua sua primeira missão para guardar a ilustração no álbum.','parchment'));
}
function library() {
    const section = panel('Bíblia da Jornada');
    const list = node('div','', 'controls reading-list');
    for (const mission of missions) list.append(button(refLabel(mission.ref) + ' · ' + mission.name,()=>showReading(mission)));
    section.append(list);
}
function updateHud() {
    document.getElementById('progress').textContent = '✦ ' + progress.completed.length + '/' + missions.length + ' missões';
}
function render() {
    if ('speechSynthesis' in window) speechSynthesis.cancel();
    if (reading.open) reading.close();
    root.replaceChildren();
    const [view,key] = location.hash.slice(1).split('/');
    const i = missions.findIndex(mission=>mission.key===key);
    const navTarget = ['missao','jogar'].includes(view) ? 'jornada' : view || 'inicio';
    for (const link of document.querySelectorAll('nav a')) {
        if (link.hash === '#'+navTarget) link.setAttribute('aria-current','page');
        else link.removeAttribute('aria-current');
    }
    updateHud();
    if (view==='jornada') mapView();
    else if (view==='biblia') library();
    else if (view==='conquistas') album();
    else if (i>=0 && unlocked(i) && view==='missao') launch(missions[i]);
    else if (i>=0 && unlocked(i) && view==='jogar') play(missions[i]);
    else home();
    window.scrollTo(0,0);
    root.focus({preventScroll:true});
}
window.addEventListener('hashchange',render);
render();
if (location.protocol !== 'file:' && 'serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(()=>{});
}
