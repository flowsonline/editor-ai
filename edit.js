
export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({error:'Method not allowed'}); return; }
  try {
    const { mode='generate', prompt='', srcUrl='', maskDataUrl=null, sizeFromAR='1/1' } = req.body || {};
    const OPENAI_API_KEY = process.env.ALPHA_AI_FLOWS;
    if (!OPENAI_API_KEY) return res.status(500).json({error:'Missing API key env (ALPHA_AI_FLOWS)'});

    const size = sizeFromAR==='9/16' ? '1024x1792' : (sizeFromAR==='16/9' ? '1792x1024' : '1024x1024');

    if (mode === 'generate') {
      const gen = await fetch('https://api.openai.com/v1/images/generations', {
        method:'POST',
        headers:{ 'Authorization':`Bearer ${OPENAI_API_KEY}`, 'Content-Type':'application/json' },
        body: JSON.stringify({ model:'gpt-image-1', prompt, size })
      });
      const gj = await gen.json();
      const b64 = gj?.data?.[0]?.b64_json;
      if(!b64) return res.status(500).json({error:'No image'});
      return res.status(200).json({ url: `data:image/png;base64,${b64}` });
    }

    // Edit path
    // Resolve image buffer
    let imgBuf;
    if (srcUrl.startsWith('data:')) {
      imgBuf = Buffer.from(srcUrl.split(',')[1], 'base64');
    } else {
      const b = await fetch(srcUrl); const arr = await b.arrayBuffer(); imgBuf = Buffer.from(arr);
    }
    const form = new FormData();
    form.append('model','gpt-image-1');
    form.append('prompt', prompt || 'Edit the image according to instructions.');
    form.append('size', size);
    form.append('image', new Blob([imgBuf], { type:'image/png' }), 'image.png');

    if (maskDataUrl && maskDataUrl.startsWith('data:')) {
      const maskBuf = Buffer.from(maskDataUrl.split(',')[1], 'base64');
      form.append('mask', new Blob([maskBuf], { type:'image/png' }), 'mask.png');
    }

    const r = await fetch('https://api.openai.com/v1/images/edits', {
      method:'POST',
      headers:{ 'Authorization':`Bearer ${OPENAI_API_KEY}` },
      body: form
    });
    const j = await r.json();
    const b64 = j?.data?.[0]?.b64_json;
    if(!b64) return res.status(500).json({error:'No image from edit', details:j});
    return res.status(200).json({ url: `data:image/png;base64,${b64}` });
  } catch (err) {
    res.status(500).json({error:String(err)});
  }
}
