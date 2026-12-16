#!/usr/bin/env python3
"""Rebuild search and sharing data from the pages: head tags, sitemap.xml, robots.txt and llms.txt.

Run from any folder after changing a page: python3 deploy/seo.py   (add --check to only test)
"""
import html, json, re, sys
from pathlib import Path

ROOT, BASE = Path(__file__).resolve().parent.parent, "https://invokertech.com/"
ORG = {"@type": "Organization", "@id": BASE + "#org", "name": "Invoker Technologies", "legalName": "Invoker Technologies Pvt Ltd",
       "url": BASE, "email": "hi@invokertech.com", "foundingDate": "2017", "logo": BASE + "assets/icon.png",
       "address": {"@type": "PostalAddress", "addressCountry": "IN"},
       "description": "Technology and growth company in India that makes its own products and builds software, AI agents, landing pages and lead generation for clients.",
       "knowsAbout": ["AI agents", "Product design", "Software engineering", "Blockchain prototypes", "Landing pages", "Lead generation"]}
TITLES = {"": "AI, software and growth company in India", "offers/": "AI, software, design and growth services", "products/": "Product design and development",
          "company/": "About Invoker, started in 2017", "work/": "Industry experience since 2017", "learn/": "Practical guides to AI, products and growth",
          "start/": "Offers: AI agents, landing pages, leads and software", "start/ai-agent/": "AI agent development for one job at a time",
          "start/landing-page/": "Landing page design for ads and referrals", "start/lead-generation/": "Lead generation with page, campaign and follow-up",
          "start/product-build/": "MVP and first product version development", "start/blockchain/": "Blockchain prototype development",
          "start/cto/": "Part-time CTO for founders and owners", "start/embedded-engineer/": "Forward-deployed engineer for your team",
          "start/team/": "Dedicated product team: design, engineering, AI", "small-business/": "Enquiry, booking and payment systems for small business",
          "for/clinics/": "Booking, AI and software for clinics", "for/manufacturing/": "Software for food processors and manufacturers",
          "for/travel-wellness/": "Booking and growth for travel, retreats and wellness", "for/trade-distribution/": "Software and AI for exporters and distributors",
          "for/startups/": "Product, AI and CTO help for startups", "for/agencies/": "White-label AI and software delivery for agencies"}
GROUPS = [("Offers", ("start/", "small-business/", "demo/")), ("Industries", ("for/",)), ("Guides", ("learn/", "tools/")), ("Company", ("",))]
text = lambda s: html.unescape(re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", s))).strip()


def main(check):
    pages, stale = {}, []

    def put(path, new):
        if not path.exists() or path.read_text() != new:
            stale.append(str(path.relative_to(ROOT)))
            if not check:
                path.write_text(new)

    for p in sorted(ROOT.rglob("index.html")):
        path = p.parent.relative_to(ROOT).as_posix().strip(".") + "/"
        path = "" if path == "/" else path
        t = p.read_text()
        title = html.escape(TITLES.get(path) or text(re.search(r"<title>(.*?)(?: \| Invoker.*?)?</title>", t)[1]), quote=False)
        desc = html.unescape(re.search(r'<meta name="description" content="([^"]*)"', t)[1])
        pages[path] = (html.unescape(title), desc)
        url, full = BASE + path, title + " | Invoker Technologies"
        graph = [ORG if path in ("", "company/") else {"@type": "Organization", "@id": ORG["@id"], "name": ORG["name"], "url": BASE}]
        if not path:
            graph.append({"@type": "WebSite", "@id": BASE + "#site", "url": BASE, "name": "Invoker Technologies", "publisher": {"@id": ORG["@id"]}})
        else:
            trail, parts = [("Home", BASE)], path.strip("/").split("/")
            if len(parts) == 2 and parts[0] != "for":
                trail.append(({"start": "Offers", "learn": "Guides"}[parts[0]], BASE + parts[0] + "/"))
            trail.append((html.unescape(title), url))
            graph.append({"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i, "name": n, "item": u} for i, (n, u) in enumerate(trail, 1)]})
        if re.match(r"(start|for)/.|small-business/", path):
            graph.append({"@type": "Service", "name": html.unescape(title), "description": desc, "url": url, "provider": {"@id": ORG["@id"]}})
        if re.match(r"learn/.", path):
            day = re.search(r'<time datetime="([^"]+)"', t)[1]
            graph.append({"@type": "Article", "headline": html.unescape(title), "description": desc, "url": url, "datePublished": day, "dateModified": day,
                          "image": BASE + "assets/share.png", "author": {"@id": ORG["@id"]}, "publisher": {"@id": ORG["@id"]}})
        faq = re.findall(r"<details><summary>(.*?)</summary>(.*?)</details>", t, re.S)
        if faq:
            graph.append({"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": text(q), "acceptedAnswer": {"@type": "Answer", "text": text(a)}} for q, a in faq]})
        data = json.dumps({"@context": "https://schema.org", "@graph": graph}, ensure_ascii=False).replace("<", "\\u003c")
        block = (f'<!-- seo -->\n<meta property="og:url" content="{url}">\n<meta property="og:site_name" content="Invoker Technologies">\n'
                 f'<meta property="og:image" content="{BASE}assets/share.png">\n<meta property="og:image:width" content="1200">\n<meta property="og:image:height" content="630">\n'
                 f'<meta name="twitter:card" content="summary_large_image">\n<link rel="apple-touch-icon" href="/assets/icon.png">\n'
                 f'<script type="application/ld+json">{data}</script>\n<!-- /seo -->\n')
        t = re.sub(r"<!-- seo -->.*?<!-- /seo -->\n", "", t, flags=re.S)
        t = re.sub(r"<title>.*?</title>", lambda m: f"<title>{full}</title>", t, count=1)
        t = re.sub(r'(<meta property="og:title" content=")[^"]*', lambda m: m[1] + full.replace('"', "&quot;"), t)
        t = re.sub(r'(<link rel="canonical" href=")[^"]*', lambda m: m[1] + url, t)
        put(p, t.replace("</head>", block + "</head>", 1))
    put(ROOT / "sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(f"<url><loc>{BASE}{x}</loc></url>\n" for x in pages) + "</urlset>\n")
    put(ROOT / "robots.txt", f"User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: {BASE}sitemap.xml\n")
    out, left = [f"# Invoker Technologies\n\n> {ORG['description']} Started in 2017. Contact: hi@invokertech.com\n\n"
                 "Scope and price are agreed in writing before work starts. Client names are kept private; similar demos with sample data are available on request.\n"], dict(pages)
    for name, starts in GROUPS:
        mine = [x for x in left if x.startswith(starts)]
        out.append(f"\n## {name}\n\n" + "".join(f"- [{left[x][0]}]({BASE}{x}): {left[x][1]}\n" for x in mine))
        for x in mine:
            del left[x]
    put(ROOT / "llms.txt", "".join(out))
    for name in ("title", "description"):
        seen = [v[name == "description"] for v in pages.values()]
        dupes = {x for x in seen if seen.count(x) > 1}
        if dupes:
            sys.exit(f"Two pages share a {name}: {dupes}")
    if check and stale:
        sys.exit("Run python3 deploy/seo.py first. Out of date: " + ", ".join(stale))
    print(f"{len(pages)} pages, {len(stale)} files updated")


main("--check" in sys.argv)
