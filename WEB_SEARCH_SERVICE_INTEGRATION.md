# Zed Web Search Service integration

## Purpose

Zed can use the separate Web Search Service as an additional primary search provider. The service owns its search-provider fallback chain and SearXNG integration. Zed remains responsible for the user conversation, article-page verification, and response formatting. GENESIS remains the only prediction engine.

## Configuration

Set these environment variables on the Zed staging service:

- `WEB_SEARCH_SERVICE_URL`: the private base URL of the Web Search Service (for example, a private service URL reachable from Zed).
- `WEB_SEARCH_SERVICE_API_KEY`: the same secret configured as `ZED_SEARCH_API_KEY` on the Web Search Service.

Do not put either secret in source control or browser-side code. Prefer a private service-to-service network. HTTPS is required for public hostnames; plain HTTP is accepted only for local/private service hostnames.

## Request flow

1. Ordinary conversation does not call the search service.
2. Current-information, news, and relevant research requests can call `POST /api/zed/search`.
3. The service returns source candidates and search metadata. Zed continues its own bounded publisher-page verification before presenting current-news claims.
4. For football predictions, Zed passes search evidence to GENESIS. Search results are evidence only; they do not calculate or override predictions.
5. If the service is unconfigured, unavailable, unauthorized, or exceeds its 4-second request budget, Zed continues with its existing local search providers.

## Safety and performance

- The integration uses a server-side bearer key; it is never exposed to the browser.
- The dedicated endpoint is separate from the existing public search/testing endpoint.
- The remote call runs alongside existing primary evidence providers, with a 4-second timeout.
- Search results are not treated as verified merely because the search service returned them.
- No production service or environment variables are changed by this branch.
