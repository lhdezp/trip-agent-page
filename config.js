// Central configuration for the static UI.
//
// API_BASE must be the public origin of the deployed API, with no trailing slash.
// It must be a CORS-allowed origin on the API side (ALLOWED_ORIGINS) and it must
// also appear in the Content-Security-Policy meta tag of index.html.
export const API_BASE = "https://your-api.example.com";

// Where the access key entered on the login page is kept in the browser.
export const AUTH_STORAGE_KEY = "trip-agent:apiKey";
