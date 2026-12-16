// The downloaded file contains the selected page and its local answers only.
// No editor state, account details, original import or model responses are included.
async function downloadFolio(draft) {
  const {page, look, ai} = draft
  const enabled = item => item.on !== false && item.enabled !== false && !item.hidden
  const links = page.links.filter(enabled).map(({t,d,u,image,group}) =>
    ({t, d, u:webURL(u), image, group})).filter(link=>link.u)
  const socials = page.socials.filter(enabled).map(({p,url}) =>
    ({p,url:webURL(url),on:true})).filter(account=>account.url)
  const shared = {
    page:{name:page.name,handle:page.handle,bio:page.bio,avatar:page.avatar,links,socials},
    look,
    ai:{
      answer:ai.answer, topics:ai.topics,
      qs:ai.qs.filter(item=>enabled(item)&&item.q&&item.a).map(({q,a,src}) =>
        ({q,a,src:links.find(link=>link.t===src)?.t}))
    }
  }

  const out = document.implementation.createHTMLDocument((page.name||page.handle||'My page') + ' · Folio')
  out.documentElement.lang='en'
  const node = (parent,tag,attributes={},text='') => {
    const el=out.createElement(tag)
    for (const [name,value] of Object.entries(attributes)) el.setAttribute(name,value)
    el.textContent=text
    parent.append(el)
    return el
  }
  const nonce=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
  node(out.head,'meta',{charset:'utf-8'})
  node(out.head,'meta',{name:'viewport',content:'width=device-width, initial-scale=1'})
  node(out.head,'meta',{'http-equiv':'Content-Security-Policy',content:
    `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src http: https:; font-src http: https:; base-uri 'none'; form-action 'none'`})
  node(out.head,'meta',{name:'referrer',content:'no-referrer'})
  if (page.bio) node(out.head,'meta',{name:'description',content:page.bio})

  // Use the same stylesheet and font declarations as the current preview.
  const studio=document.querySelector('link[href="studio.css"]').sheet
  const styles=[document.querySelector('style').sheet, studio].flatMap(sheet=>
    Array.from(sheet.cssRules,rule=>rule.cssText.replace(/url\(["']?([^"')]+)["']?\)/gi,
      (_,url)=>'url("'+new URL(url,sheet.href||document.baseURI).href+'")'))).join('\n')
  node(out.head,'style',{},styles+`
    body{background:${themeColors(shared)[0]};margin:auto;max-width:520px}
    main.expanded-page{height:100vh;height:100dvh;border-radius:0}
    .ask-bar{margin-bottom:max(4.5cqi,env(safe-area-inset-bottom))}
  `)

  // pageView is the same escaped, URL-checked renderer used in the live editor.
  const template=out.createElement('template')
  template.innerHTML=pageView(shared,{interactive:true})
  for (const image of template.content.querySelectorAll('img[src]')) {
    image.src=new URL(image.getAttribute('src'),document.baseURI).href
  }
  node(out.body,'main',{class:'expanded-page'}).append(template.content)
  const data={
    page:{links:links.map(({t,d,u})=>({t,d,u})),socials},
    ai:{qs:shared.ai.qs},
    about:localAnswer(shared,'chatgpt'),
    labels:Object.fromEntries(socials.map(({p})=>[p,SN[p]||p]))
  }
  // Escape '<' so a literal closing script tag in profile text stays inert.
  node(out.body,'script',{type:'application/json',id:'profile-data'},JSON.stringify(data).replaceAll('<','\\u003c'))
  node(out.body,'script',{nonce},`
    const data=JSON.parse(document.getElementById('profile-data').textContent)
    const SN=data.labels
    const localAnswer=()=>data.about
    ${askPage.toString()}
    (${activateFolio.toString()})(data)
  `)
  const file=new Blob(['<!doctype html>\n',out.documentElement.outerHTML],{type:'text/html;charset=utf-8'})
  const link=document.createElement('a')
  link.href=URL.createObjectURL(file)
  link.download='folio.html'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}

// This function travels in the standalone file. It never sends a visitor’s question.
function activateFolio(profile) {
  for (const img of document.images) {
    const fallback=()=>{
      img.hidden=true
      if(img.classList.contains('art')) img.closest('header')?.classList.remove('has-art')
    }
    img.addEventListener('error',fallback)
    if(img.complete&&!img.naturalWidth)fallback()
  }
  const form=document.querySelector('.ask-bar')
  const field=form.querySelector('input')
  const paper=document.querySelector('.paper')
  const panel=document.createElement('div')
  panel.setAttribute('role','status')
  panel.setAttribute('aria-live','polite')
  paper.append(panel)
  form.addEventListener('submit',event=>{
    event.preventDefault()
    const question=field.value.trim()
    if(!question)return
    const answer=askPage(profile,question)
    const title=document.createElement('strong')
    const copy=document.createElement('p')
    title.textContent=question
    copy.textContent=answer.d||answer.t
    panel.className='answer'
    panel.replaceChildren(title,copy)
    if(answer.u){
      const link=document.createElement('a')
      link.href=answer.u
      link.target='_blank'
      link.rel='noopener noreferrer'
      link.textContent=answer.t+' ↗'
      panel.append(link)
    }
    field.value=''
    paper.scrollTop=paper.scrollHeight
  })
}
