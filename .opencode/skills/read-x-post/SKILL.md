---
name: read-x-post
description: Read the full text of an X post or X Article without logging in, then prove it is complete by length, heading count, and the author's closing line. Use when you need the whole text of a post, or when a summary of one is not enough.
---

# Read an X post in full

One line: **open it in the in-app browser, read `article.innerText`, then prove it is complete with a length, a heading count, and the closing line.**

Applies to a post or an X Article, text only, no images. No login, no API, no cookie.

## Method

One code-mode call. Do not fetch the page as text first; the rendered page repeats the article and mixes in quoted posts.

```js
const url = "https://x.com/poteto/status/2097732320606507506";
const tab = await tools.browser.tabs.open({ url });
await tools.browser.wait({ tabID: tab.id, condition: "load" });
await tools.browser.wait({ tabID: tab.id, condition: "text", text: "lauren" });

const { value } = await tools.browser.evaluate({ tabID: tab.id, script: `(() => {
  const a = document.querySelector('article');
  const t = a ? a.innerText : "";
  return JSON.stringify({
    title: document.title,
    len: t.length,
    heads: a ? a.querySelectorAll('h1,h2,h3').length : 0,
    tail: t.slice(-190),
    text: t
  });
})()` });
return value;
```

`text` is the article. `title` gives the headline. `tail` carries the date and the counters.

## Prove it is complete

| Signal | Article | Ordinary post |
| --- | --- | --- |
| `len` minimum | above 8,000 | above 300 |
| `heads` | 5 or more | 0 is fine |
| `tail` | the author's closing sentence | date, time, view count |

Measured 2026-11-04 without login `[measured]`: Guide Pt. 1 gave 18,715 characters and 5 headings, Guide Pt. 2 gave 19,417 and 12, a short post gave 486 and 0.

If `text` contains `Show more` or `Read more`, it is truncated. Do not summarise a truncated article.

## What you get and what you lose

You get the title, the handle, the tagline, the date, four interaction numbers, the full text, and the headings.

You lose, and must say so:

- **Images.** All 16 images in Guide Pt. 2 have empty `alt`. Look at the tab if a picture matters `[measured]`.
- **Quote boundaries.** A quoted post is flattened into the text. Split it by hand before quoting `[measured]`.
- **The four numbers have no labels.** The tail shows bare values. Do not guess which one is likes `[unverified order]`.

## Traps

- `snapshot` returns `Loading post` even when the article is rendered. Use `evaluate` with `innerText` `[measured]`.
- Do not read `document.body.innerText`; it prepends `Article`, `Log in`, `Sign up`.
- Wait on text, never on a fixed sleep.
- Login adds no text to an Article. It only unlocks search, the timeline and replies `[measured]`.
- A `Log in` prompt or `See all the replies` is account-gated, not missing text. Do not look for a way around it.
- Never automate a login, and never paste `auth_token` or `ct0`. The X developer docs say browser automation outside the API risks a permanent suspension.

## If it fails

| Need | Path |
| --- | --- |
| Metadata for a short post, no browser | `https://publish.x.com/oembed?url=<URL>&omit_script=1`, no auth. Truncates above 280 characters, answers 404 for Articles `[self-reported]` |
| Thousands of posts, or scheduled | Official API, about 0.005 USD per post; long posts need `note_tweet` or `article` `[self-reported]` |
| Nitter, xcancel, snscrape | Do not. Nitter is archived, xcancel answers 451, snscrape died in 2023 |

## Storing a post in a repo

Keep a metadata block at the top of the saved file: the `@handle`, the original URL, the post date, and one line that says `full text only, N images not captured`. Without the date and the author, an agent will invent both.
