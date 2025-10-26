// src/LoginPage.js
import React, { useEffect, useState } from 'react';
import { auth, googleProvider } from './firebase';
  import {
    onAuthStateChanged,
    signInWithEmailAndPassword,
    createUserWithEmailAndPassword,
    signInWithPopup,
    signOut,
    sendPasswordResetEmail,
    deleteUser,
    fetchSignInMethodsForEmail,
    EmailAuthProvider,
    linkWithCredential,
  } from 'firebase/auth';

/* ---------- Toast (éxito) ---------- */
function Toast({ show, title = '¡Éxito!', message = '', onClose }) {
  if (!show) return null;
  return (
    <div style={styles.toastWrap} role="status" aria-live="polite">
      <div style={styles.toastCard}>
        <div style={styles.toastIcon}>✓</div>
        <div style={{ flex: 1 }}>
          <div style={styles.toastTitle}>{title}</div>
          <div style={styles.toastMsg}>{message}</div>
        </div>
        <button style={styles.toastClose} onClick={onClose} aria-label="Cerrar">×</button>
      </div>
    </div>
  );
}

/* ---------- Mensaje a pantalla completa (solo Google) ---------- */
function FullscreenMessage({ show, text = 'Inicio de sesión con Google completado.' }) {
  if (!show) return null;
  return (
    <div style={styles.fullscreenWrap} role="status" aria-live="polite">
      <div style={styles.fullscreenCard}>
        <span style={styles.fullscreenEmoji}>🎉</span>
        <h2 style={styles.fullscreenTitle}>¡Sesión iniciada!</h2>
        <p style={styles.fullscreenText}>{text}</p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [user, setUser] = useState(null);
  const [mode, setMode] = useState('login'); // 'login' | 'register'

  const [loadingEmail, setLoadingEmail] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [successOpen, setSuccessOpen] = useState(false);
  const [lastMethod, setLastMethod] = useState(null); // 'google' | 'email' | null
  const [showOverlay, setShowOverlay] = useState(false);
  const [showLinkPassword, setShowLinkPassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [linking, setLinking] = useState(false);

  // Observa cambios de sesión
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser || null);
      // Guardar usuario en localStorage solo para efectos prácticos
      if (currentUser) {
        const snapshot = {
          uid: currentUser.uid,
          email: currentUser.email,
          displayName: currentUser.displayName || null,
          provider: currentUser.providerData?.[0]?.providerId || 'password',
        };
        try { localStorage.setItem('demoUser', JSON.stringify(snapshot)); } catch {}
      } else {
        try { localStorage.removeItem('demoUser'); } catch {}
      }
    });
    return () => unsubscribe();
  }, []);

  // Errores más legibles (sin mensajes técnicos)
  const prettyError = (error) => {
    const code = error?.code || '';
    // Acceso/registro con email y contraseña
    if (code === 'auth/invalid-email') return 'El correo no tiene un formato válido.';
    if (code === 'auth/user-not-found') return 'No existe una cuenta con ese correo.';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential' || code === 'auth/invalid-login-credentials') return 'Correo o contraseña incorrectos.';
    if (code === 'auth/email-already-in-use') return 'Ese correo ya está registrado. Inicia sesión o usa otro.';
    if (code === 'auth/weak-password') return 'La contraseña debe tener al menos 6 caracteres.';
    if (code === 'auth/user-disabled') return 'La cuenta está deshabilitada.';

    // Red y límites
    if (code === 'auth/network-request-failed') return 'No hay conexión o está bloqueada. Revisa tu internet y bloqueadores.';
    if (code === 'auth/too-many-requests') return 'Demasiados intentos. Espera unos segundos e inténtalo de nuevo.';
    if (code === 'auth/operation-not-allowed') return 'El método de acceso no está habilitado.';
    if (code === 'auth/requires-recent-login') return 'Por seguridad, vuelve a iniciar sesión y vuelve a intentar.';

    // Google popup
    if (code === 'auth/popup-closed-by-user') return 'Cerraste la ventana de Google.';
    if (code === 'auth/popup-blocked') return 'El navegador bloqueó la ventana de Google. Permite las ventanas emergentes.';
    if (code === 'auth/account-exists-with-different-credential') return 'Ese correo ya está vinculado a otro método de acceso.';
    if (code === 'auth/credential-already-in-use') return 'Ya existe una cuenta con estas credenciales.';
    if (code === 'auth/provider-already-linked') return 'Este método ya está vinculado a tu cuenta.';

    // Fallback amigable (no mostramos texto técnico de Firebase)
    if (process.env.NODE_ENV !== 'production') {
      // Log sólo para depurar en desarrollo
      // eslint-disable-next-line no-console
      console.warn('Auth error:', code, error);
    }
    return 'No pudimos completar la acción. Inténtalo de nuevo.';
  };

  const showSuccess = (method, message = 'Bienvenido.') => {
    setLastMethod(method || null);
    setSuccessOpen(true);
    if (method === 'google') setShowOverlay(true);
    // Auto-cierre
    setTimeout(() => {
      setSuccessOpen(false);
      if (method === 'google') setShowOverlay(false);
    }, 2800);
  };

  const handleEmailLogin = async () => {
    setErrorMsg('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return setErrorMsg('Ingresa tu correo y contraseña.');
    try {
      setLoadingEmail(true);
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      showSuccess('email');
    } catch (error) {
      setErrorMsg(prettyError(error));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleEmailSubmit = async (e) => {
    e.preventDefault();
    if (loadingEmail || loadingGoogle) return;
    if (mode === 'register') {
      await handleRegister();
    } else {
      await handleEmailLogin();
    }
  };

  const handleRegister = async () => {
    setErrorMsg('');
    const cleanEmail = email.trim();
    if (!cleanEmail || !password) return setErrorMsg('Ingresa tu correo y contraseña.');
    if (password.length < 6) return setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
    try {
      setLoadingEmail(true);
      await createUserWithEmailAndPassword(auth, cleanEmail, password);
      showSuccess('email');
    } catch (error) {
      setErrorMsg(prettyError(error));
    } finally {
      setLoadingEmail(false);
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg('');
    try {
      setLoadingGoogle(true);
      await signInWithPopup(auth, googleProvider);
      showSuccess('google');
    } catch (error) {
      setErrorMsg(prettyError(error));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleResetPassword = async () => {
    setErrorMsg('');
    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Ingresa tu correo para recuperar la contraseña.');
      return;
    }
    try {
      // Verifica que el correo tenga método 'password' antes de enviar el reset
      const methods = await fetchSignInMethodsForEmail(auth, cleanEmail);
      if (!methods.includes('password')) {
        setErrorMsg('Ese correo usa acceso con Google. Inicia sesión con Google. Si deseas usar contraseña, primero entra con Google y luego activa una contraseña en tu perfil.');
        return;
      }
      await sendPasswordResetEmail(auth, cleanEmail);
      showSuccess(null, 'Te enviamos un correo para restablecer tu contraseña.');
    } catch (error) {
      setErrorMsg(prettyError(error));
    }
  };

  const handleSignOut = async () => {
    setErrorMsg('');
    try {
      await signOut(auth);
    } catch (error) {
      setErrorMsg(prettyError(error));
    }
  };

  const handleDeleteAccount = async () => {
    setErrorMsg('');
    try {
      if (!auth.currentUser) return;
      await deleteUser(auth.currentUser);
      // Usuario eliminado: no es necesario hacer nada más, onAuthStateChanged lo reflejará
      showSuccess(null, 'Tu cuenta fue eliminada.');
    } catch (error) {
      if (error?.code === 'auth/requires-recent-login') {
        setErrorMsg('Por seguridad, vuelve a iniciar sesión y luego elimina la cuenta.');
      } else {
        setErrorMsg(prettyError(error));
      }
    }
  };

  const handleLinkPassword = async () => {
    setErrorMsg('');
    try {
      if (!auth.currentUser?.email) {
        setErrorMsg('Tu cuenta no tiene correo disponible para vincular.');
        return;
      }
      if (newPassword.length < 6) {
        setErrorMsg('La contraseña debe tener al menos 6 caracteres.');
        return;
      }
      setLinking(true);
      const cred = EmailAuthProvider.credential(auth.currentUser.email, newPassword);
      await linkWithCredential(auth.currentUser, cred);
      setNewPassword('');
      setShowLinkPassword(false);
      showSuccess(null, 'Contraseña activada. Ahora también puedes iniciar con correo.');
    } catch (error) {
      setErrorMsg(prettyError(error));
    } finally {
      setLinking(false);
    }
  };

  /* ---------- UI ---------- */
  if (user) {
    const providers = Array.isArray(user.providerData) ? user.providerData.map(p => p?.providerId) : [];
    const isPasswordUser = providers.includes('password');
    const isGoogleUser = providers.includes('google.com');
    const isGoogleOnly = isGoogleUser && !isPasswordUser;
    return (
      <div style={styles.page}>
        <div style={styles.gradientBg} />
        {/* Overlay pantalla completa solo si el último método fue Google */}
        <FullscreenMessage
          show={showOverlay && lastMethod === 'google'}
          text="¡Listo! Te autenticamos con Google."
        />
        {/* Toast de éxito */}
        <Toast
          show={successOpen}
          title="¡Sesión iniciada!"
          message="Bienvenido."
          onClose={() => setSuccessOpen(false)}
        />
        <div style={{ ...styles.card, maxWidth: 520 }}>
          {errorMsg ? (
            <div style={styles.alertError} role="alert">{errorMsg}</div>
          ) : null}
          {isPasswordUser ? (
            <div style={styles.actionsTop}>
              <button
                onClick={handleDeleteAccount}
                style={{ ...styles.btn, ...styles.btnDanger, ...styles.btnSm }}
              >
                Borrar cuenta
              </button>
            </div>
          ) : null}
          <h2 style={styles.title}>Bienvenido</h2>
          <p style={styles.subtitle}>
            Has iniciado sesión como <b>{user.displayName || user.email}</b>
          </p>
          <button onClick={handleSignOut} style={{ ...styles.btn, ...styles.btnGhost }}>
            Cerrar sesión
          </button>

          {isGoogleOnly ? (
            <div style={styles.section}>
              <div style={{ marginBottom: 8, fontWeight: 700 }}>Activar acceso por contraseña</div>
              {!showLinkPassword ? (
                <button
                  onClick={() => setShowLinkPassword(true)}
                  style={{ ...styles.btn, ...styles.btnPrimary, ...styles.btnSm, width: '100%' }}
                >
                  Crear contraseña
                </button>
              ) : (
                <div>
                  <input
                    type="password"
                    placeholder="Nueva contraseña (mín. 6)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    style={styles.input}
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button onClick={handleLinkPassword} style={{ ...styles.btn, ...styles.btnPrimary }} disabled={linking}>
                      {linking ? 'Guardando…' : 'Guardar contraseña'}
                    </button>
                    <button onClick={() => { setShowLinkPassword(false); setNewPassword(''); }} style={{ ...styles.btn, ...styles.btnGhost }}>
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div style={styles.page}>
      <div style={styles.gradientBg} />
      <Toast
        show={successOpen}
        title="¡Sesión iniciada!"
        message="Bienvenido."
        onClose={() => setSuccessOpen(false)}
      />
      <div style={styles.card}>
        <h1 style={styles.title}>{mode === 'register' ? 'Crear cuenta' : 'Iniciar sesión'}</h1>
        <p style={styles.subtitle}>
          {mode === 'register'
            ? 'Regístrate con tu correo o usa Google'
            : 'Accede con correo o con tu cuenta de Google'}
        </p>

        {errorMsg ? (
          <div style={styles.alertError} role="alert">{errorMsg}</div>
        ) : null}

        <form onSubmit={handleEmailSubmit} aria-busy={loadingEmail}>
          <div style={{ marginBottom: 12 }}>
            <input
              type="email"
              placeholder="Correo electrónico"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              style={styles.input}
              aria-label="Correo electrónico"
              required
            />
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Contraseña"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                style={{ ...styles.input, paddingRight: 80 }}
                aria-label="Contraseña"
                required
                minLength={6}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                style={styles.revealBtn}
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? 'Ocultar' : 'Mostrar'}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loadingEmail || loadingGoogle}
            style={{
              ...styles.btn,
              ...(loadingEmail ? styles.btnDisabled : styles.btnPrimary),
            }}
            aria-disabled={loadingEmail || loadingGoogle}
          >
            {loadingEmail
              ? mode === 'register' ? 'Creando…' : 'Accediendo…'
              : mode === 'register' ? 'Crear cuenta' : 'Acceder'}
          </button>
        </form>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loadingEmail || loadingGoogle}
          style={{
            ...styles.btn,
            ...(loadingGoogle ? styles.btnDisabled : styles.btnGoogle),
            marginTop: 10,
          }}
          aria-disabled={loadingEmail || loadingGoogle}
        >
          {loadingGoogle ? 'Conectando…' : 'Continuar con Google'}
        </button>

        {mode === 'login' ? (
          <div style={styles.actionsRow}>
            <button type="button" style={styles.linkBtn} onClick={handleResetPassword}>
              ¿Olvidaste tu contraseña?
            </button>
          </div>
        ) : null}

        <div style={{ ...styles.actionsRow, justifyContent: 'center' }}>
          {mode === 'register' ? (
            <button
              type="button"
              style={styles.linkBtn}
              onClick={() => setMode('login')}
            >
              ¿Ya tienes cuenta? Inicia sesión
            </button>
          ) : (
            <button
              type="button"
              style={styles.linkBtn}
              onClick={() => setMode('register')}
            >
              ¿No tienes cuenta? Crea una
            </button>
          )}
        </div>

        <div style={styles.footerNote}>
          <span>Autenticación con Firebase</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- Estilos (JS-in-CSS) ---------- */
const electricBlue = '#0A84FF';
const inkBlack = '#0b0f14';
const surface = 'rgba(16, 20, 27, 0.65)';

  const styles = {
  page: {
    minHeight: '100vh',
    position: 'relative',
    display: 'grid',
    placeItems: 'center',
    backgroundColor: inkBlack,
    overflow: 'hidden',
  },
  gradientBg: {
    position: 'absolute',
    inset: 0,
    backgroundImage:
      'radial-gradient(1100px 600px at 20% -10%, rgba(10,132,255,.25), transparent 60%), radial-gradient(900px 500px at 100% 30%, rgba(10,132,255,.18), transparent 60%)',
    filter: 'blur(4px)',
  },
  card: {
    width: '92%',
    maxWidth: 440,
    padding: '28px 28px 22px',
    borderRadius: 18,
    background: surface,
    backdropFilter: 'blur(10px)',
    boxShadow: '0 12px 40px rgba(0,0,0,.45)',
    color: '#e7efff',
  },
  title: {
    margin: 0,
    fontSize: 32,
    fontWeight: 800,
    letterSpacing: 0.2,
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 8,
    marginBottom: 18,
    fontSize: 14,
    opacity: 0.8,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    padding: '12px 14px',
    marginBottom: 10,
    borderRadius: 12,
    border: '1px solid rgba(255,255,255,0.12)',
    background: 'rgba(0,0,0,0.35)',
    color: '#e7efff',
    outline: 'none',
    transition: 'border-color .15s ease, box-shadow .15s ease',
    boxShadow: 'inset 0 1px 2px rgba(0,0,0,.2)',
  },
  btn: {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 12,
    border: 'none',
    color: '#fff',
    fontWeight: 700,
    letterSpacing: .3,
    transition: 'transform .05s ease, box-shadow .2s ease, background-color .2s ease',
    boxShadow: '0 8px 24px rgba(10,132,255,.30)',
    cursor: 'pointer',
  },
  btnPrimary: { backgroundColor: electricBlue },
  btnDisabled: {
    backgroundColor: '#3d5166',
    cursor: 'not-allowed',
    boxShadow: 'none',
  },
  btnGoogle: {
    background: 'linear-gradient(180deg, #db4437 0%, #c4372c 100%)',
    boxShadow: '0 8px 24px rgba(219,68,55,.35)',
  },
    btnGhost: {
      background: 'transparent',
      border: '1px solid rgba(255,255,255,0.15)',
      boxShadow: 'none',
    },
    btnDanger: {
      background: 'linear-gradient(180deg, #e53935 0%, #c62828 100%)',
      boxShadow: '0 8px 24px rgba(230,57,53,.35)',
    },
    btnSm: {
      padding: '8px 12px',
      fontSize: 13,
      width: 'auto',
    },
  linkBtn: {
    background: 'transparent',
    border: 'none',
    color: '#b6d1ff',
    padding: 0,
    cursor: 'pointer',
    textDecoration: 'underline',
    fontSize: 13,
  },
  actionsRow: {
    display: 'flex',
    justifyContent: 'flex-end',
    marginTop: 10,
  },
  alertError: {
    background: 'rgba(255, 83, 83, 0.12)',
    color: '#ffb3b3',
    border: '1px solid rgba(255, 83, 83, 0.25)',
    padding: '12px 14px',
    borderRadius: 12,
    marginBottom: 12,
    fontSize: 14,
  },
    footerNote: {
      marginTop: 18,
      fontSize: 12,
      opacity: .7,
      textAlign: 'center',
    },
    actionsTop: {
      display: 'flex',
      justifyContent: 'flex-end',
      marginBottom: 8,
    },
    section: {
      marginTop: 16,
      paddingTop: 12,
      borderTop: '1px solid rgba(255,255,255,0.12)',
    },

  /* Toast */
  toastWrap: {
    position: 'fixed',
    top: 18,
    right: 18,
    zIndex: 9999,
    animation: 'fadeIn .25s ease-out',
  },
  toastCard: {
    display: 'flex',
    gap: 12,
    alignItems: 'center',
    maxWidth: 420,
    padding: '12px 14px',
    borderRadius: 14,
    background: 'linear-gradient(180deg, rgba(15,95,255,0.95) 0%, rgba(9,72,203,0.95) 100%)',
    color: 'white',
    boxShadow: '0 14px 36px rgba(10,132,255,.35)',
    border: '1px solid rgba(255,255,255,0.15)',
  },
  toastIcon: {
    width: 28,
    height: 28,
    minWidth: 28,
    borderRadius: 999,
    display: 'grid',
    placeItems: 'center',
    background: 'rgba(255,255,255,.18)',
    fontWeight: 900,
    fontSize: 16,
  },
  toastTitle: { fontWeight: 800, lineHeight: 1.1 },
  toastMsg: { opacity: .95, marginTop: 2, fontSize: 13 },
  toastClose: {
    background: 'transparent',
    border: 'none',
    color: 'white',
    fontSize: 22,
    cursor: 'pointer',
    opacity: .8,
  },

  /* Overlay pantalla completa */
  fullscreenWrap: {
    position: 'fixed',
    inset: 0,
    zIndex: 10000,
    display: 'grid',
    placeItems: 'center',
    background:
      'radial-gradient(1000px 520px at 10% 0%, rgba(10,132,255,.18), transparent 60%), radial-gradient(1000px 520px at 90% 100%, rgba(10,132,255,.14), transparent 60%), rgba(11,15,20,.96)',
    animation: 'fadeIn .25s ease-out',
    backdropFilter: 'blur(2px)',
  },
  fullscreenCard: { textAlign: 'center', maxWidth: 720, padding: '32px 24px' },
  fullscreenEmoji: { fontSize: 42, display: 'block', marginBottom: 6 },
  fullscreenTitle: { margin: 0, fontSize: 36, fontWeight: 900, color: '#e7efff' },
  fullscreenText: { marginTop: 10, fontSize: 16, opacity: .9, color: '#e7efff' },

  /* Reveal password button */
  revealBtn: {
    position: 'absolute',
    right: 8,
    top: 6,
    height: 30,
    padding: '0 10px',
    borderRadius: 8,
    border: '1px solid rgba(255,255,255,0.15)',
    background: 'rgba(255,255,255,0.05)',
    color: '#e7efff',
    cursor: 'pointer',
    fontSize: 12,
  },
};

/* Micro-animación + estilos globales para limpiar el body */
const styleEl = typeof document !== 'undefined' ? document.createElement('style') : null;
if (styleEl) {
  styleEl.innerHTML = `
@keyframes fadeIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
input:focus { border-color: ${electricBlue}; box-shadow: 0 0 0 3px rgba(10,132,255,.15); }
button:hover { transform: translateY(-1px); }
button:active { transform: translateY(0); }
html, body { margin: 0; padding: 0; background-color: ${inkBlack}; color-scheme: dark; }
* { box-sizing: border-box; }
  `;
  document.head.appendChild(styleEl);
}
