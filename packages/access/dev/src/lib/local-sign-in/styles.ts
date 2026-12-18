// The Netlify logomark, as drawn on the sign-in pages of the Netlify app.
export const LOGOMARK = `<svg class="logo" width="32" height="32" viewBox="0 0 128 128" aria-hidden="true"><g transform="translate(12.8 13.36) scale(0.280548)" fill="currentColor" fill-rule="evenodd" clip-rule="evenodd"><path d="M122.608 207.222V298.975C122.608 301.415 123.574 303.775 125.317 305.518L177.467 357.668C181.06 361.261 186.932 361.261 190.525 357.668L232.675 315.519C236.268 311.926 236.268 306.053 232.675 302.434L133.119 202.878C129.231 198.99 122.608 201.726 122.608 207.222Z"/><path d="M232.675 44.8449L190.525 2.69468C186.932 -0.898228 181.06 -0.898228 177.467 2.69468L125.317 54.846C123.574 56.5889 122.608 58.922 122.608 61.362V153.115C122.608 158.584 129.231 161.346 133.119 157.459L232.675 57.9031C236.268 54.3101 236.268 48.4385 232.675 44.8187V44.8449Z"/><path d="M307.482 126.543L151.056 174.243C145.238 176.012 145.238 184.243 151.056 186.013L307.482 233.713C310.726 234.705 314.319 233.82 316.706 231.407L361.483 186.629C365.076 183.036 365.076 177.165 361.483 173.545L316.706 128.767C314.292 126.354 310.753 125.469 307.482 126.462V126.515V126.543Z"/><path d="M48.6878 131.481L6.52195 173.647C2.91992 177.249 2.91992 183.089 6.52195 186.691L48.6883 228.857C52.2903 232.459 58.1302 232.459 61.7322 228.857L103.898 186.691C107.5 183.089 107.5 177.249 103.898 173.647L61.7317 131.481C58.1297 127.879 52.2899 127.879 48.6878 131.481Z"/></g></svg>`

// Colors, type and controls follow the private site pages of the Netlify app.
export const STYLES = `
  :root {
    --bg: rgb(250 250 248); --surface: rgb(253 253 253); --text-loud: rgb(19 22 25);
    --text: rgb(61 58 53); --text-muted: rgb(86 83 76); --border: rgb(218 216 210);
    --border-hover: rgb(86 83 76); --hr: rgb(240 238 234); --button: rgb(1 212 229);
    --button-hover: rgb(43 216 230); --link: rgb(4 115 125); --ring: rgb(96 222 236);
    --badge-bg: rgb(254 238 209); --badge-text: rgb(87 62 2);
    color-scheme: light dark;
  }
  @media (prefers-color-scheme: dark) {
    :root {
      --bg: rgb(16 15 13); --surface: rgb(32 30 27); --text-loud: rgb(253 253 253);
      --text: rgb(218 216 210); --text-muted: rgb(148 144 135); --border: rgb(86 83 76);
      --border-hover: rgb(218 216 210); --hr: rgb(46 43 39); --link: rgb(96 222 236);
      --badge-bg: rgb(87 62 2); --badge-text: rgb(254 238 209);
    }
  }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 48px 24px; background: var(--bg); color: var(--text); font: 16px/1.5 systemia, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  main { width: 100%; max-width: 24rem; }
  .logo { display: block; color: var(--text-loud); }
  .badge { display: inline-block; margin: 24px 0 12px; padding: 2px 10px; border-radius: 9999px; background: var(--badge-bg); color: var(--badge-text); font-size: 13px; font-weight: 600; }
  h1 { margin: 0 0 8px; color: var(--text-loud); font-size: 18px; font-weight: 600; line-height: 1.4; }
  h2 { margin: 0 0 4px; color: var(--text-loud); font-size: 14px; font-weight: 600; }
  p { margin: 0 0 16px; }
  .muted { color: var(--text-muted); }
  .small { font-size: 14px; }
  code { font-family: "Systemia Mono", ui-monospace, monospace; font-size: 0.875em; }
  strong { color: var(--text-loud); font-weight: 500; }
  a { color: var(--link); }
  label { display: block; margin: 0 0 6px; color: var(--text-loud); font-size: 14px; font-weight: 600; }
  input { display: block; width: 100%; height: 36px; margin: 0; padding: 7px 15px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface); color: var(--text-loud); font: inherit; line-height: 1.25; }
  input:hover { border-color: var(--border-hover); }
  input:focus { border-color: var(--text-loud); outline: none; box-shadow: 0 0 0 2px var(--ring); }
  .field { margin-bottom: 16px; }
  .hint { margin: 6px 0 0; color: var(--text-muted); font-size: 13px; }
  details { margin: 0 0 24px; }
  summary { cursor: pointer; color: var(--text-muted); font-size: 14px; }
  details[open] summary { margin-bottom: 12px; }
  button { min-height: 36px; padding: 8px 16px; border: 0; border-radius: 9999px; background: var(--button); color: rgb(19 22 25); font: inherit; font-weight: 500; line-height: 1.25; cursor: pointer; transition: background-color 200ms ease; }
  button:hover { background: var(--button-hover); }
  button:focus-visible { outline: none; box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--ring); }
  .about { margin-top: 32px; padding-top: 24px; border-top: 1px solid var(--hr); }
  .about p { margin-bottom: 12px; }
`
