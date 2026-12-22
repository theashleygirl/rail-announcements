# Homepage redesign

Parked, not built. The homepage lists 29 systems: 19 sit under "Rolling stock" in the order they were added, and 13 say "New!". This regroups
them so that people can find the one they want. It keeps the site's look, and every address stays the same.

Open `mock-up.html` in a browser to see it, or look at `desktop.png` and `phone.png`.

## Above the list

1. The logo and "Rail announcements", on one line on phones.
2. The same four links, in two columns on phones.
3. "Hear live announcements for almost any UK station", with a "Listen live" button.
4. "Build and play announcements from real recordings."
5. Links to each group: Stations, Trains, London (TfL), Trams, metros and buses, International.

## The groups

Titles are what's on the side of the train, with the class or system only where an operator has more than one. The second line is what it covers,
then the voice if known, in about 36 characters. Each group is in alphabetical order.

### Stations

| Title          | Second line                  |
| -------------- | ---------------------------- |
| Phil Sayer     | UK-wide, male voice (Amey)   |
| Celia Drummond | UK-wide, female voice (Amey) |
| ScotRail       | Stations across Scotland     |

### Trains

| Title                       | Second line                           |
| --------------------------- | ------------------------------------- |
| Avanti West Coast Pendolino | Class 390 · Emma Lintern, Pete Gold   |
| c2c                         | Class 357, 387 and 720                |
| Great Western Railway       | And First Great Western · Faye Dicker |
| LNER Azuma                  | Class 800 and 801                     |
| Merseyrail                  | Class 777                             |
| Northern                    | Northern Rail and Northern Electrics  |
| Southern and Southeastern   | Electrostar, Turbostar · Julie Berry  |
| Southern Class 313          | Coastway routes around Brighton       |
| Thameslink                  | Class 700, 707 and 717 · Julie, Matt  |
| TransPennine Express        | Northern England and Scotland         |
| Transport for Wales Televic | Newer trains · Elin Llwyd, Eryl Jones |
| Transport for Wales TrainFX | Older announcement system             |
| West Midlands Class 172     | WMR, London Midland · Julie Berry     |
| West Midlands Class 323     | Redditch to Four Oaks · Julie Berry   |

### London (TfL)

| Title                   | Second line                         |
| ----------------------- | ----------------------------------- |
| Docklands Light Railway | Follows each route, stop by stop    |
| Elizabeth line          | Also has London Overground stations |
| Jubilee line            | Stanmore to Stratford               |
| Northern line           | Edgware and High Barnet to Morden   |
| Piccadilly line         | 1973 Tube Stock, with train display |

### Trams, metros and buses

| Title                | Second line                          |
| -------------------- | ------------------------------------ |
| Bee Network buses    | Greater Manchester                   |
| Blackpool Trams      | Andy Mitchell, Bryan Lindop          |
| Edinburgh Trams      | Newhaven to Edinburgh Airport        |
| Manchester Metrolink | M5000 trams, and the older T68       |
| Nottingham Trams     | Nottingham Express Transit (NET)     |
| Tyne and Wear Metro  | Stations, trains and ticket machines |

### International

| Title                 | Second line                     |
| --------------------- | ------------------------------- |
| Banedanmark (Denmark) | Stations, in Danish and English |

Keep the Danish flag, which the mock-up leaves out.

## Other changes to make with it

- Show "New" for 30 days from a stored date, worked out in the browser, and put badges after the title.
- Make the group headings `h2`, and the card titles plain text.
- Keep one list of the systems' titles, addresses and groups, for the homepage and the shared link loader to read.
- Take the operators' names out of the search description, so that it can't go out of date: "Build and play UK station, train, Tube, tram, metro
  and bus announcements from real recordings, or listen live to almost any UK station."
- Stop `src/pages/_app.tsx` filling `window.__audioDrivers`. Nothing in the repository reads it, and it makes every page download the on-train
  systems (1.7 MB, 378 KB compressed).
- Link "Back to system selection" to the system's own group.

## To decide first

- "Thameslink" is too narrow a title, because that page also covers the Class 707 and 717, which other operators run.
- Whether TrainFX really is Transport for Wales's older system. That line is a guess from the changelog.
- What's unfinished about the two systems marked "Beta".

## Left out on purpose

A search box (worth it from about 45 systems), a "last used" system, featured picks, operator logos and groups which fold away.
