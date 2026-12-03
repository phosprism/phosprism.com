/**
 * テスト環境（Cloudflare Pages）全体の入口。
 *
 * - Discordでログインし、指定したサーバー（DISCORD_GUILD_ID）のメンバーだけがサイトを見られる。
 * - ニュースの管理画面（/admin/）が使う、GitHubログインの受け渡し（/auth/github）もここで行う。
 * - Discordの設定がまだない間は、これまでのBasic認証で守る（切り替えの途中で入れなくならないように）。
 * - Accept: text/markdown のリクエストには、ページのMarkdown版を返す。
 *
 * 秘密の値はすべて Cloudflare Pages の環境変数（Secret）に置く。コードやGitには書かない。
 */

interface Env {
  BASIC_AUTH_USER?: string;
  BASIC_AUTH_PASSWORD?: string;
  DISCORD_CLIENT_ID?: string;
  DISCORD_CLIENT_SECRET?: string;
  DISCORD_GUILD_ID?: string;
  /** ログイン状態のクッキーに署名する、長いランダムな文字列 */
  SESSION_SECRET?: string;
  GITHUB_CLIENT_ID?: string;
  GITHUB_CLIENT_SECRET?: string;
  ASSETS: { fetch: (request: Request | string) => Promise<Response> };
}

interface PagesContext {
  request: Request;
  env: Env;
  next: () => Promise<Response>;
}

interface Session {
  id: string;
  name: string;
  exp: number;
}

const SESSION_COOKIE = 'pp_session';
const STATE_COOKIE = 'pp_oauth_state';
// ログインし直すまでの期間。過ぎるとDiscordで、まだサーバーのメンバーかを確かめ直す
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const STATE_SECONDS = 60 * 10;

const noIndexHeaders = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow, noarchive',
};

/* ---------- 小さな道具 ---------- */

const encoder = new TextEncoder();

const toBase64Url = (bytes: Uint8Array) =>
  btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');

const fromBase64Url = (value: string) =>
  Uint8Array.from(atob(value.replace(/-/g, '+').replace(/_/g, '/')), (char) => char.charCodeAt(0));

const randomToken = () => toBase64Url(crypto.getRandomValues(new Uint8Array(32)));

const hmac = async (secret: string, value: string) => {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return toBase64Url(new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(value))));
};

/** 長さが同じなら、内容によらず同じ時間で比べる */
const safeEqual = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let index = 0; index < a.length; index += 1)
    diff |= a.charCodeAt(index) ^ b.charCodeAt(index);
  return diff === 0;
};

const getCookie = (request: Request, name: string) => {
  for (const part of request.headers.get('Cookie')?.split(';') ?? []) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return rest.join('=');
  }
};

const cookie = (name: string, value: string, maxAge: number) =>
  `${name}=${value}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=Lax`;

const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** ログインや案内用の、サイトに合わせた黒い小さなページ */
const page = (title: string, body: string, status = 200, headers: HeadersInit = {}) =>
  new Response(
    `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${escapeHtml(title)} — Phos'Prism テスト環境</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#070708;color:#f4f3ef;font-family:system-ui,sans-serif}main{max-width:420px;padding:40px 24px;text-align:center}h1{font-size:18px;letter-spacing:.08em}p{color:#bbb;font-size:14px;line-height:1.8}a{display:inline-block;margin-top:12px;padding:14px 22px;border:1px solid #fff;color:#fff;text-decoration:none;font-size:13px}a:hover{background:#fff;color:#000}</style></head><body><main><h1>${escapeHtml(title)}</h1>${body}</main></body></html>`,
    {
      status,
      headers: { 'Content-Type': 'text/html; charset=utf-8', ...noIndexHeaders, ...headers },
    },
  );

/** ログイン後に戻る先。サイト内のパスだけを受け付ける */
const safeReturnPath = (value: string | null) =>
  value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/auth/')
    ? value
    : '/';

/* ---------- ログイン状態（署名付きクッキー） ---------- */

const createSession = async (env: Env, user: { id: string; name: string }) => {
  const payload = toBase64Url(
    encoder.encode(
      JSON.stringify({ ...user, exp: Math.floor(Date.now() / 1000) + SESSION_SECONDS }),
    ),
  );
  return `${payload}.${await hmac(env.SESSION_SECRET!, payload)}`;
};

