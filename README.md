# Sightline

An open, phone-first 3D guide to procedure rooms and labs. Stand inside a room, look around by dragging or turning your phone, and switch on layers that show what you can't see: the sterile field and scatter radiation.

First room: a single-plane cardiac cath lab.

Orientation only. Not medical advice, not training to perform anything, and your host's instructions override this app.

## Run locally

No build step. Serve the `app/` folder over HTTP:

    python3 -m http.server 8080 -d app

Phone motion sensors need HTTPS, so test gyro on the published link.

## Heavy files

Raw models, renders and generator caches live outside the repo on `/Volumes/SlawBulk/sightline/`.

## Status words

`implemented` (code exists), `verified` (ran and was checked), `human_validated` (only the owner sets this).
