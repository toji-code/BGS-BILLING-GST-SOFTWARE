import http from 'http';
import crypto from 'crypto';
import { AddressInfo } from 'net';
import { URL } from 'url';
import {
  DEFAULT_GOOGLE_DESKTOP_CLIENT_ID,
  SecureVaultService,
  GoogleTokenBundle,
} from './secure-vault.service';

export { DEFAULT_GOOGLE_DESKTOP_CLIENT_ID };

let electronShell: any = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  electronShell = require('electron')?.shell || null;
} catch {
  electronShell = null;
}

export interface PkcePair {
  codeVerifier: string;
  codeChallenge: string;
  state: string;
}

export const GOOGLE_OAUTH_SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/gmail.send',
];

function toBase64Url(buf: Buffer): string {
  return buf.toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function generatePkcePair(): PkcePair {
  const codeVerifier = toBase64Url(crypto.randomBytes(32));
  const codeChallenge = toBase64Url(crypto.createHash('sha256').update(codeVerifier).digest());
  const state = crypto.randomBytes(16).toString('hex');
  return { codeVerifier, codeChallenge, state };
}

function renderCallbackHtml(success: boolean, message: string): string {
  const accent = success ? '#059669' : '#dc2626';
  const title = success ? 'Authentication Successful' : 'Authentication Failed';
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${title} - BGS Billing</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0f172a; color: #f8fafc; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #1e293b; border: 1px solid #334155; border-radius: 16px; padding: 32px; max-width: 440px; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,0.4); }
    .badge { display: inline-block; padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 700; background: ${accent}22; color: ${accent}; border: 1px solid ${accent}55; margin-bottom: 16px; }
    h1 { font-size: 20px; margin: 0 0 10px; }
    p { font-size: 14px; color: #cbd5e1; line-height: 1.5; margin: 0; }
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">${success ? 'BGS BILLING VERIFIED' : 'OAUTH ERROR'}</div>
    <h1>${title}</h1>
    <p>${message}</p>
  </div>
</body>
</html>`;
}

export class GoogleOAuthService {
  /**
   * Executes live Google OAuth 2.0 Authorization Code + PKCE flow via ephemeral localhost callback.
   */
  public static async startGoogleOAuthFlow(): Promise<GoogleTokenBundle> {
    const client = SecureVaultService.getGoogleOAuthClient();
    if (!client?.clientId) {
      throw new Error(
        'Google OAuth Client ID is not configured. Click "Configure Google OAuth Credentials" to add your Google Cloud Desktop App Client ID.'
      );
    }

    if (!electronShell?.openExternal) {
      throw new Error('Electron shell.openExternal is unavailable to open the system browser.');
    }

    const { codeVerifier, codeChallenge, state } = generatePkcePair();

    const { code, redirectUri } = await new Promise<{ code: string; redirectUri: string }>((resolve, reject) => {
      let settled = false;
      let localRedirectUri = '';
      const server = http.createServer((req, res) => {
        try {
          const reqUrl = new URL(req.url || '/', 'http://127.0.0.1');
          if (reqUrl.pathname !== '/oauth2callback') {
            res.writeHead(404);
            res.end('Not Found');
            return;
          }

          const returnedState = reqUrl.searchParams.get('state') || '';
          const errorParam = reqUrl.searchParams.get('error');
          const authCode = reqUrl.searchParams.get('code');

          if (errorParam) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderCallbackHtml(false, `Google returned error: ${errorParam}. You can close this tab.`));
            cleanup();
            if (!settled) {
              settled = true;
              reject(new Error(`Google OAuth denied: ${errorParam}`));
            }
            return;
          }

          const stateValid =
            returnedState.length === state.length &&
            crypto.timingSafeEqual(Buffer.from(returnedState), Buffer.from(state));

          if (!stateValid || !authCode) {
            res.writeHead(400, { 'Content-Type': 'text/html; charset=utf-8' });
            res.end(renderCallbackHtml(false, 'Invalid state nonce or missing authorization code.'));
            cleanup();
            if (!settled) {
              settled = true;
              reject(new Error('OAuth state verification failed or missing authorization code.'));
            }
            return;
          }

          res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
          res.end(
            renderCallbackHtml(
              true,
              'Authentication Successful — You may close this tab and return to BGS Billing.'
            )
          );
          cleanup();
          if (!settled) {
            settled = true;
            resolve({ code: authCode, redirectUri: localRedirectUri });
          }
        } catch (err: any) {
          res.writeHead(500);
          res.end('Internal Error');
          cleanup();
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      });

      const timeout = setTimeout(() => {
        cleanup();
        if (!settled) {
          settled = true;
          reject(new Error('Google sign-in timed out after 120 seconds. Please try again.'));
        }
      }, 120_000);

      const cleanup = () => {
        clearTimeout(timeout);
        try {
          server.close();
        } catch {
          // ignore
        }
      };

      server.on('error', (err) => {
        cleanup();
        if (!settled) {
          settled = true;
          reject(err);
        }
      });

      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as AddressInfo;
        localRedirectUri = `http://127.0.0.1:${addr.port}/oauth2callback`;

        const authUrl = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        authUrl.searchParams.set('client_id', client.clientId);
        authUrl.searchParams.set('redirect_uri', localRedirectUri);
        authUrl.searchParams.set('response_type', 'code');
        authUrl.searchParams.set('scope', GOOGLE_OAUTH_SCOPES.join(' '));
        authUrl.searchParams.set('code_challenge', codeChallenge);
        authUrl.searchParams.set('code_challenge_method', 'S256');
        authUrl.searchParams.set('state', state);
        authUrl.searchParams.set('access_type', 'offline');
        authUrl.searchParams.set('prompt', 'consent');

        electronShell.openExternal(authUrl.toString()).catch((err: any) => {
          cleanup();
          if (!settled) {
            settled = true;
            reject(err);
          }
        });
      });
    });

    // Exchange authorization code + code_verifier for live tokens
    const tokenParams = new URLSearchParams({
      code,
      client_id: client.clientId,
      code_verifier: codeVerifier,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });
    if (client.clientSecret) {
      tokenParams.set('client_secret', client.clientSecret);
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: tokenParams.toString(),
    });

    const tokenJson = (await tokenRes.json()) as any;
    if (!tokenRes.ok || !tokenJson.access_token) {
      throw new Error(tokenJson.error_description || tokenJson.error || 'Failed to exchange OAuth code for tokens.');
    }

    // Fetch verified user profile
    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenJson.access_token}` },
    });
    const profileJson = (await profileRes.json()) as any;
    if (!profileRes.ok || !profileJson.email) {
      throw new Error('Failed to fetch verified Google user profile.');
    }

    const bundle: GoogleTokenBundle = {
      access_token: tokenJson.access_token,
      refresh_token: tokenJson.refresh_token || SecureVaultService.getGoogleTokens()?.refresh_token,
      expiry_date: Date.now() + Number(tokenJson.expires_in || 3600) * 1000,
      scope: tokenJson.scope || GOOGLE_OAUTH_SCOPES.join(' '),
      token_type: tokenJson.token_type || 'Bearer',
      email: String(profileJson.email).toLowerCase(),
      name: String(profileJson.name || profileJson.email.split('@')[0]),
      picture: profileJson.picture,
      connectedAt: new Date().toISOString(),
    };

    SecureVaultService.setGoogleTokens(bundle);
    return bundle;
  }

  /**
   * Sends a real email via Gmail API v1 using authenticated user's OAuth token.
   */
  public static async sendGmailMessage(
    toEmail: string,
    subject: string,
    textBody: string,
    htmlBody?: string
  ): Promise<{ messageId: string }> {
    const accessToken = await SecureVaultService.getValidGoogleAccessToken();
    const tokens = SecureVaultService.getGoogleTokens();
    const fromHeader = tokens?.email ? `From: ${tokens.name || 'BGS Billing'} <${tokens.email}>\r\n` : '';

    const mimeLines = [
      `${fromHeader}To: ${toEmail}`,
      `Subject: ${subject}`,
      'MIME-Version: 1.0',
      htmlBody ? 'Content-Type: text/html; charset="UTF-8"' : 'Content-Type: text/plain; charset="UTF-8"',
      '',
      htmlBody || textBody,
    ];

    const rawMime = mimeLines.join('\r\n');
    const rawEncoded = toBase64Url(Buffer.from(rawMime, 'utf-8'));

    const res = await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ raw: rawEncoded }),
    });

    const json = (await res.json()) as any;
    if (!res.ok) {
      throw new Error(json?.error?.message || `Gmail send failed (HTTP ${res.status})`);
    }
    return { messageId: json.id };
  }

  public static logoutGoogle(): void {
    SecureVaultService.setGoogleTokens(null);
    SecureVaultService.updateDriveBackupSettings({ driveFolderId: undefined });
  }
}
