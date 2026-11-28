(() => {
    const dock = document.getElementById('audio-dock');
    const bubble = document.getElementById('audio-expand');
    const reader = document.getElementById('bible-reader');
    const page = document.getElementById('reader-page');
    const navigation = document.getElementById('app-nav');
    const key = 'biblioteca-posicao-player-v1';
    const diameter = 52;
    const margin = 10;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    let anchor = {x:1,y:1};
    try {
        const saved = JSON.parse(localStorage.getItem(key));
        if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) {
            anchor = {x:clamp(saved.x,0,1),y:clamp(saved.y,0,1)};
        }
    } catch {}
    function store() {
        try { localStorage.setItem(key,JSON.stringify(anchor)); } catch {}
    }
    function bounds() {
        const visual = window.visualViewport;
        const vx = visual?.offsetLeft || 0, vy = visual?.offsetTop || 0;
        const right = vx + (visual?.width || document.documentElement.clientWidth);
        const bottom = vy + (visual?.height || window.innerHeight);
        const rail = navigation.getBoundingClientRect();
        const surface = reader.open ? page.getBoundingClientRect() : {left:0,top:0,right,bottom};
        const header = document.querySelector('.site-head')?.getBoundingClientRect();
        const cutoff = !reader.open && rail.height > 0 && rail.top >= bottom - 110 && rail.bottom >= bottom - 3 ? rail.top : bottom;
        const left = Math.max(vx,surface.left)+margin;
        const top = Math.max(vy,surface.top,!reader.open && header?.top <= 1 ? header.bottom : 0)+margin;
        return {left,top,right:Math.max(left+diameter,Math.min(right,surface.right)-margin),
            bottom:Math.max(top+diameter,Math.min(cutoff,surface.bottom)-margin)};
    }
    function place() {
        if (dock.hidden) return;
        const box = bounds();
        dock.style.setProperty('--floating-width',Math.max(diameter,Math.floor(box.right-box.left))+'px');
        dock.style.setProperty('--floating-height',Math.max(diameter,Math.floor(box.bottom-box.top))+'px');
        const width = dock.offsetWidth || diameter, height = dock.offsetHeight || diameter;
        dock.style.setProperty('--floating-x',Math.round(box.left + anchor.x*Math.max(0,box.right-box.left-width))+'px');
        dock.style.setProperty('--floating-y',Math.round(box.top + anchor.y*Math.max(0,box.bottom-box.top-height))+'px');
    }
    function move(x,y) {
        const box = bounds();
        const spanX = Math.max(0,box.right-box.left-diameter);
        const spanY = Math.max(0,box.bottom-box.top-diameter);
        anchor = {
            x:spanX ? clamp((x-box.left)/spanX,0,1) : anchor.x,
            y:spanY ? clamp((y-box.top)/spanY,0,1) : anchor.y
        };
        place();
    }
    let drag;
    bubble.addEventListener('pointerdown',event=>{
        if (!event.isPrimary || event.button !== 0 || dock.hasAttribute('data-expanded')) return;
        delete bubble.dataset.dragged;
        const rect = bubble.getBoundingClientRect();
        drag={id:event.pointerId,x:event.clientX,y:event.clientY,left:rect.left,top:rect.top,moved:false};
        bubble.setPointerCapture(event.pointerId);
    });
    bubble.addEventListener('pointermove',event=>{
        if (drag?.id !== event.pointerId) return;
        const dx=event.clientX-drag.x, dy=event.clientY-drag.y;
        if (!drag.moved && Math.hypot(dx,dy)<6) return;
        drag.moved=true;
        bubble.dataset.dragged='true';
        move(drag.left+dx,drag.top+dy);
    });
    function release(event) {
        if (drag?.id !== event.pointerId) return;
        if (drag.moved) store();
        drag=undefined;
    }
    for (const event of ['pointerup','pointercancel','lostpointercapture']) bubble.addEventListener(event,release);
    bubble.addEventListener('keydown',event=>{
        const step=event.shiftKey?54:18;
        const vector={ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,-step],ArrowDown:[0,step]}[event.key];
        if (!vector) return;
        event.preventDefault();
        const rect=bubble.getBoundingClientRect();
        move(rect.left+vector[0],rect.top+vector[1]);store();
    });
    let repaintQueued=false;
    function requestPlacement() {
        if (repaintQueued) return;
        repaintQueued=true;
        requestAnimationFrame(()=>{
            repaintQueued=false;
            place();
        });
    }
    const resize = new ResizeObserver(requestPlacement);
    for (const element of [dock,page,navigation]) resize.observe(element);
    const observer=new MutationObserver(requestPlacement);
    observer.observe(dock,{attributes:true,attributeFilter:['hidden','data-expanded']});
    observer.observe(reader,{attributes:true,attributeFilter:['open']});
    window.addEventListener('resize',requestPlacement);
    window.visualViewport?.addEventListener('resize',requestPlacement);
    window.visualViewport?.addEventListener('scroll',requestPlacement);
    requestPlacement();
})();
