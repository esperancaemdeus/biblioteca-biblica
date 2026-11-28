const biblicalArt = (() => {
    function asset(key, index) {
        return {url: './assets/ilustracoes/' + key + '.webp', index};
    }
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
        for (const {target, isIntersecting} of entries) {
            if (!isIntersecting) continue;
            target.firstElementChild.style.backgroundImage = target.dataset.art;
            delete target.dataset.art;
            observer.unobserve(target);
        }
    }, {rootMargin:'140px'}) : null;

    function frame(art, immediate = false) {
        const container = document.createElement('span');
        const tile = document.createElement('span');
        container.className = 'biblical-art';
        container.setAttribute('aria-hidden', 'true');
        container.append(tile);
        tile.style.backgroundPositionX = (art.index / 3 * 100) + '%';
        const image = 'url("' + art.url + '")';
        if (immediate || !observer) tile.style.backgroundImage = image;
        else {
            container.dataset.art = image;
            observer.observe(container);
        }
        return container;
    }

    function release(parent) {
        if (!observer) return;
        for (const frame of parent.querySelectorAll('.biblical-art[data-art]')) observer.unobserve(frame);
    }

    return {
        book: key => asset(key, 0),
        prayer: (key, index) => index > 0 && index < 4 ? asset(key, index) : null,
        frame,
        release
    };
})();
