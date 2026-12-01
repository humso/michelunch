# Places research — 1 Dec 2026

How the v0.1 list in `places.json` was built:

1. **Candidates:** OpenStreetMap places within 850 m of 33 Old Broad St (~500 places), plus Google Maps searches for katsu curry, Japanese, Vietnamese, salad and pasta nearby, plus The Infatuation and Time Out City guides.
2. **Quality filter:** Google Maps rating 4.0 or higher, open (not "permanently" or "temporarily closed"). Ratings were used only to filter. They are not stored in `places.json`.
3. **Walk times:** Google Maps walking directions from the office at 33 Old Broad St, read on 1 Dec 2026.
4. **Prices:** mostly **estimates** from Google's "£ per person" band. Only Marugame's katsu meal deal (£12.95) is from a menu listing. These need checking in person.

## Included (v0.1)
| Place | Walk | Est. £ | Google at time of check |
|---|---|---|---|
| M&S Foodhall, Bishopsgate | 3 | 6 | 4.4 (200) |
| HOP Vietnamese, 60 London Wall | 4 | 11 | 4.7 (870) |
| The Salad Project, 1 Old Broad St | 4 | 11 | 4.3 (286) |
| Bánh Mì Kêu Deli City, 168 London Wall | 5 | 10 | 4.8 (1,361) |
| Urban Greens, 26 Copthall Ave | 5 | 11 | 4.7 (88) |
| SushiDog, 166–170 Bishopsgate | 6 | 9 | 4.7 (343) |
| itsu, 2 Copthall Ave | 6 | 9 | 4.7 (339) |
| Eatviet, 10 Devonshire Row | 6 | 11 | 4.4 (76) |
| The Salad Kitchen, 23 Threadneedle St | 6 | 11 | 4.8 (167) |
| NOTTO Pasta, 1 Broadgate | 6 | 12 | 4.5 (69) |
| Marugame Udon, 114 Middlesex St | 8 | 13 | 4.5 (4,512) |
| City Càphê, 17 Ironmonger Ln | 9 | 10 | 4.4 (452) |
| 3 Miền, 64 Middlesex St | 10 | 12 | 4.7 (593) |
| Hohaki, 68 Middlesex St (phở-focused) | 10 | 13 | 4.6 (475) |
| Wasabi, 30 Fenchurch St | 10 | 9 | 4.2 (461) |
| Office canteen | 0 | 13 | — (exempt from the £13 cap) |

## Gresham Street offices (added 1 Dec)
Walk times measured in Google Maps from **10 Gresham St** and **25 Gresham St**. The Old Broad St places that are within 10 min of Gresham St: City Càphê (4 / 5), itsu Copthall Ave (9 / 9), Bánh Mì Kêu (10 / 9), Urban Greens London Wall (10 / 10), The Salad Project Old Broad St (10 / 11), The Salad Kitchen (10 / 11), HOP London Wall (11 / 10). The rest are 15+ min away.

Places added for Gresham St (walk from 33 Old Broad / 10 Gresham / 25 Gresham, "—" = well over 10, not measured):

| Place | Walks | Est. £ | Google at time of check |
|---|---|---|---|
| Tossed, 120 Cheapside | 13 / 1 / 3 | 10 | 4.4 (116) |
| itsu, 107 Cheapside | 12 / 2 / 5 | 10 | 4.5 (487) |
| Honi Poke, 144 Cheapside | 14 / 2 / 4 | 12 | 4.6 (326) |
| Coco di Mama, 10 St Martin's Le Grand | — / 4 / 4 | 8 | 4.3 (231) |
| Urban Greens, 1 New Change | — / 4 / 6 | 11 | 4.6 (201) |
| M&S Simply Food, 3A New Change | — / 4 / 6 | 6 | 4.2 (291) |
| K10, 15 Queen St (katsu) | 11 / 5 / 7 | 9 | 4.2 (227) |
| Pilpel, Queens Head Passage | — / 5 / 6 | 8 | 4.7 (678) |
| Eatviet, 11 Bow Ln | 12 / 6 / 9 | 11 | 4.6 (88) |
| Dan Pho, 43 Queen Victoria St (phở-focused) | 11 / 6 / 9 | 12 | 4.7 (109) |
| The Salad Project, 32 Watling St | 11 / 6 / 8 | 11 | 4.4 (95) |
| MANGIO Pasta, 30 Knightrider St | — / 7 / 9 | 9 | 4.6 (969) |
| Donburi, 9 Ludgate Sq (katsu) | — / 8 / 10 | 12 | 4.5 (223) |

Left out near Gresham St: Kurumaya (£20–50 band), Tesco Express Cheapside and Sainsbury's Paternoster Sq (3.5), K10 St Paul's (3.9), Bánh, 55 Long Ln (4.9 but 11 / 10 min and unclear what it serves).

## Checked and left out
| Place | Why |
|---|---|
| Tsuru, 201 Bishopsgate (katsu) | Permanently closed |
| Shoryu Ramen, Broadgate | Permanently closed |
| Inigo Sushi Handrolls | Permanently closed |
| Wasabi, 52 Old Broad St | Temporarily closed |
| Other Wasabi branches near Liverpool St | Rated 3.3–3.7 |
| Whole Foods, Blomfield St | Rated 3.7 |
| K10 Bank, 15 Queen St (katsu) | 11 min walk |
| Naniwa, 133 Middlesex St (katsu curry) | 7 min, 4.4, but £20–30 band. Could come in if the lunch price is ≤ £13 |
| Koya City, Miyako, Yuzu, Shiro | £20+ bands |
| Yum Bowl, Harrow Pl | 4.8 but only 29 reviews |

## Sources
- Google Maps (place pages and walking directions), read 1 Dec 2026
- OpenStreetMap via the Overpass API
- [The Infatuation: Where to grab lunch in the City](https://www.theinfatuation.com/london/guides/where-to-eat-lunch-city-london)
- [The Infatuation: Kêu City](https://www.theinfatuation.com/london/reviews/keu-city)
- [Time Out: Liverpool Street restaurants](https://www.timeout.com/london/restaurants/liverpool-street-restaurants)
- [Just Eat: Marugame Udon Liverpool Street menu](https://www.just-eat.co.uk/restaurants-marugame-udon---liverpool-street-aldgate/menu)
