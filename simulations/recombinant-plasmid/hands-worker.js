/* Hand tracking off the main thread: MediaPipe GestureRecognizer in a module worker.
   The page sends one camera frame at a time (an ImageBitmap) and waits for the answer before
   sending the next, so frames never queue and the 3D view and the mouse keep the main thread.
   Nothing here touches the network until the page posts 'init', which only happens after the
   student turns hand control on. */
let vision = null, files = null, rec = null, delegate = '', cfg = null;

/* MediaPipe Tasks 1.2.x batches usage counters (task name, timings; no images) and POSTs them to
   odml.pa.googleapis.com once a minute, with no option to turn it off. The consent card promises that
   nothing leaves the device, so that one host is answered here, locally, and nothing is sent. */
const TELEMETRY = /^https:\/\/odml\.pa\.googleapis\.com\//;
const netFetch = self.fetch.bind(self);
self.fetch = (input, init) => {
  const url = typeof input === 'string' ? input : (input && input.url) || String(input);
  return TELEMETRY.test(url) ? Promise.resolve(new Response(null, {status: 204})) : netFetch(input, init);
};

/* The library loads its wasm loader through self.import when importScripts is unavailable (module workers)
   and clears self.ModuleFactory after each recognizer it builds. A second import of the same module is
   served from the module cache and does not run again, so the factory is put back from its default export. */
self.import = async url => {
  const mod = await import(url);
  if (!self.ModuleFactory && mod && mod.default) self.ModuleFactory = mod.default;
};

async function create(d){
  const r = await vision.GestureRecognizer.createFromOptions(files, {
    baseOptions: {modelAssetPath: cfg.model, delegate: d},
    runningMode: 'VIDEO', numHands: cfg.numHands,
    minHandDetectionConfidence: 0.6, minHandPresenceConfidence: 0.6, minTrackingConfidence: 0.5,
  });
  if (rec){ try { rec.close(); } catch (e){} }
  rec = r; delegate = d;
}

function pack(res){
  if (!res) return null;
  return (res.landmarks || []).map((lm, i) => {
    const g = res.gestures && res.gestures[i] && res.gestures[i][0];
    const h = res.handedness && res.handedness[i] && res.handedness[i][0];
    return {
      landmarks: lm.map(p => ({x: p.x, y: p.y, z: p.z})),
      world: res.worldLandmarks && res.worldLandmarks[i] ? res.worldLandmarks[i].map(p => ({x: p.x, y: p.y, z: p.z})) : null,
      handedness: h ? h.categoryName : '', hscore: h ? h.score : 1,
      gesture: g ? g.categoryName : 'None',
      score: g ? g.score : 0,
    };
  });
}

self.onmessage = async (ev) => {
  const m = ev.data || {};
  if (m.type === 'init'){
    cfg = m;
    try {
      vision = await import(`${m.base}/vision_bundle.mjs`);
      // true: the ES-module build of the wasm loader, the one that works inside a module worker
      files = await vision.FilesetResolver.forVisionTasks(`${m.base}/wasm`, true);
    } catch (e){ self.postMessage({type: 'error', where: 'load', msg: String(e && e.message || e)}); return; }
    for (const d of m.delegates){
      try { await create(d); self.postMessage({type: 'ready', delegate}); return; }
      catch (e){ /* try the next delegate */ }
    }
    self.postMessage({type: 'error', where: 'create', msg: 'no delegate'});
  } else if (m.type === 'frame'){
    let res = null;
    const t0 = performance.now();
    try { res = rec ? rec.recognizeForVideo(m.bitmap, m.ts) : null; } catch (e){ res = null; }
    const ms = performance.now() - t0;
    try { m.bitmap.close(); } catch (e){}
    self.postMessage({type: 'result', id: m.id, ms, hands: pack(res)});
  } else if (m.type === 'hands'){
    cfg.numHands = m.numHands;
    try { rec.setOptions({numHands: m.numHands}); } catch (e){}
  } else if (m.type === 'delegate'){
    let err = '';
    try { await create(m.delegate); } catch (e){ err = String(e && e.message || e); /* keep the one we have */ }
    self.postMessage({type: 'ready', delegate, err});
  } else if (m.type === 'close'){
    try { rec && rec.close(); } catch (e){}
    rec = null;
    self.close();
  }
};