const readSession = async (request: Request, env: Env): Promise<Session | undefined> => {
  const value = getCookie(request, SESSION_COOKIE);
  const [payload, signature] = value?.split('.') ?? [];
  if (!payload || !signature) return;
  if (!safeEqual(signature, await hmac(env.SESSION_SECRET!, payload))) return;
  try {
    const session = JSON.parse(new TextDecoder().decode(fromBase64Url(payload))) as Session;
    return session.exp > Date.now() / 1000 ? session : undefined;
  } catch {
    return;
  }
};

/** OAuthの往復で、こちらから始めたログインかを確かめるための値（state）を保存する */
const startOAuth = async (env: Env, returnPath: string) => {
  const state = randomToken();
  const payload = `${state}.${toBase64Url(encoder.encode(returnPath))}`;
  return {
    state,
    cookie: cookie(
      STATE_COOKIE,
      `${payload}.${await hmac(env.SESSION_SECRET!, payload)}`,
      STATE_SECONDS,
    ),
  };
};

const finishOAuth = async (request: Request, env: Env) => {
  const url = new URL(request.url);
  const [state, encodedReturn, signature] = getCookie(request, STATE_COOKIE)?.split('.') ?? [];
  const expected =
    state && encodedReturn ? await hmac(env.SESSION_SECRET!, `${state}.${encodedReturn}`) : '';
  if (
    !state ||
    !signature ||
    !safeEqual(signature, expected) ||
    url.searchParams.get('state') !== state
  )
    return;
  return {
    code: url.searchParams.get('code'),
    returnPath: safeReturnPath(new TextDecoder().decode(fromBase64Url(encodedReturn))),
  };
};

const clearState = cookie(STATE_COOKIE, '', 0);

/* ---------- Discordログイン ---------- */

const discordConfigured = (env: Env) =>
  Boolean(
    env.DISCORD_CLIENT_ID &&
    env.DISCORD_CLIENT_SECRET &&
    env.DISCORD_GUILD_ID &&
    env.SESSION_SECRET,
  );

const discordRedirectUri = (request: Request) =>
  new URL('/auth/discord/callback', request.url).href;

const discordLogin = async (request: Request, env: Env) => {
  const returnPath = safeReturnPath(new URL(request.url).searchParams.get('return'));
  const { state, cookie: stateCookie } = await startOAuth(env, returnPath);
  const authorizeUrl = `https://discord.com/oauth2/authorize?${new URLSearchParams({
    response_type: 'code',
    client_id: env.DISCORD_CLIENT_ID!,
    // identify: 名前の表示、guilds.members.read: 指定したサーバーのメンバーかの確認
    scope: 'identify guilds.members.read',
    redirect_uri: discordRedirectUri(request),
    state,
    prompt: 'none',
  })}`;
  return new Response(null, {
    status: 302,
    headers: { Location: authorizeUrl, 'Set-Cookie': stateCookie, ...noIndexHeaders },
  });
};

const discordCallback = async (request: Request, env: Env) => {
  const oauth = await finishOAuth(request, env);
  const retry = `<p>もう一度ログインしてください。</p><a href="/auth/discord/login">Discordでログイン</a>`;
  if (!oauth?.code)
    return page('ログインできませんでした', retry, 400, { 'Set-Cookie': clearState });

  const tokenResponse = await fetch('https://discord.com/api/oauth2/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: env.DISCORD_CLIENT_ID!,
      client_secret: env.DISCORD_CLIENT_SECRET!,
      grant_type: 'authorization_code',
      code: oauth.code,
      redirect_uri: discordRedirectUri(request),
    }),
  });
  const token = (await tokenResponse.json().catch(() => ({}))) as { access_token?: string };
  if (!tokenResponse.ok || !token.access_token) {
    return page('ログインできませんでした', retry, 400, { 'Set-Cookie': clearState });
  }

  // サーバーのメンバーでなければ 404 が返る
  const memberResponse = await fetch(
    `https://discord.com/api/users/@me/guilds/${env.DISCORD_GUILD_ID}/member`,
    { headers: { Authorization: `Bearer ${token.access_token}` } },
  );
  if (!memberResponse.ok) {
    return page(
      '閲覧できません',
      '<p>このテスト環境は、Phos\'PrismのDiscordサーバーに参加している人だけが見られます。</p><a href="/auth/discord/login">別のアカウントでログイン</a>',
      403,
      { 'Set-Cookie': clearState },
    );
  }
  const member = (await memberResponse.json()) as {
    nick?: string;
    user?: { id: string; global_name?: string; username: string };
  };
  const session = await createSession(env, {
    id: member.user?.id ?? '',
    name: member.nick ?? member.user?.global_name ?? member.user?.username ?? '',
  });

  const headers = new Headers({ Location: oauth.returnPath, ...noIndexHeaders });
  headers.append('Set-Cookie', clearState);
  headers.append('Set-Cookie', cookie(SESSION_COOKIE, session, SESSION_SECONDS));
  return new Response(null, { status: 302, headers });
};

