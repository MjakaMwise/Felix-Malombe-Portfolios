# Felix Malombe portfolio

A static site served by nginx (see `Dockerfile`, `repoint.sh`). Its content is managed through a built-in site editor.

## Where the content lives

The whole website, meaning every page, its sections in order, and every piece of text, link and image, is one JSON file:

| file | what it is |
|---|---|
| `content/site.json` | the site's structure and content |
| `content/site.schema.json` | the rules `site.json` must follow (section types, required fields) |
| `content/AI-INSTRUCTIONS.md` | a prompt to give an AI together with `site.json` |

The HTML pages are generated from `site.json`. Don't edit `Felix-Portfolio/*.html` by hand.

## Editing content

Open **`/admin/`** on the live site (for example `https://felixmalombe.com/admin/`) and sign in with a GitHub token:

1. Create a [fine-grained token](https://github.com/settings/personal-access-tokens/new) with access to this repository only, and **Contents: Read and write** permission.
2. Paste it into the sign-in screen. It is kept only in that browser.

In the editor you can:

- change any text, link or image
- add, remove and reorder sections and items
- add or remove pages
- see a live preview as you type

Press **Publish changes** to save. Every change is checked against the schema first.

### Editing with an AI

For bigger changes, such as adding a page or rewriting a section, use the editor's **JSON / AI** tab:

1. **Copy for AI** copies the instructions and the current `site.json`.
2. Paste them into ChatGPT, Claude or Gemini and write your request.
3. Paste the JSON it returns into the box and press **Check and apply**. Mistakes, such as an unknown section type, a missing field or a link to a page that doesn't exist, are listed in plain English. You can send that list back to the AI.
4. Review the preview, then publish.

You can also do this without the editor: give `content/AI-INSTRUCTIONS.md` and `content/site.json` to the AI, save the result as `content/site.json`, run `npm run build`, and commit.

### What a publish does

Publishing makes one commit to `main` with:

- `content/site.json`
- the regenerated pages (`Felix-Portfolio/*.html`, including the printable `leadership-cv.html`; files of removed pages are deleted)
- any uploaded images (`Felix-Portfolio/assets/uploads/`; large photos are scaled down first)

If someone else published in the meantime, the editor refuses to overwrite their work and asks you to reload.

## Going live after a publish

The server serves what is in its checkout, so it has to pull new commits. Run `autodeploy.sh` from cron on the server:

```
* * * * * /path/to/Felix-Malombe-Portfolios/autodeploy.sh >> /var/log/felix-autodeploy.log 2>&1
```

Every minute it checks GitHub. When there is a new commit, it pulls it and rebuilds the container. The Docker build regenerates the pages from `content/site.json`. If the content is invalid, the build stops and the current site stays up.

## For developers

- Section templates: `Felix-Portfolio/admin/render.js`. Checks: `Felix-Portfolio/admin/validate.js`. Both are shared by the editor and the build script.
- To add a section type: describe it in `content/site.schema.json` (the editor builds its form from the schema), render it in `render.js`, and document it in `content/AI-INSTRUCTIONS.md`.
- `npm run build`: check the content and regenerate the HTML (plus the editor's copies of the schema and AI instructions)
- `npm run check`: change nothing; fail if the content is invalid or any file is out of date

Edit the templates, not the generated `.html` files: the next publish from the editor overwrites the `.html` files.
