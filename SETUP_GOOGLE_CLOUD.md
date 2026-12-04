# Google Cloud OAuth 2.0 Setup Guide (Optional Self-Hosting)

> **Zero-Config Ready Out of the Box:** Pre-built releases of **BGS Billing Software** already bundle an official production Google Cloud **Desktop OAuth 2.0 Client ID (PKCE)** so end users get 1-click **"Sign in with Google"** (for Google Drive automated encrypted backups, Online Store catalog sync, and Gmail invoice dispatch) with **zero configuration required**.
>
> Follow this guide only if you are **forking the repository** or prefer to authenticate using your **own** Google Cloud Console project.

---

## Architecture & Security Model

BGS Billing uses **OAuth 2.0 Authorization Code Flow with PKCE (`S256`)** over an ephemeral localhost loopback callback (`http://127.0.0.1:<random-port>/oauth2callback`):

- No static client secrets or backend relay servers are required for PKCE Desktop apps.
- Required OAuth scopes:
  - `openid`, `email`, `profile`
  - `https://www.googleapis.com/auth/drive.file` (for per-app backup & storefront folders)
  - `https://www.googleapis.com/auth/gmail.send` (for direct email invoice/report dispatch)
- Refresh tokens & access tokens are encrypted locally via Electron `safeStorage` / AES-256-GCM inside the user's OS profile.

---

## Step 1: Create a Google Cloud Project & Enable APIs

1. Open the [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (e.g., `BGS Billing Integration`) or select an existing project.
3. Navigate to **APIs & Services → Library**, search for and **Enable** both:
   - **Google Drive API**
   - **Gmail API**

---

## Step 2: Configure the OAuth Consent Screen

1. Go to **APIs & Services → OAuth consent screen** (or **Google Auth Platform → Branding / Audience**).
2. Choose **External** (or **Internal** for Google Workspace organizations).
3. Fill in your App Name (e.g., `BGS Billing Software`), User Support Email, and Developer Contact Email.
4. Add the following non-sensitive/sensitive scopes:
   - `openid`
   - `.../auth/userinfo.email`
   - `.../auth/userinfo.profile`
   - `https://www.googleapis.com/auth/drive.file`
   - `https://www.googleapis.com/auth/gmail.send`
5. While in **Testing** mode, add your Google account(s) under **Test users**, or submit for **Production** verification for public distribution.

---

## Step 3: Create a Desktop App OAuth Client ID

1. Navigate to **APIs & Services → Credentials**.
2. Click **+ Create Credentials → OAuth client ID**.
3. Set **Application type** to **`Desktop app`**.
   - Google automatically allows `http://127.0.0.1` loopback redirects on any dynamic port for Desktop App clients—no manual redirect URI list needed.
4. Copy the generated **Client ID** (e.g., `1234567890-xxxxxxxx.apps.googleusercontent.com`).

---

## Step 4: Configure in BGS Billing Software

Choose any of the three supported configuration methods (checked in priority order):

1. **In-App Vault Override (Recommended for Desktop):**
   - Open **Sync, Backup & Accounts → Backup** (or the login screen **Cloud & SMTP Credentials** modal).
   - Expand **Advanced: How to use your own Google Cloud OAuth 2.0 Client ID**, paste your Client ID, and click **Save OAuth Credentials**.
2. **Database Settings Override:**
   - Set `google_oauth_client_id` in `kb_settings` (optional `google_oauth_client_secret`).
3. **Environment Variable (Local Dev / Fork Builds):**
   - Create `app/.env` (ignored by Git):
     ```env
     GOOGLE_CLIENT_ID=your-desktop-client-id.apps.googleusercontent.com
     ```
   - *(Note: `GOOGLE_OAUTH_CLIENT_ID` is also supported for backward compatibility.)*
