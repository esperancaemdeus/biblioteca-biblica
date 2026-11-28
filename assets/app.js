let books = [];
const bookByKey = new Map();
const loading = new Map();
let requestNumber = 0;
const byId = id => document.getElementById(id);
const content = byId('book-content');
const links = byId('section-links');
const library = byId('library');
const libraryButton = byId('library-button');
const bookSearch = byId('book-search');
const bookList = byId('book-list');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const mobile = matchMedia('(max-width: 660px)');
const progress = document.querySelector('.progress span');
const normalize = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const route = (key, section, chapter) => '#' + key + (section ? '/' + section + (chapter ? '/' + chapter : '') : '');
let selected;
let filter = 'all';
let activeSection;
let sections = [];
let navLinks = [];
let updatePending = false;
let saved = {book: '', sections: {}, read: [], favorites: [], notes: {}, largeText: false, last: ''};
try {
    const data = JSON.parse(localStorage.getItem('biblioteca-leitura-v1'));
    if (data && data.sections && typeof data.sections === 'object') Object.assign(saved, data);
} catch {}
function save() {
    try { localStorage.setItem('biblioteca-leitura-v1', JSON.stringify(saved)); } catch {}
}
function createLink(label, href, className) {
    const anchor = document.createElement('a');
    anchor.textContent = label;
    anchor.href = href;
    if (className) anchor.className = className;
    return anchor;
}
function renderLibrary() {
    const query = normalize(bookSearch.value);
    const priorScroll = bookList.scrollTop;
    const results = books.filter(book => (filter === 'all' || filter === book.testament) &&
        book.search.includes(query));
    bookList.replaceChildren();
    for (const testament of ['old', 'new']) {
        const group = results.filter(book => book.testament === testament);
        if (!group.length) continue;
        const heading = document.createElement('h3');
        heading.textContent = testament === 'old' ? 'Antigo Testamento' : 'Novo Testamento';
        bookList.append(heading);
        for (const book of group) {
            const anchor = createLink(book.label, route(book.key), 'book-link');
            if (book === selected) anchor.setAttribute('aria-current', 'true');
            bookList.append(anchor);
        }
    }
    bookList.scrollTop = query ? 0 : priorScroll;
    byId('library-status').textContent = results.length === 0 ? 'Nenhum livro encontrado.' :
        results.length === 1 ? '1 livro' : results.length + ' livros';
}
function closeLibrary(restoreFocus = false) {
    if (!library.classList.contains('open')) return;
    library.classList.remove('open');
    libraryButton.setAttribute('aria-expanded', 'false');
    if (restoreFocus) libraryButton.focus();
}
function wireChapterSearch(chapterSection) {
    if (!chapterSection) return;
    const input = chapterSection.querySelector('input[type=search]');
    const status = chapterSection.querySelector('[data-chapter-status]');
    const grids = Array.from(chapterSection.querySelectorAll('.psalm-grid'), grid => {
        return {
            grid,
            heading: grid.previousElementSibling?.matches('.range-heading') ? grid.previousElementSibling : null,
            cards: Array.from(grid.querySelectorAll('.psalm-card'), card => ({
                card, number: card.querySelector('.psalm-num')?.textContent.trim(),
                text: normalize(card.textContent)
            }))
        };
    });
    if (!input || !status) return;
    input.addEventListener('input', () => {
        const query = normalize(input.value);
        const words = query.split(/\s+/);
        const number = query.match(/^(?:(?:capitulo|salmo)\s+)?(\d+)$/)?.[1];
        let matches = 0;
        for (const {grid, heading, cards} of grids) {
            let shown = 0;
            for (const {card, text, number: chapter} of cards) {
                const match = !query || (number ? Number(number) === Number(chapter) : words.every(word => text.includes(word)));
                card.hidden = !match;
                if (match) shown++;
            }
            matches += shown;
            grid.hidden = !shown;
            if (heading) heading.hidden = !shown;
        }
        status.textContent = query ? (matches ? matches + (matches === 1 ? ' resultado' : ' resultados') : 'Nenhum resultado.') : '';
        queueUpdate();
    });
}
function renderBook(book) {
    selected = book;
    activeSection = undefined;
    byId('testament').textContent = book.testament === 'old' ? 'Antigo Testamento' : 'Novo Testamento';
    byId('book-title').textContent = book.label;
    byId('book-description').textContent = book.description;
    document.title = book.label + ' · Biblioteca de Estudos Bíblicos';
    byId('begin').href = route(book.key, book.sections[0].id);
    byId('prayers').href = route(book.key, 'oracoes');
    byId('back-top').href = route(book.key);
    const resume = byId('resume');
    const savedSection = Object.hasOwn(saved.sections, book.key) && saved.sections[book.key];
    const chapterResume = saved.last.startsWith('#' + book.key + '/') && saved.last;
    resume.hidden = !chapterResume && !book.sections.some(section => section.id === savedSection);
    if (!resume.hidden) resume.href = chapterResume || route(book.key, savedSection);
    links.replaceChildren(...book.sections.map(section => createLink(section.label, route(book.key, section.id))));
    navLinks = Array.from(links.children);
    links.scrollLeft = 0;
    content.innerHTML = book.content;
    sections = book.sections.map(section => byId(section.id));
    for (const section of sections) section.setAttribute('tabindex', '-1');
    const lamp = document.createElement('img');
    lamp.className = 'prayer-banner';
    lamp.alt = '';
    lamp.width = 1000;
    lamp.height = 120;
    lamp.loading = 'lazy';
    lamp.src = './assets/prayer.webp';
    byId('oracoes').querySelector('h2').after(lamp);
    const chapterSection = book.sections.find(section => section.searchable);
    if (chapterSection) {
        const section = byId(chapterSection.id);
        wireChapterSearch(section);
        const chapterCards = section.querySelectorAll('.psalm-card');
        for (const card of chapterCards) wireChapterCard(book, chapterSection.id, card);
    }
    enhanceAudio(book, sections);
    const index = books.indexOf(book);
    const adjacent = byId('book-step');
    adjacent.replaceChildren();
    if (books[index - 1]) adjacent.append(createLink('← ' + books[index - 1].label, route(books[index - 1].key)));
    if (books[index + 1]) adjacent.append(createLink(books[index + 1].label + ' →', route(books[index + 1].key)));
    renderLibrary();
    refreshPersonal();
    saved.book = book.key;
    save();
}
function highlight(section) {
    if (activeSection === section) return;
    activeSection = section;
    for (const [index, anchor] of navLinks.entries()) {
        if (sections[index] === section) {
            anchor.setAttribute('aria-current', 'location');
            if (anchor.offsetLeft < links.scrollLeft || anchor.offsetLeft + anchor.offsetWidth > links.scrollLeft + links.clientWidth) {
                const dx = anchor.getBoundingClientRect().left - links.getBoundingClientRect().left;
                links.scrollLeft += dx - (links.clientWidth - anchor.offsetWidth) / 2;
            }
        } else {
            anchor.removeAttribute('aria-current');
        }
    }
}
function updateReading() {
    updatePending = false;
    const end = Math.max(0, document.documentElement.scrollHeight - innerHeight);
    progress.style.transform = 'scaleX(' + (end ? Math.min(1, Math.max(0, scrollY / end)) : 0) + ')';
    const anchorLine = links.getBoundingClientRect().bottom + 35;
    let current = null;
    for (const section of sections) {
        if (section.getBoundingClientRect().top > anchorLine) break;
        current = section;
    }
    highlight(current);
    if (current && current !== sections[0] && saved.sections[selected.key] !== current.id) {
        saved.sections[selected.key] = current.id;
        save();
    }
}
function queueUpdate() {
    if (updatePending) return;
    updatePending = true;
    requestAnimationFrame(updateReading);
}
async function openRoute(options = {}) {
    const request = ++requestNumber;
    const [key, sectionId, chapterId, verseId] = location.hash.slice(1).split('/');
    if (key === 'study' && selected) return;
    const book = bookByKey.get(key) || bookByKey.get(saved.book) || books[0];
    if (!book) return;
    const changed = book !== selected;
    if (changed) {
        const status = byId('load-status');
        status.textContent = 'Abrindo ' + book.label + '…';
        try { await loadBook(book); }
        catch {
            if (request === requestNumber) status.textContent = 'Não foi possível abrir ' + book.label + '. Confira a conexão e tente novamente.';
            return;
        }
        if (request !== requestNumber) return;
        status.textContent = '';
        renderBook(book);
    } else {
        byId('load-status').textContent = '';
    }
    if (location.hash && key !== book.key) history.replaceState(null, '', route(book.key));
    if (sectionId === 'biblia') { openBible(book, Number(chapterId) || 1, Number(verseId) || 1); return; }
    const section = sections.find(item => item.id === sectionId);
    const chapter = section && /^\d+$/.test(chapterId || '') && byId('capitulo-' + chapterId);
    if (chapter?.hidden) {
        const input = section.querySelector('input[type=search]');
        if (input) { input.value = ''; input.dispatchEvent(new Event('input')); }
    }
    const specificPrayer = section?.id === 'oracoes' && /^oracao-\d+$/.test(chapterId || '') && byId(chapterId);
    const focus = chapter || specificPrayer || section || byId('book-title');
    if (options.focus) focus.focus({preventScroll: true});
    if (section) {
        focus.scrollIntoView({behavior: 'instant', block: 'start'});
        if (chapter) {
            content.querySelector('.chapter-focus')?.classList.remove('chapter-focus');
            chapter.classList.add('chapter-focus');
            saved.last = route(book.key, section.id, chapterId);
            byId('resume').href = saved.last;
            byId('resume').hidden = false;
            save();
        }
        highlight(section);
    } else {
        scrollTo({top: 0, behavior: changed || options.instant || reduceMotion.matches ? 'instant' : 'smooth'});
    }
    if (changed && options.focus) {
        content.classList.remove('changed');
        requestAnimationFrame(() => content.classList.add('changed'));
    }
    queueUpdate();
}
document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
        const href = anchor.getAttribute('href');
        const key = href.slice(1).split('/')[0];
        if (!bookByKey.has(key)) return;
        event.preventDefault();
        if (href !== location.hash) history.pushState(null, '', href);
        closeLibrary();
        openRoute({focus: true});
    } else if (mobile.matches && !library.contains(event.target) && !libraryButton.contains(event.target)) {
        closeLibrary();
    }
});
bookSearch.addEventListener('input', renderLibrary);
document.querySelector('.filters').addEventListener('click', event => {
    const button = event.target.closest('[data-filter]');
    if (!button) return;
    filter = button.dataset.filter;
    for (const option of document.querySelectorAll('[data-filter]')) option.setAttribute('aria-pressed', String(option === button));
    renderLibrary();
});
libraryButton.addEventListener('click', () => {
    if (library.classList.contains('open')) return closeLibrary(true);
    library.classList.add('open');
    libraryButton.setAttribute('aria-expanded', 'true');
    bookSearch.focus();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeLibrary(true);
});
byId('print').addEventListener('click', () => window.print());
history.scrollRestoration = 'manual';
window.addEventListener('hashchange', () => openRoute({instant: true}));
window.addEventListener('scroll', queueUpdate, {passive: true});
window.addEventListener('resize', queueUpdate);

