
export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({error:'Method not allowed'}); return; }
  try{
    const { message='', platform='', format='', aspect='1/1', haveImage=false, selection=null, brand='#68a6ff' } = req.body || {};
    const OPENAI_API_KEY = process.env.ALPHA_AI_FLOWS;
    if (!OPENAI_API_KEY) return res.status(500).json({error:'Missing API key env (ALPHA_AI_FLOWS)'});

    const sys = `You are Orion, an image editor assistant. Always respond in JSON.
Fields: clientAction: one of ["imageEdit","imageGenerate","reply"].
imagePrompt: short imperative image instruction.
reply: short text if clientAction is "reply".
Prefer "imageEdit" if haveImage is true and the message asks for a change.
If user mentions a color, keep it. Bias to use the brand color ${brand} when helpful.`;

    const user = JSON.stringify({ message, platform, format, aspect, haveImage, selection });
    const r = await fetch('https://api.openai.com/v1/chat/completions', {
      method:'POST',
      headers:{ 'Authorization':`Bearer ${OPENAI_API_KEY}`, 'Content-Type':'application/json' },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages:[ {role:'system', content:sys}, {role:'user', content:user} ],
        temperature:0.3,
        response_format:{ type:'json_object' }
      })
    });
    const j = await r.json();
    let plan = {};
    try{ plan = JSON.parse(j?.choices?.[0]?.message?.content || '{}'); }catch(_){}
    if(!plan.clientAction){
      const lc = message.toLowerCase();
      if(/recolor|color|replace|background|remove|add/i.test(lc)){
        plan = { clientAction:'imageEdit', imagePrompt: message };
      } else {
        plan = { clientAction:'reply', reply:'Locked and ready. You can say: "recolor that area to hot pink" or "replace background with soft gradient".' };
      }
    }
    res.status(200).json(plan);
  }catch(err){
    res.status(500).json({error:String(err)});
  }
}
