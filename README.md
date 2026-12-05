# Open Hangar

A public gallery of aircraft images and specifications: openly licensed photographs beside sourced spec sheets, a
compare tool, a first-flight timeline and a live air traffic map.

Live at https://openhangar.tenshisystems.com/, built in the Tenshi CMS (cms.tenshisystems.com). This repository holds
the data, the photos and the scripts that build the site.

- `data/records/types.json`: 66 aircraft types. Every spec value is a Wikidata statement (CC0) converted to metric and
  imperial units; a field with no Wikidata value reads "Not sourced". Overviews quote Wikipedia (CC BY-SA 4.0).
- `data/records/photos.json`: 160 photographs from Wikimedia Commons, with each file's photographer and license as its
  Commons page states them (`data/commons.json`). `img/photos/` holds 1600 px copies with location data stripped.
- `data/records/manufacturers.json`, `data/records/museums.json` (museum pictures in `img/museums/`, credits in
  `data/museum_photos.json`).
- `cms/hangar.css`, `cms/hangar.js`: the additions to the site's template (a copy of Atlas named "Open Hangar").
- The live air traffic map is the CMS's "Live air traffic map" block (platform/cms/widgets/flight_map.py in the
  tenshisystemsengineering repository), fed by adsb.lol (ODbL) and the OpenSky Network.

## Discovery features

`python tools/features.py` builds `data/features/`: aircraft of the day, the size-to-scale outlines, the quiz, the records wall,
family trees (Wikidata P279, P144, P155, P156), manufacturer timelines and company history, where a preserved example is
recorded, and the airport list for spotter mode. `cms/hangar.js` (sections 7-13) draws them; `tools/cms_features.js` installs
them in the CMS (template files, pages, the homepage block, the footer link). The Wikidata pulls behind them are in
`data/wd/lineage_raw.txt`, `data/wd/airframes.json` and `data/wd/maker_links.json`. Cockpit and engine photos are read live
from Wikimedia Commons on each type page; the live counts use the site's own flight map service.

## Rebuild

    python tools/photos.py "<Aircraft Photos folder>"    # web copies + data/photos.json
    python tools/wd_sparql.py && python tools/wd_facts.py  # Wikidata facts (types)
    python tools/wiki_and_commons.py                      # Wikipedia leads + Commons credits check
    PYTHONPATH=tools python tools/wd_museums.py && PYTHONPATH=tools python tools/museum_photos.py && PYTHONPATH=tools python tools/wd_makers.py
    python tools/build_records.py                         # data/records/*.json
    python tools/cms_site.py                              # tools/cms-build.js

Then, in a browser tab signed in to the CMS:

    window.OH = { siteId: <id>, raw: "https://raw.githubusercontent.com/jcali0351/open-hangar/<commit>/" };
    eval(await (await fetch(OH.raw + "tools/cms-build.js")).text());

## Licenses

Database: Open Database License 1.0. Original text: CC BY 4.0. Photographs: the license stated on each file.
