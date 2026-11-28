let busy = false;
self.addEventListener('message', async ({data}) => {
    if (busy) return;
    if (typeof data.text !== 'string' || !data.text.trim() || data.text.length > 24000) {
        self.postMessage({error:'Selecione um trecho de até 24.000 caracteres.'});
        return;
    }
    busy = true;
    try {
        const {synthesize} = await import('./voz-natural.mjs');
        const bytes = await synthesize(data.text, Number(data.rate), progress => self.postMessage({progress}), Number(data.pause));
        self.postMessage({bytes,voice:'Português do Brasil'},[bytes]);
    } catch {
        self.postMessage({error:'A narração não pôde ser preparada. Confira a conexão e tente novamente.'});
    } finally { busy = false; }
});
