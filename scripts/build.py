#!/usr/bin/env python3
import base64
import datetime
import json
import os
import re
from html import escape
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "src"
SITE = "https://portage.rikard.dev"
APP_ID = "6816252844"
ISSUE_BOARD = "https://github.com/rikardwissing/portage-feedback/issues"
PROVIDER_TOKEN = "119545920"
MACOS = "macOS 13"
REDIRECTS = {
    "/tesla/": ("/cast-to-car/", "/cast-to-car/#tesla"),
}
JSONLD = re.compile(r'<script type="application/ld\+json">\n.*?\n</script>\n', re.S)

OG = """<meta name="apple-itunes-app" content="app-id={app_id}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="Portage">
<meta property="og:title" content="{og_title}">
<meta property="og:description" content="{og_description}">
<meta property="og:image" content="{site}{og_image}">
<meta property="og:url" content="{site}{path}">
<meta name="twitter:card" content="summary_large_image">
"""

REDIRECT = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>Portage</title>
<link rel="canonical" href="{site}{page}">
<meta http-equiv="refresh" content="0; url={target}">
</head>
<body>
<p><a href="{target}">This page has moved.</a></p>
</body>
</html>
"""


def fill(template, values):
    return re.sub(r"\{\{(\w+)\}\}", lambda m: values[m.group(1)], template)


def reading_url(match, root):
    attribute, value = match.groups()
    path, sep, fragment = value.partition("#")
    relative = path.removeprefix("/")
    if path.endswith("/"):
        relative += "index.html"
    return f'{attribute}="{root}{relative}{sep}{fragment}"'


def app_link(path):
    campaign = "site-" + (path.strip("/").replace("/", "-") or "home")
    token = f"pt={PROVIDER_TOKEN}&" if PROVIDER_TOKEN else ""
    return f"https://apps.apple.com/app/apple-store/id{APP_ID}?{token}ct={campaign}&mt=8"


def release_date(iso, month="%B"):
    day = datetime.date.fromisoformat(iso)
    return f"{day.day} {day:{month} %Y}"


def release_id(release):
    name = f'{release["version"]}-{release["platforms"]}-{release["date"]}'
    return "v" + re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def release_shortcuts(releases):
    latest = {}
    for release in releases:
        latest.setdefault(release["platforms"], release)
    return "\n".join(
        f'<a href="#{release_id(release)}"><span>{escape(platform)}</span>'
        f'<strong>{escape(release["version"])}</strong><i aria-hidden="true">↓</i></a>'
        for platform, release in latest.items()
    )


def release_html(release):
    summary, *sections = release["notes"].split("\n\n")
    lists = ""
    for section in sections:
        lines = section.splitlines()
        title, items = ("", lines) if lines[0].startswith("•") else (lines[0], lines[1:])
        lists += (f"<h3>{escape(title)}</h3>" if title else "") + "<ul>" + "".join(
            f"<li>{escape(item.lstrip('• '), quote=False)}</li>" for item in items) + "</ul>"
    return (f'<article id="{release_id(release)}"><header><h2>{escape(release["version"])}</h2><span class="platforms">{escape(release["platforms"])}</span>'
            f'<time datetime="{release["date"]}">{release_date(release["date"])}</time></header>'
            f'<div class="release-notes"><p class="summary">{escape(summary, quote=False)}</p>{lists}</div></article>')


def read_page(file):
    head, _, html = file.read_text().partition("\n\n")
    fields = dict(line.split(": ", 1) for line in head.splitlines())
    return fields, html


def out_file(path):
    return ROOT / path.strip("/") / "index.html"


def build():
    layout = (SRC / "layout.html").read_text()
    home_layout = (SRC / "home-layout.html").read_text()
    phone_texture = base64.b64encode((SRC / "phone-finish.webp").read_bytes()).decode("ascii")
    phone_model = (SRC / "phone-model.js").read_text().replace("__PHONE_FINISH__", "data:image/webp;base64," + phone_texture)
    masthead = (SRC / "masthead.html").read_text().strip()
    masthead_css = (SRC / "masthead.css").read_text().strip()
    strand = (SRC / "strand.svg").read_text().strip()
    home = {
        "home_css": (SRC / "home.css").read_text().rstrip() + "\n" + masthead_css,
        "home_js": "\n\n".join((phone_model.rstrip(), (SRC / "opening-devices.js").read_text().rstrip(),
                                  (SRC / "home.js").read_text().rstrip())),
    }
    illustrations = dict(re.findall(r'<template id="(\w+)">(.*?)</template>',
                                    (SRC / "guide-illustrations.html").read_text(), re.S))
    get_block = (SRC / "get.html").read_text().rstrip("\n")
    badge = (SRC / "badge.html").read_text().strip()
    releases = json.loads((SRC / "releases.json").read_text())
    feedback_action = os.environ.get("PORTAGE_FEEDBACK_ENDPOINT", "").strip()
    if feedback_action:
        target = urlsplit(feedback_action)
        local = target.scheme == "http" and target.hostname in {"localhost", "127.0.0.1"}
        if not (local or target.scheme == "https") or not target.netloc or target.path != "/submit" or target.query or target.fragment or target.username:
            raise ValueError("PORTAGE_FEEDBACK_ENDPOINT must point to the feedback worker's /submit URL")
        feedback_form = fill((SRC / "feedback-form.html").read_text(), {"feedback_action": escape(feedback_action, quote=True)})
    else:
        feedback_form = '<p>Report a problem or suggest a feature on the issue board. For a private message, email <a href="mailto:hi@rikard.dev">hi@rikard.dev</a>.</p>'
    components = {
        "feedback_form": feedback_form,
        "support_feedback": '<a href="/feedback/">Post feedback <span aria-hidden="true">→</span></a>' if feedback_action else "",
        **illustrations,
        "strand": strand,
        "macos": MACOS,
        "issue_board": ISSUE_BOARD,
        "releases": "\n".join(release_html(r) for r in releases),
        "release_shortcuts": release_shortcuts(releases),
        "latest_release": f'{escape(releases[0]["version"])}, {release_date(releases[0]["date"], "%b")}',
    }
    sitemap = []
    pages = SRC / "pages"
    for file in sorted(pages.rglob("*.html"), key=lambda f: (f.stem != "index", str(f))):
        fields, html = read_page(file)
        name = file.relative_to(pages).with_suffix("").as_posix()
        path = "/" if name == "index" else f"/{name}/"
        root = "../" * len(file.relative_to(pages).parts) if name != "index" else ""
        store = escape(app_link(path), quote=True)
        nav = fill(masthead, {
            "brand_href": "#welcome" if name == "index" else root + "index.html",
            "root": root, "app_link": store,
            "issue_board": ISSUE_BOARD,
            "feedback_href": root + "feedback/index.html" if feedback_action else ISSUE_BOARD,
            "feedback_current": ' aria-current="page"' if feedback_action and name == "feedback" else "",
            "specs_current": ' aria-current="page"' if name == "specifications" else "",
            "news_current": ' aria-current="page"' if name == "whats-new" else "",
            "support_current": ' aria-current="page"' if name == "support" else "",
        })
        page_badge = fill(badge, {"app_link": store})
        head = fill("".join(JSONLD.findall(html)), components)
        content = fill(JSONLD.sub("", html), {
            **components,
            "app_link": store,
            "masthead": nav,
            "badge": page_badge,
            "get": fill(get_block, {"badge": page_badge}),
        })
        og = ""
        if "og_title" in fields:
            og_fields = {"og_image": "/img/og.png", **fields}
            og = OG.format(app_id=APP_ID, site=SITE, path=path, **og_fields)
        page_layout = home_layout if name == "index" else layout
        page = fill(page_layout.replace(f'<a href="{path}">', f'<a href="{path}" aria-current="page">'), {
            **home,
            "masthead": nav, "masthead_css": masthead_css,
            "title": fields["title"],
            "description": fields["description"],
            "canonical": SITE + path,
            "og": og,
            "head": head,
            "body": f' class="{fields["body"]}"' if "body" in fields else "",
            "content": content.rstrip("\n"),
        })
        if name != "index":
            page = re.sub(r'\b(href|src)="(/(?!/)[^"]*)"', lambda match: reading_url(match, root), page)
        out_file(path).parent.mkdir(parents=True, exist_ok=True)
        out_file(path).write_text(page)
        sitemap.append(f"  <url><loc>{SITE}{path}</loc><lastmod>{fields['lastmod']}</lastmod></url>\n")
    for page, (canonical, target) in REDIRECTS.items():
        out_file(page).parent.mkdir(parents=True, exist_ok=True)
        out_file(page).write_text(REDIRECT.format(site=SITE, page=canonical, target=target))
    (ROOT / "sitemap.xml").write_text(
        '<?xml version="1.0" encoding="UTF-8"?>\n'
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
        + "".join(sitemap) + "</urlset>\n")


if __name__ == "__main__":
    build()
