# Muhammed Fawaz — Portfolio (Next.js)

A Next.js (App Router) portfolio in the style of hirotos.com, filled with the content from muhammedfawaz.com.

## Run

```bash
npm install
npm run dev        # http://localhost:3000
npm run build && npm start   # production
```

## What's inside

| Route       | What it does |
|-------------|--------------|
| `/`         | Illustrated street-sign poster with clickable hotspots: yellow sign (→ About, scrambles between labels), round mirror (→ Contact), blue arrow (→ Projects) and a traffic light whose lamps open LinkedIn, Behance and email. |
| `/projects` | Endless horizontal gallery: wheel, drag, or arrow keys. Hovering a card shows a "View project" cursor pill and its name in the bottom-left. Cards open Behance. |
| `/about`    | Headline, bio, name / role / contact, then expertise, experience, education and a CV link. |
| `/contact`  | Email, phone and social links. |

Also on every page:

- **Preloader**: a black curved wave with looping scrambled status text ("Loading...", "Almost there...", "Just a moment..."), then "Thanks for waiting - all set." before the wave curves up and away.
- **Page transition**: the old page is frozen, dimmed, and cut away by a curve rising from the bottom, showing the new page underneath.
- **Cursor**: a black pill that says where a link goes ("ABOUT →", "VIEW PROJECT →"). Add `data-cursor-label="..."` to any element to use it.
- The gray-to-black line-by-line text reveal.

The yellow sign texts are in `app/page.tsx` (`SIGN_LABELS`); hotspot positions are in `components/SignPoster.tsx`.

`components/SignScene.tsx` and `lib/stickers.ts` hold the earlier 3D (three.js) version of the home page. No page uses them at the moment.

## Editing content

Everything lives in **`lib/data.ts`**: profile, socials, expertise, experience, education and projects.

- **Project links**: six projects open their own Behance gallery. Crompton and Foodity still open the Behance profile; add their gallery URLs to `href` when available.
- **Images**: project thumbnails are in `public/images/projects/` (1200px WebP). The CV is `public/assets/cv.pdf`.
- **Location**: set by `base` in `profile`.

## Font

The reference site uses **Helvetica Neue LT Pro** (Adobe Fonts). The CSS already lists it first, so if you have an Adobe Fonts kit, add its `<link>` in `app/layout.tsx` and it will be used. If not, the site falls back to Helvetica Neue, Helvetica, then Arial.

## Deploy

Push the project to GitHub and import it on Vercel. No configuration is needed.
