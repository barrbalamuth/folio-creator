
const root=$('root'),popup=$('popup'),account=window.FolioAccount
let draft=null, user=null, screen='home', historyStack=[], activeTab='profile', engine='chatgpt'
let pending=null, results={}, available=[],dirty=false, revision=0, saving=null, saveTimer, loadFailed=false
const readLocal=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}}
const localKey='folio-v3'
const writeLocal=(key,data)=>{try{data?localStorage.setItem(key,JSON.stringify(data)):localStorage.removeItem(key);return true}catch{return false}}
const count=(n,s)=>`${n} ${s}${n===1?'':'s'}`
const action=(id,label,cls='action')=>`<button type="button" class="${cls}" data-do="${id}">${label}</button>`
const backButton=()=>action('back',icon('back')+' Back','subtle')
const logo=`<button class="wordmark" data-do="home">${LOGO}Folio</button>`
function wrap(content,step=0) {
  return `<div class="studio">
    <header class="mast">${logo}
    ${step?`<nav class="progress" aria-label="Setup progress">${['Design','AI profile','Save'].map((k,i)=>`
      <button data-do="${i===0?'look':i===1?'ai':'save'}" ${i>=step?'disabled':''} ${i+1===step?'aria-current="step"':''}>
        <span>${i+1<step?icon('check'):i+1}</span>${k}</button>`).join('')}</nav>`:''}
    ${action(user?'account':'login',user?'Account':'Sign in','outline')}</header>
    <main class="stage-${esc(screen)}">${content}</main></div>`
}
function render(next,scroll=true){
  if(popup.open)popup.close()
  screen=next
  if(scroll)window.scrollTo(0,0)
  if(next==='home') {
    mountLanding(root,{
      logo:LOGO,icons:ICON,example:EXAMPLE,onImport:runImport,
      onExample:(profile,theme)=>begin(profile,theme),
      onBlank:()=>begin({links:[],socials:[]},'Sky')
    })
    addStory()
  }else if(next==='look')root.innerHTML=wrap(design(),1)
  else if(next==='ai')root.innerHTML=wrap(aiSetup(),2)
  else if(next==='save')root.innerHTML=wrap(createScreen(),3)
  else if(next==='editor')root.innerHTML=wrap(editor())
  if(scroll && next!=='home'){
    const h=root.querySelector('h1')
    if(h){h.tabIndex=-1;h.focus({preventScroll:true})}
  }
}
function begin(data,theme='Ink'){
  bindDraft('new')
  draft=makeDraft(data,theme)
  followUp=false;backToEditor=false
  engine='chatgpt';results={};historyStack=[];activeTab='profile'
  render('look')
}
async function runImport(input){
  if(!input)return begin(storyData,'Ink')
  const controller=new AbortController()
  pending=controller
  const timeout=setTimeout(()=>controller.abort(),20000)
  screen='loading'
  window.scrollTo(0,0)
  root.innerHTML=wrap(`<section class="loading"><div class="turn">${LOGO}</div>
    <h1>Reading <em>your page.</em></h1><p class="lead" role="status">Looking for links, photos and accounts on ${esc(input.replace(/^https?:\/\//,'').split(/[/?#]/)[0])}…</p>
    ${action('cancel','Cancel','subtle')}</section>`)
  try {
    const response=await fetch('/api/import?url='+encodeURIComponent(input),{signal:controller.signal})
    const data=await response.json().catch(()=>({}))
    if(!response.ok||!Array.isArray(data.links)||!Array.isArray(data.socials))throw Error(data.error||'This page didn’t return any links.')
    if(pending!==controller)return
    const assets=[...new Set([data.avatar,data.appearance?.cover,...data.links.slice(0,4).map(l=>l.image)].filter(media))]
    if(assets.length){
      root.querySelector('[role=status]').textContent='Preparing your preview with '+count(data.links.length,'link')+' and '+count(data.socials.length,'account')+'…'
      const ready=assets.map(src=>{
        const img=new Image()
        img.referrerPolicy='no-referrer'
        img.src=src
        return img.decode()
      })
      await Promise.race([Promise.allSettled(ready),new Promise(resolve=>setTimeout(resolve,2400))])
    }
    if(pending===controller)begin(data)
  }catch(error){
    if(pending!==controller)return
    render('home')
    const field=$('impu')
    field.value=input;field.setAttribute('aria-invalid','true')
    $('err').textContent=error.name==='AbortError'?'The page took too long. Try again or start from scratch.':error.message
    $('err').insertAdjacentHTML('beforeend',action('manual','Paste links manually '+icon('arrow'),'text-link'))
    $('err').hidden=false
    field.focus()
  }finally{
    clearTimeout(timeout)
    if(pending===controller)pending=null
  }
}
function manualLinks(){
  const p=screen==='look'?draft.page:null
  const lines=(p?.links||[]).map(l=>l.t+' '+l.u).join('\n')
  displayPopup(`<h2>Paste your links</h2>
    <p>Use one link per line, up to 80. You can add a title before each address.</p>
    <form id="paste-form">
      <label class="field">Your name<input type="text" name="name" value="${esc(p?.name)}" maxlength="90" placeholder="Name or creator handle" required></label>
      <label class="field">Links<textarea name="links" spellcheck="false" autocapitalize="off" maxlength="120000" rows="5" required placeholder="My shop example.com/shop&#10;youtube.com/@mychannel">${esc(lines)}</textarea></label>
      <p role="alert" class="auth-error"></p>
      <button class="action">Preview my page ${icon('arrow')}</button>
    </form>`,'choice')
  popup.querySelector('input').focus()
}
function pasteLinks(form){
  const name=form.elements.name.value.trim()
  if(!name)return dialogError('Add your name to continue.')
  const links=[],seen=new Set()
  const rows=form.elements.links.value.split(/\r?\n/)
  for(const [i,text] of rows.entries()){
    const line=text.trim()
    if(!line)continue
    const split=line.match(/^(?:(.*?)\s+)?(\S+)$/)
    const u=asURL(split[2])
    if(!u)return dialogError('Check line '+(i+1)+'. End it with a link like example.com/shop.')
    if(seen.has(u))continue
    seen.add(u)
    const t=split[1]?.replace(/\s*[-–—:|]$/,'').trim()||domain(u)
    links.push({t,u})
    if(links.length>80)return dialogError('Please enter up to 80 links.')
  }
  if(!links.length)return dialogError('Paste at least one link.')
  begin({name,handle:name.toLowerCase().replace(/[^a-z0-9_.-]/g,''),links,socials:[]},screen==='look'?draft.look.theme:'Sky')
}
function design(){
  const p=draft.page
  return `<div class="stage-grid">
    <div class="left-flow">${backButton()}
      <div class="intro-part">
        <h1>Make it <em>yours.</em></h1>
        <p class="lead">${!draft.original?(p.links.length?`You added ${count(p.links.length,'link')}. Pick a theme to see how they look.`:'Add a name and choose a theme to start your page.'):`${p.source==='example'?'Try this example with':'We brought over'} ${count(p.links.length,'link')} and ${count(p.socials.length,'account')}. ${draft.original.truncated?'We imported the first 80 links.':'Pick a theme to see how they look.'}`}</p>
        <p class="ai-why"><b>Optimized for AI search.</b> Unlike a plain link in bio, Folio writes your page so ChatGPT, Claude and Gemini can understand it, which helps brands that ask AI who to hire find you.</p>
      </div>
      ${!draft.original?`<div class="manual-fields"><label class="field">Your name<input type="text" id="new-name" maxlength="90" placeholder="Name or creator handle" value="${esc(p.name)}"></label>${action('manual',icon('link')+(p.links.length?' Edit pasted links':' Paste a list of links'),'text-link')}</div>`:''}
      <div class="theme-choice"><h3>Choose your theme</h3>${palette(draft)}</div>
      <div class="step-cta">${action('ai','Continue '+icon('arrow'))}<span>Next, see what AI search says about you</span></div>
    </div>
    <div class="stage-preview">${compareView(draft,true)}${aiProof(p)}</div>
  </div>`
}
// Shows what the theme step is for: the page on one side, the page being cited
// in an AI answer on the other. Built from the creator's own details.
function aiProof(p){
  const name=(p.name||'').trim()||'You'
  const first=name.split(' ')[0]
  const bio=(p.bio||'').trim().replace(/\s+/g,' ')
  const pick=(p.links||[]).find(l=>l.t)?.t
  const lead=bio?`${esc(name)}: ${esc(bio.length>140?bio.slice(0,137).replace(/\s+\S*$/,'')+'…':bio)}`:`${esc(name)} shares their work and links on one page.`
  const more=pick?` Their page links to “${esc(pick)}” and how to get in touch.`:''
  const handle=(p.handle||first).toLowerCase().replace(/[^a-z0-9_.-]/g,'')
  return `<section class="ai-proof" aria-label="How Folio helps you show up in AI search">
    <div class="ai-proof-copy"><span class="ai-badge">Optimized for AI search</span>
      <p>Linktree shows people a list of buttons. Folio also writes your page so ChatGPT, Claude and Gemini can understand it, so when a brand asks AI who to work with, you can be the creator it names.</p></div>
    <div class="ai-answer" aria-hidden="true">
      <div class="ai-q"><img src="images/ai/chatgpt.svg" alt="">Which creators should we work with for our next campaign?</div>
      <p class="ai-a"><b>${lead}</b>${more}</p>
      <span class="ai-cite">${LOGO}folio · @${esc(handle)}</span>
    </div>
    <p class="ai-proof-note">Illustration of how an AI answer can cite your Folio page</p>
  </section>`
}
function aiFields(){
  const {ai:a,page:p}=draft
  return `<div class="ai-fields">
    <label class="field">How would you introduce yourself?
      <textarea id="about" maxlength="600" placeholder="What do you make, and who is it for?">${esc(a.answer)}</textarea>
    </label>
    ${p.bio?action('use-bio',icon('plus')+' Use my current bio','text-link'):''}
    <div><h3>What are you known for?</h3>
      <div id="topics">${topicList()}</div>
      <form id="topic-form"><input type="text" id="topic-input" aria-label="New topic" placeholder="Add a topic" maxlength="42"><button aria-label="Add topic">${icon('plus')}</button></form>
    </div>${accountsList()}</div>`
}
function topicList(){
  const a=draft.ai
  return [...new Set([...a.sugTopics,...a.topics])].map(t=>`<button class="topic" data-topic="${esc(t)}" aria-pressed="${a.topics.includes(t)}">${a.topics.includes(t)?icon('check'):icon('plus')}${esc(t)}</button>`).join('')
}
function accountsList(){
  return draft.page.socials.length?`<details class="accounts"><summary>Linked accounts <span id="connected">${draft.page.socials.filter(s=>s.on).length}</span></summary>
    ${draft.page.socials.map((s,i)=>`<label>${icon(s.p)}<span>${esc(SN[s.p]||s.p)}<small>${esc(s.url.replace(/^https?:\/\/(www\.)?/,''))}</small></span><input type="checkbox" data-social="${i}" ${s.on?'checked':''}></label>`).join('')}</details>`:''
}
function report(d,selected,live={},demo=false){
  const {page:p}=d,{checks,total}=readiness(d),match=live[selected]
  return `<div class="model-box">
    <div class="model-tabs" role="group" aria-label="AI platforms">${Object.entries(providers).map(([key,label])=>`
      <button data-engine="${key}" aria-label="${label}${live[key]?.summary?', live response':''}" ${live[key]?.summary?'class="live"':''} aria-pressed="${key===selected}">${providerLogo(key)}<span>${label}</span></button>`).join('')}</div>
    <div class="conversation">
      <div class="question">${avatar(p)}<span>Who is ${esc(p.name||p.handle||'this creator')}?</span></div>
      <div class="model-label">${providerLogo(selected)}${providers[selected]} <small>${match?.summary?'Model response':'Folio example'}</small></div>
      <p class="model-copy">${esc(match?.summary||localAnswer(d,selected))}</p>
      ${p.links.length?`<div class="citations">${p.links.filter(l=>webURL(l.u)).slice(0,3).map((l,i)=>`<span>${linkIcon(l,i)}${esc(domain(l.u)==='example.com'?l.t:domain(l.u))}</span>`).join('')}</div>`:''}
      <p class="disclaimer">${match?.summary?`Based on the profile sent to ${esc(match.model)}. A model response can differ from a public search.`:'Illustrative answer based on your page. No live search was run.'}</p>
      ${match?.error?`<p class="error-text">${esc(match.error)}</p>`:''}
      ${!demo&&available.length?action('review-live',(user?'Compare live summaries':'Save to compare live summaries')+' '+icon('arrow'),'text-link'):''}
    </div>
    <details class="checklist"><summary>Profile completeness <span>${total} of ${checks.length}</span>
      <span class="meter">${checks.map((_,i)=>`<i class="${i<total?'met':''}"></i>`).join('')}</span></summary>
      <ul>${checks.map(([ok,k])=>`<li class="${ok?'met':''}">${ok?icon('check'):'○'}${k}</li>`).join('')}</ul></details>
    </div>`
}
function aiSetup(){
  return `<div class="stage-grid ai-stage">
    <div class="left-flow">${backButton()}<div class="intro-part"><h1>How AI <em>sees you.</em></h1>
      <p class="lead">This is what AI can say about you today. Add what you make and what you want to be hired for, and watch the answer improve.</p></div>
      ${aiFields()}<div class="step-cta">${action('save',user?'Review changes '+icon('arrow'):'Save my Folio '+icon('arrow'))}
      ${action('guest','Skip to editor','subtle')}</div>
    </div>
    <div class="report-column" id="analysis">${report(draft,engine,results)}</div>
  </div>`
}
function createScreen(){
  const p=draft.page
  return `<div class="stage-grid finish-grid">
    <div class="left-flow">${backButton()}
    <h1>Keep <em>your Folio.</em></h1>
    <p class="lead">${user?'Save your changes to your private account.':'Create an account to save your theme, links and AI profile. Come back with a passkey whenever you like.'}</p>
    <div class="draft-summary">${avatar(p)}<span><b>${esc(p.name||'Your page')}</b><small>${esc(draft.look.theme)} · ${count(p.links.length,'link')} · ${count(p.socials.filter(s=>s.on).length,'account')}</small></span></div>
    ${user?action('save-now','Save to my account '+icon('arrow')):`${action('register',icon('fingerprint')+' Create account with passkey')}
    <p class="micro">Use your device’s fingerprint, face unlock or PIN. Your draft stays private.</p>`}
    <p class="auth-error" role="alert"></p>
    <div class="secondary-row">${user?'':action('login','Sign in instead','text-link')}${action('guest','Continue to editor','subtle')}</div></div>
    <div class="stage-preview"><div class="finish-art">${[1,2,0].map(i=>`<div class="page-frame">${pageView({...draft,look:{...draft.look,theme:i?Object.keys(themes).filter(k=>k!==draft.look.theme)[i]:draft.look.theme}},{limit:4})}</div>`).join('')}</div></div></div>`
}
function displayPopup(html,cls=''){
  popup.className=cls
  popup.innerHTML=`<div class="sheet">${action('close',icon('close'),'close-icon')} ${html}</div>`
  popup.querySelector('.close-icon').ariaLabel='Close'
  if(!popup.open)popup.showModal()
}
let viewing
function inspect(d,original=false){
  viewing=d
  displayPopup(`${d.original?`<div class="segment">${['Original','Folio'].map((t,i)=>`<button data-side="${i}" aria-pressed="${i===0?original:!original}">${t}</button>`).join('')}</div>`:'<h2>Preview</h2>'}
   <div class="expanded-page">${pageView(d,{original,interactive:true})}</div>`,'preview-sheet')
}
popup.onclick=e=>{if(e.target===popup)popup.close()}
function dialogError(message){
  const el=(popup.open?popup:root).querySelector('.auth-error')
  if(el)el.textContent=message
  else toast(message)
}
// Signing in and choosing which page to edit are independent. Autosave can
// target an account only after restoring, creating or explicitly replacing it.
let destination='new', localVersion=null, review=false
function bindDraft(next){
  clearTimeout(saveTimer)
  destination=next
  localVersion=next==='device'?JSON.stringify(readLocal(localKey)):null
  dirty=false
  review=false
}
function attachAccount(result){
  if(destination==='device'&&JSON.stringify(readLocal(localKey))===localVersion)writeLocal(localKey,null)
  user=result
  bindDraft('account')
  render('editor')
}
async function auth(kind,button){
  if(!account?.supported())return dialogError('Passkeys need a supported browser on HTTPS. Open this page in Safari or Chrome, or continue on this device.')
  button.disabled=true
  try{
    if(kind==='register'){
      const original=draft
      const result=await account.register(draft.page.name||draft.page.handle||'My Folio',copy(draft))
      if(original!==draft){user=result;return render(screen,false)}
      if(followUp)activeTab='AI'
      attachAccount(result)
      if(followUp){followUp=false;askLive()}
      else toast('Your Folio is saved')
      return
    }
    const result=await account.login()
    if(!result)throw Error('Sign-in was canceled.')
    user=result
    if(pending){pending.abort();pending=null}
    if(screen==='home'||screen==='loading'){
      const guest=readLocal(localKey)
      if(!guest?.page)return restore(result.draft,'account')
      restore(guest,'device')
    }else render(screen,false)
    if(draft&&result.draft)chooseDraft()
  }catch(e){dialogError(e.message||'Couldn’t sign in. Try again.')}
  finally{button.disabled=false}
}
function restore(value,next){
  draft=copy(value);historyStack=[];activeTab='profile';results={}
  if(!draft?.page||!draft.ai||!draft.look){draft=null;render('home');toast('Couldn’t open this draft.');return}
  bindDraft(next)
  draft.look.cover??=draft.page.avatar
  draft.original??=null
  render('editor')
}
function status(text){if($('saved'))$('saved').textContent=text}
function chooseDraft(){
  const message=review?'Another tab or device changed your page. Opening the latest version discards your unsaved changes.':
    destination==='device'?'Your local draft stays on this device. Open your account page or keep editing this one.':
    'Open your saved page or keep editing this draft. Nothing changes in your account until you confirm.'
  displayPopup(`<h2>${review?'Review your changes':'Choose your draft'}</h2><p>${message}</p>
    ${action('restore','Open saved page')}${action('replace','Replace with this draft','outline')}
    ${review?action('keep-local','Save a copy on this device','text-link'):action('close','Keep editing','text-link')}
    <p class="auth-error" role="alert"></p>`,'choice')
}
function reviewChanges(){
  if(user)return chooseDraft()
  displayPopup(`<h2>Sign in again</h2><p>Your session ended. Sign in to compare your draft or save a copy on this device.</p>
    ${action('login','Sign in')}${action('keep-local','Save a copy on this device','outline')}<p class="auth-error" role="alert"></p>`,'choice')
}
function saveError(error){
  if(error.code==='conflict'||error.code==='signed_out'){
    if(error.code==='signed_out')user=null
    review=true;status('Review changes')
    return reviewChanges()
  }
  status('Unsaved · Retry')
  dialogError(error.message||'Saving failed. Try again.')
}
function syncDraft(){
  clearTimeout(saveTimer)
  if(saving)return saving
  if(!dirty)return
  if(review)return reviewChanges()
  if(destination!=='account')return openLocalEditor()
  // Navigation and sign-out wait for the same promise, including edits made
  // while a previous write was still in flight.
  saving=(async()=>{
    while(dirty&&!review){
      const version=revision
      status('Saving…')
      user=await account.save(copy(draft))
      if(version===revision){dirty=false;status('Saved to account')}
    }
  })().catch(saveError).finally(()=>{saving=null})
  return saving
}
function persist(){
  if(screen!=='editor')return
  revision++
  if(destination==='device'){
    if(JSON.stringify(readLocal(localKey))!==localVersion){
      dirty=true;status('Review device draft');return
    }
    dirty=!writeLocal(localKey,draft)
    if(!dirty)localVersion=JSON.stringify(draft)
    status(dirty?'Device save failed · Retry':'Saved on this device')
    return
  }
  if(destination!=='account')return
  dirty=true
  if(review)return status('Review changes')
  status('Saving…')
  clearTimeout(saveTimer);saveTimer=setTimeout(syncDraft,900)
}
function openAccount(){
  if(review)return reviewChanges()
  displayPopup(`<h2>Your account</h2><p>${esc(user.name)} · Private draft</p>
    <p>You sign in to this Folio site with your passkey. Keep access to the device or password manager that stores it.</p>
    ${destination!=='account'?action('restore','Open saved page'):readLocal(localKey)?.page?action('open-local','Open device draft'):''}
    ${action('logout','Sign out','outline')}<p class="auth-error" role="alert"></p>`,'choice')
}
window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue=''}})


