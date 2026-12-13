# Tradesleuth

Company-name entity resolution with a human in the loop. Upload a CSV/TSV/XLSX (or use the 462-row sample), set up the cleaning, review the matches, export the results.

## Run it

Open `index.html` in a browser. No install and no server needed. It loads PapaParse, the Excel library and fonts from a CDN, so you need to be online.

## Edit it

The code is in `src/`. After changing anything there, run:

    python3 build.py

That rebuilds `index.html` from `src/` (CSS in `part1.html`, markup in `part2.html`, sample data in `sample.json`, scripts in `core.js, ui1.js, ui2.js, ui3.js, ui5.js, ui6.js, ui4.js`, joined in that order).

## Chatbot

The chat panel is there but not connected to any model or API key. Every message gets the reply `not connected yet`. The handler is `handle()` in `src/ui5.js`.

## Database

None. Everything runs in the browser and nothing is stored on a server.
