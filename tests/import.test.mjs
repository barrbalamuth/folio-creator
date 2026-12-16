import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { gzipSync } from 'node:zlib';
import handler from '../api/import.js';
import { webUrl, importTarget, isPublicAddress, fetchPage, readHtml, ImportError } from '../lib/import-fetch.js';
import { extractPage } from '../lib/import-parse.js';

const profile = new URL('https://linktr.ee/tester');
const pageData = pageProps => '<script type="application/json" id="__NEXT_DATA__">' + JSON.stringify({ props: { pageProps } }) + '</script>';
const response = (statusCode, html, headers = {}) => Object.assign(
  Readable.from([Buffer.from(html)]), { statusCode, headers: { 'content-type':'text/html', ...headers } });
const read = stream => readHtml(stream, AbortSignal.timeout(3000));

test('Linktree handles, scheme-less links and bare domains resolve appropriately', () => {
  assert.equal(importTarget(' @name.a ').href, 'https://linktr.ee/name.a');
  assert.equal(importTarget('Creator').href, 'https://linktr.ee/Creator');
  assert.equal(importTarget('linktr.ee/@name#top').href, 'https://linktr.ee/name');
  assert.equal(importTarget('somecreator.com').href, 'https://somecreator.com/');
  assert.equal(importTarget('https://stan.store/test?lang=en').href, 'https://stan.store/test?lang=en');
  for (const raw of ['foo bar','https://','linktr.ee','beacons.ai/','https://user@example.com', 'file:///tmp/file', 'https://example.com:1234']) {
    assert.throws(() => importTarget(raw), ImportError);
  }
});

