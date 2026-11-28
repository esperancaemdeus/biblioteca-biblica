const piperModule = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/vits-web@1.0.3/dist/piper-DeOu3H9E.js';
const phonemizerFiles = 'https://cdn.jsdelivr.net/npm/@diffusionstudio/piper-wasm@1.0.0/build/';
const ortFiles = 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.20.1/dist/';
const voice = 'https://huggingface.co/rhasspy/piper-voices/resolve/613b6e5ad36ddca4e70e171957291483dc244d9f/pt/pt_BR/faber/medium/pt_BR-faber-medium.onnx';
let engine;

async function loadVoice(progress) {
    const [piper, ort, configResponse] = await Promise.all([
        import(piperModule), import(ortFiles + 'ort.wasm.min.mjs'), fetch(voice + '.json')
    ]);
    if (!configResponse.ok) throw Error('Configuração indisponível');
    const config = await configResponse.json();
    ort.env.wasm.numThreads = 1;
    ort.env.wasm.wasmPaths = ortFiles;
    const cache = await caches.open('biblioteca-modelo-faber-v1').catch(() => null);
    let bytes;
    const saved = await cache?.match(voice);
    if (saved) bytes = await saved.arrayBuffer();
    else {
        const reply = await fetch(voice);
        if (!reply.ok) throw Error('Modelo indisponível');
        const reader = reply.body?.getReader();
        const total = Number(reply.headers.get('Content-Length')) || 0;
        if (!reader) bytes = await reply.arrayBuffer();
        else {
            const parts = [];
            let loaded = 0, lastUpdate = 0;
            while (true) {
                const {value,done} = await reader.read();
                if (done) break;
                parts.push(value); loaded += value.length;
                if (loaded - lastUpdate > 1000000) {
                    lastUpdate = loaded;
                    progress(total ? 'Baixando a voz brasileira… ' + Math.min(99,Math.round(loaded*100/total)) + '%' : 'Baixando a voz brasileira…');
                }
            }
            bytes = await new Blob(parts).arrayBuffer();
        }
    }
    progress('Preparando a voz brasileira…');
    let session;
    try { session = await ort.InferenceSession.create(bytes); }
    catch (error) { if (saved) await cache?.delete(voice).catch(() => {}); throw error; }
    if (!saved) await cache?.put(voice,new Response(bytes)).catch(() => {});
    const phonemes = [];
    const phonemizer = await piper.createPiperPhonemize({
        noInitialRun:true,
        locateFile: name => phonemizerFiles + 'piper_phonemize' + (name.endsWith('.wasm') ? '.wasm' : '.data'),
        print: message => {
            try {
                const {phoneme_ids:ids} = JSON.parse(message);
                if (Array.isArray(ids) && ids.length) phonemes.push(ids);
            } catch {}
        }
    });
    return {ort,config,session,phonemizer,phonemes};
}

function chunks(text) {
    const result = [];
    // Preserve punctuation and the user's paragraph breaks without reading decorative symbols.
    const cleaned = text.normalize('NFC').replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu,'')
        .replace(/[“”«»]/gu,'"').replace(/…/gu,'...').replace(/[\t ]+/gu,' ');
    for (const paragraph of cleaned.split(/\n+/u)) {
        let segment = '';
        for (const word of paragraph.trim().split(/\s+/u)) {
            if (!word) continue;
            if (segment && segment.length + word.length > 300) {
                result.push({text:segment, pause:/[.!?;:]$/.test(segment) ? .24 : .07});
                segment = '';
            }
            segment += (segment ? ' ' : '') + word;
            if (segment.length >= 145 && /[.!?;:]$/.test(segment)) {
                result.push({text:segment,pause:.24});
                segment = '';
            }
        }
        if (segment) result.push({text:segment,pause:.34});
        else if (result.length) result.at(-1).pause = .34;
    }
    return result;
}