function editorFields(){
  const {page:p,look:l,ai:a}=draft
  const select=(k,options)=>`<div class="segment">${Object.entries(options).map(([val,t])=>`<button data-style="${k}" data-value="${val}" aria-pressed="${l[k]===val}">${t}</button>`).join('')}</div>`
  const field=(name,path,value,url=false)=>`<label class="field">${name}<input type="text" data-field="${path}" ${url?'inputmode="url" autocorrect="off" autocapitalize="off" spellcheck="false"':''} value="${esc(value)}"></label>`
  if(activeTab==='design')return `<h2>Style your page</h2>${palette(draft)}
    ${field('Cover image URL','look.cover',l.cover,true)}
    <div class="image-options">${[...new Set([p.avatar,...p.links.map(x=>x.image)].filter(media))].slice(0,10).map((u,i)=>`<button data-cover="${esc(u)}" aria-label="Cover ${i+1}" aria-pressed="${u===l.cover}">${picture(u)}</button>`).join('')}
    ${action('clear-cover','No cover','text-link')}</div>
    <h3>Typeface</h3>${select('font',{Inter:'Inter',Light:'Light',Serif:'Serif'})}
    <h3>Link style</h3>${select('btn',{soft:'Soft',outline:'Outline',solid:'Pill'})}`
  if(activeTab==='profile')return `<h2>Your profile</h2>${field('Name','page.name',p.name)}${field('Handle','page.handle',p.handle)}
    <label class="field">Bio<textarea data-field="page.bio" maxlength="900">${esc(p.bio)}</textarea></label>
    ${field('Profile image URL','page.avatar',p.avatar,true)}
    <label class="field">Gist Creator page (optional)<input type="text" data-field="page.creator" value="${esc(p.creator||'')}" placeholder="your-page-name" inputmode="url" autocorrect="off" autocapitalize="off" spellcheck="false" maxlength="64"></label>
    <h3>Social accounts</h3>
    ${p.socials.map((s,i)=>`<div class="social-field">${icon(s.p)}
      <input type="text" data-field="socials.${i}.url" value="${esc(s.url)}" placeholder="https://…" aria-label="${esc(SN[s.p]||s.p)} URL">
      <input type="checkbox" aria-label="Show ${esc(s.p)}" data-social="${i}" ${s.on?'checked':''}>
      <button aria-label="Delete social" data-remove-social="${i}">${icon('close')}</button></div>`).join('')}
    <form id="add-social"><select id="platform" aria-label="Platform">${Object.keys(SN).map(s=>`<option value="${s}">${SN[s]}</option>`).join('')}</select>
      <button class="outline">${icon('plus')} Add</button></form>`
  if(activeTab==='links')return `<div class="row-between"><h2>Links (${p.links.length})</h2>${action('add-link',icon('plus')+' Add link','outline')}</div>
    ${p.links.map((v,i)=>`<details class="edit-link" data-item="${i}"><summary>${linkIcon(v,i)}<span>${esc(v.t||'Untitled link')}</span></summary>
      ${field('Title',`links.${i}.t`,v.t)}${field('Link URL',`links.${i}.u`,v.u,true)}
      ${field('Description',`links.${i}.d`,v.d)}${field('Thumbnail URL',`links.${i}.image`,v.image,true)}
      <div class="reorder"><button data-move="-1" aria-label="Move up" ${!i?'disabled':''}>${icon('up')}</button>
      <button data-move="1" aria-label="Move down" ${i===p.links.length-1?'disabled':''}>${icon('down')}</button>${action('delete-link','Remove','text-link')}</div></details>`).join('')||'<p>Start with a link visitors ask you for most.</p>'}`
  return `<h2>AI profile</h2><div id="analysis">${report(draft,engine,results)}</div>${aiFields()}
    <h3>Questions and answers</h3>
    ${a.qs.map((q,i)=>`<div class="faq-row">${field('Question',`qs.${i}.q`,q.q)}${field('Answer',`qs.${i}.a`,q.a)}<button data-remove-qa="${i}" class="text-link">Remove</button></div>`).join('')}
    ${action('add-qa','Add question','outline')}`
}
function editor(){
  return `<div class="workbench"><div class="work-title"><div><h1>Your <em>Folio.</em></h1>
    <button id="saved" data-do="retry">${review?'Review changes':dirty?(saving?'Saving…':'Unsaved · Retry'):destination==='account'?'Saved to account':'Saved on this device'}</button></div>
    <div class="editor-actions"><button data-do="undo" aria-label="Undo" ${!historyStack.length?'disabled':''}>${icon('undo')}</button>
    ${action('preview',icon('eye')+' Preview','outline')}${destination!=='account'?action('save','Save to account'):''}</div></div>
    <div class="workspace"><section class="tools">
      <div class="segment tools-nav">${['profile','links','design','AI'].map(t=>`<button data-tab="${t}" aria-pressed="${t===activeTab}">${t}</button>`).join('')}</div>
      <div class="fields">${editorFields()}</div>
      <footer>${action('export','Download page','text-link')}${action('another','Import another page','subtle')}</footer>
    </section>
    <section class="sticky-view"><div class="page-frame" id="live-view">${pageView(draft,{interactive:true})}</div>
      ${draft.original?action('source','View original','subtle'):''}
    </section></div></div>`
}
function refreshPage(){
  const page=$('live-view')
  if(page){
    const top=page.querySelector('.paper')?.scrollTop||0
    page.innerHTML=pageView(draft,{interactive:true})
    page.querySelector('.paper').scrollTop=top
  }
  const updated=root.querySelector('[data-frame="new"] .folio-page')
  if(updated)updated.outerHTML=pageView(draft,{limit:5})
}
function refreshReport(){
  const container=$('analysis')
  if(container){
    const open=container.querySelector('details')?.open
    container.innerHTML=report(draft,engine,results)
    if(open)container.querySelector('details').open=true
  }
}
function record(){
  if(screen!=='editor')return
  historyStack.push(copy(draft))
  if(historyStack.length>25)historyStack.shift()
  root.querySelector('[data-do="undo"]').disabled=false
}
function update(){
  results={};refreshReport();refreshPage();persist()
}
function rebuild(){
  const top=window.scrollY
  results={};render('editor',false);window.scrollTo(0,top);persist()
}
let followUp=false
function askLive(){
  if(!user){
    followUp=true
    backToEditor=screen==='editor'
    return render('save')
  }
  displayPopup(`<h2>Compare live answers</h2>
    <p>Choose which models can read your profile.</p>
    <div class="model-options">${Object.entries(providers).map(([key,label])=>{
      const enabled=available.includes(key)
      return `<label>${providerLogo(key)}${label}${enabled?`<input type="checkbox" name="model" value="${key}" checked>`:'<small>Example only</small>'}</label>`
    }).join('')}</div>
    <p class="micro">We send your name, handle, bio, introduction, topics, social platform names and up to 12 link titles, descriptions and domains through Vercel AI Gateway. We leave out images, link paths and sign-in details. Perplexity may use web search.</p>
    ${action('run-model','Send and summarize '+icon('arrow'))}<p class="auth-error" role="alert"></p>`,'choice')

}
async function requestLive(button){
  const options=[...popup.querySelectorAll('input[name="model"]')]
  const selected=options.filter(o=>o.checked).map(o=>o.value)
  if(!selected.length)return dialogError('Choose at least one model.')
  options.forEach(o=>o.disabled=true)
  dialogError('')
  const {name,bio,handle,links,socials}=draft.page
  const profile={name,bio,handle,links:links.slice(0,12).map(({t,d,u})=>({t,d,u:webURL(u)?new URL(u).origin:''})),socials:socials.filter(s=>s.on).map(({p})=>({p,on:true})),topics:draft.ai.topics,answer:draft.ai.answer}
  button.disabled=true;button.textContent='Reading your profile…'
  try {
    const response=await fetch('/api/insights',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({profile,providers:selected,consent:true})})
    const payload=await response.json()
    if(!response.ok||!payload.results?.length)throw Error(payload.error||'Couldn’t reach the model. Try later.')
    if(!button.isConnected||!popup.open)return
    results=Object.fromEntries(payload.results.map(item=>[item.id,item]))
    if(!results[engine]?.summary)engine=payload.results.find(item=>item.summary)?.id||payload.results[0].id
    refreshReport();popup.close()
  }catch(e){dialogError(e.message)}
  finally{options.forEach(o=>o.disabled=false);button.disabled=false;button.textContent='Send and summarize'}
}
function openLocalEditor(confirmed=false){
  const guest=readLocal(localKey)
  if(!confirmed&&guest?.page&&JSON.stringify(guest)!==localVersion){
    displayPopup(`<h2>Replace device draft?</h2><p>This browser already has a draft for ${esc(guest.page.name||'another creator')}. Your account page will stay unchanged.</p>
      ${action('confirm-local','Replace device draft')}${action('close','Cancel','outline')}`,'choice')
    return
  }
  bindDraft('device')
  historyStack=[];render('editor');persist()
}
function resumeCloud(){
  if(user?.draft)restore(user.draft,'account')
  else if(readLocal(localKey))restore(readLocal(localKey),'device')
}
async function reviewLatest(cmd,button){
  button.disabled=true
  try{
    const result=await account.current()
    if(!result||result.id!==user?.id)throw Object.assign(Error('Your session ended.'),{code:'signed_out'})
    if(!popup.open||!button.isConnected)return
    user=result
    if(cmd==='restore')restore(user.draft,'account')
    else replacePrompt()
  }catch(error){saveError(error)}
  finally{button.disabled=false}
}
async function switchHome(){
  if(pending){pending.abort();pending=null}
  if(dirty){await syncDraft();if(dirty)return}
  draft=null;bindDraft('new');render('home')
}
function replacePrompt(){
  displayPopup(`<h2>Replace saved draft?</h2><p>This account has one private page. Saving this draft will replace ${esc(user.draft?.page?.name||'the existing page')}.</p>
    ${action('confirm-replace','Replace saved draft')}${action('close','Keep editing','outline')}<p class="auth-error" role="alert"></p>`,'choice')
}
document.addEventListener('click',async e=>{
  const link=e.target.closest('a[href^="https://example.com/"]')
  if(link){
    e.preventDefault()
    if(popup.open){
      let note=popup.querySelector('.sample-note')
      if(!note){note=document.createElement('p');note.className='sample-note';popup.querySelector('.sheet').append(note)}
      note.textContent='This is a sample link. Replace it in the editor.'
    }else toast('Sample link · Replace it in the editor')
    return
  }
  const b=e.target.closest('button')
  if(!b?.isConnected)return
  const k=b.dataset,cmd=k.do
  if(k.inspect)return inspect(b.closest('.story')?storyDraft:draft,k.inspect==='original')
  if(k.side)return inspect(viewing,k.side==='0')
  if(b.closest('.story'))return
  if(k.engine){engine=k.engine;refreshReport();$('analysis').querySelector('[aria-pressed=true]').focus({preventScroll:true});return}
  if(k.theme){
    record();setTheme(draft,k.theme)
    root.querySelectorAll('[data-theme]').forEach(el=>el.setAttribute('aria-pressed',el===b))
    if(screen==='editor')rebuild()
    else refreshPage()
    return
  }
  if(k.tab){activeTab=k.tab;render('editor',false);return}
  if(k.topic){
    record()
    const t=draft.ai.topics
    if(t.includes(k.topic))t.splice(t.indexOf(k.topic),1);else t.push(k.topic)
    $('topics').innerHTML=topicList();update();return
  }
  if(k.style||k.cover||cmd==='clear-cover'){
    record();draft.look[k.style||'cover']=k.value||k.cover||'';rebuild();return
  }
  if(k.removeSocial!==undefined||k.removeQa!==undefined){
    record()
    if(k.removeQa!==undefined)draft.ai.qs.splice(+k.removeQa,1)
    else draft.page.socials.splice(+k.removeSocial,1)
    rebuild();return
  }
  if(k.move||cmd==='delete-link'){
    const i=Number(b.closest('details').dataset.item),links=draft.page.links
    record()
    const [item]=links.splice(i,1)
    if(k.move)links.splice(i+Number(k.move),0,item)
    rebuild()
    if(k.move)root.querySelector(`[data-item="${i+Number(k.move)}"]`).open=true
    return
  }
  switch(cmd){
    case 'manual':return manualLinks()
    case 'home':case 'cancel':case 'another':return switchHome()
    case 'close':popup.close();break
    case 'back':return render(screen==='save'&&backToEditor?'editor':screen==='save'?'ai':screen==='ai'?'look':'home')
    case 'look':case 'ai':
      if(screen==='look'&&!draft.original&&!draft.page.name.trim()){
        $('new-name').focus();return toast('Add your name to continue')
      }
      return render(cmd)
    case 'save':
      followUp=false
      backToEditor=screen==='editor'
      return render('save')
    case 'use-bio':
      record();draft.ai.answer=draft.page.bio.slice(0,600);$('about').value=draft.ai.answer;update();break
    case 'guest':case 'keep-local':return openLocalEditor()
    case 'confirm-local':return openLocalEditor(true)
    case 'open-local':
      if(dirty){await syncDraft();if(dirty)return}
      return restore(readLocal(localKey),'device')
    case 'register':case 'login':return auth(cmd,b)
    case 'account':return openAccount()
    case 'resume':return resumeCloud()
    case 'restore':case 'replace':return reviewLatest(cmd,b)
    case 'save-now':return replacePrompt()
    case 'confirm-replace':
      b.disabled=true
      try{attachAccount(await account.save(copy(draft)));toast('Saved to your account')}
      catch(error){saveError(error);b.disabled=false}break
    case 'logout':
      if(dirty){await syncDraft();if(dirty)return}
      try{await account.logout();user=null;draft=null;bindDraft('new');render('home');toast('Signed out')}
      catch(error){dialogError(error.message)}
      break
    case 'retry':if(review)return reviewChanges();if(dirty)await syncDraft();break
    case 'review-live':return askLive()
    case 'run-model':return requestLive(b)
    case 'preview':case 'source':return inspect(draft,cmd==='source')
    case 'export':return downloadFolio(draft).catch(()=>toast('Download failed. Please try again.'))
    case 'undo':if(historyStack.length){draft=historyStack.pop();rebuild()}break
    case 'add-link':
      record();draft.page.links.unshift({t:'',u:'',d:''});rebuild()
      root.querySelector('[data-item]').open=true;root.querySelector('[data-field="links.0.t"]').focus();break
    case 'add-qa':
      record();draft.ai.qs.push({q:'',a:'',src:''});rebuild()
      root.querySelector(`[data-field="qs.${draft.ai.qs.length-1}.q"]`).focus();break
  }
})
let backToEditor=false
root.addEventListener('input',e=>{
  const t=e.target,k=t.dataset
  if(!draft)return
  if(t.id==='new-name'){
    draft.page.name=t.value;draft.page.handle=t.value.trim().toLowerCase().replace(/[^a-z0-9_.-]/g,'')
    refreshPage();return
  }
  if(!k.field&&t.id!=='about'&&k.social===undefined)return
  if(!t.hasAttribute('data-touched')){record();t.dataset.touched='true'}
  if(t.id==='about')draft.ai.answer=t.value
  else if(k.social!==undefined){
    draft.page.socials[+k.social].on=t.checked
    if($('connected'))$('connected').textContent=draft.page.socials.filter(s=>s.on).length
  }else{
    const [group,index,field]=k.field.split('.')
    const data=group==='links'||group==='socials'?draft.page[group][index]:group==='qs'?draft.ai.qs[index]:draft[group]
    data[field||index]=t.value
    if(group==='links'&&field==='t')t.closest('details').querySelector('summary > span:last-child').textContent=t.value||'Untitled link'
    if(field==='u'||field==='url'){
      const url=asURL(t.value)
      data[field]=url||t.value
      t.setAttribute('aria-invalid',!!t.value&&!url)
    }
  }
  update()
})
root.addEventListener('focusout',e=>delete e.target.dataset.touched)
document.addEventListener('submit',e=>{
  const form=e.target
  if(form.id==='paste-form'){
    e.preventDefault();pasteLinks(form)
  }else if(form.id==='topic-form'){
    e.preventDefault()
    const name=$('topic-input').value.trim()
    if(!name)return
    record()
    if(!draft.ai.topics.includes(name))draft.ai.topics.push(name)
    if(!draft.ai.sugTopics.includes(name))draft.ai.sugTopics.push(name)
    $('topics').innerHTML=topicList();form.reset();update()
  }else if(form.id==='add-social'){
    e.preventDefault();record()
    draft.page.socials.push({p:$('platform').value,url:'',on:true});rebuild()
    root.querySelector('.social-field:last-of-type input')?.focus()
  }else if(form.matches('.ask-bar')){
    e.preventDefault()
    const field=form.querySelector('input'),query=field.value.trim()
    if(!query)return
    const d=form.closest('dialog')?viewing:draft
    const paper=form.previousElementSibling
    const show=html=>{paper.querySelector('.answer')?.remove();paper.insertAdjacentHTML('beforeend',`<div class="answer" role="status" aria-live="polite"><strong>${esc(query)}</strong>${html}</div>`);paper.scrollTop=paper.scrollHeight}
    const local=()=>{const reply=askPage(d,query);show(`<p>${esc(reply.d||reply.t)}</p>${webURL(reply.u)?`<a href="${esc(webURL(reply.u))}" target="_blank" rel="noopener noreferrer">${esc(reply.t)} ${icon('go')}</a>`:''}`)}
    field.value=''
    const slug=creatorSlug(d)
    if(!slug){local();return}
    show('<p>Asking…</p>')
    askCreator(slug,query).then(result=>{
      if(!result?.answered){local();return}
      const cites=(result.citations||[]).map(c=>({url:webURL(c.source?.url),label:c.source?.label||'Source'})).filter((c,i,all)=>c.url&&all.findIndex(x=>x.url===c.url)===i).slice(0,4)
      show(`<p>${esc(result.answer)}</p>${cites.map(c=>`<a href="${esc(c.url)}" target="_blank" rel="noopener noreferrer">${esc(c.label)} ${icon('go')}</a>`).join('')}`)
    }).catch(local)
  }
})
// Gist Creator backend: when a page names a Creator slug, the question box asks it
// through /api/creator (a server-side proxy) and falls back to local link matching.
const creatorPages=new Map(), creatorRequests=new Map()
function creatorSlug(d){const s=String(d?.page?.creator||'').trim().toLowerCase();return /^[a-z0-9-]{1,64}$/.test(s)?s:''}
async function creatorJSON(url,opts={}){
  const r=await fetch(url,{...opts,credentials:'same-origin',cache:'no-store'})
  const data=await r.json().catch(()=>null)
  if(!r.ok||!data)throw Error(data?.error?.message||'Creator backend unavailable')
  return data
}
async function askCreator(slug,question){
  const base=`/api/creator?slug=${encodeURIComponent(slug)}`
  let page=creatorPages.get(slug)
  if(!page){page=await creatorJSON(base);creatorPages.set(slug,page)}
  if(page.answer_available===false||!page.publication_id||!page.revision_id)throw Error('Answers are off for this Creator page')
  const key=JSON.stringify([slug,question,page.publication_id,page.revision_id])
  let saved=creatorRequests.get(key)
  if(!saved){
    const token=[...crypto.getRandomValues(new Uint8Array(32))].map(x=>x.toString(16).padStart(2,'0')).join('')
    saved={request_id:crypto.randomUUID(),read_token:token,id:null};creatorRequests.set(key,saved)
  }
  const poll=()=>creatorJSON(`${base}&answer=${encodeURIComponent(saved.id)}`,{headers:{'X-Creator-Receipt-Token':saved.read_token}})
  let receipt
  try{
    receipt=saved.id?await poll():await creatorJSON(`${base}&op=answers`,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({request_id:saved.request_id,read_token:saved.read_token,question,expected_revision_id:page.revision_id,expected_publication_id:page.publication_id})})
  }catch(error){creatorPages.delete(slug);throw error}
  if(receipt.id)saved.id=receipt.id
  for(let i=0;i<20&&['queued','running'].includes(receipt.status);i++){await new Promise(r=>setTimeout(r,750));receipt=await poll()}
  if(receipt.status!=='completed')throw Error(receipt.message||'No answer yet')
  return receipt.result
}
render('home')
fetch('/api/insights').then(r=>r.json()).then(data=>{available=data.providers||[];refreshReport()}).catch(()=>{})
account?.current().then(result=>{
  user=result
  if(screen==='home'&&user?.draft)restore(user.draft,'account')
  else if(user&&screen!=='home'&&screen!=='loading')render(screen,false)
}).catch(()=>{loadFailed=true}).finally(()=>{
  if(!user&&readLocal(localKey)?.page&&screen==='home')restore(readLocal(localKey),'device')
})
