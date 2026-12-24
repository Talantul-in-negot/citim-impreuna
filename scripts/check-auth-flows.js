const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../js/auth.js'), 'utf8');

function load(overrides = {}) {
  const calls = [];
  let callback;
  const session = {user:{id:'new-user',email:'test_nou@citim.app',user_metadata:{username:'Test Nou'}}};
  const auth = {
    getSession: async () => ({data:{session:null}}),
    onAuthStateChange: handler => { callback = handler; },
    signUp: async args => { calls.push(args); return {data:{session,user:session.user},error:null}; },
    signInWithPassword: async args => { calls.push(args); return {data:{session},error:null}; },
    signOut: async () => {},
    ...overrides,
  };
  const context = {SUPABASE_URL:'https://example.supabase.co',SUPABASE_ANON_KEY:'anon',
    supabase:{createClient:() => ({auth})}};
  vm.createContext(context);
  vm.runInContext(source + '\nthis.api = Auth;', context);
  return {api:context.api,calls,session,auth,change:value => callback('SIGNED_IN', value)};
}

/** Auth.js cu biblioteca Supabase din aplicație, o sesiune salvată și o rețea simulată. */
async function loadRealLibrary(offline) {
  const part = value => Buffer.from(JSON.stringify(value)).toString('base64url');
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const token = [part({alg:'HS256',typ:'JWT'}), part({sub:'u1',exp:expires}), 'c2ln'].join('.');
  const saved = new Map([['ci_auth', JSON.stringify({access_token:token,refresh_token:'r',token_type:'bearer',
    expires_in:3600,expires_at:expires,user:{id:'u1',email:'test@citim.app',user_metadata:{}}})]]);
  const requests = [];
  const context = vm.createContext({
    console:{log() {}, warn() {}, error() {}}, setTimeout, clearTimeout, setInterval:() => 0, clearInterval() {},
    URL, URLSearchParams, Headers, Request, Response, AbortController, AbortSignal, TextEncoder, TextDecoder, atob, btoa,
    localStorage:{getItem:k => saved.get(k) ?? null,setItem:(k, v) => void saved.set(k, v),removeItem:k => void saved.delete(k)},
    document:{visibilityState:'visible',addEventListener() {},removeEventListener() {}},
    location:{href:'https://example.test/'}, navigator:{}, addEventListener() {}, removeEventListener() {},
    fetch:async url => {
      requests.push(String(url));
      if (offline) throw new TypeError('Failed to fetch');
      return new Response(null, {status:204});
    },
    SUPABASE_URL:'https://example.supabase.co', SUPABASE_ANON_KEY:'anon',
  });
  context.window = context.self = context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/vendor/supabase.min.js'), 'utf8'), context);
  vm.runInContext(source + '\nthis.api = Auth;', context);
  await context.api.init(() => {});
  return {api:context.api, saved, requests};
}

async function main() {
  const test = load();
  await test.api.init(() => {});
  assert.equal(test.api.currentUser(), null);
  await assert.rejects(() => test.api.signUp('x','abcdef','grades_2_3'), /cel puțin 2/);
  await assert.rejects(() => test.api.signUp('Test Nou','short','grades_2_3'), /cel puțin 6/);
  assert.equal(test.calls.length, 0, 'Invalid signup must not send a request');
  assert.equal(await test.api.signUp('  test nou  ','example-password','grades_2_3'), 'Test Nou');
  assert.equal(test.calls[0].email, 'test_nou@citim.app');
  assert.equal(test.calls[0].options.data.category_id, 'grades_2_3');
  assert.equal(test.calls[0].options.data.username, 'Test Nou');
  assert.equal(test.api.getUserId(), 'new-user');
  await test.api.signOut();
  assert.equal(test.api.currentUser(), null);
  assert.equal(test.api.getUserId(), null);
  test.change({user:{id:'manual',email:'test@citim.app',user_metadata:{}}});
  assert.equal(test.api.currentUser(), 'Test', 'Manually created accounts use the internal identifier');

  // Diacritice: adresa internă nu le are (Supabase o refuză), numele afișat da.
  const accents = load();
  for (const [name, email] of [['ștefan', 'stefan@citim.app'], ['Ioniță', 'ionita@citim.app'], ['S\u0326tefan Pop', 'stefan_pop@citim.app']]) {
    await accents.api.signUp(name, 'example-password', 'grades_2_3');
    await accents.api.signIn(name, 'example-password');
    assert.deepEqual(accents.calls.splice(0).map(c => c.email), [email, email]);
  }
  await accents.api.signUp('ștefan', 'example-password', 'grades_2_3');
  assert.equal(accents.calls[0].options.data.username, 'Ștefan');
  const refused = load({signUp:async () => ({data:{},error:{message:'Unable to validate email address: invalid format'}})});
  await assert.rejects(() => refused.api.signUp('Ana (sora)', 'example-password', 'grades_2_3'), /doar litere, cifre/);

  const fallback = load();
  fallback.auth.signInWithPassword = async args => {
    fallback.calls.push(args.email);
    return args.email.endsWith('@citim.app')
      ? {data:{},error:{message:'Invalid login credentials'}}
      : {data:{session:fallback.session},error:null};
  };
  assert.equal(await fallback.api.signIn('TEST NOU','example-password'), 'Test Nou');
  assert.deepEqual(fallback.calls, ['test_nou@citim.app','test_nou@test.com']);
  for (const message of ['Failed to fetch', 'rate limit exceeded']) {
    const failed = load({signInWithPassword:async () => ({data:{},error:{message}})});
    let attempts = 0;
    const original = failed.auth.signInWithPassword;
    failed.auth.signInWithPassword = async args => { attempts++; return original(args); };
    await assert.rejects(() => failed.api.signIn('Test','example-password'));
    assert.equal(attempts, 1, 'Network/rate-limit failures must not trigger a second authentication request');
  }
  const duplicate = load({signUp:async () => ({data:{},error:{message:'User already registered'}})});
  await assert.rejects(() => duplicate.api.signUp('Test','example-password','grades_2_3'), /deja folosit/);
  // Contul e comun cu Scripture Practice: ieșirea închide numai sesiunea de aici.
  const online = load();
  const scopes = [];
  online.auth.signOut = async args => { scopes.push(args?.scope || 'global'); return {error:null}; };
  await online.api.init(() => {});
  await online.api.signOut();
  assert.deepEqual(scopes, ['local'], 'Logout must not revoke the sessions of the other app');

  // Cu biblioteca reală: fără rețea ea întoarce eroare și păstrează sesiunea,
  // deci sesiunea salvată trebuie ștearsă de noi. Cu rețea o șterge ea.
  for (const offline of [false, true]) {
    const real = await loadRealLibrary(offline);
    assert.equal(real.api.getUserId(), 'u1', 'The saved session is restored first');
    await real.api.signOut();
    assert.equal(real.api.getUserId(), null);
    assert.equal(real.saved.has('ci_auth'), false, `Saved session must be gone (${offline ? 'offline' : 'online'})`);
    assert.ok(real.requests.every(url => !url.includes('scope=global')), 'No global revocation');
  }
  console.log('Auth flows: signup validation, category metadata, logout, manual accounts, legacy login and network errors passed.');
}
main().catch(error => { console.error(error); process.exitCode = 1; });
