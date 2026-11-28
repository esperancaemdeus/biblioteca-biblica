(() => {
    const picker = document.getElementById('app-picker');
    const options = document.getElementById('picker-options');
    const search = document.getElementById('picker-search');
    const enhanced = new WeakMap();
    const selectValue = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
    let active, trigger, filter = 'all';
    const filters = document.getElementById('picker-filters');
    const normalizeOption = value => value.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase();
    function labelOf(select) {
        const label = select.labels?.[0]?.cloneNode(true);
        if (label) label.querySelectorAll('select,.picker-trigger').forEach(element=>element.remove());
        return select.getAttribute('aria-label') || label?.textContent.trim() || 'Escolher opção';
    }
    function sync(select) {
        const entry = enhanced.get(select);
        entry.text.textContent = select.selectedOptions[0]?.label || 'Selecionar';
        entry.button.setAttribute('aria-label',entry.label + ': ' + entry.text.textContent);
        entry.button.disabled = select.disabled || !select.options.length;
        if (active === select && picker.open) display();
    }
    function display() {
        biblicalArt.release(options);
        options.replaceChildren();
        if (!active) return;
        const query = normalizeOption(search.value.trim());
        for (const [index,option] of Array.from(active.options).entries()) {
            const book = active.id === 'bible-book' ? bookByKey.get(option.value) : null;
            const label = normalizeOption(option.label);
            if (option.hidden || (book && filter !== 'all' && book.testament !== filter) ||
                (active.id === 'bible-chapter' && query ? label !== String(Number(query)) : !label.includes(query))) continue;
            const choice = document.createElement('button');
            choice.type = 'button';
            choice.setAttribute('role','option');
            choice.setAttribute('aria-selected',String(option.selected));
            choice.disabled = option.disabled || !!option.closest('optgroup:disabled');
            choice.textContent = option.label;
            if (book) choice.prepend(biblicalArt.frame(biblicalArt.book(book.key)));
            choice.addEventListener('click',() => {
                const select = active;
                const changed = select.selectedIndex !== index;
                select.selectedIndex = index;
                picker.close();
                sync(select);
                if (changed) {
                    select.dispatchEvent(new Event('input',{bubbles:true}));
                    select.dispatchEvent(new Event('change',{bubbles:true}));
                }
            });
            options.append(choice);
        }
        if (!options.children.length) {
            const empty = document.createElement('p'); empty.textContent='Nenhuma opção encontrada.'; options.append(empty);
        }
    }
    function open(select,button) {
        active = select; trigger = button;
        const bookPicker = select.id === 'bible-book';
        const chapterPicker = select.id === 'bible-chapter';
        filter = 'all';
        picker.dataset.mode = bookPicker ? 'book' : chapterPicker ? 'chapter' : '';
        document.getElementById('picker-title').textContent = bookPicker ? 'Escolher livro' :
            chapterPicker ? 'Capítulos de ' + document.getElementById('bible-book').selectedOptions[0]?.label : enhanced.get(select).label;
        const placeholder = bookPicker ? 'Buscar livro' : chapterPicker ? 'Buscar capítulo' : 'Buscar opção…';
        search.placeholder = placeholder;
        search.setAttribute('aria-label',placeholder);
        search.inputMode = chapterPicker ? 'numeric' : 'search';
        filters.hidden = !bookPicker;
        filters.replaceChildren();
        if (bookPicker) for (const [key,label] of [['all','Todos'],['old','Antigo'],['new','Novo']]) {
            const control = action(label,()=>{
                filter = key;
                for (const button of filters.children) button.setAttribute('aria-pressed',String(button===control));
                display();options.parentElement.scrollTop = 0;
            });
            control.setAttribute('aria-pressed',String(key==='all'));
            filters.append(control);
        }
        search.value = '';
        search.hidden = !bookPicker && !chapterPicker && select.options.length < 12;
        display(); picker.showModal();
        const choice = options.querySelector('[aria-selected=true]:not(:disabled)') || options.querySelector('button:not(:disabled)');
        if (choice) choice.scrollIntoView({block:'nearest'});
        if (bookPicker || chapterPicker) picker.querySelector('form button').focus({preventScroll:true});
        else if (!search.hidden) search.focus();
        else choice?.focus();
        button.setAttribute('aria-expanded','true');
    }
    function enhance(select) {
        if (enhanced.has(select) || select.multiple || select.size > 1) return;
        const label = labelOf(select);
        const button = document.createElement('button'); button.type='button'; button.className='picker-trigger';
        button.setAttribute('aria-haspopup','dialog'); button.setAttribute('aria-controls',picker.id);
        button.setAttribute('aria-expanded','false');
        const text = document.createElement('span');
        button.append(text); select.after(button);
        select.hidden = true;
        enhanced.set(select,{button,text,label});
        Object.defineProperty(select,'value',{
            get(){return selectValue.get.call(this);},
            set(v){selectValue.set.call(this,v);sync(this);},
            configurable:true
        });
        button.addEventListener('click',event=>{ event.preventDefault();open(select,button); });
        select.addEventListener('change',()=>sync(select));
        new MutationObserver(()=>sync(select)).observe(select,{attributes:true,childList:true,characterData:true,subtree:true});
        sync(select);
    }
    search.addEventListener('input',()=>{display();options.parentElement.scrollTop = 0;});
    picker.addEventListener('keydown',event=>{
        if (event.key==='Escape') {event.preventDefault();event.stopPropagation();picker.close();return;}
        if (!['ArrowDown','ArrowUp','ArrowLeft','ArrowRight','Home','End'].includes(event.key)) return;
        if (event.target===search && event.key!=='ArrowDown') return;
        const list=[...options.querySelectorAll('button:not(:disabled)')];
        if(!list.length)return;
        const pos=list.indexOf(document.activeElement);
        const columns = picker.dataset.mode === 'chapter' ? 5 : picker.dataset.mode === 'book' ? 2 : 1;
        if (columns === 1 && ['ArrowLeft','ArrowRight'].includes(event.key)) return;
        const step = {ArrowDown:columns,ArrowUp:-columns,ArrowLeft:-1,ArrowRight:1}[event.key] || 0;
        const next=event.key==='Home'?0:event.key==='End'?list.length-1:
            pos<0 ? (step<0 ? list.length-1 : 0) : Math.max(0,Math.min(list.length-1,pos+step));
        event.preventDefault();list[next].focus();
    });
    picker.addEventListener('close',()=>{
        if (picker.open) return;
        trigger?.setAttribute('aria-expanded','false');
        if (trigger?.isConnected) trigger.focus({preventScroll:true});
        trigger=undefined;active=undefined;biblicalArt.release(options);options.replaceChildren();
    });
    document.querySelectorAll('select').forEach(enhance);
    new MutationObserver(records=>{
        for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1){
            if(node.matches('select'))enhance(node);
            node.querySelectorAll('select').forEach(enhance);
        }
    }).observe(document.body,{childList:true,subtree:true});
})();
