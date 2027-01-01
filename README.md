# Genesis Beauty Lounge

Preview website for Genesis Beauty Lounge, 292 Smith Street, Collingwood VIC 3066.
Plain HTML, CSS and vanilla JavaScript. No framework and nothing to install.

## Changing a price

1. Edit the price in `data/menu.json`. It is the only place a price is written.
2. Run this command (it needs Node.js and nothing else):

   ```
   node scripts/build.mjs
   ```

3. Commit and push. The script writes the prices into the pages as normal text and prints the count per category.

## Turning the nail prices on

In `data/menu.json`, change `"showNailPrices": false` to `true` and run the command above.
The Nail Bar page and the Services page then show the price list, every "Coming soon" line
(home tile, menus, footer) goes away, and Nail Bar joins the booking form and the structured data.
No layout change is needed.

## Turning the Japanese Head Spa prices on

In `data/menu.json`, change `"showHeadSpaPrices": false` to `true` and run the command above.
The Massage page and the Services page then show the five head spa prices under their own heading.
Until then a "Coming soon" card stands in their place.

Any category or group in `data/menu.json` can be held back the same way: give it a `"setting"`
name, add that name under `"settings"`, and write its `"comingSoon"` words. Without `"comingSoon"`
words, a held back group is left out with no card.

## Cosmetic Tattoo Bar

The client's updated price list left this category out, so it is off the site. Its 20 prices are
still in `data/menu.json`. To bring the page, tile and menu line back, change
`"showCosmeticTattoo": false` to `true` and run the command above. The home page grid picks its
own number of columns from the number of tiles.

## Packages and signature services

- Packages are shown as cards. Each package in `data/menu.json` can carry `duration`, `description`
  and `tags`. A package without them shows its name and price only.
- The filter buttons on the Packages page are made from the group titles.
- The five "Our signature services" on the Massage page are under `"signature"` in the massage category.

## Swapping the logo

Replace the files in `assets/brand/`, keeping the same names. Then run `node scripts/build.mjs`, which
reads the new logo's proportions so it is never stretched. The paths are listed once, in `data/site.json`.

| File | Size | Used for |
| --- | --- | --- |
| `logo.webp` | 218 x 68 | Header, 1x: emblem beside the name (transparent) |
| `logo-2x.webp` | 435 x 136 | Header, 2x (transparent) |
| `logo.png` | 435 x 136 | Header fallback for old browsers (transparent) |
| `logo-stacked.webp` | 220 x 235 | Footer, 1x: emblem above the name (transparent) |
| `logo-stacked-2x.webp` | 440 x 470 | Footer, 2x (transparent) |
| `logo-stacked.png` | 440 x 470 | Footer fallback (transparent) |
| `share.jpg` | 1200 x 630 | Social share image |
| `favicon.ico` | 16, 32 and 48 | Browser tab, the G from the logo |
| `favicon-32.png` | 32 x 32 | Browser tab |
| `favicon-192.png` | 192 x 192 | Android, the emblem |
| `apple-touch-icon.png` | 180 x 180 | iPhone home screen, the emblem |

The logo sits on black (`#0B0B0B`), so a new one must be light.
Every brand colour is a variable at the top of `assets/css/style.css`.

The folder `logo-options/` holds logo versions for the client to compare. It is not linked from any page.
`genesis-bold-capitals-on-black.png` there is the logo now on the site, as a 2048 px square.

## Pop up

The pop up shows once per visitor, on every page except Book, and only when there is a phone number. Its words, timing and photo are under
`"popup"` in `data/site.json`:

- `offer` is empty. Type a line there and it shows under the headline.
- `delaySeconds` and `rememberDays` set when it opens and how long it stays away.
- `"enabled": false` removes it from the site.

Run `node scripts/build.mjs` after any change.

## Structure

```
data/menu.json          Categories, services, prices, page titles and intros
data/site.json          Site address, logo files, titles of the other pages
data/content.json       Extra page copy, FAQs and the individual service pages
scripts/build.mjs       Writes the pages from the files above
index.html              Home
services/index.html     Full price list
about/index.html        About
book/index.html         Booking request
hair, nails, brows, lashes, facials, massage, waxing, mens-edit, packages, cosmetic-tattoo
                        One page per category
assets/css/style.css    The one shared stylesheet
assets/js/main.js       The one small script
```

- The category pages, individual service pages, `404.html`, `sitemap.xml`, `robots.txt` and `llms.txt` are written in full by the script. Do not edit them by hand.
- In Home, Services, About and Book, only the parts between `<!-- build:... -->` and `<!-- /build:... -->`
  are written by the script. Edit the rest by hand.
- Run the script after changing `style.css` or `main.js` too: it updates the version number on their links.
- Every path is relative (except in `404.html`, which uses the full domain), so the site works in a subfolder (GitHub Pages) and on a custom domain.

## Opening hours

The hours are under `"hours"` in `data/site.json`. They show on the home page, the About and Book
pages and in the footer, and they go into the structured data. Change them there and run
`node scripts/build.mjs`.

## Booking

- **WhatsApp.** The business mobile number is written once: `WHATSAPP_NUMBER` at the top of
  `assets/js/main.js`, in international format, digits only (`61400000000` for 0400 000 000).
  After changing it, run `node scripts/build.mjs`, which also puts it in the structured data.
  - With a number: the booking forms and the pop up open WhatsApp with the message written, and the
    phone number and "Call us" buttons show. Nothing is sent or stored anywhere else.
  - Without a number: the forms, call buttons and pop up stay hidden and "Bookings open soon" shows.
- **Email.** `"email"` in `data/site.json`. It shows under the phone number and goes into the structured data.
- **Online booking system.** Open `assets/js/main.js` and paste the booking address into
  `BOOKING_URL` at the top. Every "Book" button on the site then opens that address.

## Images

All photographs were generated with SpyBox (Nano Banana 3) as atmosphere only.
They do not show the salon, its work or its clients.
The home page portraits are listed under `"hero"` in `data/site.json`. Add more entries there and they fade from one to the next.

## Go live list

- Final logo, opening date
- Nail Bar and Japanese Head Spa opening
- Booking system link (`BOOKING_URL`), if they want one
- Social media links
- Domain: the pages already name `https://genesisbeautylounge.com.au/` (`baseUrl` in `data/site.json`).
  Add the `CNAME` file when the DNS is ready