const logout = () =>
  page('ログアウトしました', '<a href="/auth/discord/login">もう一度ログイン</a>', 200, {
    'Set-Cookie': cookie(SESSION_COOKIE, '', 0),
  });

/* ---------- 管理画面（Sveltia CMS）用のGitHubログイン ---------- */

const githubRedirectUri = (request: Request) => new URL('/auth/github/callback', request.url).href;

const githubLogin = async (request: Request, env: Env) => {
  if (!env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) {
    return page(
      '管理画面のログインが未設定です',
      '<p>GITHUB_CLIENT_ID と GITHUB_CLIENT_SECRET を設定してください。</p>',
      503,
    );
  }
  const { state, cookie: stateCookie } = await startOAuth(env, '/admin/');
  const authorizeUrl = `https://github.com/login/oauth/authorize?${new URLSearchParams({
    client_id: env.GITHUB_CLIENT_ID,
    // リポジトリは公開なので、公開リポジトリへの書き込み権限だけを求める
    scope: 'public_repo',
    redirect_uri: githubRedirectUri(request),
    state,
  })}`;
  return new Response(null, {
    status: 302,
    headers: { Location: authorizeUrl, 'Set-Cookie': stateCookie, ...noIndexHeaders },
  });
};

/** 管理画面のポップアップに結果を返すページ（Decap / Sveltia CMS の受け渡し方式） */
const githubResultPage = (result: 'success' | 'error', content: Record<string, string>) => {
  const message = `authorization:github:${result}:${JSON.stringify(content)}`;
  // </script> などで抜け出せないように、< をエスケープして埋め込む
  const literal = JSON.stringify(message).replace(/</g, '\\u003c');
  return new Response(
    `<!doctype html><html lang="ja"><head><meta charset="utf-8"><title>GitHubログイン</title></head><body><p>ログインしています…</p><script>
const message = ${literal};
const origin = window.location.origin;
window.addEventListener('message', (event) => {
  if (event.origin === origin && event.data === 'authorizing:github') {
    window.opener?.postMessage(message, origin);
  }
});
window.opener?.postMessage('authorizing:github', origin);
</script></body></html>`,
    {
      status: result === 'success' ? 200 : 400,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Set-Cookie': clearState,
        'Referrer-Policy': 'no-referrer',
        ...noIndexHeaders,
      },
    },
  );
};

const githubCallback = async (request: Request, env: Env) => {
  const oauth = await finishOAuth(request, env);
  if (!oauth?.code) return githubResultPage('error', { error: 'ログインをやり直してください。' });

  const tokenResponse = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: env.GITHUB_CLIENT_ID,
      client_secret: env.GITHUB_CLIENT_SECRET,
      code: oauth.code,
      redirect_uri: githubRedirectUri(request),
    }),
  });
  const token = (await tokenResponse.json().catch(() => ({}))) as { access_token?: string };
  if (!token.access_token)
    return githubResultPage('error', { error: 'GitHubのログインに失敗しました。' });
  return githubResultPage('success', { token: token.access_token, provider: 'github' });
};

/* ---------- Basic認証（Discordの設定が入るまでの間だけ） ---------- */

