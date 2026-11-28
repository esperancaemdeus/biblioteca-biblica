const readerEl = id => document.getElementById(id);
const reader = readerEl('bible-reader');
const audioDock = readerEl('audio-dock');
const audioHome = audioDock.parentNode;
const speech = window.speechSynthesis;
const audioStatus = readerEl('audio-status');
const pauseButton = readerEl('audio-pause');
const playTitle = readerEl('audio-title');
const seek = readerEl('audio-seek');
const progressBar = readerEl('audio-progress');
const expand = readerEl('audio-expand');
let currentVerse;
let fontStep = 0;
let panelOpen = false;
const voiceInput = readerEl('audio-voice');
const rateInput = readerEl('audio-rate');
let narration;
let speechTicket = 0;
let voices = [];
let bookDirectory;
let changeStudy;
let biblePayload;
let readerTicket = 0;
let displayedBook;
let displayedChapter;
let displayedVerses = [];
let verseRows = new Map();
let lastRead;
let audioPreferences = {};
try {
    lastRead = JSON.parse(localStorage.getItem('biblioteca-biblia-v1'));
    audioPreferences = JSON.parse(localStorage.getItem('biblioteca-audio-v1')) || {};
    fontStep = Number(localStorage.getItem('biblioteca-letra-v3')) || 0;
} catch {}
if (Array.from(rateInput.options).some(option => option.value === audioPreferences.rate)) rateInput.value = audioPreferences.rate;

function refreshVoices() {
    if (!speech) return;
    voices = speech.getVoices().filter(voice => /^pt(?:[-_]|$)/i.test(voice.lang));
    const choice = voiceInput.value || audioPreferences.voice || '';
    voiceInput.replaceChildren(new Option('Português do aparelho', ''),
        ...voices.map(voice => new Option(voice.name + ' (' + voice.lang + ')', voice.voiceURI)));
    voiceInput.value = voices.some(voice => voice.voiceURI === choice) ? choice : '';
}
function saveAudioPreferences() {
    audioPreferences = {voice: voiceInput.value, rate: rateInput.value};
    try { localStorage.setItem('biblioteca-audio-v1', JSON.stringify(audioPreferences)); } catch {}
}
voiceInput.addEventListener('change', saveAudioPreferences);
rateInput.addEventListener('change', saveAudioPreferences);
if (speech) {
    refreshVoices();
    speech.addEventListener('voiceschanged', refreshVoices);
}
function togglePanel(open) {
    panelOpen = open;
    readerEl('audio-panel').hidden = !open;
    expand.hidden = open;
    expand.setAttribute('aria-expanded', String(open));
    audioDock.toggleAttribute('data-expanded',open);
}
expand.addEventListener('click', event => {
    if (event.detail && expand.dataset.dragged) return;
    togglePanel(true);
    pauseButton.focus({preventScroll:true});
});
readerEl('audio-collapse').addEventListener('click', () => {
    togglePanel(false);
    expand.focus({preventScroll:true});
});
function playbackButton(playing) {
    pauseButton.textContent = playing ? 'Ⅱ' : '▶';
    pauseButton.dataset.audioIcon = playing ? 'pause' : 'play';
    pauseButton.setAttribute('aria-label', playing ? 'Pausar' : narration?.paused ? 'Continuar' : 'Reproduzir');
    pauseButton.title = pauseButton.getAttribute('aria-label');
    audioDock.toggleAttribute('data-playing',playing);
    readerEl('audio-stop').hidden = !narration;
    pauseButton.disabled = reader.open && !displayedVerses.length;
}
function stopAudio(hide = true) {
    speechTicket++;
    narration = undefined;
    speech?.cancel();
    playbackButton(false);
    audioDock.hidden = hide && !reader.open;
    if (reader.open) updateVerseControls();
    else if (hide) togglePanel(false);
}
function splitSpeech(text) {
    const words = text.replace(/\s+/g, ' ').trim().split(' ');
    const result = [];
    let chunk = '';
    for (const word of words) {
        if (chunk.length + word.length > 190 && chunk) {
            result.push(chunk);
            chunk = '';
        }
        chunk += (chunk ? ' ' : '') + word;
    }
    if (chunk) result.push(chunk);
    return result;
}
let exportableNarration;
function startAudio(title, entries, onVerse) {
    exportableNarration = {title, text: entries.map(item => typeof item === 'string' ? item : item.text).join('\n')};
    readerEl('audio-export').disabled = !exportableNarration.text.trim();
    stopAudio(false);
    playTitle.textContent = title;
    if (!speech || typeof SpeechSynthesisUtterance === 'undefined') {
        audioStatus.textContent = 'Este navegador não disponibiliza narração. Tente Chrome, Edge ou Safari com uma voz em português.';
        return;
    }
    const chunks = entries.flatMap(entry => {
        const {text, verse} = typeof entry === 'string' ? {text: entry} : entry;
        return splitSpeech(text).map(piece => ({text: piece, verse}));
    });
    if (!chunks.length) {
        audioStatus.textContent = 'Nenhum texto para narrar.';
        return;
    }
    narration = {title, chunks, position: 0, paused: false, onVerse};
    playbackButton(true);
    playChunk();
}
function playChunk() {
    if (!narration || narration.paused) return;
    const current = narration.chunks[narration.position];
    if (!current) {
        const title = narration.title;
        stopAudio(false);
        if (!reader.open) audioStatus.textContent = 'Narração concluída · ' + title;
        if (readerEl('audio-timer').value === 'end') { readerEl('audio-timer').value = ''; clearPlaybackTimer(); }
        return;
    }
    const ticket = ++speechTicket;
    const {title, onVerse} = narration;
    const utterance = new SpeechSynthesisUtterance(current.text);
    const voice = preferredVoice();
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'pt-BR';
    utterance.rate = Number(rateInput.value) || 1;
    if (!current.verse) audioStatus.textContent = 'Em reprodução';
    onVerse?.(current.verse);
    utterance.onend = () => {
        if (ticket !== speechTicket || !narration) return;
        narration.position++;
        playChunk();
    };
    utterance.onerror = event => {
        if (ticket !== speechTicket) return;
        stopAudio(false);
        audioStatus.textContent = event.error === 'not-allowed' ?
            'A narração precisa ser iniciada pelo botão Ouvir.' :
            'A voz ficou indisponível. Selecione outra voz ou confira o áudio do aparelho e tente novamente.';
    };
    speech.speak(utterance);
}
pauseButton.addEventListener('click', () => {
    if (!narration) { if (reader.open && currentVerse) speakFrom(currentVerse); return; }
    if (narration.paused) {
        narration.paused = false;
        playbackButton(true);
        playChunk();
    } else {
        narration.paused = true;
        speechTicket++;
        speech.cancel();
        playbackButton(false);
        audioStatus.textContent = 'Pausado · ' + narration.title;
    }
});
readerEl('audio-stop').addEventListener('click', () => stopAudio());

