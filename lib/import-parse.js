import { load } from 'cheerio/slim';
import { ImportError, webUrl } from './import-fetch.js';

const array = value => Array.isArray(value) ? value : [];
const json = value => { try { return JSON.parse(value); } catch { return null; } };
const plain = (value, limit = 180) => {
  if (typeof value !== 'string') return '';
  // JSON fields may still contain HTML entities. Return only text, never markup.
  value = value.slice(0, limit * 8);
  const text = value.includes('&') ? load(value.replaceAll('<', '&lt;')).text() : value;
  return text.replace(/\s+/g, ' ').trim().slice(0, limit);
};
// Normalize provider colors to the six-digit swatches used by the editor.
function color(value, surface = '#ffffff') {
  if (typeof value !== 'string' || !/^#(?:[a-f\d]{3}|[a-f\d]{6}|[a-f\d]{8})$/i.test(value)) return '';
  if (value.length === 4) return '#' + [...value.slice(1)].map(c => c + c).join('');
  if (value.length === 7) return value;
  const alpha = parseInt(value.slice(7), 16) / 255;
  return '#' + [1,3,5].map(i => {
    const fg = parseInt(value.slice(i, i+2), 16), bg = parseInt(surface.slice(i, i+2), 16);
    return Math.round(alpha * fg + (1-alpha) * bg).toString(16).padStart(2,'0');
  }).join('');
}
const hostOf = u => u.hostname.replace(/^www\./, '');
const socialHosts = {
  'instagram.com':'instagram', 'tiktok.com':'tiktok', 'youtube.com':'youtube', 'twitter.com':'x', 'x.com':'x',
  'threads.net':'threads', 'threads.com':'threads', 'spotify.com':'spotify', 'linkedin.com':'linkedin',
  'facebook.com':'facebook', 'pinterest.com':'pinterest', 'twitch.tv':'twitch', 'soundcloud.com':'soundcloud',
  'substack.com':'substack', 'music.apple.com':'apple_music', 'bsky.app':'bluesky', 'snapchat.com':'snapchat',
  'github.com':'github', 'patreon.com':'patreon', 'discord.com':'discord', 'discord.gg':'discord',
  't.me':'telegram', 'telegram.me':'telegram'
};

function socialType(url, explicit) {
  const host = hostOf(url);
  const domain = Object.keys(socialHosts).find(d => host === d || host.endsWith('.' + d));
  if (!domain) return '';
  const type = socialHosts[domain];
  if (explicit) return type;
  // An artist/channel URL is an account. Its tracks, posts and videos stay as links.
  const [first, second, third] = url.pathname.split('/').filter(Boolean);
  if (type === 'substack') return !first && host !== domain ? type : '';
  if (!first || /^(watch|playlist|intent|share|reel|p|posts?|explore|login|search|hashtag|shorts|stories|status|reels|live|home|feed|sharer\.php)$/i.test(first)) return '';
  if (type === 'discord') return domain === 'discord.gg' || first === 'invite' ? type : '';
  if (type === 'spotify') return /^(artist|user|show)$/.test(first) && second ? type : '';
  if (type === 'apple_music') return url.pathname.includes('/artist/') ? type : '';
  if (type === 'linkedin') return /^(in|company|school)$/.test(first) && second && !third ? type : '';
  if (type === 'bluesky') return first === 'profile' && second && !third ? type : '';
  if (type === 'youtube' && /^(channel|user|c)$/.test(first)) return second && !third ? type : '';
  return second ? '' : type;
}

function canonical(url) {
  const copy = new URL(url);
  for (const key of [...copy.searchParams.keys()]) {
    if (/^(utm_.*|fbclid|gclid|igsh|si|mc_cid|mc_eid)$/i.test(key)) copy.searchParams.delete(key);
  }
  return hostOf(copy) + copy.pathname.replace(/\/$/, '') + copy.search + copy.hash;
}

function imageOf(el) {
  const img = el.is('img') ? el : el.find('img').first();
  return img.attr('data-src') || img.attr('data-lazy-src') || img.attr('src') ||
    img.attr('srcset')?.split(/[ ,]/)[0] || el.attr('style')?.match(/url\(['"]?([^'")]+)['"]?\)/i)?.[1];
}

function parseLinktree(page, out, add) {
  const a = page.account || page.profile || {};
  if ((page.hasPagePassword || page.pageLockType) && !page.hasUnlockedProfile) throw new ImportError('This page requires a password. Try a public profile');
  out.handle = a.username || page.username || out.handle;
  out.name = a.pageTitle || page.pageTitle || out.handle;
  out.bio = a.description || page.description || out.bio;
  out.avatar = a.profilePictureUrl || a.customAvatar || page.customAvatar || out.avatar;
  const theme = page.theme || a.theme || {};
  out.appearance = {
    background: theme.background?.color || theme.components?.ProfileBackground?.backgroundColor,
    button: theme.buttonStyle?.backgroundStyle?.color || theme.colors?.linkBackground,
    color: theme.typeface?.color || theme.heading?.color || theme.colors?.body,
    cover: a.bannerImage || theme.background?.image || theme.background?.imageUrl ||
      (a.avatarMode === 'HERO' ? out.avatar : undefined)
  };
  for (const s of [...array(a.socialLinks), ...array(page.socialLinks)]) {
    if (s) add({ u: s.url, t: s.type, social: true });
  }
  const links = [...array(page.links), ...array(a.links)].filter(Boolean);
  // Groups may be nested, or referenced by parent id from a flat list.
  const children = new Map();
  for (const l of links) {
    if (!l.parent?.id) continue;
    const id = String(l.parent.id);
    if (!children.has(id)) children.set(id, []);
    children.get(id).push(l);
  }
  const seen = new Set();
  function visit(l, group, depth) {
    if (!l || depth > 5 || seen.has(l)) return;
    seen.add(l);
    if (l.locked || l.isActive === false || l.isHidden || l.rules?.gate?.activeOrder?.length) return;
    const meta = l.metaData || {};
    if (l.url && !/^(HEADER|GROUP)$/.test(l.type)) {
      add({
        t: l.title || meta.ogTitle || meta.title, u: l.url, group, d: l.description || l.subtitle,
        image: l.thumbnail || l.modifiers?.thumbnailUrl || l.thumbnailUrl || meta.image || meta.ogImage,
        social: l.type === 'SOCIAL'
      });
    }
    const label = plain(l.title) || group;
    for (const child of array(l.children)) visit(child, label, depth + 1);
    for (const child of children.get(String(l.id)) || []) visit(child, label, depth + 1);
  }
  const rootIds = new Set(links.map(l => String(l.id)));
  let section = '';
  for (const link of links) {
    if (link.type === 'HEADER') section = plain(link.title);
    if (!link.parent?.id || !rootIds.has(String(link.parent.id))) visit(link, section, 0);
  }
}

function parseBioSite(data, out, add) {
  const header = data.header || {}, theme = data.theme || {};
  out.name = header.name || out.name;
  out.bio = header.bio || out.bio;
  out.avatar = header.profile_photo || header.profile_picture || header.cover_photo || out.avatar;
  out.appearance = { background: theme.background?.color, button: theme.button_background?.color,
    color: theme.text?.color, cover: header.cover_photo };
  let group = '';
  for (const block of array(data.body)) {
    const section = block?.section;
    if (!section || block.hidden) continue;
    if (block.type === 'section_text_box') group = plain(section.title);
    for (const s of array(section.handles)) if (s) add({ u:s.url, t:s.type, social:true });
    for (const l of array(section.links)) if (l && !l.hidden) {
      add({ t:l.name || l.title, u:l.url, image:l.thumbnail_url, d:l.description, group });
    }
  }
}

function parseBeacons(page, out, add) {
  const profile = page.profile || page.profileInfo || page.profile_info || page;
  out.name = profile.display_name || profile.displayName || out.name;
  out.handle = profile.username || out.handle;
  out.bio = profile.bio || out.bio;
  out.avatar = profile.profile_pic_url || profile.profilePictureUrl || out.avatar;
  const blocks = page.blocks || profile.blocks || [];
  for (const block of [profile, ...Object.values(blocks)]) {
    if (!block || block.is_visible === false || block.display === false) continue;
    for (const s of array(block.social_icons || block.socialIcons)) if (s) {
      add({ u:s.url, t:s.platform || s.type, social:true });
    }
    for (const l of array(block.links)) if (l && l.display !== false && l.is_visible !== false) {
      add({ t:l.title || l.name, u:l.url || l.href, image:l.thumbnail_url || l.picture || l.image, d:l.subtitle || l.description });
    }
  }
}

function parseAnchors($, out, add) {
  const stan = out.source === 'stan.store';
  if (stan) {
    const style = $('[style*="--store-color-bg-primary"]').first().attr('style') || '';
    const css = key => style.match(new RegExp('--store-color-' + key + ':\\s*([#a-fA-F0-9]+)'))?.[1];
    out.appearance = { background:css('bg-primary'), color:css('fg-primary'), button:css('accent1') };
    if (/^Stan \| Linksite$/i.test(out.bio)) out.bio = '';
    if (typeof out.avatar === 'string' && out.avatar.includes('/no_user.png')) out.avatar = '';
  }
  $('script, style, template, noscript, [hidden], [aria-hidden=true]').remove();
  const anchors = out.source === 'linktr.ee'
    ? $('a[data-testid="LinkClickTriggerLink"],a[data-testid="SocialIcon"],a[data-testid="LinkButton"]')
    : $('a[href]');
  for (const node of anchors.slice(0, 800).toArray()) {
    const a = $(node);
    if (a.closest('[data-name="footer"], [data-name="StorefrontFooter"], .share-item, .linkpage-cta, .share-modal').length) continue;
    const u = a.attr('href');
    if (!u || u.startsWith('#') || u.startsWith('/cdn-cgi/')) continue;
    const product = stan ? a.closest('[data-item-index], [data-name="BlockPadding"][data-type="content"]') : null;
    const card = product?.length ? product : a;
    const label = card.find('h2,h3,h4,[data-testid="LinkTitle"],.link-title').first().text();
    const t = plain(label || a.text().trim() || a.attr('aria-label') || a.attr('title') || a.find('img').first().attr('alt'));
    if (/^(?:skip to .*|privacy(?: policy)?|terms(?: of (?:use|service))?|report(?: abuse)?|sign in|log in|cookie settings|help center|powered by .*|try 14 days free)$/i.test(t)) continue;
    const d = label ? card.find('p,.description').first().text() : '';
    const image = imageOf(card);
    const social = a.attr('data-testid') === 'SocialIcon' ||
      a.closest('[data-name="SocialIcons"], .social-icons').length > 0;
    add({ u,t,d,image,social });
  }
}

export function extractPage(html, base) {
  const $ = load(html);
  const meta = key => $('meta[property="' + key + '"],meta[name="' + key + '"]').first().attr('content');
  const title = plain(meta('og:title') || meta('twitter:title') || $('title').first().text(), 360);
  if (/^(?:attention required! \| cloudflare|just a moment\.\.\.|access denied|captcha)/i.test(title)) {
    throw new ImportError('That site limits automatic imports. Try another page or start from scratch');
  }
  const page = json($('#__NEXT_DATA__').first().html())?.props?.pageProps;
  const source = hostOf(base);
  if ((source === 'linktr.ee' && page?.status === 'unverified') ||
      (source === 'bio.link' && /not verified/i.test($('.page-overlay-title').text()))) {
    throw new ImportError('That profile isn’t public yet. Verify the page with your provider or try another link');
  }
  const person = $('script[type="application/ld+json"]').slice(0, 10).toArray()
    .flatMap(el => { const data = json($(el).html()); return array(data?.['@graph'] || [data]); })
    .map(data => data?.mainEntity || data).find(data => data?.['@type'] === 'Person');
  const anchors = new Set();
  const sourceKey = canonical(base);
  const avatar = imageOf($('img[data-testid="ProfileImage"], img.avatar, img.profile-image, img.display-image, [data-name="StoreHeader"] img, img[class*="avatar"], img[class*="profile-picture"]').first());
  const out = {
    source, sourceUrl: base.href,
    handle: base.pathname.split('/').filter(Boolean)[0] || source.split('.')[0],
    name: person?.name || $('h1.page-title').first().text().trim() || $('h1').first().text().trim() || title.replace(/\s*(?:\(@[^)]*\))?\s*[|·—–-]\s*(?:Linktree|Beacons|Stan|Bio Sites|Link in bio).*$/i, '').trim(),
    bio: person?.description || $('[data-name="StoreHeader"] p,.bio,[data-testid="ProfileDescription"]').first().text().trim() || meta('og:description') || meta('description') || meta('twitter:description'),
    avatar: avatar || person?.image || meta('og:image') || meta('twitter:image'),
    links: [], socials: [], appearance: { background:meta('theme-color') }
  };
  const imageUrl = value => webUrl(typeof value === 'string' ? value : value?.url || value?.src, base)?.href || '';
  function add({ u, t, image, d, group, social = false }) {
    const url = webUrl(u, base);
    if (!url) return;
    const key = canonical(url);
    if (anchors.has(key) || key === sourceKey) return;
    const p = socialType(url, social);
    if (p && out.socials.length < 24) {
      out.socials.push({ p, url:url.href });
    } else {
      if (out.links.length >= 80) { out.truncated = true; return; }
      const title = plain(t), description = plain(d, 280), label = plain(group, 90);
      const thumb = imageUrl(image);
      if (!title && !thumb && !social) return;
      const link = { t:title || hostOf(url), u:url.href };
      if (thumb) {
        // Match Linktree’s small CDN image variant for card art instead of loading full files.
        const asset = new URL(thumb);
        if (asset.hostname === 'ugc.production.linktr.ee' && !asset.search) {
          asset.search = 'io=true&size=thumbnail-stack_v1_0';
        }
        link.image = asset.href;
      }
      if (description && description !== link.t) link.d = description;
      if (label) link.group = label;
      out.links.push(link);
    }
    anchors.add(key);
  }
  const linktree = page && (source === 'linktr.ee' || page.account?.profilePictureUrl && page.accountLinkCount != null);
  if (linktree) parseLinktree(page, out, add);
  if (source === 'bio.site') {
    const script = $('script').toArray().map(el => $(el).html()?.trim()).find(s => s?.startsWith('window.initial_state'));
    const data = script && json(script.slice(script.indexOf('=') + 1).split(/;\s*window\./, 1)[0].replace(/;$/, ''));
    if (data) parseBioSite(data, out, add);
  }
  if (source === 'beacons.ai' && page) parseBeacons(page, out, add);
  if ((!linktree && source !== 'bio.site') || !anchors.size) {
    parseAnchors($, out, add);
    for (const u of array(person?.sameAs)) add({ u, social:true });
  }
  out.handle = plain(out.handle, 72).replace(/^@/, '').replace(/[^\w.-]/g, '');
  out.name = plain(out.name, 120) || out.handle || source;
  out.bio = plain(out.bio, 600);
  out.avatar = imageUrl(out.avatar);
  const style = out.appearance;
  const background = color(style.background), surface = background || '#ffffff';
  out.appearance = { background, color:color(style.color, surface), button:color(style.button, surface), cover:imageUrl(style.cover) };
  if (!anchors.size) throw new ImportError('No public links were visible. Try your direct profile URL or start from scratch');
  return out;
}
