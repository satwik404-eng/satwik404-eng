# Satwik’s graphite and mint GitHub profile

Open `preview.html` in a browser for the animated dark preview. The generated README and its SVGs work without a build step.

## Refresh the cards

The **Profile cards** workflow runs daily at 04:23 UTC, after source changes and by hand from the Actions tab. It uses GitHub’s built-in token to commit refreshed dark cards to the default branch.

The initial SVGs use the public GitHub snapshot in `profile/github-public.json`. The first authenticated run fills in the commit total. Activity and streaks follow the GitHub contribution calendar. Languages represent bytes across owned public, non-fork repositories, excluding the profile repository.

## Make changes

Edit `profile/config.json` for the name, bio, projects, and contact buttons. GitHub and LinkedIn are filled in. You can add Instagram and an email address to the links list. Add a new entry with a `name`, a matching icon such as `siInstagram` or `email`, and an HTTPS or mailto `url`.

The header uses a photo and hand-traced curves from the portrait in your public developer portfolio. To use a different photo, put it in `profile/`, set `portrait` to its filename, and remove `portraitPaths` to enable automatic tracing.

Use Node.js 22 or newer.

```sh
npm ci
npm run render
npm run preview
```

The preview server listens on [127.0.0.1:4177](http://127.0.0.1:4177/). Run `npm run fetch` before rendering if your shell already has a suitable `GITHUB_TOKEN`. The fetched data directory is ignored by Git.

Font licenses for Archivo and JetBrains Mono are in `profile/licenses/`. Brand icon outlines are sourced from Simple Icons where available.
