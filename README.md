# Felix Malombe portfolio

A static site served by nginx (see `Dockerfile`, `repoint.sh`). Its content is managed through a built-in site editor.

## Editing content

Open **`/admin/`** on the live site (for example `https://felixmalombe.com/admin/`) and sign in with a GitHub token:

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to this repository only, and **Contents: Read and write** permission.
2. Paste it into the sign-in screen. It is kept only in that browser.

In the editor you can change any text, link or image on the Home, Profile, Engage and Contact pages. You can also add, remove and reorder list items: focus areas, cards, roles, services, awards and credentials. The preview on the right updates as you type. Press **Publish changes** to save.

Publishing makes one commit to `main` with:

- `content/site.json`: all the site's content
- the regenerated pages (`Felix-Portfolio/*.html`, including the printable `leadership-cv.html`)
- any uploaded images (`Felix-Portfolio/assets/uploads/`; large photos are scaled down first)

If someone else published in the meantime, the editor refuses to overwrite their work and asks you to reload.

## Going live after a publish

The server serves what is in its checkout, so it has to pull new commits. Run `autodeploy.sh` from cron on the server:

```
* * * * * /path/to/Felix-Malombe-Portfolios/autodeploy.sh >> /var/log/felix-autodeploy.log 2>&1
```

Every minute it checks GitHub. When there is a new commit, it pulls it and rebuilds the container.

## For developers

- Page templates: `Felix-Portfolio/admin/render.js` (used by both the editor and the build script)
- `npm run build`: regenerate the HTML after editing `content/site.json` or the templates by hand
- `npm run check`: fail if any page is out of date

Edit the templates, not the generated `.html` files: the next publish from the editor overwrites the `.html` files.
