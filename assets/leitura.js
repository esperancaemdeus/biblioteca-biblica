const readerEl = id => document.getElementById(id);
const reader = readerEl('bible-reader');
const audioDock = readerEl('audio-dock');
const audioHome = audioDock.parentNode;
const speech = window.speechSynthesis;
const audioStatus = readerEl('audio-status');
const pauseButton = readerEl('audio-pause');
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
function stopAudio(hide = true) {
    speechTicket++;
    narration?.onVerse?.(null);
    narration = undefined;
    speech?.cancel();
    pauseButton.disabled = true;
    pauseButton.textContent = 'Pausar';
    audioDock.hidden = hide;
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
function startAudio(title, entries, onVerse) {
    stopAudio(false);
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
    pauseButton.disabled = false;
    playChunk();
}
function playChunk() {
    if (!narration || narration.paused) return;
    const current = narration.chunks[narration.position];
    if (!current) {
        const title = narration.title;
        stopAudio(false);
        audioStatus.textContent = 'Narração concluída · ' + title;
        return;
    }
    const ticket = ++speechTicket;
    const {title, onVerse} = narration;
    const utterance = new SpeechSynthesisUtterance(current.text);
    const voice = voices.find(item => item.voiceURI === voiceInput.value) ||
        voices.find(item => /^pt[-_]BR$/i.test(item.lang) && item.localService) ||
        voices.find(item => /^pt[-_]BR$/i.test(item.lang)) || voices[0];
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'pt-BR';
    utterance.rate = Number(rateInput.value) || 1;
    audioStatus.textContent = 'Ouvindo ' + title + (current.verse ? ' · versículo ' + current.verse : '');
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
    if (!narration) return;
    if (narration.paused) {
        narration.paused = false;
        pauseButton.textContent = 'Pausar';
        playChunk();
    } else {
        narration.paused = true;
        speechTicket++;
        speech.cancel();
        pauseButton.textContent = 'Continuar';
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
    for (const prayer of document.querySelectorAll('#book-content .prayer-card')) {
        const heading = prayer.querySelector('h3');
        const title = heading?.textContent.trim() || 'Oração';
        prayer.append(audioButton('Ouvir oração', title, () => Array.from(prayer.querySelectorAll('p'))
            .filter(paragraph => !paragraph.classList.contains('inspiration'))
            .map(paragraph => paragraph.textContent)));
    }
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
    for (const id of ['bible-speak', 'bible-copy', 'bible-study', 'bible-back', 'bible-next', 'bible-verse']) readerEl(id).disabled = disabled;
}
function scrollVerse(number) {
    verseRows.get(number)?.scrollIntoView({block: 'nearest'});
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
        readerEl('bible-verse').value = String(number);
        rememberVerse(number);
        if (follow) scrollVerse(number);
    }
}
async function openBible(book, chapter = 1, verse = 1) {
    if (!book) return;
    stopAudio();
    const ticket = ++readerTicket;
    const target = Math.max(1, Math.min(book.chapters, Number(chapter) || 1));
    const chapterSelect = readerEl('bible-chapter');
    const title = book.label + ' ' + target;
    readerEl('bible-book').value = book.key;
    chapterSelect.replaceChildren(...Array.from({length: book.chapters}, (_, i) => new Option(String(i + 1), String(i + 1))));
    chapterSelect.value = String(target);
    readerEl('bible-heading').textContent = title;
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
    try {
        const bible = await fetchBible();
        if (ticket !== readerTicket || !reader.open) return;
        const verses = bible[book.key]?.[target - 1];
        if (!verses?.length) throw new Error('Capítulo indisponível');
        displayedVerses = verses;
        displayedBook = book;
        displayedChapter = target;
        const verseInput = readerEl('bible-verse');
        verseInput.replaceChildren(...verses.map(([number]) => new Option(String(number), String(number))));
        const body = document.createDocumentFragment();
        for (const [number, value] of verses) {
            const row = document.createElement('p');
            const label = document.createElement('span');
            label.className = 'verse-number';
            label.textContent = number;
            row.append(label, document.createTextNode(value));
            verseRows.set(number, row);
            body.append(row);
        }
        text.append(body);
        status.textContent = verses.length + ' versículos · Bíblia Livre';
        setReaderControls(false);
        readerEl('bible-back').disabled = target === 1;
        readerEl('bible-next').disabled = target === book.chapters;
        highlightVerse(verseRows.has(Number(verse)) ? Number(verse) : verses[0][0], true);
    } catch {
        if (ticket === readerTicket && reader.open) status.textContent = 'Não foi possível carregar a Bíblia. Abra online uma vez e tente novamente.';
    }
}
readerEl('bible-book').addEventListener('change', event => openBible(bookDirectory.get(event.target.value)));
readerEl('bible-chapter').addEventListener('change', event => openBible(bookDirectory.get(readerEl('bible-book').value), Number(event.target.value)));
readerEl('bible-back').addEventListener('click', () => openBible(displayedBook, displayedChapter - 1));
readerEl('bible-next').addEventListener('click', () => openBible(displayedBook, displayedChapter + 1));
readerEl('bible-verse').addEventListener('change', event => highlightVerse(Number(event.target.value), true));
readerEl('bible-speak').addEventListener('click', () => {
    const from = Number(readerEl('bible-verse').value);
    startAudio(displayedBook.label + ' ' + displayedChapter,
        displayedVerses.filter(([verse]) => verse >= from).map(([verse,text]) => ({verse,text})),
        verse => highlightVerse(verse, true));
});
readerEl('bible-study').addEventListener('click', () => {
    reader.close();
    changeStudy(displayedBook, displayedChapter);
});
readerEl('bible-copy').addEventListener('click', async () => {
    const verse = Number(readerEl('bible-verse').value);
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
    audioHome.insertBefore(audioDock, reader);
    if (location.hash.split('/')[1] === 'biblia' && displayedBook) history.replaceState(null, '', '#' + displayedBook.key);
});
