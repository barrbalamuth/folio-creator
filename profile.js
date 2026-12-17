const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const lum=h=>{const c=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(v=>v<=.03928?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]};
const onc=h=>lum(h)>.42?'#111111':'#ffffff';
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2400)};
const LOGO='<img src="folio.svg" width="22" height="22" alt="">';
const I=d=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON={instagram:I('<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.3" cy="6.7" r=".9" fill="currentColor"/>'),tiktok:I('<path d="M14 3v11.5a3.5 3.5 0 1 1-3.5-3.5"/><path d="M14 3c.6 2.6 2.4 4.2 5 4.4"/>'),youtube:I('<rect x="2.5" y="5.5" width="19" height="13" rx="4"/><path d="M10 9.2v5.6l4.8-2.8z" fill="currentColor" stroke="none"/>'),x:I('<path d="M4 4l16 16M20 4L4 20"/>'),threads:I('<circle cx="12" cy="12" r="8.5"/><path d="M15 10c-.5-2-4.5-2.5-5 .5S14 13 14 15s-3 2.5-4 1"/>'),spotify:I('<circle cx="12" cy="12" r="9"/><path d="M7.5 9.5c3-1 6.5-.6 9 .8M8 12.5c2.5-.7 5-.4 7 .7M8.5 15.3c2-.5 3.7-.3 5.2.5"/>'),linkedin:I('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 10v6M8 7.5v.01M12 16v-3.5a2 2 0 0 1 4 0V16M12 10v6"/>'),substack:I('<path d="M5 5h14M5 9h14M5 13h14v7l-7-3.5L5 20z"/>'),link:I('<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>')};
const SN={instagram:'Instagram',tiktok:'TikTok',youtube:'YouTube',x:'X',threads:'Threads',spotify:'Spotify',linkedin:'LinkedIn',facebook:'Facebook',pinterest:'Pinterest',twitch:'Twitch',soundcloud:'SoundCloud',substack:'Substack'};
const EXAMPLE={name:'Rae Okafor',handle:'raecooks',bio:'Weeknight recipes for tiny kitchens. New sheet-pan video every Thursday.',avatar:'images/pasta.webp',source:'example',
 links:[{t:'Sheet-pan dinners, the full series',u:'https://example.com/raecooks/1'},{t:'Small Kitchen newsletter',u:'https://example.com/raecooks/2'},{t:'My knife and pan kit',u:'https://example.com/kit'},{t:'Small-kitchen pantry list',u:'https://example.com/pantry'},{t:'Brand partnerships',u:'https://example.com/work'}],
 socials:[{p:'instagram',url:'https://example.com/raecooks/3'},{p:'tiktok',url:'https://example.com/raecooks/4'},{p:'youtube',url:'https://example.com/raecooks/1'}]};

function qFor(t){const s=t.replace(/^(my|the|our)\s+/i,'');return /newsletter/i.test(t)?'Do you have a newsletter?':/partner|work with|collab|booking/i.test(t)?'How can brands work with you?':/shop|store|merch|kit/i.test(t)?`Where can I get your ${s.toLowerCase()}?`:`Where can I find ${s.toLowerCase()}?`}


