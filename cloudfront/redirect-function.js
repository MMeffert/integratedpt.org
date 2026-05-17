// CloudFront Function: integratedpt-www-redirect
// Attached to: distribution E2FEV1DY0V5FHM (viewer-request)
// Runtime: cloudfront-js-2.0
//
// IPT moved to integratedptwi.com in May 2026. This function 301-redirects
// every request on integratedpt.org and www.integratedpt.org to the new
// site's apex. Path is not preserved because the new site has a different
// URL structure -- forwarding old paths would land users on 404s.
//
// To deploy a change:
//   ETAG=$(aws --profile personal cloudfront describe-function \
//     --name integratedpt-www-redirect --stage DEVELOPMENT \
//     --query ETag --output text)
//   aws --profile personal cloudfront update-function \
//     --name integratedpt-www-redirect \
//     --function-config Comment="...",Runtime=cloudfront-js-2.0 \
//     --function-code fileb://cloudfront/redirect-function.js \
//     --if-match "$ETAG"
//   aws --profile personal cloudfront publish-function \
//     --name integratedpt-www-redirect --if-match "<new-etag-from-update>"

function handler(event) {
  return {
    statusCode: 301,
    statusDescription: 'Moved Permanently',
    headers: {
      'location': { value: 'https://integratedptwi.com/' },
      'cache-control': { value: 'public, max-age=3600' }
    }
  };
}
