
const storyData={
  name:'Mika Ito',handle:'mikaplays',avatar:'images/music.webp',source:'example',
  bio:'Tokyo-based artist and producer. My new EP, Daylight, is out now.',
  socials:['spotify','instagram','youtube'].map(p=>({p,url:'https://example.com/'+p})),
  links:[
    {t:'Listen to Daylight',u:'https://example.com/album',d:'The new four-track EP',image:'images/poppy.webp'},
    {t:'Live in Tokyo',u:'https://example.com/tokyo',d:'Tour dates and tickets',image:'images/film.webp'},
    {t:'Behind the scenes',u:'https://example.com/studio',d:'Watch the studio sessions',image:'images/music.webp'}
  ]
}
const storyDraft=makeDraft(storyData,'Ink')
storyDraft.ai.topics=['music','production']
const snippets={
  chatgpt:'Mika Ito is an independent artist and producer based in Tokyo. Her latest release is Daylight, a four-track EP.',
  claude:'Tokyo artist Mika Ito takes listeners inside her recording process with studio sessions from her new EP, Daylight.',
  gemini:'Mika Ito makes music in Tokyo. You can listen to Daylight, watch studio footage and find tickets to her live show on her page.',
  perplexity:'Mika Ito is a Tokyo-based music producer and artist. Her featured links include the Daylight EP and tickets to see her live in Tokyo.'
}
function storyReport(key){
  return report(storyDraft,key,{},true).replace(esc(localAnswer(storyDraft,key)),esc(snippets[key]))
}
function addStory(){
  $('how').setAttribute('aria-label','How it works')
  const section=root.querySelector('.landing main')
  const nav=root.querySelector('.mast nav')
  nav.insertAdjacentHTML('afterbegin',draftButton())
  function draftButton(){
    const saved=user?.draft||readLocal(localKey)?.page
    return `<button data-do="${saved?'resume':'login'}">${saved?'My draft':'Sign in'}</button>`
  }
  section.insertAdjacentHTML('beforeend',`
    <div class="story" id="tour" tabindex="-1">
      <section class="chapter design-demo">
        <div class="explain"><div class="kicker">01 / Import</div>
          <h2>One paste brings your whole page over.</h2>
          <p>Your bio, artwork, social accounts and links come across from Linktree, Stan or any public page. Pick a look and it’s yours. Try a theme on Mika’s page.</p>
          ${palette(storyDraft)}
          <button class="inline-next" id="sample-design">Edit this example ${icon('arrow')}</button>
        </div>
        <div class="demo-art">${compareView(storyDraft)}</div>
      </section>
      <section class="chapter insight-demo">
        <div class="explain"><div class="kicker">02 / AI profile</div>
          <h2>See what AI says about you. Then fix it.</h2>
          <p>Tell Folio what you make, who it’s for and what you want to be hired for. It shows how ChatGPT, Claude, Gemini and Perplexity might describe you, and which details are still missing.</p>
          <button class="inline-next" id="sample-ai">Try the AI profile ${icon('arrow')}</button>
        </div>
        <div id="story-report">${storyReport('chatgpt')}</div>
      </section>
      <section class="chapter ask-demo">
        <div class="explain"><div class="kicker">03 / Ask bar</div>
        <h2>Let fans and brands ask your page.</h2>
        <p>Where are the tickets? Do you take brand work? Visitors type a question and Folio answers from your links and the answers you’ve written.</p>
        <button class="inline-next" id="try-ask">Ask Mika a question ${icon('arrow')}</button></div>
        <div class="fan-art">
          <div class="fan-card">${picture('images/music.webp')}<span>Mika Ito</span></div>
          <div class="fan-answer"><p>Where can I see you live?</p><div>${icon('ask')} Live in Tokyo</div><small>Tour dates and tickets</small></div>
        </div>
      </section>
      <section class="answers"><h2>Good to know.</h2>
        <div>${[
          ['How is this different from Linktree?', 'Linktree gives visitors a list of buttons. Folio keeps your links and adds what AI needs to recommend you: a clear introduction, your topics, and answers to the questions people ask. It also shows how AI might describe you, so you can fix what’s missing.'],
          ['What can I import?', 'Paste the URL of your public link page. Folio looks for your profile photo, bio, social accounts and up to 80 links, including artwork when available. Some services restrict automated access. If that happens, you can paste your links as a list.'],
          ['Will this change my existing page?', 'Your original page stays untouched. The comparison uses a reconstruction of the information that’s publicly available.'],
          ['Are the AI summaries real search results?', 'The examples illustrate how your profile could be summarized. With an account, you can request responses from the available models and review what you’ll share first. Their answers can differ from a public search.'],
          ['When do I need an account?', 'Try the themes and edit your AI profile first. A passkey lets you save a private draft and return to it. You can also keep editing on this device.'],
          ['Can I share my Folio?', 'Download an HTML page with your links, artwork and question box. Images still load from their original sources. Hosted public pages aren’t available yet.']
        ].map(([q,a])=>`<details><summary>${q}${icon('plus')}</summary><p>${a}</p></details>`).join('')}</div>
      </section>
      <section class="last-call"><h2>Be the creator AI recommends.</h2>
        <p>Paste your link in bio. It takes about a minute.</p>
        <form id="bottom-form" class="import-link"><span class="chain">${icon('link')}</span><input type="text" placeholder="Paste your link in bio" inputmode="url" enterkeyhint="go" aria-label="Public link page" autocapitalize="off" spellcheck="false"><button class="primary">Import my page ${icon('arrow')}</button></form>
        <button class="from-blank">Or start from scratch</button>
      </section>
      <footer>${logo}<span>The link in bio built for AI search.</span><button id="to-top">Back to top ${icon('up')}</button></footer>
    </div>`)
  $('bottom-form').onsubmit=e=>{
    e.preventDefault()
    $('impu').value=e.target.querySelector('input').value
    $('impf').requestSubmit()
  }
  root.querySelector('.from-blank').onclick=()=>$('blank').click()
  $('sample-design').onclick=()=>begin(storyData,storyDraft.look.theme)
  $('sample-ai').onclick=()=>{begin(storyData,storyDraft.look.theme);render('ai')}
  $('try-ask').onclick=()=>{inspect(storyDraft);popup.querySelector('input').focus()}
  root.querySelector('.story footer .wordmark').onclick=$('to-top').onclick=()=>{window.scrollTo(0,0);$('impu').focus()}
  root.querySelector('.story').addEventListener('click',e=>{
    const button=e.target.closest('button')
    if(!button)return
    const {theme,engine}=button.dataset
    if(theme){
      setTheme(storyDraft,theme)
      root.querySelectorAll('.story [data-theme]').forEach(el=>el.setAttribute('aria-pressed',el===button))
      root.querySelector('.demo-art [data-frame="new"] .folio-page').outerHTML=pageView(storyDraft,{limit:4})
    }
    if(engine){
      $('story-report').innerHTML=storyReport(engine)
      $('story-report').querySelector('[aria-pressed=true]').focus({preventScroll:true})
    }
  })
}