async function getJson(path) {
    const response = await fetch(path);
    if (!response.ok) throw new Error('Arquivo indisponível');
    return response.json();
}
async function loadBook(book) {
    if (typeof book.content === 'string') return book;
    if (!loading.has(book.key)) {
        loading.set(book.key, getJson('./livros/' + book.key + '.json').then(data => {
            if (data.key !== book.key || typeof data.content !== 'string') throw new Error('Estudo inválido');
            book.content = data.content;
            return book;
        }).finally(() => loading.delete(book.key)));
    }
    return loading.get(book.key);
}
function action(label, fn) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.addEventListener('click', fn);
    return button;
}
function wireChapterCard(book, section, card) {
    const number = card.querySelector('.psalm-num')?.textContent.trim();
    const paragraph = card.querySelector('p');
    if (!paragraph || !/^\d+$/.test(number || '')) return;
    const href = route(book.key, section, number);
    card.id = 'capitulo-' + number;
    card.tabIndex = -1;
    const main = document.createElement('div');
    main.className = 'chapter-main';
    paragraph.replaceWith(main);
    main.append(paragraph);
    const tools = document.createElement('div');
    tools.className = 'chapter-tools';
    const read = action('Lido', () => toggle('read'));
    const star = action('☆ Guardar', () => toggle('favorites'));
    function toggle(field) {
        saved[field] = saved[field].includes(href) ? saved[field].filter(item => item !== href) : [...saved[field], href];
        saved.last = href;
        save();
        updateButtons();
        refreshPersonal();
    }
    function updateButtons() {
        const marked = saved.read.includes(href);
        const favored = saved.favorites.includes(href);
        read.textContent = marked ? '✓ Lido' : 'Marcar lido';
        star.textContent = favored ? '★ Guardado' : '☆ Guardar';
        read.setAttribute('aria-pressed', String(marked));
        star.setAttribute('aria-pressed', String(favored));
    }
    updateButtons();
    const note = document.createElement('details');
    const summary = document.createElement('summary');
    summary.textContent = 'Minha anotação';
    const input = document.createElement('textarea');
    input.rows = 3;
    input.maxLength = 12000;
    input.setAttribute('aria-label', 'Anotação de ' + book.label + ' ' + number);
    input.value = saved.notes[href] || '';
    input.addEventListener('input', () => {
        if (input.value) saved.notes[href] = input.value;
        else delete saved.notes[href];
        saved.last = href;
        save();
    });
    note.append(summary, input);
    tools.append(action('Compartilhar resumo', () => openShare(book.label + ' ' + number + ' · Resumo', paragraph.textContent)), action('Ler Bíblia', () => openBible(book, Number(number))),
        audioButton('Ouvir resumo', book.label + ' ' + number + ' · Resumo', () => [paragraph.textContent]),
        read, star, note);
    main.append(tools);
}
function refreshPersonal() {
    const total = selected ? selected.chapters : 0;
    const count = selected ? saved.read.filter(href => href.startsWith('#' + selected.key + '/')).length : 0;
    const progress = byId('reading-progress');
    progress.max = total || 1;
    progress.value = count;
    byId('reading-summary').textContent = selected ? count + ' de ' + total + ' capítulos lidos em ' + selected.label : '';
    const favorites = byId('favorites');
    favorites.replaceChildren(...saved.favorites.map(href => {
        const [key,,n] = href.slice(1).split('/');
        return createLink((bookByKey.get(key)?.label || key) + ' ' + n, href, 'button-label');
    }));
    if (!favorites.children.length) favorites.textContent = 'Nenhum capítulo guardado.';
    document.documentElement.classList.toggle('large-text', !!saved.largeText);
    byId('text-size').textContent = saved.largeText ? 'Restaurar texto' : 'Aumentar texto';
}
byId('text-size').addEventListener('click', () => {
    saved.largeText = !saved.largeText;
    save();
    refreshPersonal();
});
byId('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({version: 1, data: saved, jornada: readJourneyBackup()}, null, 2)], {type: 'application/json'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'backup-biblioteca-biblica.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function validChapter(href) {
    if (typeof href !== 'string') return false;
    const match = href.match(/^#([a-z0-9]+)\/([a-z0-9-]+)\/(\d+)$/);
    const book = match && bookByKey.get(match[1]);
    return book && book.sections.some(section => section.searchable && section.id === match[2]) &&
        Number(match[3]) >= 1 && Number(match[3]) <= book.chapters;
}
byId('import-button').addEventListener('click', () => byId('import').click());
byId('import').addEventListener('change', async event => {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    const status = byId('personal-status');
    try {
        if (file.size > 20000000) throw new Error('Backup grande demais');
        const backup = JSON.parse(await file.text());
        if (backup.version !== 1 || !Array.isArray(backup.data?.read) || !Array.isArray(backup.data?.favorites) ||
            !backup.data.notes || typeof backup.data.notes !== 'object') throw new Error('Formato inválido');
        for (const field of ['read', 'favorites']) {
            saved[field] = [...new Set([...saved[field], ...backup.data[field].filter(validChapter)])];
        }
        for (const [key,value] of Object.entries(backup.data.notes)) {
            if (validChapter(key) && typeof value === 'string' && value.length <= 12000 && !saved.notes[key]) saved.notes[key] = value;
        }
        if (!saved.last && validChapter(backup.data.last)) saved.last = backup.data.last;
        if (backup.data.largeText === true) saved.largeText = true;
        mergeJourneyBackup(backup.jornada);
        save();
        if (selected) renderBook(selected);
        status.textContent = 'Backup importado. Anotações existentes foram preservadas.';
    } catch {
        status.textContent = 'Não foi possível importar. Selecione um backup exportado pela biblioteca.';
    }
});
let searchRequest = 0;
let searchIndex;
async function makeIndex() {
    let next = 0;
    const results = new Array(books.length);
    async function worker() {
        while (next < books.length) {
            const i = next++;
            const book = books[i];
            await loadBook(book);
            const doc = new DOMParser().parseFromString(book.content, 'text/html');
            let prayerNumber = 0;
            results[i] = Array.from(doc.querySelectorAll('.psalm-card, .prayer-card, .passage-ref'), element => {
                const section = element.closest('section').id;
                const n = element.querySelector('.psalm-num')?.textContent.trim();
                const title = n ? book.label + ' ' + n :
                    element.classList.contains('passage-ref') ? element.textContent.trim() :
                    book.label + ' · ' + (element.querySelector('h3')?.textContent || 'Oração');
                const text = n ? element.querySelector('p').textContent : element.textContent;
                const isPrayer = element.classList.contains('prayer-card');
                const destination = isPrayer ? 'oracao-' + ++prayerNumber : n;
                return {title, text, kind: isPrayer ? 'prayer' : 'study', href: route(book.key, section, destination), terms: normalize(title + ' ' + text)};
            });
        }
    }
    await Promise.all(Array.from({length: 6}, worker));
    return results.flat();
}
byId('search-form').addEventListener('submit', async event => {
    event.preventDefault();
    const serial = ++searchRequest;
    const status = byId('global-status');
    const output = byId('global-results');
    const query = normalize(byId('global-query').value);
    output.replaceChildren();
    if (!query) { status.textContent = 'Digite uma referência ou tema.'; return; }
    status.textContent = 'Buscando nos estudos…';
    try {
        const domain = byId('search-domain').value;
        const direct = await findBibleReference(query, books);
        if (serial !== searchRequest) return;
        if (direct && (domain === 'all' || domain === 'bible')) {
            output.append(createLink(direct.title, direct.href));
            status.textContent = 'Referência bíblica encontrada.';
            return;
        }
        if (domain !== 'bible') searchIndex ??= makeIndex().catch(error => { searchIndex = undefined; throw error; });
        const [index, bibleHits] = await Promise.all([
            domain === 'bible' ? [] : searchIndex,
            domain === 'all' || domain === 'bible' ? findBibleText(query, books) : []
        ]);
        if (serial !== searchRequest) return;
        const words = query.split(/\s+/);
        const filtered = index.filter(row => domain === 'all' || row.kind === domain);
        const exact = filtered.find(row => normalize(row.title) === query);
        const hits = filtered.filter(row => row !== exact && words.every(word => row.terms.includes(word)));
        if (exact) hits.unshift(exact);
        hits.unshift(...bibleHits);
        status.textContent = hits.length ? hits.length + ' resultado(s)' + (hits.length > 35 ? ' · mostrando os primeiros 35' : '') : 'Nenhum resultado.';
        for (const row of hits.slice(0, 35)) {
            const link = createLink(row.title, row.href);
            const snippet = document.createElement('small');
            snippet.textContent = row.text.trim().slice(0, 155);
            link.append(snippet);
            output.append(link);
        }
    } catch {
        if (serial === searchRequest) status.textContent = 'A busca completa precisa que os estudos estejam disponíveis. Tente novamente após carregar o site online.';
    }
});
const paths = [
    ['Oração', 'O que estas passagens ensinam sobre o que podemos dizer a Deus?', [['mateus',6],['jonas',2],['tiago',5]]],
    ['Esperança', 'Que esperança aparece enquanto a dificuldade ainda está presente?', [['lamentacoes',3],['romanos',8],['apocalipse',21]]],
    ['Perdão', 'Como a misericórdia recebida muda a maneira de tratar alguém?', [['mateus',18],['lucas',15],['colossenses',3]]]
];
function buildPaths() {
    for (const [theme, question, readings] of paths) {
        const group = document.createElement('p');
        const title = document.createElement('strong');
        title.textContent = theme + ' · ';
        group.append(title, question, document.createElement('br'));
        for (const [key,n] of readings) {
            const book = bookByKey.get(key);
            const section = book.sections.find(item => item.searchable);
            group.append(createLink(book.label + ' ' + n, route(key, section.id, n), 'button-label'), ' ');
        }
        byId('routes-content').append(group);
    }
}
let installPrompt;
const install = byId('install');
window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPrompt = event;
});
function installState() {
    install.hidden = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}
