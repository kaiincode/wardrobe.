# wardrobe.

A one-page wardrobe with a photo-based gallery and outfit planning in English. The catalog holds 24 clothing pieces, five pairs of UNIQLO SUPIMA COTTON Wide Ribbed socks grouped into three colors, and three pairs of footwear. The gallery runs from outerwear to tops, bottoms, socks and shoes.

```sh
npm run dev
```

Open http://localhost:4173. On the same Wi-Fi, a phone can open the computer's local IPv4 address using port 4173. Set `PORT` to use another port.

Browse the horizontal image gallery by dragging, swiping, or using the arrow keys. Official packshots retain their color. Illustrated angles are labeled. The white JWA polo (485564) has blue collar and cuff trim and uses the official UNIQLO front photo, with illustrated side and rear views. Brandless pieces use Basic product names. Product references are linked where available.

Work outfits suit a casual tech office in Saigon and exclude shorts. Weekend outfits draw from the full wardrobe. The shuffle prioritizes changing the top, bottom and shoes, then favors pieces shown less often and balances color and silhouette. Socks are optional with slides, and light layers appear occasionally.

Today's outfit opens above the rail and is saved for the day in the current browser. Saigon time determines the daily default: Work on weekdays and Weekend on Saturdays and Sundays. The lock on each outfit piece and **Keep** on the rail hold a piece through shuffles until it is unpinned, unavailable, or a new day begins.

Use **Wore this** to send the outfit's clothes and socks to laundry. Use **In laundry** on an individual item to mark it or return it to rotation. Duplicate sock colors remain available while a clean pair is left. Recent outfits and laundry counts are saved in the current browser.

Configure `OPENROUTER_API_KEY` on the server in the environment or ignored `.env.local` file. The app uses [Nemotron 3.5 Lightning](https://openrouter.ai/nvidia/nemotron-3.5-lightning:free) to choose among shortlisted looks, using the occasion and product names and colors. Set `OPENROUTER_MODEL` to override the model. The app uses its highest ranked look if the key is missing or the provider is unavailable. The key stays server-side.

The styling prompt takes cues from [UNIQLO's summer linen styling](https://www.uniqlo.com/sg/en/news/topics/2026032601/) and [BEAMS' polo and wide-trouser proportions](https://www.beams.co.jp/blog/5915/168446/). The [Be Classy LF54](https://beclassy.vn/lf54) is shown in black. Both the LF54 and [white Air Force 1 ’07](https://www.nike.com/gb/t/air-force-1-07-mens-shoes-n8juM1H2/CW2288-111) use ImageGen illustrations for the toe-on front views, based on official photos. The LF54 rear view is also illustrated.

The black-on-white `w.` mark is served as an SVG favicon and a 180 × 180 PNG for Safari's Add to Home Screen.

Vercel builds the static site into `dist/` and runs `api/outfit.js` as a Node.js Function. Set `OPENROUTER_API_KEY` in the Vercel project environment for the deployment target. The static build does not copy environment files.
