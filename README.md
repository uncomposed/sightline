# Sightline

An open, phone-first 3D guide to procedure rooms and labs. Stand inside a room, look around by dragging or turning your phone, and switch on layers that show what you can't see: the sterile field and scatter radiation.

First room: a single-plane cardiac cath lab.

Orientation only. Not medical advice, not training to perform anything, and your host's instructions override this app.

## Try it

Live at https://sightline.proximitytoprogress.com (GitHub Pages, published from `main`). Phone motion works there because it's HTTPS.

## Run locally

No build step. Serve the `app/` folder over HTTP:

    python3 -m http.server 8080 -d app

Phone motion sensors need HTTPS, so test gyro on the live link.

## Heavy files

Raw models, renders and generator caches stay out of the repo, on an external drive.

## Status words

`implemented` (code exists), `verified` (ran and was checked), `human_validated` (only the owner sets this).

## Reviewing and collaborating

Reviewers don't need to be invited. The repo is public, so anyone can try previews and send feedback. Send them [docs/REVIEWERS.md](docs/REVIEWERS.md).

- **Previews:** every pull request from a branch in this repo gets a preview at `sightline.proximitytoprogress.com/pr-preview/pr-<number>/`. A bot posts the link and a QR code on the PR, and the preview is removed when the PR closes. Pull requests from forks don't get previews.
- **Feedback:** the in-app Feedback button opens an issue form with the current step, view and build filled in. Forms are in `.github/ISSUE_TEMPLATE/`, labelled `feedback`, `idea` and `clinical accuracy`.
- **Collaborator access** (Settings → Collaborators) is only for people who'll push branches. On a personal repo it gives write access, so keep it to people you'd trust with the code.

## License

Code: MIT (`LICENSE`). Written content: CC BY 4.0 (`LICENSE-CONTENT.md`).