const basicAuthorized = (request: Request, env: Env) => {
  const authorization = request.headers.get('Authorization');
  let username = '';
  let password = '';
  if (authorization?.startsWith('Basic ')) {
    try {
      [username, password] = atob(authorization.slice(6)).split(/:(.*)/s, 2);
    } catch {
      // 不正な値は下の比較で弾く
    }
  }
  return username === env.BASIC_AUTH_USER && password === env.BASIC_AUTH_PASSWORD;
};

/* ---------- Markdown for Agents ---------- */

/** src/utils/markdown-for-agents.ts と同じ数え方のトークン数の目安 */
const estimateMarkdownTokens = (text: string) => {
  let ascii = 0;
  let other = 0;
  for (const char of text) {
    if (char.charCodeAt(0) < 128) ascii += 1;
    else other += 1;
  }
  return Math.ceil(ascii / 4) + other;
};

/**
 * Accept: text/markdown のリクエストには、ビルド時に作ったページのMarkdown版（index.md）を返す。
 * Markdown版がないページや、ほかのリクエストは undefined を返して通常どおりHTMLを返す。
 */
const getMarkdownResponse = async (request: Request, env: Env) => {
  const url = new URL(request.url);
  const wantsMarkdown = request.headers.get('Accept')?.toLowerCase().includes('text/markdown');
  if (!wantsMarkdown || request.method !== 'GET' || !url.pathname.endsWith('/')) return;

  const markdownUrl = new URL(`${url.pathname}index.md`, url);
  const asset = await env.ASSETS.fetch(markdownUrl.href);
  if (!asset.ok) return;

  const markdown = await asset.text();
  return new Response(markdown, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'x-markdown-tokens': String(estimateMarkdownTokens(markdown)),
    },
  });
};

/* ---------- 入口 ---------- */

export const onRequest = async ({ request, env, next }: PagesContext) => {
  const url = new URL(request.url);

  if (discordConfigured(env)) {
    if (url.pathname === '/auth/discord/login') return discordLogin(request, env);
    if (url.pathname === '/auth/discord/callback') return discordCallback(request, env);
    if (url.pathname === '/auth/logout') return logout();

    const session = await readSession(request, env);
    if (!session) {
      // ページを開こうとした人はログインへ。画像などの読み込みは 401 を返す
      const isNavigation =
        request.method === 'GET' && request.headers.get('Sec-Fetch-Dest') !== 'image';
      if (isNavigation && (request.headers.get('Accept') ?? '').includes('text/html')) {
        const login = `/auth/discord/login?${new URLSearchParams({ return: `${url.pathname}${url.search}` })}`;
        return new Response(null, { status: 302, headers: { Location: login, ...noIndexHeaders } });
      }
      return new Response('Authentication required.', { status: 401, headers: noIndexHeaders });
    }
  } else if (env.BASIC_AUTH_USER && env.BASIC_AUTH_PASSWORD) {
    if (!basicAuthorized(request, env)) {
      return new Response('Authentication required.', {
        status: 401,
        headers: {
          ...noIndexHeaders,
          'WWW-Authenticate': `Basic realm="Phos'Prism Staging", charset="UTF-8"`,
        },
      });
    }
  } else {
    return new Response('Staging authentication is not configured.', {
      status: 503,
      headers: noIndexHeaders,
    });
  }

  // 管理画面のGitHubログイン。上の認証を通った人だけが使える
  if (url.pathname === '/auth/github' || url.pathname === '/auth/github/callback') {
    if (!env.SESSION_SECRET) {
      return page(
        '管理画面のログインが未設定です',
        '<p>SESSION_SECRET を設定してください。</p>',
        503,
      );
    }
    return url.pathname === '/auth/github'
      ? githubLogin(request, env)
      : githubCallback(request, env);
  }

  const markdownResponse = await getMarkdownResponse(request, env);
  const response = markdownResponse ?? (await next());
  const protectedResponse = new Response(response.body, response);

  for (const [name, value] of Object.entries(noIndexHeaders)) {
    protectedResponse.headers.set(name, value);
  }
  // 同じURLでも Accept によってHTMLとMarkdownを返し分けるため、キャッシュにそれを伝える
  if (!url.pathname.startsWith('/_astro/')) {
    protectedResponse.headers.append('Vary', 'Accept');
  }

  return protectedResponse;
};
