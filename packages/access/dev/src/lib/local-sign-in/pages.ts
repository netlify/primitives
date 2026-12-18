import { DOCS_URL, SIGN_IN_PATH, SIGN_OUT_PATH } from './constants.js'
import { MAX_SESSION_MINUTES, type LocalUser } from './session.js'
import { LOGOMARK, STYLES } from './styles.js'

const escapeHTML = (text: string) => text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0).toString()};`)

const page = (title: string, content: string) => `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>${STYLES}</style>
</head>
<body>
<main>
${LOGOMARK}
<span class="badge">Local development</span>
${content}
</main>
</body>
</html>`

export const renderSignInPage = (user: LocalUser, sessionMinutes: number, redirectPath: string) =>
  page(
    'Sign in with Netlify (local)',
    `<h1>Sign in to view this page</h1>
<p class="muted">This page asks visitors to sign in with Netlify. You're running your site locally, so you can sign in as anyone without a password.</p>
<form method="post" action="${SIGN_IN_PATH}">
  <div class="field">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" value="${escapeHTML(user.email)}" required autofocus>
    <p class="hint">Your code gets this as <code>context.user.email</code>.</p>
  </div>
  <details>
    <summary>Advanced</summary>
    <div class="field">
      <label for="duration">Duration (minutes)</label>
      <input id="duration" name="duration" type="number" value="${sessionMinutes.toString()}" min="1" max="${MAX_SESSION_MINUTES.toString()}" step="1" required>
      <p class="hint">How many minutes you stay signed in. Production always uses 60. This sets <code>context.user.expiresAt</code>.</p>
    </div>
    <div class="field">
      <label for="id">User ID</label>
      <input id="id" name="id" value="${escapeHTML(user.id)}" required>
      <p class="hint">Your code gets this as <code>context.user.id</code>.</p>
    </div>
  </details>
  <input type="hidden" name="redirect" value="${escapeHTML(redirectPath)}">
  <button type="submit">Sign in</button>
</form>
<section class="about small">
  <h2>Differences from production</h2>
  <p class="muted">In production, visitors sign in with their Netlify account, and only members of your team get in. Here, Netlify doesn't check who you are, so your code gets the details above as they are.</p>
  <p class="muted"><a href="${DOCS_URL}">Learn more about Sign in with Netlify</a></p>
</section>`,
  )

export const renderSignedInPage = (user: LocalUser) =>
  page(
    'Already signed in (local)',
    `<h1>You're already signed in</h1>
<p class="muted">Signed in as <strong>${escapeHTML(user.email)}</strong>.</p>
<p class="muted">Your code asked you to sign in again. In production, Netlify shows a <code>403</code> error here, because signing in again would bring you back to this same page.</p>
<p class="muted">Only return <code>redirectToSignIn()</code> when <code>context.user</code> is <code>undefined</code>.</p>
<section class="about small">
  <p class="muted"><a href="${SIGN_OUT_PATH}">Sign out</a> · <a href="${DOCS_URL}">Learn more about Sign in with Netlify</a></p>
</section>`,
  )