function softenFrame(source, sampleRate) {
    let peak = 0;
    for (const value of source) if (Number.isFinite(value)) peak = Math.max(peak,Math.abs(value));
    if (peak < .0001) return new Float32Array();
    // Keep room around consonants. Fade only the boundaries, not the words.
    let start = 0, end = source.length;
    const threshold = Math.max(.0005, peak*.009);
    while (start < end && Math.abs(source[start]) < threshold) start++;
    while (end > start && Math.abs(source[end-1]) < threshold) end--;
    const margin = Math.round(sampleRate*.045);
    const frame = Float32Array.from(source.subarray(Math.max(0,start-margin),Math.min(source.length,end+margin)), value => Number.isFinite(value) ? value : 0);
    const fade = Math.max(1,Math.min(Math.round(sampleRate*.012),Math.floor(frame.length/2)));
    for (let i = 0; i < fade; i++) {
        frame[i] *= i/fade;
        frame[frame.length-1-i] *= i/fade;
    }
    return frame;
}

function narrationGain(frames) {
    let peak = 0, square = 0, active = 0;
    for (const frame of frames) for (const sample of frame) {
        const magnitude = Math.abs(sample);
        peak = Math.max(peak,magnitude);
        if (magnitude >= .012) { square += sample*sample; active++; }
    }
    if (!active || !peak) throw Error('A voz não produziu áudio');
    // One gain for the entire reading, with headroom and no hard clipping.
    return Math.min(1.3,.89/peak,.18/Math.sqrt(square/active));
}

function wav(frames, sampleRate) {
    const count = frames.reduce((total,frame) => total + frame.length,0);
    const buffer = new ArrayBuffer(44 + count * 2);
    const data = new DataView(buffer);
    data.setUint32(0,0x52494646);
    data.setUint32(4,buffer.byteLength-8,true);
    data.setUint32(8,0x57415645);
    data.setUint32(12,0x666d7420);
    data.setUint32(16,16,true);
    data.setUint16(20,1,true);
    data.setUint16(22,1,true);
    data.setUint32(24,sampleRate,true);
    data.setUint32(28,2*sampleRate,true);
    data.setUint16(32,2,true);
    data.setUint16(34,16,true);
    data.setUint32(36,0x64617461);
    data.setUint32(40,count*2,true);
    const gain = narrationGain(frames);
    let position = 44;
    for (const frame of frames) for (const value of frame) {
        data.setInt16(position, Math.max(-32768, Math.min(32767, Math.round(value*gain*32767))),true);
        position += 2;
    }
    return buffer;
}

export async function synthesize(text, rate, progress, pause = 1) {
    engine ??= loadVoice(progress).catch(error => { engine = undefined; throw error; });
    const {ort,config,session,phonemizer,phonemes} = await engine;
    const frames = [];
    const pieces = chunks(text);
    const sampleRate = config.audio.sample_rate;
    const scales = [config.inference.noise_scale*.9,config.inference.length_scale*1.07/Math.max(.75,Math.min(1.3,rate || 1)),config.inference.noise_w*.9];
    if (!pieces.length) throw Error('Texto sem conteúdo narrável');
    for (const [index,piece] of pieces.entries()) {
        progress('Narrando trecho ' + (index+1) + ' de ' + pieces.length + '…');
        phonemes.length = 0;
        phonemizer.callMain(['-l',config.espeak.voice,'--input',JSON.stringify([{text:piece.text}]),'--espeak_data','/espeak-ng-data']);
        if (!phonemes.length) throw Error('Texto sem fonemas');
        for (const ids of phonemes) {
            const input = new ort.Tensor('int64',BigInt64Array.from(ids,BigInt),[1,ids.length]);
            const input_lengths = new ort.Tensor('int64',BigInt64Array.of(BigInt(ids.length)),[1]);
            const inputs = {input,input_lengths,scales:new ort.Tensor('float32',Float32Array.from(scales),[3])};
            if (session.inputNames.includes('sid')) inputs.sid = new ort.Tensor('int64',BigInt64Array.of(0n),[1]);
            const {output} = await session.run(inputs);
            frames.push(softenFrame(output.data,sampleRate), new Float32Array(Math.round(sampleRate*.16)));
        }
        frames.pop();
        frames.push(new Float32Array(Math.round(sampleRate*piece.pause*Math.max(.65,Math.min(1.6,pause || 1)))));
    }
    return wav(frames,sampleRate);
}
