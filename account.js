// The browser owns the passkey. Only an HttpOnly cookie authenticates requests.
(() => {
  let active = null;
  let pending = Promise.resolve();

  const supported = () => !!(window.isSecureContext && window.PublicKeyCredential &&
    navigator.credentials?.create && navigator.credentials?.get);
  const failure = (code, message) => Object.assign(new Error(message), { code });

  async function request(action, props = {}) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);
    try {
      const res = await fetch('/api/account', {
        method: 'POST', credentials: 'same-origin', signal: controller.signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ...props })
      });
      const data = await res.json();
      if (!res.ok || !Object.hasOwn(data, 'result')) {
        throw failure(data.code || 'unavailable', data.error || 'Cloud accounts are unavailable here.');
      }
      return data.result;
    } catch (error) {
      if (typeof error.code === 'string') throw error;
      throw failure('network', 'Couldn’t reach Folio. Check your connection and try again.');
    } finally {
      clearTimeout(timer);
    }
  }

  // Keep support for iOS and other browsers predating WebAuthn JSON methods.
  const decode = text => Uint8Array.from(atob(text.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
  const encode = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  function parse(options, register) {
    const method = register ? 'parseCreationOptionsFromJSON' : 'parseRequestOptionsFromJSON';
    if (PublicKeyCredential[method]) return PublicKeyCredential[method](options);
    options.challenge = decode(options.challenge);
    if (register) options.user.id = decode(options.user.id);
    return options;
  }
  function serialize(key) {
    if (key.toJSON) return key.toJSON();
    const source = key.response;
    const response = { clientDataJSON: encode(source.clientDataJSON) };
    if (source.attestationObject) {
      response.attestationObject = encode(source.attestationObject);
      response.transports = source.getTransports?.();
    } else {
      response.authenticatorData = encode(source.authenticatorData);
      response.signature = encode(source.signature);
      response.userHandle = source.userHandle ? encode(source.userHandle) : null;
    }
    return { id: key.id, rawId: encode(key.rawId), type: key.type, response,
      clientExtensionResults: key.getClientExtensionResults() };
  }

  async function authenticate(register, name, draft) {
    if (!supported()) throw failure('unsupported', 'Open Folio in a browser that supports passkeys.');
    const action = register ? 'register' : 'login';
    const options = await request(action + '-options', { name });
    let credential;
    try {
      const publicKey = parse(options, register);
      const result = register
        ? await navigator.credentials.create({ publicKey })
        : await navigator.credentials.get({ publicKey });
      if (!result) throw new DOMException('No credential', 'NotAllowedError');
      credential = serialize(result);
    } catch (error) {
      if (error.name === 'NotAllowedError' || error.name === 'AbortError') {
        throw failure('cancelled', 'Passkey request canceled. Try again when you’re ready.');
      }
      throw failure('unsupported', 'Couldn’t use a passkey here. Try your device’s main browser.');
    }
    return request(action, { credential, draft });
  }

  // Serialize writes to keep the expected revision current during rapid edits.
  // Return a separate copy so editing the draft cannot alter the auth state.
  function run(task) {
    const next = pending.then(task).then(account => {
      active = account && { id: account.id, revision: account.revision };
      return account && { name: account.name, id: account.id, draft: account.draft };
    });
    pending = next.catch(() => {});
    return next;
  }
  window.FolioAccount = Object.freeze({
    supported,
    current: () => run(() => request('current')),
    register: (name, draft) => run(() => authenticate(true, name, draft)),
    login: () => run(() => authenticate(false)),
    save: draft => {
      const id = active?.id;
      const snapshot = JSON.parse(JSON.stringify(draft));
      return run(() => {
        if (!id || active?.id !== id) throw failure('signed_out', 'Sign in again to save your page.');
        return request('save', { ...active, draft: snapshot });
      });
    },
    logout: () => run(() => request('logout'))
  });
})();