Object.assign(ICON,{
  facebook:I('<path fill="currentColor" stroke="none" d="M14.4 22v-9h3l.45-3.5h-3.46V7.3c0-1 .28-1.7 1.73-1.7H18V2.4c-.35-.04-1.49-.14-2.82-.14-2.8 0-4.7 1.7-4.7 4.84v2.4H7.3V13h3.18v9z"/>'),
  apple_music:I('<path d="M9 17V6l11-2v11M9 9l11-2"/><ellipse cx="6.1" cy="18" rx="2.9" ry="2.3"/><ellipse cx="17.1" cy="16" rx="2.9" ry="2.3"/>'),
  arrow:I('<path d="M4 12h16m-7-7 7 7-7 7"/>'),go:I('<path d="M5 19 19 5H7m12 0v12"/>'),
  back:I('<path d="M20 12H4m7-7-7 7 7 7"/>'),close:I('<path d="m6 6 12 12M18 6 6 18"/>'),
  check:I('<path d="m5 12 5 5 9-10"/>'),plus:I('<path d="M4 12h16M12 4v16"/>'),
  expand:I('<path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5"/>'),
  fingerprint:I('<path d="M3 11a9 9 0 0 1 18 1v3M3.5 15v2m3.3 3Q8 17 8 12a4 4 0 0 1 8 0q0 5-1.5 9M12 12q0 5-1.5 9M20 18l-.5 1"/>'),
  ask:I('<path d="M12 2Q13 11 22 12 13 13 12 22 11 13 2 12 11 11 12 2Z"/>'),
  up:I('<path d="M12 20V4m-7 7 7-7 7 7"/>'),down:I('<path d="M12 4v16m-7-7 7 7 7-7"/>'),
  undo:I('<path d="m8 4-5 5 5 5M3 9h11a6 6 0 0 1 0 12h-3"/>'),
  eye:I('<path d="M2 12C6 3 18 3 22 12 18 21 6 21 2 12Z"/><circle cx="12" cy="12" r="3"/>')
})
SN.apple_music='Apple Music'
const icon = n => Object.hasOwn(ICON,n) ? ICON[n] : ICON.link
const themes={
  Ink:['#161618','#fff','#29292d','#ffffff','Inter'],
  Bone:['#faf6ed','#372b20','#eee6d8','#372b20','Serif'],
  Moss:['#143c30','#f8ffe7','#d9ef9b','#183724','Serif'],
  Sky:['#deebff','#162b63','#2453e5','#ffffff','Inter'],
  Clay:['#81291c','#fff0dd','#f9cead','#651e15','Serif'],
  Snow:['#ffffff','#141419','#f0f0f4','#161618','Light']
}
const providers = {chatgpt:'ChatGPT',claude:'Claude',gemini:'Gemini',perplexity:'Perplexity'}
const providerLogo = key => `<img src="images/ai/${key}.svg" alt="${providers[key]}" width="24" height="24">`
const copy = value => structuredClone(value)
function webURL(value) {
  try {
    const u=new URL(value)
    return ['https:','http:'].includes(u.protocol) && u.hostname.includes('.') && !u.hostname.includes('..') && !u.username && !u.password ? u.href : ''
  } catch { return '' }
}
function asURL(input){
  const value=input.trim()
  if(!value||/[\s\\]/.test(value))return ''
  return webURL(/^[a-z][a-z0-9+.-]*:/i.test(value)?value:'https://'+value)
}
function media(src) {
  return /^images\/[a-z]+\.webp$/.test(src) ? src : webURL(src)
}
function picture(src,cls='',lazy=false) {
  return media(src)?`<img class="${cls}" alt="" src="${esc(media(src))}" fetchpriority="${cls==='art'?'high':'auto'}" ${lazy?'loading="lazy"':''} decoding="async" referrerpolicy="no-referrer">`:''
}
document.addEventListener('error',event=>{
  const img=event.target
  if(img instanceof HTMLImageElement){
    img.hidden=true
    if(img.classList.contains('art')) img.closest('header')?.classList.remove('has-art')
  }
},true)
const domain = u => webURL(u) ? new URL(u).hostname.replace(/^www\./,''):''
const initial = p => esc((p.name||p.handle||'F').trim().replace(/^@/,'').slice(0,1).toUpperCase())
const avatar = p => `<span class="portrait">${initial(p)}${picture(p.avatar)}</span>`
const linkIcon = (l,i) => `<span class="thumb">${icon('link')}${picture(l.image,'',i>3)}</span>`
const categories = [
  ['music',/music|album|single|spotify|listen|concert|lyrics|song|tour dates|vinyl/i],
  ['beauty',/beauty|skincare|makeup|cosmetics/i],['cooking',/recipes?|cooking|kitchen|dinner|pantry|pasta/i],
  ['photography',/photograph|photoshoot|portraits?|gallery/i],['running',/running|runners?|marathon|trail/i],
  ['design',/design|typography|branding/i],['fashion',/fashion|outfit|stylist|vintage|wardrobe/i],
  ['flowers',/flowers?|florist|bouquets?|floral/i],['surfing',/surfer|surfing|surf /i],
  ['film',/filmmaker|cinema|films?|documentary/i],['fitness',/fitness|exercise|workout/i],
  ['travel',/travel|hiking|itinerary|adventures?/i],['podcasting',/podcasts?|episodes?/i],
  ['writing',/newsletters?|writer|essays?|writing|books?|substack/i],['art',/\bart\b|painting|illustration/i],
  ['video',/videos?|youtube/i],['shopping',/\bshop\b|store|merch/i]
]
function topicsFor(p) {
  const text=[p.bio,...p.links.map(l=>l.t),...p.socials.filter(s=>s.on!==false).map(s=>s.p)].join(' ')
  return categories.filter(([,re])=>re.test(text)).map(([k])=>k).slice(0,6)
}
function makeDraft(d,theme='Ink'){
  const p={name:d.name||'',handle:d.handle||'',avatar:d.avatar||'',bio:d.bio||'',source:d.source||'',
    links:(d.links||[]).map(l=>({...l,d:l.d||''})),socials:(d.socials||[]).map(s=>({...s,on:true}))}
  const suggested=topicsFor(p)
  return {page:p,original:d.source?copy(d):null,look:{theme,font:themes[theme][4],btn:'soft',cover:d.appearance?.cover||d.avatar||p.links.find(l=>l.image)?.image||''},
    ai:{answer:'',topics:suggested.slice(0,2),sugTopics:suggested,alias:p.handle?'@'+p.handle:'',qs:p.links.slice(0,3).map(l=>({q:qFor(l.t),src:l.t,a:''}))}}
}
function setTheme(d,key) { d.look.theme=key;d.look.font=themes[key][4] }
function safeHex(value, fallback) {return /^#[\da-f]{6}$/i.test(value)?value:fallback}
function themeColors(d,original) {
  if(!original)return themes[d.look.theme]||themes.Ink
  const a=d.original?.appearance||{},bg=safeHex(a.background,'#eeeff2'),button=safeHex(a.button,'#ffffff')
  return [bg,safeHex(a.color,onc(bg)),button,onc(button),'Inter']
}
function pageView(d,{original=false,interactive=false,limit=Infinity}={}) {
  const p=original?d.original:d.page
  if(!p)return ''
  const [bg,fg,btn,btnText]=themeColors(d,original)
  const photo=original?p.appearance?.cover:d.look.cover
  const font=original?'Inter':d.look.font
  const social=(p.socials||[]).filter(s=>s.on!==false)
  const links=p.links||[]
  const element=(url,cls,label,markup)=>interactive&&webURL(url)
    ?`<a href="${esc(webURL(url))}" class="${cls}" target="_blank" rel="noopener noreferrer" aria-label="${esc(label)}">${markup}</a>`
    :`<span class="${cls}">${markup}</span>`
  return `<div class="folio-page ${original?'old':'fresh'}" data-font="${esc(font)}" data-shape="${original?'source':esc(d.look.btn)}"
    style="--page:${bg};--txt:${fg};--key:${btn};--onkey:${btnText}">
    <div class="paper">
      <header class="${media(photo)?'has-art':''}">${picture(photo,'art')}
        <div class="identity">${original||!media(photo)?avatar(p):''}
          <h2>${esc(p.name||p.handle||'Your name')}</h2>
          ${p.bio?`<p>${esc(p.bio)}</p>`:''}
          ${social.length?`<div class="handles">${social.map(s=>element(s.url,'social-icon',SN[s.p]||s.p,icon(s.p))).join('')}</div>`:''}
        </div>
      </header>
      <div class="bio-links">
        ${links.slice(0,limit).map((l,i)=>`${l.group&&l.group!==links[i-1]?.group?`<div class="group-title">${esc(l.group)}</div>`:''}
          ${element(l.u,'bio-link',l.t,`${!original||l.image?linkIcon(l,i):''}<span>${esc(l.t||domain(l.u)||'New link')}${l.d?`<small>${esc(l.d)}</small>`:''}</span>${original?'':icon('go')}`)}`).join('')}
        ${!links.length&&!social.length?`<p class="no-links">${original?'No public links found':'Add a link to get started'}</p>`:''}
      </div>
      ${!original?`<small class="page-sign">${LOGO} Folio</small>`:''}
    </div>
    ${!original?`<form class="ask-bar"><label>${icon('ask')}<input placeholder="Ask ${esc((p.name||'me').split(' ')[0])} anything…" aria-label="Ask about this page" ${interactive?'':'tabindex="-1" disabled'}></label><button aria-label="Ask" ${interactive?'':'tabindex="-1" disabled'}>${icon('up')}</button></form>`:''}
  </div>`
}
function compareView(d,live=false) {
  const source=d.original
  function pane(old) {
    const title=old?`<span class="source-label">${icon('link')}${esc(source.source==='example'?'Original':source.source)}</span>`:`<span class="new-label">${LOGO} Your Folio <small>Optimized for AI search</small></span>`
    return `<div class="page-column"><div class="page-label">${title}</div>
      <div class="page-frame" data-frame="${old?'original':'new'}">
        ${pageView(d,{original:old,limit:5})}
        <button class="inspect" data-inspect="${old?'original':'new'}" aria-label="Expand ${old?'original page':'your Folio'}">${icon('expand')}</button>
      </div></div>`
  }
  return `<div class="compare ${!source?'solo':''}">${source?pane(true)+`<span class="bridge">${icon('arrow')}</span>`:''}${pane(false)}</div>
    ${source&&live?`<p class="compare-note">${webURL(source.sourceUrl)?`Original reconstructed from <a href="${esc(webURL(source.sourceUrl))}" target="_blank" rel="noopener noreferrer">${esc(source.source)} ${icon('go')}</a>`:'Sample profile · Select either page to expand'}</p>`:''}`
}
function palette(d) {
  return `<div class="palette" role="group" aria-label="Choose a theme">${Object.entries(themes).map(([k,[bg,fg,btn]])=>
    `<button type="button" data-theme="${k}" aria-pressed="${d.look.theme===k}" style="--swatch:${bg};--inklet:${fg};--stripe:${btn}">
      <span><i></i><b></b><b></b>${icon('check')}</span>${k}</button>`).join('')}</div>`
}
function readiness(d){
  const p=d.page,a=d.ai
  const checks=[
    [!!p.name.trim()&&!!p.handle,'Name and handle'],
    [(a.answer||p.bio).trim().length>=30,'A clear introduction'],
    [a.topics.length>=2,'Two or more topics'],
    [p.socials.some(s=>s.on&&webURL(s.url)),'Connected accounts'],
    [p.links.some(l=>webURL(l.u)&&l.t?.trim()&&l.d?.trim()),'Descriptive links'],
    [a.qs.some(q=>q.q.trim()&&q.a.trim()),'Answered questions']
  ]
  return {checks,total:checks.filter(([v])=>v).length}
}
function localAnswer(d,key) {
  const {page:p,ai:a}=d
  const links=p.links.filter(l=>l.t&&webURL(l.u))
  const list=items=>new Intl.ListFormat('en').format(items)
  const platforms=list(p.socials.filter(s=>s.on&&webURL(s.url)).slice(0,3).map(s=>SN[s.p]||s.p))
  const subject=p.name||p.handle||'This creator'
  const themes=list(a.topics.slice(0,3))
  const title=links[0]?.t.slice(0,100)
  const sentence=s=>s ? s.trim().replace(/([^.!?…])$/,'$1.') : ''
  const intro=sentence(a.answer||p.bio)
  const overview=themes?`${subject} shares content about ${themes}.`:''
  const feature=title?`The page features “${title}”${links[1]?' and “'+links[1].t.slice(0,85)+'”':''}.`:''
  const social=platforms?`Find ${subject} on ${platforms}.`:''
  const selfDescription=a.answer||!overview?intro:''
  const options={
    chatgpt:[selfDescription||overview,feature||social],
    claude:[intro||overview,sentence(a.qs.find(q=>q.a)?.a)||social||feature],
    gemini:[overview||intro,social||feature],
    perplexity:[feature, sentence(links[0]?.d)||selfDescription||overview||social]
  }
  return [...new Set(options[key].filter(Boolean))].join(' ')||intro||social||'Add your bio or a link to see a sample answer.'
}
function askPage(d,question) {
  const words=t=>t.toLowerCase().match(/[\p{L}\d]{3,}/gu)?.filter(w=>!['who','where','how','any','can','the','you','what','are','with','your','this','and','for','find'].includes(w)).map(w=>w.replace(/s$/,''))||[]
  const q=words(question).map(t=>({perform:'live',shows:'live',show:'live',song:'listen',music:'listen',release:'listen'}[t]||t))
  const entries=[...d.ai.qs.filter(e=>e.a).map(e=>({t:e.q,d:e.a,u:d.page.links.find(l=>l.t===e.src)?.u})),...d.page.links,...d.page.socials.filter(s=>s.on).map(s=>({t:SN[s.p]||s.p,u:s.url}))]
  const best=entries.map(l=>({l,score:words(l.t+' '+(l.d||'')).filter(w=>q.includes(w)).length})).sort((a,b)=>b.score-a.score)[0]
  if(best?.score)return best.l
  if(/who|about|known/i.test(question))return {d:localAnswer(d,'chatgpt')}
  return {d:'That isn’t on this page yet. Try asking about a link or social account.'}
}
