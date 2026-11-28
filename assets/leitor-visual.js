const readerIcons = {
    left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7',
    book:'M12 5v15M3 5c3-1 6-1 9 1 3-2 6-2 9-1v14c-3-1-6-2-9 1-3-2-6-2-9-1z',
    study:'M3 4h11a3 3 0 013 3v4M3 4v15h9M7 8h5m-5 4h4m3 1h7v8l-3.5-2-3.5 2z',
    search:'M19 10a7 7 0 11-14 0 7 7 0 0114 0zm-2 5l5 5',
    settings:'M3 6h7m4 0h7M3 12h12m4 0h2M3 18h3m4 0h11M10 4v4m5 2v4M6 16v4',
    more:'M12 4v1m0 6v1m0 6v1',
    sound:'M4 9h4l5-4v14l-5-4H4zM16 8q5 4 0 8m2-11q8 7 0 14',
    marker:'M4 16l11-11 4 4L8 20H4zm8-8l4 4m-13 9h10',
    note:'M11 4H4v16h16v-7m-9 0l8-8 2 2-8 8h-2z',
    copy:'M8 8h12v12H8zM5 16H4V4h12v1',
    share:'M8 11l8-5m-8 7l8 5M8 12a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm13-8a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm0 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
    remove:'M12 3a9 9 0 100 18 9 9 0 000-18zM9 9l6 6m0-6l-6 6',
    layers:'M3 8l9-5 9 5-9 5zm0 4l9 5 9-5m-18 4l9 5 9-5',
    source:'M4 21h16M3 7l9-4 9 4zm3 3v8m6-8v8m6-8v8'
};
function setReaderIcon(element, icon) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path');
    path.setAttribute('d',readerIcons[icon]);
    svg.append(path);
    element.prepend(svg);
    element.classList.add('reader-icon');
}
function readerIconAction(label, icon, callback) {
    const button = action('',callback);
    button.title = label;
    button.setAttribute('aria-label',label);
    setReaderIcon(button,icon);
    return button;
}
const verseColors = {yellow:'Amarelo',pink:'Rosa',lilac:'Lilás',orange:'Laranja',green:'Verde'};
for (const node of document.querySelectorAll('[data-reader-icon]')) {
    setReaderIcon(node,node.dataset.readerIcon);
    if (node.hasAttribute('aria-label')) node.title = node.getAttribute('aria-label');
}
document.getElementById('reader-menu').addEventListener('click',()=>document.getElementById('reader-settings').click());