window.addEventListener('appinstalled', () => { installPrompt = undefined; install.hidden = true; });
install.addEventListener('click', async () => {
    if (installPrompt) {
        const prompt = installPrompt;
        installPrompt = undefined;
        try { await prompt.prompt(); return; } catch {}
    }
    byId('install-help').showModal();
});
installState();
if ('serviceWorker' in navigator && isSecureContext) {
    const status = byId('offline-status');
    navigator.serviceWorker.register('./sw.js').then(registration => {
        function confirmOffline() { status.textContent = 'Biblioteca disponível offline neste navegador.'; }
        if (registration.active) confirmOffline();
        const pending = registration.installing || registration.waiting;
        if (pending) pending.addEventListener('statechange', () => {
            if (pending.state === 'activated') confirmOffline();
            if (pending.state === 'redundant' && !registration.active) {
                status.textContent = 'A preparação offline falhou. Reabra online para tentar novamente.';
            }
        });
        navigator.serviceWorker.ready.then(confirmOffline);
    }).catch(() => {
        status.textContent = 'O modo offline não pôde ser preparado neste navegador.';
    });
}
(async () => {
    try {
        books = await getJson('./catalogo.json');
        for (const book of books) bookByKey.set(book.key, book);
        renderLibrary();
        buildPaths();
        wireBible(books, bookByKey, () => selected, (book, chapter) => {
            const href = route(book.key, book.sections.find(section => section.searchable).id, chapter);
            if (href !== location.hash) history.pushState(null, '', href);
            openRoute({focus: true});
        });
        refreshPersonal();
        await openRoute({instant: true});
    } catch {
        byId('load-status').textContent = 'Não foi possível carregar a biblioteca. Abra o endereço publicado ou use um servidor local.';
    }
})();
