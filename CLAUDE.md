# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Status: redirect-only as of 2026-05.** Integrated Physical Therapy (IPT) handed the web presence off to a new vendor at https://integratedptwi.com/. This repository no longer hosts the IPT website — it exists solely to keep the `integratedpt.org` domain 301-redirecting to the new site.

The repo originally contained the full static IPT site (table-based HTML, image-based nav, three Madison-area clinic locations). All of that content has been removed; if it's needed historically, recover it from git history (last full version: commit `aa1b761`, May 2026).

## Architecture

A CloudFront function intercepts every request to `integratedpt.org` and `www.integratedpt.org` at the edge and returns `301 Moved Permanently` with `Location: https://integratedptwi.com/`. The S3 origin is never reached, so the bucket is effectively dead storage.

- **Function**: `integratedpt-www-redirect` on distribution `E2FEV1DY0V5FHM` (viewer-request, runtime `cloudfront-js-2.0`)
- **Behavior**: 301 with 1-hour cache-control. Path is **not preserved** (the new site has a different URL structure; preserving paths would cause 404s).
- **Source of truth**: `cloudfront/redirect-function.js` in this repo. Edits to that file are published to AWS by the GitHub Actions workflow on push to `main`.

## Key Files

- `cloudfront/redirect-function.js` — CloudFront function source. The only "live" code in the repo.
- `.github/workflows/deploy.yml` — On push to `main`: syncs the (now-empty) bucket, publishes the CloudFront function, invalidates the CloudFront cache.

## Deployment

Push to `main` triggers `.github/workflows/deploy.yml`:
1. OIDC auth via `aws-actions/configure-aws-credentials` (role ARN in GitHub secret `AWS_ROLE_ARN`)
2. `aws s3 sync . s3://integratedpt.org --delete` (excludes git/CI/IDE meta and `cloudfront/`). With the site pruned, this is effectively a no-op or a cleanup of stale bucket contents.
3. `aws cloudfront update-function` + `publish-function` for `integratedpt-www-redirect` — pushes the latest `cloudfront/redirect-function.js` to AWS.
4. `aws cloudfront create-invalidation --paths "/*"` on distribution `E2FEV1DY0V5FHM`.

The OIDC role needs `s3:*` on the bucket plus `cloudfront:CreateInvalidation`, `cloudfront:DescribeFunction`, `cloudfront:UpdateFunction`, `cloudfront:PublishFunction`. If a deploy fails with `AccessDenied` on the CloudFront function step, those last three perms are missing.

Infrastructure (S3 bucket, CloudFront distribution, Route 53 hosted zone, ACM cert) was created manually in 2019 — no IaC manages it.

## Important Notes

- **Don't add static site content back**. If IPT ever asks to host content here again, that's a separate conversation about whether to revive this site or build something fresh.
- **Changes to the redirect target** (e.g., a different destination URL, switching to 302, preserving paths): edit `cloudfront/redirect-function.js` and push. The workflow handles the AWS-side deploy.
- **Verifying the live redirect**: `curl -sI https://integratedpt.org/` should return `HTTP/2 301` with `Location: https://integratedptwi.com/` and `X-Cache: FunctionGeneratedResponse from cloudfront`.
