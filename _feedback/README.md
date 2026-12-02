# Portage feedback

The feedback form sends public submissions to the [Portage issue board](https://github.com/rikardwissing/portage-feedback/issues). Visitors can submit without a GitHub account.

The Worker needs a repository-scoped GitHub credential with Issues read and write access to `rikardwissing/portage-feedback`. Set it as the `GITHUB_ISSUES_TOKEN` Worker secret. The `SITE_ORIGIN` binding is the origin of the static marketing site.

Install dependencies with `npm ci` in this directory. Use `npm run dev` for the local Worker and `npm run build` for its deployment bundle. After deploying the Worker, set `PORTAGE_FEEDBACK_ENDPOINT` to its full HTTPS `/submit` URL when running `python3 scripts/build.py` from the site root. The default static build links directly to the issue board.
