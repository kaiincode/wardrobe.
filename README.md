# wardrobe.

A one-page wardrobe with a photo-based gallery and outfit planning in English. The catalog holds 23 clothing pieces, five pairs of UNIQLO SUPIMA COTTON Wide Ribbed socks grouped into three colors, and two pairs of shoes. The gallery runs from outerwear to tops, bottoms, socks and shoes.

```sh
npm run dev
```

Open http://localhost:4173. On the same Wi-Fi, a phone can open the computer's local IPv4 address using port 4173. Set `PORT` to use another port.

Browse the horizontal image gallery by dragging, swiping, or using the arrow keys. Official packshots retain their color. Illustrated angles are labeled. The nine pieces added by description use three ImageGen views, including the white JWA polo with green collar trim. Brandless pieces use Basic product names. Product references are linked where available.

The outfit tool defaults to Japanese-inspired smart casual in hot, humid Saigon. It favors short-sleeve linen or a polo, relaxed tailored trousers, a quiet two- or three-color palette and shoes matched to the outfit. Every result includes a top, bottom, socks and shoes. Mild and cool settings allow optional layers. Everyday and weekend styling can select shorts and the white Air Force 1s.

Configure `OPENROUTER_API_KEY` on the server in the environment or ignored `.env.local` file. The app uses [Nemotron 3.5 Super VL](https://openrouter.ai/nvidia/nemotron-3.5-super-vl:free) with [Nemotron 3.5 Lightning](https://openrouter.ai/nvidia/nemotron-3.5-lightning:free) as its free fallback. Set `OPENROUTER_MODEL` to override the primary model. The app pairs outfits locally if the key is missing or the provider is unavailable.

The OpenRouter request contains product names, colors, category keys, the home climate, occasion, weather and the previous outfit keys. The response contains item keys. The key stays server-side.

The styling prompt takes cues from [UNIQLO's summer linen styling](https://www.uniqlo.com/sg/en/news/topics/2026032601/) and [BEAMS' polo and wide-trouser proportions](https://www.beams.co.jp/blog/5915/168446/). The [Be Classy LF54](https://beclassy.vn/lf54) is shown in black. Both the LF54 and [white Air Force 1 ’07](https://www.nike.com/gb/t/air-force-1-07-mens-shoes-n8juM1H2/CW2288-111) use ImageGen illustrations for the toe-on front views, based on official photos. The LF54 rear view is also illustrated.

The black-on-white `w.` mark is served as an SVG favicon and a 180 × 180 PNG for Safari's Add to Home Screen.

Vercel builds the static site into `dist/` and runs `api/outfit.js` as a Node.js Function. Set `OPENROUTER_API_KEY` in the Vercel project environment for the deployment target. The static build does not copy environment files.