function audioButton(label, title, getText) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'listen-button';
    button.textContent = label;
    button.addEventListener('click', () => startAudio(title, getText()));
    return button;
}
function enhanceAudio(book, studySections) {
    if (!reader.open) stopAudio();
    for (const section of studySections) {
        const heading = section.querySelector('h2');
        if (!heading) continue;
        const title = book.label + ' · ' + heading.textContent;
        const copy = () => {
            const text = section.cloneNode(true);
            for (const element of text.querySelectorAll('button, input, textarea, .chapter-tools, .search-row, .section-kicker, .range-heading, .psalm-num')) element.remove();
            return Array.from(text.querySelectorAll('h2, h3, p, blockquote, tr'))
                .filter(el => !el.querySelector('p'))
                .map(el => el.textContent.trim());
        };
        heading.after(audioButton('Ouvir seção', title, copy));
    }
    for (const section of studySections) {
        const heading = section.querySelector('h2');
        if (!heading || section.querySelector('.prayer-card') || section.querySelector('.psalm-grid')) continue;
        const text = () => Array.from(section.querySelectorAll('p, blockquote')).filter(el => !el.querySelector('p')).map(el => el.textContent.trim()).filter(Boolean).join('\n\n');
        heading.after(action('Compartilhar mensagem', () => openShare(heading.textContent, text())));
    }
    const prayerGallery = document.createElement('nav');
    prayerGallery.className = 'illustrated-prayers';
    prayerGallery.setAttribute('aria-label', 'Orações de ' + book.label);
    for (const [index,prayer] of Array.from(document.querySelectorAll('#book-content .prayer-card')).entries()) {
        prayer.id = 'oracao-' + (index + 1);
        prayer.tabIndex = -1;
        const heading = prayer.querySelector('h3');
        const title = heading?.textContent.trim() || 'Oração';
        const art = biblicalArt.prayer(book.key, index + 1);
        if (art) {
            const link = createLink('', route(book.key, 'oracoes', prayer.id));
            const caption = document.createElement('span');
            caption.textContent = title.replace(/^(?:🙏\s*|Oração\s+\d+\s*[—–-]\s*)/iu, '');
            link.append(biblicalArt.frame(art), caption);
            prayerGallery.append(link);
            prayer.prepend(biblicalArt.frame(art));
        }
        prayer.append(action('Compartilhar oração', () => openShare(title, Array.from(prayer.querySelectorAll('p')).filter(p => !p.classList.contains('inspiration')).map(p => p.textContent).join('\n\n'), art)));
        prayer.append(audioButton('Ouvir oração', title, () => Array.from(prayer.querySelectorAll('p'))
            .filter(paragraph => !paragraph.classList.contains('inspiration'))
            .map(paragraph => paragraph.textContent)));
    }
    if (prayerGallery.children.length) document.querySelector('#oracoes h2')?.after(prayerGallery);
}
function fetchBible() {
    biblePayload ??= fetch('./biblia.json').then(response => {
        if (!response.ok) throw new Error('Texto indisponível');
        return response.json();
    }).catch(error => {
        biblePayload = undefined;
        throw error;
    });
    return biblePayload;
}
function wireBible(books, directory, getCurrent, showStudy) {
    bookDirectory = directory;
    changeStudy = showStudy;
    readerEl('bible-book').replaceChildren(...books.map(book => new Option(book.label, book.key)));
    readerEl('open-bible').addEventListener('click', () => {
        const current = getCurrent();
        if (!current) return;
        const resume = lastRead?.book === current.key;
        openBible(current, resume ? lastRead.chapter : 1, resume ? lastRead.verse : 1);
    });
}
function setReaderControls(disabled) {
    for (const id of ['audio-pause', 'bible-copy', 'bible-study', 'bible-back', 'bible-next', 'audio-seek', 'audio-prev', 'audio-next']) readerEl(id).disabled = disabled;
}
function scrollVerse(number) {
    const row = verseRows.get(number);
    if (!row) return;
    const page = readerEl('reader-page');
    const bounds = page.getBoundingClientRect();
    const verse = row.getBoundingClientRect();
    if (verse.top < bounds.top + 12) page.scrollTop += verse.top - bounds.top - 12;
    else if (verse.bottom > bounds.bottom - 12) page.scrollTop += Math.max(verse.top - bounds.top - 12, 0);
}
function rememberVerse(number) {
    if (!displayedBook) return;
    lastRead = {book: displayedBook.key, chapter: displayedChapter, verse: number};
    try { localStorage.setItem('biblioteca-biblia-v1', JSON.stringify(lastRead)); } catch {}
}
function highlightVerse(number, follow = false) {
    for (const row of verseRows.values()) row.classList.remove('verse-selected');
    if (number !== null && verseRows.has(number)) {
        verseRows.get(number).classList.add('verse-selected');
        currentVerse = number;
        updateVerseControls();
        rememberVerse(number);
        if (follow) scrollVerse(number);
    }
}
async function openBible(book, chapter = 1, verse = 1) {
    if (!book) return;
    stopAudio();
    const ticket = ++readerTicket;
    displayedVerses = [];
    currentVerse = undefined;
    exportableNarration = undefined;
    readerEl('audio-export').disabled = true;
    readerEl('audio-counter').textContent = '';
    audioDock.style.setProperty('--audio-progress','0%');
    const target = Math.max(1, Math.min(book.chapters, Number(chapter) || 1));
    const chapterSelect = readerEl('bible-chapter');
    const title = book.label + ' ' + target;
    readerEl('bible-book').value = book.key;
    chapterSelect.replaceChildren(...Array.from({length: book.chapters}, (_, i) => new Option(String(i + 1), String(i + 1))));
    chapterSelect.value = String(target);
    readerEl('bible-heading').textContent = title;
    readerEl('reader-testament').textContent = book.testament === 'old' ? 'Antigo Testamento' : 'Novo Testamento';
    playTitle.textContent = title;
    audioStatus.textContent = 'Carregando…';
    const status = readerEl('bible-status');
    const text = readerEl('bible-verses');
    status.textContent = 'Carregando o capítulo…';
    text.replaceChildren();
    verseRows = new Map();
    setReaderControls(true);
    if (!reader.open) {
        readerEl('reader-audio').append(audioDock);
        reader.showModal();
    }
    audioDock.hidden = false;
    readerEl('audio-verses').hidden = false;
    progressBar.hidden = false;
    readerEl('reader-page').scrollTop = 0;
    try {
        const bible = await fetchBible();
        if (ticket !== readerTicket || !reader.open) return;
        const verses = bible[book.key]?.[target - 1];
        if (!verses?.length) throw new Error('Capítulo indisponível');
        displayedVerses = verses;
        displayedBook = book;
        displayedChapter = target;
        const body = document.createDocumentFragment();
        for (const [number, value] of verses) {
            const row = document.createElement('p');
            const label = document.createElement('span');
            label.className = 'verse-number';
            label.textContent = number;
            const play = document.createElement('button');
            play.type = 'button';
            play.className = 'verse-reading';
            play.setAttribute('aria-label', 'Ouvir a partir do versículo ' + number + ': ' + value);
            play.append(label, document.createTextNode(value));
            play.addEventListener('click', () => { highlightVerse(number); showVerseActions(row, number, value); });
            row.append(play);
            verseRows.set(number, row);
            applyVerseMark(row, book, target, number);
            body.append(row);
        }
        text.append(body);
        status.textContent = verses.length + ' versículos · Bíblia Livre';
        setReaderControls(false);
        readerEl('bible-back').disabled = target === 1;
        readerEl('bible-next').disabled = target === book.chapters;
        const chosen = verseRows.has(Number(verse)) ? Number(verse) : verses[0][0];
        highlightVerse(chosen, chosen !== verses[0][0]);
        window.bibliotecaUpdates?.readerOpened(lastRead, book.label);
    } catch {
        if (ticket === readerTicket && reader.open) status.textContent = 'Não foi possível carregar a Bíblia. Abra online uma vez e tente novamente.';
    }
}
readerEl('bible-book').addEventListener('change', event => openBible(bookDirectory.get(event.target.value)));
readerEl('bible-chapter').addEventListener('change', event => openBible(bookDirectory.get(readerEl('bible-book').value), Number(event.target.value)));
readerEl('bible-back').addEventListener('click', () => openBible(displayedBook, displayedChapter - 1));
readerEl('bible-next').addEventListener('click', () => openBible(displayedBook, displayedChapter + 1));
function speakFrom(number) {
    if (!displayedVerses.length || !verseRows.has(number)) return;
    highlightVerse(number);
    startAudio(displayedBook.label + ' ' + displayedChapter,
        displayedVerses.filter(([verse]) => verse >= number).map(([verse,text]) => ({verse,text})),
        verse => { if (verse) highlightVerse(verse, verse !== currentVerse); });
}
function updateVerseControls() {
    const index = displayedVerses.findIndex(([number]) => number === currentVerse);
    if (index < 0) return;
    seek.max = displayedVerses.length;
    seek.value = index + 1;
    seek.setAttribute('aria-valuetext', 'Versículo ' + currentVerse);
    progressBar.max = displayedVerses.length;
    progressBar.value = index + 1;
    const fraction = displayedVerses.length === 1 ? 100 : index*100/(displayedVerses.length-1);
    audioDock.style.setProperty('--audio-progress',fraction+'%');
    seek.style.setProperty('--fill',fraction+'%');
    readerEl('audio-counter').textContent = currentVerse + ' / ' + displayedVerses.at(-1)[0];
    readerEl('audio-export').disabled = false;
    audioStatus.textContent = 'Versículo ' + currentVerse + ' de ' + displayedVerses.at(-1)[0];
    readerEl('audio-prev').disabled = index === 0;
    readerEl('audio-next').disabled = index === displayedVerses.length - 1;
}
function seekVerse(index) {
    const number = displayedVerses[index]?.[0];
    if (!number) return;
    if (narration && !narration.paused) speakFrom(number);
    else { stopAudio(false); highlightVerse(number, true); }
}
readerEl('audio-prev').addEventListener('click', () => seekVerse(Number(seek.value) - 2));
readerEl('audio-next').addEventListener('click', () => seekVerse(Number(seek.value)));
seek.addEventListener('change', () => seekVerse(Number(seek.value) - 1));
const sizes = ['1.14rem', '1.32rem', '1.53rem'];
if (!sizes[fontStep]) fontStep = 0;
function reflectFont() { reader.style.setProperty('--bible-text-size', sizes[fontStep]); }
reflectFont();
readerEl('reader-type').addEventListener('click', () => {
    fontStep = (fontStep + 1) % sizes.length;
    reflectFont();
    try { localStorage.setItem('biblioteca-letra-v3', String(fontStep)); } catch {}
});
readerEl('bible-study').addEventListener('click', () => {
    reader.close();
    changeStudy(displayedBook, displayedChapter);
});
readerEl('bible-copy').addEventListener('click', async () => {
    const verse = currentVerse;
    const value = displayedVerses.find(([number]) => number === verse)?.[1];
    if (!value) return;
    const reference = displayedBook.label + ' ' + displayedChapter + ':' + verse + ' · BLIVRE';
    try {
        await navigator.clipboard.writeText(value + ' — ' + reference);
        readerEl('bible-status').textContent = reference + ' copiado.';
    } catch {
        const range = document.createRange();
        range.selectNodeContents(verseRows.get(verse));
        const selection = window.getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        readerEl('bible-status').textContent = 'Versículo selecionado. Use o comando Copiar do aparelho.';
    }
});
reader.addEventListener('close', () => {
    readerTicket++;
    stopAudio();
    readerEl('audio-verses').hidden = true;
    progressBar.hidden = true;
    audioDock.style.setProperty('--audio-progress','0%');
    togglePanel(false);
    audioHome.insertBefore(audioDock, reader);
    if (location.hash.split('/')[1] === 'biblia' && displayedBook) history.replaceState(null, '', '#' + displayedBook.key);
});
