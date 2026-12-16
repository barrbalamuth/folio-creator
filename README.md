# Folio

Turn a public link in bio into a page people can explore. Bring over links and artwork, try six themes, and see how AI assistants might describe your work.

![Folio landing page with a link importer and a gallery of creator profiles](docs/landing.jpg)

## Try it locally

Use Node.js 24 and npm. The example works without API keys.

```sh
git clone https://github.com/barrbalamuth/folio-creator.git
cd folio-creator
npm ci
npm run dev
```

Open [localhost:4188](http://localhost:4188) and choose **Try an example**. Change the theme, expand the redesigned page and ask “Where can I see you live?” to find Mika’s tour link. Choose **Skip to editor** to try editing without signing up.

Run `npm test` for the import and model integration tests. They use local fixtures and simulated services.

## From link to page

![Original profile beside its Folio redesign and six theme choices](docs/themes.jpg)

- **Import** a Linktree, Stan, Bio Sites or other public page. Folio reconstructs the original from available public information. If a service blocks access, paste up to 80 links with optional titles.
- **Design** your page with imported images, art, social profiles and link groups. Edit the copy, change the cover, and put important links first.
- **Preview** how your bio and topics might read across ChatGPT, Claude, Gemini and Perplexity. The examples are generated locally. The checklist shows which profile details are filled in.
- **Save** a device draft or use a passkey to save a private account draft. Download an HTML page with a question box that matches visitor questions to links and answers locally. Images and fonts still depend on their original hosts.

![Folio AI profile editor with an illustrative Gemini summary](docs/profile.jpg)

## Hosting and optional services

Folio uses a browser frontend and three Node.js functions in `api/`. Deploy the repository root on Vercel with Node.js 24. Imports, accounts and live comparisons depend on those functions. GitHub Pages alone can’t run them.

The local server stores test accounts in memory and disables live model calls. Restarting the server clears test accounts. Guest drafts remain in the browser.

| Feature | Server configuration |
| --- | --- |
| Private accounts | Connect a private Vercel Blob store and set `FOLIO_SESSION_SECRET` to a random secret of at least 32 characters. Use a stable HTTPS hostname for passkeys. Each account holds one draft and has no email recovery. |
| Live comparisons | Configure accounts and Vercel AI Gateway access through OIDC or `AI_GATEWAY_API_KEY`. Set `FOLIO_LIVE_AI=1` to enable GPT, Gemini and Perplexity. Claude additionally requires `FOLIO_AI_CLAUDE=1` and model access. |
| Usage limits | The app defaults to one live comparison per account per minute and 15 per project per UTC day. Set `FOLIO_AI_DAILY_LIMIT` to adjust the daily count. Provider charges may apply. |

Only a signed-in creator who selects models and confirms sharing can request live comparisons. These model responses describe the submitted profile. They do not measure search rankings.

## Credits

[Inter](https://github.com/rsms/inter) and [Instrument Serif](https://github.com/Instrument/instrument-serif) are bundled with their [respective](fonts/inter-OFL.txt) [font licenses](fonts/instrument-serif-OFL.txt). AI platform marks come from [Lobe Icons](https://github.com/lobehub/lobe-icons) with MIT notices embedded in the SVGs.

## Gist Creator backend

`/api/creator` proxies the public routes of the Gist Creator backend server-to-server
(`GET /api/public/:slug`, `POST /api/public/:slug/answers`, `GET /api/public/:slug/answers/:id`,
`POST /api/public/:slug/clicks`). Set `CREATOR_API_ORIGIN` to change the backend; it defaults to the
plg-dev Cloud Run origin. When a page has a "Gist Creator page" slug (Profile tab), its question box
asks that backend and falls back to local link matching on any error.
