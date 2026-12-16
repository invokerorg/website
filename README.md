# invokertech.com

Public, buildless static site source. Pages are plain HTML, one shared CSS file and a small JavaScript file. No framework or third-party runtime is required.

## Page map

| Path | Purpose |
| --- | --- |
| `/` | Global product and technology company; primary project CTA |
| `/offers/` | Product, design, software, data, AI, fintech, blockchain and delivery capabilities |
| `/products/` | Invoker product development for owned ventures and client teams |
| `/learn/` | Public AI, product and fintech learning material |
| `/tools/` | Browser-only sales-flow check lead magnet |
| `/small-business/` | India-focused enquiry-to-payment offer and brief |
| `/it-partners/` | Referral, joint delivery and work-package route |
| `/ai-infrastructure/` | Technical project qualification brief |
| `/company/` | Company context and operating geography |
| `/contact/` | Routes to the right project brief |

## Local preview

```sh
cd site && python3 -m http.server 8765
```

## Enquiry forms

Forms post to `/api/enquiry`, handled by `server/enquiry.py`. It saves each enquiry before replying, then emails every address in `MAIL_TO`. Mail that cannot be sent stays queued and is retried. Sent enquiries are deleted from the server after 90 days. If the service is unavailable, visitors can copy the brief or email `hi@invokertech.com`. The static preview has no form service, so it shows that fallback.

Mail settings live only on the server, in `/etc/invoker-enquiry/env`. The sales-flow check runs in the browser and sends nothing.

## Contributing and deployment

Work on a branch and open a pull request. A maintainer publishes reviewed `main` with `deploy/deploy.sh <ssh-host>`. Caddy and systemd files are in `server/`.

Never commit keys, passwords, enquiry data, client names or unapproved claims.

## Visual system

- **Idea:** three pigments (research, engineering, growth) that mix where they overlap. `assets/field.js` draws them on any `<canvas data-bodies="research growth">`. Without WebGL, a still gradient shows. With reduced motion, one still frame shows.
- **Colour:** cyan, violet and pink from the 2017 ribbon logo, on a pale cool ground. Tokens are at the top of `assets/site.css`.
- **Type:** Anek Latin by Ek Type, self-hosted under the SIL Open Font License (`assets/fonts/OFL.txt`).
- Client portals, sales material and demos do not belong in this site.

## Offer pages for ads and referrals

`start/<offer>/` and `refer/` each have one offer and a two-step form. Add campaign details to any link and they arrive with the lead, for example `https://invokertech.com/start/ai-agent/?utm_source=linkedin&utm_campaign=jan`. For a referrer, use `?ref=<short-name>`; never put a client's name in a link. The details stay in the browser tab until the form is sent. There are no cookies or ad trackers.

A new form needs its `data-brief` name added to `KINDS` in `server/enquiry.py`.
