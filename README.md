# integratedpt.org

This repository keeps the old `integratedpt.org` domain pointing at the current website of Integrated Physical
Therapy (IPT), a physical therapy practice in the Madison, Wisconsin area. IPT moved its website to a new vendor at
<https://integratedptwi.com/> in May 2026. Anyone who visits `integratedpt.org` or `www.integratedpt.org` (old
bookmarks, search results, printed material) is sent there.

**Status: redirect-only (since 2026-05-17).** The repository no longer contains a website. Its only working code is
a small redirect function that runs at the edge of Amazon CloudFront, a content delivery network, in AWS region
`us-east-1`.

## How it works

Every request for `integratedpt.org` or `www.integratedpt.org` reaches the CloudFront distribution
`E2FEV1DY0V5FHM`. A CloudFront Function named `integratedpt-www-redirect` runs on each request before anything else
(a "viewer-request" function) and answers with `301 Moved Permanently` and `Location: https://integratedptwi.com/`.
The request never reaches the S3 bucket behind the distribution.

```
visitor ──> integratedpt.org / www.integratedpt.org
              │  (DNS: Route 53 hosted zone)
              ▼
         CloudFront distribution E2FEV1DY0V5FHM
              │  viewer-request: integratedpt-www-redirect
              ▼
         301 Moved Permanently ──> https://integratedptwi.com/

         S3 bucket "integratedpt.org" (origin; no longer reached)
```

- The redirect is permanent (301) and carries `Cache-Control: public, max-age=3600`, so browsers and CloudFront may
  cache it for one hour.
- The path is not kept: `integratedpt.org/anything` goes to the home page of the new site. The new site has a
  different URL structure, so forwarding old paths would land visitors on "page not found" errors.

**Language and runtime:** JavaScript on the CloudFront Functions runtime `cloudfront-js-2.0`. There is no framework,
no package manager and no build step.

**Files**

| Path | What it is |
| --- | --- |
| `cloudfront/redirect-function.js` | The redirect function. The only live code in the repository and the source of truth for what runs in AWS. |
| `.github/workflows/deploy.yml` | GitHub Actions workflow that publishes the function to AWS on every push to `main`. |
| `CLAUDE.md` | Notes for AI coding assistants; repeats the architecture and deploy facts. |
| `.claude/settings.json` | Claude Code project settings (enables one plugin). Not used by the site. |
| `.gitignore` | Ignores `.DS_Store` and local Claude Code project files. |

**AWS resources** (all created by hand in the AWS console in 2019; no infrastructure-as-code manages them):

