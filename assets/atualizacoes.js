(() => {
    const version = document.querySelector('meta[name="biblioteca-version"]').content;
    const sw = window.isSecureContext ? navigator.serviceWorker : null;
    const reader = document.getElementById('bible-reader');
    const page = document.getElementById('reader-page');
    const slot = document.getElementById('reader-update-slot');
    const navigation = document.getElementById('app-nav');
    const offlineStatus = document.getElementById('offline-status');
    const resumeKey = 'biblioteca-retomar-atualizacao';
    const observed = new WeakSet();
    let registration, settings, dismissed, pending, previousUrl, applyTimer, checking;
    let lastCheck = 0, offlineTicket = 0, offlineCheckedAt;
    let status = 'Procurando atualizações…';
    let offline = 'Preparando os textos para leitura sem internet…';

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (text) node.textContent = text;
        if (className) node.className = className;
        return node;
    }
    function button(label, handler, className) {
        const node = element('button', label, className);
        node.type = 'button';
        node.addEventListener('click', handler);
        return node;
    }

    const notice = element('aside', '', 'update-notice');
    notice.hidden = true;
    notice.setAttribute('aria-labelledby', 'update-title');
    const icon = element('span', '↑', 'update-icon');
    icon.setAttribute('aria-hidden', 'true');
    const heading = element('h2', 'Atualização disponível');
    heading.id = 'update-title';
    const message = element('p');
    message.setAttribute('role', 'status');
    const actions = element('div', '', 'update-actions');
    const apply = button('Atualizar agora', applyUpdate, 'update-primary');
    const later = button('Depois', () => {
        dismissed = registration?.waiting;
        render();
    });
    actions.append(apply, later);
    notice.append(icon, heading, message, actions);
    const confirmation = element('dialog', '', 'update-confirm');
    const confirmTitle = element('h2', 'Atualizar agora?');
    confirmTitle.id = 'update-confirm-title';
    confirmation.setAttribute('aria-labelledby', confirmTitle.id);
    const confirmActions = element('div', '', 'update-actions');
    const cancel = button('Continuar ouvindo', () => confirmation.close());
    cancel.autofocus = true;
    confirmActions.append(button('Atualizar agora', () => {
        confirmation.close();
        activateUpdate();
    }, 'update-primary'), cancel);
    confirmation.append(confirmTitle, element('p', 'A atualização vai interromper a narração.'), confirmActions);
    document.body.append(notice, confirmation);

    function render() {
        const waiting = registration?.waiting;
        const onReader = reader.open && navigation.parentElement === slot.parentElement;
        const visible = !!waiting && waiting !== dismissed && (onReader || navigation.parentElement === document.body);
        const target = onReader ? slot : document.body;
        if (notice.parentElement !== target) target.append(notice);
        notice.hidden = !visible;
        message.textContent = pending ? 'Aplicando a atualização…' :
            document.querySelector('#audio-dock[data-playing]') ?
                'A nova versão está pronta. Atualizar vai interromper a narração.' :
                'A nova versão da Biblioteca Bíblica está pronta.';
        apply.disabled = !!pending;
        later.disabled = !!pending;
        if (settings) {
            settings.status.textContent = pending ? 'Aplicando a atualização…' : waiting ? 'Nova versão pronta para aplicar.' : status;
            settings.apply.hidden = !waiting;
            settings.apply.disabled = !!pending;
            settings.check.disabled = !registration || !!pending || !!checking;
            settings.offline.textContent = offline;
            settings.offlineDate.hidden = !offlineCheckedAt;
            if (offlineCheckedAt) {
                settings.offlineDate.textContent = 'Última verificação · ' +
                    new Intl.DateTimeFormat('pt-BR', {dateStyle:'short', timeStyle:'short'}).format(offlineCheckedAt);
            }
        }
        offlineStatus.textContent = offline;
    }

    function mount(updatesCard, offlineCard) {
        const badge = element('p', 'Versão ' + version, 'update-version');
        const updateStatus = element('p');
        updateStatus.setAttribute('role', 'status');
        const check = button('Verificar atualizações', checkUpdate);
        const install = button('Atualizar agora', applyUpdate, 'update-inline');
        const controls = element('div', '', 'update-settings-actions');
        controls.append(install, check);
        const changes = element('details', '', 'update-changes');
        const list = element('ul');
        for (const entry of ['Correção do corte lateral no Estudo lado a lado', 'Tela Sobre a Bíblia adaptada ao celular', 'Crédito do criador do projeto']) {
            list.append(element('li', entry));
        }
        changes.append(element('summary', 'O que mudou'), list);
        updatesCard.append(badge, updateStatus, controls, changes);

        const offlineText = element('p');
        offlineText.setAttribute('role', 'status');
        const offlineDate = element('p', '', 'update-offline-date');
        const verify = button('Verificar agora', verifyOffline);
        verify.disabled = !sw;
        offlineCard.append(offlineText, offlineDate, verify);
        settings = {status:updateStatus, check, apply:install, offline:offlineText, offlineDate};
        render();
    }

    function verifyOffline() {
        const worker = sw?.controller;
        const ticket = ++offlineTicket;
        offline = worker ? 'Verificando os textos guardados neste navegador…' :
            sw ? 'Preparando os textos para leitura sem internet…' :
                'O modo offline está indisponível neste navegador.';
        render();
        if (!worker) return;
        const channel = new MessageChannel();
        function finish(text) {
            clearTimeout(timer);
            channel.port1.close();
            if (ticket !== offlineTicket) return;
            offline = text;
            render();
        }
        const timer = setTimeout(() => finish('A disponibilidade offline ainda não pôde ser confirmada. Confira em Ajustes após atualizar.'), 3000);
        channel.port1.onmessage = ({data}) => {
            if (ticket === offlineTicket) offlineCheckedAt = new Date();
            finish(data?.ready ? 'Biblioteca pronta. Textos disponíveis sem internet.' :
                'Os textos offline estão incompletos neste navegador.');
        };
        try {
            worker.postMessage({type:'BIBLIOTECA_VERIFICAR_CACHE'}, [channel.port2]);
        } catch {
            finish('A disponibilidade offline não pôde ser confirmada.');
        }
    }

    function observe(worker) {
        if (!worker || observed.has(worker)) return;
        observed.add(worker);
        worker.addEventListener('statechange', () => {
            if (worker.state === 'redundant' && !registration.waiting && worker !== registration.active) {
                status = 'Não foi possível preparar a nova versão. Tente verificar novamente.';
                if (!registration.active) offline = 'Não foi possível preparar os textos offline.';
                if (pending === worker) failApply();
            }
            render();
        });
    }

    async function checkUpdate() {
        if (!registration || checking || pending) return;
        lastCheck = Date.now();
        checking = true;
        status = 'Verificando atualizações…';
        render();
        try {
            await registration.update();
            observe(registration.installing);
            status = registration.installing ? 'Preparando os arquivos da versão…' : 'Você está com a versão mais recente.';
        } catch {
            status = 'Não foi possível verificar. Tente novamente quando estiver online.';
        } finally {
            checking = false;
            render();
        }
    }

    function captureReading() {
        if (!reader.open || !displayedBook || !currentVerse || !verseRows.size) return;
        let verse = currentVerse;
        if (!document.querySelector('#audio-dock[data-playing]')) {
            const bounds = page.getBoundingClientRect();
            const selected = verseRows.get(verse).getBoundingClientRect();
            if (selected.bottom <= bounds.top || selected.top >= bounds.bottom) {
                for (const [number, row] of verseRows) {
                    const rect = row.getBoundingClientRect();
                    if (rect.bottom > bounds.top && rect.top < bounds.bottom) {
                        verse = number;
                        break;
                    }
                }
            }
        }
        return {book:displayedBook.key, chapter:displayedChapter, verse};
    }

    function applyUpdate() {
        if (!registration?.waiting || pending) return;
        if (document.querySelector('#audio-dock[data-playing]')) {
            confirmation.showModal();
            return;
        }
        activateUpdate();
    }

    function activateUpdate() {
        const waiting = registration?.waiting;
        if (!waiting || pending) return;
        const reading = captureReading();
        previousUrl = location.href;
        if (reading) {
            try { sessionStorage.setItem(resumeKey, JSON.stringify(reading)); } catch {}
            history.replaceState(history.state, '', '#' + [reading.book, 'biblia', reading.chapter, reading.verse].join('/'));
        }
        pending = waiting;
        applyTimer = setTimeout(failApply, 12000);
        render();
        try { waiting.postMessage({type:'BIBLIOTECA_APLICAR'}); } catch { failApply(); }
    }

    function failApply() {
        clearTimeout(applyTimer);
        pending = null;
        if (previousUrl) history.replaceState(history.state, '', previousUrl);
        previousUrl = null;
        try { sessionStorage.removeItem(resumeKey); } catch {}
        status = 'Não foi possível aplicar a atualização. Tente novamente.';
        message.textContent = status;
        render();
        if (!notice.hidden) message.textContent = status;
        if (settings) settings.status.textContent = status;
    }

    function readerOpened(reading, label) {
        let saved;
        try {
            saved = JSON.parse(sessionStorage.getItem(resumeKey));
            sessionStorage.removeItem(resumeKey);
        } catch {}
        if (!saved || ['book','chapter','verse'].some(key => saved[key] !== reading[key])) return;
        const restored = element('p', '', 'update-restored');
        restored.setAttribute('role', 'status');
        slot.append(restored);
        requestAnimationFrame(() => {
            restored.textContent = 'De volta à leitura · ' + label + ' ' + reading.chapter + ':' + reading.verse;
        });
        setTimeout(() => restored.remove(), 4500);
    }

    window.bibliotecaUpdates = {mount, readerOpened};
    if (!sw) {
        offline = 'O modo offline está indisponível neste navegador.';
        status = 'As atualizações pelo aplicativo estão indisponíveis.';
        render();
        return;
    }

    const observer = new MutationObserver(render);
    for (const dialog of [reader, document.getElementById('app-area'), document.getElementById('share-card')]) {
        observer.observe(dialog, {attributes:true, attributeFilter:['open']});
    }
    observer.observe(document.getElementById('audio-dock'), {attributes:true, attributeFilter:['data-playing']});
    sw.addEventListener('controllerchange', () => {
        if (pending && sw.controller === pending) {
            clearTimeout(applyTimer);
            location.reload();
            return;
        }
        render();
        verifyOffline();
    });
    document.addEventListener('visibilitychange', () => {
        if (!document.hidden && Date.now() - lastCheck > 5 * 60 * 1000) checkUpdate();
    });
    window.addEventListener('online', checkUpdate);
    sw.register('./sw.js', {updateViaCache:'none'}).then(value => {
        registration = value;
        registration.addEventListener('updatefound', () => {
            observe(registration.installing);
            render();
        });
        observe(registration.installing);
        verifyOffline();
        checkUpdate();
    }).catch(() => {
        status = 'Não foi possível iniciar as atualizações neste navegador.';
        offline = 'Não foi possível preparar os textos offline neste navegador.';
        render();
    });
})();