test('Only public web addresses can be requested or returned as content', () => {
  for (const raw of ['http://127.0.0.1/', 'http://0x7f000001', 'http://localhost', 'https://host.local/', 'http://[::1]/', 'javascript:alert(0)', 'data:text/html,hello', 'file:///tmp/file', 'mailto:a@b.com']) {
    assert.equal(webUrl(raw, profile), null);
  }
  for (const ip of ['127.0.0.1','10.0.0.1','192.168.1.1','169.254.169.254','172.31.254.10','100.64.0.1','192.0.2.4','198.18.1.10','::1','::ffff:192.168.1.1','fd00::1','2001:db8::10','fe80::a','ff02::fb']) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  for (const ip of ['1.1.1.1','2606:4700:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
});

test('Public redirects resolve relative URLs and reject loops and private destinations', async () => {
  let count = 0;
  const result = await fetchPage(profile, async () => ++count === 1 ?
    response(302,'',{ location:'/creator' }) : response(200, '<main>ok</main>'));
  assert.equal(count, 2);
  assert.equal(result.url.href, 'https://linktr.ee/creator');
  assert.equal(result.html, '<main>ok</main>');
  for (const location of ['http://localhost/',profile.href]) {
    let calls = 0;
    await assert.rejects(fetchPage(profile, async () => { calls++; return response(302,'',{ location }); }), ImportError);
    assert.equal(calls, 1);
  }
});

test('Protected, missing and rate-limited pages produce actionable messages', async () => {
  for (const [code, message] of [[403,/limits access/],[404,/username/],[429,/few minutes/]]) {
    await assert.rejects(fetchPage(profile, async () => response(code,'')), message);
  }
  assert.throws(() => extractPage('<title>Attention Required! | Cloudflare</title><a href="https://example.com">Help</a>',profile), /limits automatic/);
});

test('Response size limit applies to decoded streams as well as declared size', async () => {
  assert.equal(await read(response(200, gzipSync('🌱'),{'content-encoding':'gzip'})), '🌱');
  await assert.rejects(read(response(200, gzipSync('x'.repeat(3_200_000)),{'content-encoding':'gzip'})), /too large/);
  await assert.rejects(read(response(200, 'x',{'content-length':'9999999'})), /too large/);
  await assert.rejects(read(response(200,'x',{'content-type':'image/png'})), /opens a file/);
});

test('Structured Linktree groups, images, color and social accounts survive deduplication', () => {
  const html = pageData({
    account:{ username:'tester', pageTitle:'Dana &amp; Sam', description:'Music', bannerImage:'https://img.example.org/cover.jpg', profilePictureUrl:'https://img.example.org/profile.jpg',
      socialLinks:[{ type:'INSTAGRAM',url:'https://instagram.com/tester/' }] },
    theme:{ background:{color:'#433221'}, typeface:{color:'#fff'}, buttonStyle:{backgroundStyle:{color:'#efefef'}} },
    socialLinks:[{ type:'INSTAGRAM',url:'https://www.instagram.com/tester?igsh=abc' }, { type:'SPOTIFY',url:'https://open.spotify.com/artist/123' }],
    links:[
      { id:'10', type:'GROUP',title:'New music',children:[{ title:'EP',url:'https://open.spotify.com/album/ABC',modifiers:{thumbnailUrl:'https://images.example.org/ep.jpg'} }] },
      { id:'11', type:'CLASSIC',title:'Tickets',url:'https://tickets.example.org/show?utm_source=profile', thumbnail:'https://images.example.org/01.jpg' },
      { id:'12', parent:{id:10},type:'YOUTUBE_VIDEO',title:'Live video',url:'https://youtube.com/watch?v=xyz',metaData:{ image:'https://images.example.org/video.jpg' } },
      { id:'13',type:'CLASSIC',title:'Repeat',url:'https://tickets.example.org/show' },
      { id:'14',type:'CLASSIC',title:'Restricted',url:'https://example.org/hidden',locked:true },
      { id:'15',type:'CLASSIC',title:'Unsafe',url:'javascript:alert(0)' }
    ]
  });
  const data = extractPage(html, profile);
  assert.equal(data.name,'Dana & Sam');
  assert.equal(data.avatar,'https://img.example.org/profile.jpg');
  assert.deepEqual(data.appearance,{ background:'#433221',color:'#ffffff',button:'#efefef',cover:'https://img.example.org/cover.jpg' });
  assert.deepEqual(data.socials.map(s=>s.p),['instagram','spotify']);
  assert.deepEqual(data.links.map(l=>l.t),['EP','Live video','Tickets']);
  assert.deepEqual(data.links.map(l=>l.group),['New music','New music',undefined]);
  assert.equal(data.links.filter(l=>l.image).length,3);
});

test('Linktree fallback excludes platform footer and keeps a real YouTube video separate', () => {
  const d = extractPage('<h1>Leslie</h1><a data-testid="LinkClickTriggerLink" href="https://youtube.com/watch?v=123">YouTube</a><a data-testid="SocialIcon" href="https://youtube.com/@leslie"></a><a href="/features">Features</a>', profile);
  assert.equal(d.links.length,1);
  assert.equal(d.socials[0].p,'youtube');
});

test('Stan cards retain product names, copy, images, and same-domain checkout paths', () => {
  const url = new URL('https://stan.store/tester');
  const d = extractPage(`
    <meta name="description" content="Stan | Linksite"><div data-name="StoreHeader"><img src="/profile.jpg"><h1>Dana</h1></div>
    <div data-item-index="0"><img src="/downloads.jpg"><h4>My book</h4><p>A field guide</p>
    <a href="/tester/p/book">Buy</a><a href="/tester/p/book">Buy now</a></div>
    <div data-name="StorefrontFooter"><a href="/?ref=tester">Try 14 days free</a></div>`,url);
  assert.equal(d.name,'Dana');
  assert.equal(d.avatar,'https://stan.store/profile.jpg');
  assert.equal(d.bio,'');
  assert.deepEqual(d.links,[{ t:'My book',d:'A field guide',u:'https://stan.store/tester/p/book',image:'https://stan.store/downloads.jpg' }]);
});

test('Beacons publicly embedded data and rendered cards merge when available', () => {
  const html = pageData({ profile:{display_name:'Lee',profile_pic_url:'https://cdn.example.org/me.jpg',bio:'Life in film'},
    blocks:{ abc:{ links:[{ title:'Watch',url:'https://example.org/watch',picture:'https://cdn.example.org/cover.jpg' },{title:'Hidden',url:'https://example.org/private',display:false}] } } });
  const d = extractPage(html+'<a href="https://example.org/watch">Watch</a><a href="https://www.instagram.com/lee">Instagram</a>',new URL('https://beacons.ai/lee'));
  assert.equal(d.name,'Lee');
  assert.equal(d.links.length,1);
  assert.equal(d.links[0].image,'https://cdn.example.org/cover.jpg');
  assert.equal(d.socials[0].p,'instagram');
});

test('Bio Site import separates public data from subsequent window declarations without executing scripts', () => {
  const html = '<script>window.initial_state={"header":{"name":"Luca","cover_photo":"/banner.jpg"},"body":[{"section":{"links":[{"name":"Show","url":"https://example.com/show","thumbnail_url":"/show.jpg"}]}}]};\nwindow.extra={};</script>';
  const d = extractPage(html,new URL('https://bio.site/luca'));
  assert.equal(d.name,'Luca');
  assert.equal(d.appearance.cover,'https://bio.site/banner.jpg');
  assert.equal(d.links[0].image,'https://bio.site/show.jpg');
});

test('Generic pages support metadata, relative URLs, streaming links, labelled images and lazy loading', () => {
  const html = `<meta content="Mia's work" property="og:title"><meta property="og:description" content="News &amp; video"><meta property="og:image" content="/mia.jpg">
    <a href="/watch"><h3>Recent work</h3><p>My films</p><img data-src="/poster.png"></a>
    <a href="https://youtu.be/XYZ">Video on YouTube</a>
    <a href="https://open.spotify.com/track/123">Spotify</a>
    <a href="https://x.com/mia" aria-label="X"></a>
    <a href="javascript:alert('x')">Blocked</a>
    <a href="/shop"><img alt="My store" src="data:image/png,xxx"></a>
    <a hidden href="/private">Private</a><a href="/privacy">Privacy policy</a>`;
  const d=extractPage(html, new URL('https://mia.example.org'));
  assert.equal(d.name,"Mia's work");
  assert.equal(d.bio,'News & video');
  assert.equal(d.avatar,'https://mia.example.org/mia.jpg');
  assert.equal(d.links[0].image,'https://mia.example.org/poster.png');
  assert.equal(d.links[0].d,'My films');
  assert.equal(d.links[3].image,undefined);
  assert.deepEqual(d.links.map(l=>l.t),['Recent work','Video on YouTube','Spotify','My store']);
  assert.deepEqual(d.socials,[{p:'x',url:'https://x.com/mia'}]);
});

test('Large pages provide a visible truncation signal and empty pages fail clearly', () => {
  const url = new URL('https://example.org/');
  const html = Array.from({length:85},(_,i)=>'<a href="/'+i+'">Link '+i+'</a>').join('');
  const d = extractPage(html,url);
  assert.equal(d.links.length,80);
  assert.equal(d.truncated,true);
  assert.throws(()=>extractPage('<html><h1>Empty</h1></html>',url),/No public links/);
});

test('Request handler refuses invalid input without network access and disables caching', async () => {
  const res = { setHeader(k,v){ this[k]=v; }, status(n){ this.statusCode=n; return this; }, json(data){ this.body=data; } };
  await handler({method:'POST'},res);
  assert.equal(res.statusCode,405);
  await handler({method:'GET',query:{url:'not a page'}},res);
  assert.equal(res.statusCode,400);
  assert.match(res.body.error,/public page/);
  assert.equal(res['Cache-Control'],'no-store');
});

test('Provider overlays and share buttons do not become creator links', () => {
  const url = new URL('https://bio.link/example');
  assert.throws(()=>extractPage('<h1 class="page-overlay-title">Page is not verified</h1><a href="https://app.bio.link">Dashboard</a>',url),/isn’t public/);
  assert.throws(()=>extractPage(pageData({ status:'unverified', username:'example' }),profile),/isn’t public/);
  const d = extractPage('<a href="https://x.com/user">X</a><a href="https://t.me/user">Telegram</a><a class="share-item" href="https://x.com/intent/tweet">Share on Twitter</a><a class="linkpage-cta" href="/">Create a page</a>',url);
  assert.equal(d.links.length,0);
  assert.deepEqual(d.socials.map(a=>a.p),['x','telegram']);
});

test('Translucent source buttons are composited over the source background and CSS text is rejected', () => {
  const data = { header:{ name:'Iris' }, theme:{background:{color:'#000'},button_background:{color:'#ffffff80'},text:{color:'url(unsafe)'}}, body:[{section:{links:[{name:'Blog',url:'https://example.com'}]}}] };
  const d = extractPage('<script>window.initial_state='+JSON.stringify(data)+';</script>',new URL('https://bio.site/iris'));
  assert.deepEqual(d.appearance,{background:'#000000',button:'#808080',color:'',cover:''});
});