- S3 bucket `integratedpt.org` (the distribution's origin, now effectively dead storage)
- CloudFront distribution `E2FEV1DY0V5FHM` with the function `integratedpt-www-redirect` attached
- Route 53 hosted zone for `integratedpt.org`
- ACM (AWS certificate manager) TLS certificate for the domain

## Setup

There is nothing to run locally. To change the redirect you need:

- Git and push access to the GitHub repository `MMeffert/integratedpt.org`.
- Optional, only for testing or deploying by hand: the AWS CLI with credentials for the AWS account that owns the
  distribution. The manual commands in the comment at the top of `cloudfront/redirect-function.js` use an AWS CLI
  profile named `personal`.

To try a change before it goes live, use the AWS CLI's `aws cloudfront test-function` against the function's
DEVELOPMENT stage, or the "Test" tab for the function in the CloudFront console.

## Config and secrets

| Setting | Value | Where it lives |
| --- | --- | --- |
| Redirect target | `https://integratedptwi.com/` | Hard-coded in `cloudfront/redirect-function.js` (also echoed in the last step of `deploy.yml`) |
| AWS region | `us-east-1` | `env.AWS_REGION` in `.github/workflows/deploy.yml` |
| S3 bucket | `integratedpt.org` | `env.S3_BUCKET` in `deploy.yml` |
| CloudFront distribution | `E2FEV1DY0V5FHM` | `env.CLOUDFRONT_DISTRIBUTION_ID` in `deploy.yml` |
| CloudFront function name | `integratedpt-www-redirect` | `env.CF_FUNCTION_NAME` in `deploy.yml` |
| AWS role for deploys | (secret) | GitHub Actions repository secret `AWS_ROLE_ARN` |

The workflow signs in to AWS with GitHub's OpenID Connect (OIDC) token, so no AWS access keys are stored anywhere.
The role named by `AWS_ROLE_ARN` must allow:

- `s3:*` on the `integratedpt.org` bucket
- `cloudfront:CreateInvalidation`
- `cloudfront:DescribeFunction`, `cloudfront:UpdateFunction` and `cloudfront:PublishFunction`

If a deploy fails with `AccessDenied` on the "Deploy CloudFront function" step, the last three permissions are
missing from the role.

## Tests and CI

There are no automated tests. The check is the live redirect itself:

```bash
curl -sI https://integratedpt.org/
```

It should show `HTTP/2 301`, `location: https://integratedptwi.com/` and
`x-cache: FunctionGeneratedResponse from cloudfront`. The same should hold for `https://www.integratedpt.org/` and
for any path, for example `https://www.integratedpt.org/old-page.html`.

There is one workflow, `.github/workflows/deploy.yml` ("Deploy to AWS"). It runs on every push to `main` and can be
started by hand from the Actions tab (`workflow_dispatch`). It:

1. Signs in to AWS through OIDC using the role in `AWS_ROLE_ARN`.
2. Runs `aws s3 sync . s3://integratedpt.org --delete`, skipping git, CI, editor and `cloudfront/` files. With no
   site content left this is effectively a no-op, or a cleanup of anything stale in the bucket.
3. Uploads `cloudfront/redirect-function.js` to the `integratedpt-www-redirect` function and publishes it to LIVE.
4. Invalidates the whole CloudFront cache (`/*`) on distribution `E2FEV1DY0V5FHM`.

## Deploy

Merge or push to `main`; the "Deploy to AWS" workflow publishes the function and clears the cache. There is no
`DEPLOY.md`. Changes to the redirect (a different destination, a temporary 302, keeping paths) are all edits to
`cloudfront/redirect-function.js`.

## Gotchas and history

- **Do not add website content back.** If IPT ever asks to host pages here again, decide first whether to revive
  this site or build something new.
- **The sync step deletes.** `aws s3 sync --delete` removes from the bucket anything not in the repository, so a
  file added at the repository root would be uploaded and a file removed would be deleted from S3. This README is
  not excluded, so it is copied into the bucket too. The bucket is not reached by visitors today, so this has no
  visible effect.
- **Cached redirects.** Browsers may remember a 301 for a long time, and CloudFront caches it for an hour. After a
  change, test with `curl` or a private window rather than a normal browser tab.
- **History.**
  - 2019-05 to 2022-09: the static IPT site (table-based HTML, image-based navigation, three Madison-area
    clinic locations), hosted from S3 and CloudFront, with content updates committed by hand.
  - 2026-02-08: the live site files were re-committed and merged with that history, and a GitHub Actions deploy,
    code cleanup, SEO metadata and a `www` redirect were added.
  - 2026-05-17: IPT moved to integratedptwi.com. All site content was removed and the CloudFront function was
    changed to redirect everything to the new site. The last commit with the full site is `aa1b761`; recover old
    pages from git history if ever needed (`git show aa1b761:<path>` or `git checkout aa1b761`).

## Where to read more

- `cloudfront/redirect-function.js`: the function, with manual AWS CLI deploy commands in its header comment.
- `.github/workflows/deploy.yml`: the deploy steps.
- `CLAUDE.md`: the same architecture and deploy notes, written for AI assistants.
- Git history before commit `5a9a934` for the retired website.
