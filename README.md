# Genesis Beauty Lounge

Preview website for Genesis Beauty Lounge, 292 Smith Street, Collingwood VIC 3066.
Plain HTML, CSS and vanilla JavaScript. No framework and no build step: edit the files directly.

## Structure

```
index.html              Home
services/index.html     Full menu
waxing/index.html       Waxing
mens-waxing/index.html  Men
brows/index.html        Brows
lashes/index.html       Lashes
facials/index.html      Facials
spray-tan/index.html    Spray tan
hair/index.html         Hair (menu coming soon)
about/index.html        About
book/index.html         Booking request
assets/css/style.css    The one shared stylesheet
assets/js/main.js       The one small script
assets/img, assets/fonts
```

Every path is relative, so the site works in a subfolder (GitHub Pages) and on a custom domain.
After changing `style.css` or `main.js`, bump the `?v=2` number on the two tags that load them in each page.

## DRAFT: the service menu

The whole menu (service names, the one line descriptions, the "Good to know" tips, and the
Facials, Spray tan and Hair text) is a **draft to be confirmed with the client**.
Draft blocks are marked in the HTML with `<!-- DRAFT ... -->` comments and `data-draft="true"`.
Each service appears twice: on its category page and on `services/index.html`.

## Adding prices

Every service row ends with an empty price slot:

```html
<p class="service__price"></p>
```

It is hidden while empty. Type a price between the tags and it shows on the right of the row:

```html
<p class="service__price">$00</p>
```

## Booking

- **Formspree.** Both forms (Home and Book) post to `https://formspree.io/f/FORMSPREE_ID`.
  Replace `FORMSPREE_ID` in `index.html` and `book/index.html`. Until then the form shows a
  "preview, not connected" message and sends nothing.
- **Online booking system.** Open `assets/js/main.js` and paste the booking address into
  `BOOKING_URL` at the top. Every "Book" button on the site then opens that address.
  Left empty, the buttons open the Book page.

## Images

All photographs were generated with SpyBox (Nano Banana 3) as atmosphere only.
They do not show the salon, its work or its clients. Replace them with real photos when available
(keep the file names and sizes, or update `width`, `height` and `srcset`).

## Go live list

Waiting on the client or on launch:

- Phone number, email address, opening hours, opening date
- Prices
- Confirmed service menu, hair menu, facial menu, spray tan details
- Booking system link (`BOOKING_URL`) and Formspree form ID
- Social media links
- Domain name, then: canonical tags, `sitemap.xml`, `robots.txt`, `og:url`, and change the
  `og:image` address (currently the GitHub Pages address) to the domain
- Add phone, opening hours, url and image to the BeautySalon structured data once confirmed
