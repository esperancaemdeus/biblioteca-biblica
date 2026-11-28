/* meSpeak 2.0.2 is loaded separately from its pinned npm distribution.
   Project: https://github.com/mikolalysenko/mespeak (GNU GPL). */
const origin = 'https://cdn.jsdelivr.net/npm/mespeak@2.0.2/';
const integrity = {
    'src/ESpeak.js': '8c5b3a6ea978daf9181f959a3cacd3e0d09c48fb73cab51c104416beb68afc6b',
    'src/index.js': 'c261c3d5d833c6c93f2e60627dd2030d7effb900d4cd4a3bd68761af13268cf5',
    'src/mespeak_config.json': '3041a3a2998ec6ea903d463f63b6c4da940e52ca148997b46835074d1ef99835',
    'voices/pt.json': 'd79989eaf4d242bb40d29fed042685f2da5e35d37521308ad0e64de760ccc021'
};
async function checked(path) {
    const response = await fetch(origin + path, {credentials:'omit',referrerPolicy:'no-referrer'});
    if (!response.ok) throw Error('Recurso de voz indisponível');
    const bytes = await response.arrayBuffer();
    const digest = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)), byte => byte.toString(16).padStart(2,'0')).join('');
    if (digest !== integrity[path]) throw Error('Integridade da voz não confirmada');
    return bytes;
}
function commonJs(bytes, dependencies = {}) {
    self.module = {exports:{}};
    self.require = name => {
        if (Object.hasOwn(dependencies,name)) return dependencies[name];
        throw Error('Dependência indisponível');
    };
    const url = URL.createObjectURL(new Blob([bytes],{type:'text/javascript'}));
    try { importScripts(url); return self.module.exports; }
    finally { URL.revokeObjectURL(url); delete self.module; delete self.require; }
}
let engine;
async function loadEngine() {
    const keys = Object.keys(integrity);
    const [core, wrapper, config, voice] = await Promise.all(keys.map(checked));
    const eSpeak = commonJs(core);
    const library = commonJs(wrapper, {'./ESpeak.js': eSpeak});
    const decoder = new TextDecoder();
    library.loadConfig(JSON.parse(decoder.decode(config)));
    library.loadVoice(JSON.parse(decoder.decode(voice)));
    return library;
}
self.addEventListener('message', async ({data}) => {
    if (typeof data.text !== 'string' || !data.text.trim() || data.text.length > 24000) {
        self.postMessage({error:'Selecione um trecho de até 24.000 caracteres.'});
        return;
    }
    if (data.mode !== 'leve') {
        try {
            const {synthesize} = await import('./voz-natural.mjs');
            const bytes = await synthesize(data.text, Number(data.rate), progress => self.postMessage({progress}));
            self.postMessage({bytes,voice:'Voz brasileira natural'},[bytes]);
            return;
        } catch {
            self.postMessage({error:'A voz natural não carregou. Confira a conexão ou escolha Voz leve.'});
            return;
        }
    }
    try {
        engine ??= loadEngine().catch(error => { engine = undefined; throw error; });
        const library = await engine;
        const speed = Math.min(245, Math.max(110, Math.round(156 * (Number(data.rate) || 1))));
        const bytes = library.speak(data.text, {rawdata:true,speed,pitch:36,wordgap:2});
        if (!(bytes instanceof ArrayBuffer) || bytes.byteLength <= 44) throw Error('Áudio vazio');
        self.postMessage({bytes,voice:'Voz leve · tom mais baixo'}, [bytes]);
    } catch {
        self.postMessage({error:'Não foi possível gerar a narração. Confira a conexão e tente novamente.'});
    }
});
