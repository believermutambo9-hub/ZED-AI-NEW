// ============================================================
// ZED - CURRENT INTERFACE
// Firebase Authentication + Zed Backend
// Liquid Glass Interface Controls
// ============================================================
// ============================================================
// FIREBASE
// ============================================================
let firebaseAuth = null;
let GoogleAuthProvider = null;
let FacebookAuthProvider = null;
let signInWithPopup = null;
let linkWithPopup = null;
let linkWithCredential = null;
let pendingFacebookCredential = null;
let pendingFacebookEmail = null;
let signInWithEmailAndPassword = null;
let createUserWithEmailAndPassword = null;
let onAuthStateChanged = null;
let signOut = null;
let updateProfile = null;
let sendEmailVerification = null;
let sendPasswordResetEmail = null;
let RecaptchaVerifier = null;
let signInWithPhoneNumber = null;
let phoneInput = null;
let phoneCodeInput = null;
let phoneLogin = null;
let phoneVerify = null;
let phoneChangeNumber = null;
let phoneCodeStage = null;
let phoneRecaptchaContainer = null;
let phoneConfirmation = null;
let phoneRecaptchaVerifier = null;
let facebookLogin = null;
async function initializeFirebase() {
  const firebaseAppModule = await import(
    "https://www.gstatic.com/firebasejs/12.2.1/firebase-app.js"
  );
  const firebaseAuthModule = await import(
    "https://www.gstatic.com/firebasejs/12.2.1/firebase-auth.js"
  );
  const firebaseConfig = {
    apiKey: "AIzaSyD1jcmrhZK_XitZu-9Wa9whFB7BJZn0Wa8",
    authDomain: "zed-ai-6d201.firebaseapp.com",
    projectId: "zed-ai-6d201",
    storageBucket: "zed-ai-6d201.firebasestorage.app",
    messagingSenderId: "538225665227",
    appId: "1:538225665227:web:d61483c3cafa8e4694e74e"
  };
  const firebaseApp =
    firebaseAppModule.initializeApp(firebaseConfig);
  firebaseAuth =
    firebaseAuthModule.getAuth(firebaseApp);
  GoogleAuthProvider =
    firebaseAuthModule.GoogleAuthProvider;
  FacebookAuthProvider =
    firebaseAuthModule.FacebookAuthProvider;
  signInWithPopup =
    firebaseAuthModule.signInWithPopup;
  linkWithPopup = firebaseAuthModule.linkWithPopup;
  linkWithCredential = firebaseAuthModule.linkWithCredential;
  signInWithEmailAndPassword =
    firebaseAuthModule.signInWithEmailAndPassword;
  createUserWithEmailAndPassword =
    firebaseAuthModule.createUserWithEmailAndPassword;
  onAuthStateChanged =
    firebaseAuthModule.onAuthStateChanged;
  signOut =
    firebaseAuthModule.signOut;
  updateProfile = firebaseAuthModule.updateProfile;
  sendEmailVerification = firebaseAuthModule.sendEmailVerification;
  sendPasswordResetEmail = firebaseAuthModule.sendPasswordResetEmail;
  RecaptchaVerifier = firebaseAuthModule.RecaptchaVerifier;
  signInWithPhoneNumber = firebaseAuthModule.signInWithPhoneNumber;
}
// ============================================================
// STATE
// ============================================================
const state = {
  userId: null,
  firebaseUser: null,
  conversationId: null,
  messages: [],
  chats: [],
  chatHistoryUnavailable: false,
  selectedFile: null,
  selectedFilePreviewUrl: null,
  sending: false,
  authGeneration: 0,
  settingsOpen: false
};

// Expose only the signed-in Firebase user accessor needed by live voice.
window.zedVoiceGetUser = () => state.firebaseUser;
// ============================================================
// AUTHENTICATED API REQUESTS
// ============================================================
async function apiFetch(url, options = {}) {
  const user = state.firebaseUser;
  if (!user || !state.userId || user.uid !== state.userId) {
    throw new Error("Please sign in to continue.");
  }

  const requestUid = user.uid;
  const token = await user.getIdToken();
  if (state.firebaseUser?.uid !== requestUid || state.userId !== requestUid) {
    throw new Error("Your Zed account changed during this request. Please try again.");
  }

  const headers = new Headers(options.headers || {});
  headers.set("Authorization", `Bearer ${token}`);
  const response = await fetch(url, {
    ...options,
    headers
  });

  if (state.firebaseUser?.uid !== requestUid || state.userId !== requestUid) {
    throw new Error("Your Zed account changed during this request. Please try again.");
  }
  return response;
}

// ============================================================
// ELEMENTS
// ============================================================
const app =
  document.getElementById("app");
const sidebar =
  document.getElementById("sidebar");
const newChatBtn =
  document.getElementById("newChatBtn");
const recentChats =
  document.getElementById("recentChats");
const settingsBtn =
  document.getElementById("settingsBtn");
const accountBtn =
  document.getElementById("accountBtn");
const menuBtn =
  document.getElementById("menuBtn");
const profileBtn =
  document.getElementById("profileBtn");
const welcome =
  document.getElementById("welcome");
const messages =
  document.getElementById("messages");
const attachBtn =
  document.getElementById("attachBtn");
const attachMenu =
  document.getElementById("attachMenu");
const uploadPhotoBtn =
  document.getElementById("uploadPhotoBtn");
const uploadFileBtn =
  document.getElementById("uploadFileBtn");
const createImageBtn =
  document.getElementById("createImageBtn");
const fileInput =
  document.getElementById("fileInput");
const messageInput =
  document.getElementById("messageInput");
const selectedFileChip =
  document.getElementById("selectedFileChip");
const sendBtn =
  document.getElementById("sendBtn");
function createDocumentIcon(className = "selected-file-document-icon") {
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", className);
  icon.setAttribute("viewBox", "0 0 32 36");
  icon.setAttribute("width", "32");
  icon.setAttribute("height", "36");
  icon.setAttribute("role", "img");
  icon.setAttribute("aria-label", "Document");
  icon.setAttribute("focusable", "false");
  const page = document.createElementNS("http://www.w3.org/2000/svg", "path");
  page.setAttribute("d", "M6 2.5h13l7 7V33H6z");
  page.setAttribute("fill", "#ffffff");
  page.setAttribute("stroke", "#ffffff");
  page.setAttribute("stroke-width", "1.5");
  page.setAttribute("stroke-linejoin", "round");
  const fold = document.createElementNS("http://www.w3.org/2000/svg", "path");
  fold.setAttribute("d", "M19 2.5v7h7");
  fold.setAttribute("fill", "none");
  fold.setAttribute("stroke", "#64748b");
  fold.setAttribute("stroke-width", "1.5");
  fold.setAttribute("stroke-linejoin", "round");
  const lines = document.createElementNS("http://www.w3.org/2000/svg", "path");
  lines.setAttribute("d", "M10 16h12M10 21h12M10 26h9");
  lines.setAttribute("fill", "none");
  lines.setAttribute("stroke", "#334155");
  lines.setAttribute("stroke-width", "1.8");
  lines.setAttribute("stroke-linecap", "round");
  icon.append(page, fold, lines);
  return icon;
}
function renderSelectedFileChip() {
  if (!selectedFileChip) return;
  selectedFileChip.replaceChildren();
  selectedFileChip.hidden = !state.selectedFile;
  selectedFileChip.classList.toggle("has-file", Boolean(state.selectedFile));
  if (!state.selectedFile) {
    selectedFileChip.removeAttribute("style");
    return;
  }
  const isImage = state.selectedFile.type?.startsWith("image/");
  if (isImage) {
    if (!state.selectedFilePreviewUrl) {
      state.selectedFilePreviewUrl = URL.createObjectURL(state.selectedFile);
    }
    const preview = document.createElement("img");
    preview.className = "selected-file-image-preview";
    preview.src = state.selectedFilePreviewUrl;
    preview.alt = "Attached image preview";
    selectedFileChip.appendChild(preview);
  } else {
    selectedFileChip.appendChild(createDocumentIcon());
    const label = document.createElement("span");
    label.className = "selected-file-name";
    label.textContent = "File";
    selectedFileChip.appendChild(label);
  }

  const remove = document.createElement("button");
  remove.className = "remove-file-button";
  remove.type = "button";
  remove.setAttribute("aria-label", "Remove attached file");
  remove.setAttribute("data-attachment-remove", "true");
  const closeMark = document.createElement("span");
  closeMark.className = "attachment-close-mark";
  closeMark.setAttribute("aria-hidden", "true");
  closeMark.textContent = "×";
  remove.appendChild(closeMark);
  remove.addEventListener("pointerdown", event => event.stopPropagation());
  remove.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    clearSelectedFile();
  });
  selectedFileChip.appendChild(remove);
}
function clearSelectedFile() {
  state.selectedFile = null;
  if (state.selectedFilePreviewUrl) {
    URL.revokeObjectURL(state.selectedFilePreviewUrl);
    state.selectedFilePreviewUrl = null;
  }
  if (fileInput) fileInput.value = "";
  renderSelectedFileChip();
}

function releaseMessagePreviewUrls(messages = []) {
  for (const message of messages) {
    if (message?._previewObjectUrl) {
      URL.revokeObjectURL(message._previewObjectUrl);
      message._previewObjectUrl = null;
    }
    if (typeof message?.image === "string" && message.image.startsWith("blob:")) {
      URL.revokeObjectURL(message.image);
      message.image = null;
    }
  }
}

// ============================================================
// AUTH UI
// ============================================================
let authScreen = null;
let authMessage = null;
let emailInput = null;
let passwordInput = null;
let googleLogin = null;
let emailLogin = null;
let emailSignup = null;
let accountPanel = null;
let settingsPanel = null;
let menuBackdrop = null;
// ============================================================
// CREATE AUTH SCREEN
// ============================================================
function createAuthScreen() {
  if (document.getElementById("zedAuthScreen")) {
    authScreen = document.getElementById("zedAuthScreen");
    return;
  }

  authScreen = document.createElement("section");
  authScreen.id = "zedAuthScreen";
  authScreen.className = "zed-auth-screen";
  authScreen.setAttribute("aria-label", "Sign in to Zed");
  authScreen.innerHTML = `
    <style>
      #zedAuthScreen, #zedAuthScreen * { box-sizing: border-box; }
      #zedAuthScreen {
        --auth-ink:#f4f7ff; --auth-muted:#9ba9bd; --auth-blue:#72a7ff;
        position:fixed; inset:0; z-index:9999; display:flex; align-items:center; justify-content:center;
        overflow:auto; padding:28px 18px; color:var(--auth-ink);
        background:#070b14;
        background-image:
          radial-gradient(ellipse at 16% 18%,rgba(35,105,210,.23),transparent 38%),
          radial-gradient(ellipse at 86% 82%,rgba(34,78,164,.22),transparent 42%),
          linear-gradient(135deg,#070b14 0%,#0b1424 52%,#080d18 100%);
        font-family:Inter,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;
        isolation:isolate;
      }
      #zedAuthScreen::before,#zedAuthScreen::after {
        content:"";position:absolute;z-index:-1;border-radius:50%;filter:blur(2px);
        pointer-events:none;animation:zed-auth-drift 12s ease-in-out infinite alternate;
      }
      #zedAuthScreen::before {
        width:min(46vw,440px);aspect-ratio:1;top:-18%;left:-12%;
        border:1px solid rgba(114,167,255,.13);
        box-shadow:0 0 90px rgba(45,119,255,.10),inset 0 0 80px rgba(45,119,255,.06);
      }
      #zedAuthScreen::after {
        width:min(38vw,360px);aspect-ratio:1;right:-12%;bottom:-18%;
        border:1px solid rgba(114,167,255,.12);animation-delay:-5s;
        box-shadow:0 0 100px rgba(45,119,255,.10);
      }
      #zedAuthScreen .zed-auth-card {
        width:min(100%,430px);position:relative;padding:clamp(26px,5vw,42px);
        border:1px solid rgba(177,204,255,.17);border-radius:28px;
        background:linear-gradient(145deg,rgba(23,37,59,.88),rgba(12,22,38,.82));
        box-shadow:0 32px 100px rgba(0,0,0,.48),inset 0 1px 0 rgba(255,255,255,.09);
        backdrop-filter:blur(26px) saturate(135%);-webkit-backdrop-filter:blur(26px) saturate(135%);
        animation:zed-auth-enter .85s cubic-bezier(.2,.8,.2,1) both;
      }
      #zedAuthScreen .zed-auth-brand {display:flex;flex-direction:column;align-items:center;text-align:center;margin-bottom:27px}
      #zedAuthScreen .zed-auth-mark {
        width:68px;height:68px;display:grid;place-items:center;margin-bottom:20px;
        border-radius:22px;background:linear-gradient(145deg,#dceaff,#8bbaff);
        box-shadow:0 0 0 7px rgba(114,167,255,.08),0 12px 40px rgba(47,119,255,.28);
        animation:zed-auth-mark 3.2s ease-in-out infinite;
      }
      #zedAuthScreen .zed-auth-mark img {width:54px;height:54px;object-fit:cover;border-radius:16px}
      #zedAuthScreen .zed-auth-title {
        margin:0;max-width:100%;overflow:hidden;white-space:nowrap;
        font-size:clamp(27px,6vw,34px);font-weight:700;letter-spacing:-1.3px;line-height:1.25;
        background:linear-gradient(100deg,#fff 10%,#b9d6ff 48%,#fff 85%);
        background-size:200% auto;background-clip:text;-webkit-background-clip:text;color:transparent;
        border-right:2px solid rgba(163,202,255,.9);width:0;
        animation:zed-auth-type 1.55s steps(14,end) .35s forwards,zed-auth-caret .8s step-end 2 forwards,zed-auth-shimmer 5s linear 2s infinite;
      }
      #zedAuthScreen .zed-auth-subtitle {margin:12px 0 0;color:var(--auth-muted);font-size:14px;line-height:1.6}
      #zedAuthScreen .zed-auth-form {display:grid;gap:12px}
      #zedAuthScreen .zed-auth-form [hidden] {display:none!important}
      #zedAuthScreen .zed-auth-phone-code {display:grid;gap:12px}
      #zedAuthScreen #phoneRecaptcha {min-height:0}
      #zedAuthScreen .zed-auth-input {
        width:100%;height:50px;padding:0 15px;border:1px solid rgba(181,205,244,.17);
        border-radius:13px;outline:none;background:rgba(3,10,20,.42);color:#f5f8ff;
        font:inherit;font-size:14px;transition:border-color .2s,box-shadow .2s,background .2s;
      }
      #zedAuthScreen .zed-auth-input::placeholder {color:#8190a6}
      #zedAuthScreen .zed-auth-input:focus {border-color:#76aaff;box-shadow:0 0 0 3px rgba(83,145,255,.15);background:rgba(3,10,20,.62)}
      #zedAuthScreen .zed-auth-button {
        min-height:49px;width:100%;border-radius:13px;cursor:pointer;font:inherit;font-size:14px;
        font-weight:650;transition:transform .18s,filter .18s,box-shadow .18s;
      }
      #zedAuthScreen .zed-auth-button:hover {transform:translateY(-1px);filter:brightness(1.06)}
      #zedAuthScreen .zed-auth-button:active {transform:scale(.985)}
      #zedAuthScreen .zed-auth-button:focus-visible {outline:2px solid #a9ccff;outline-offset:3px}
      #zedAuthScreen .zed-auth-google {display:flex;align-items:center;justify-content:center;gap:11px;border:1px solid rgba(255,255,255,.7);background:#f7f9fc;color:#182235}
      #zedAuthScreen .zed-auth-facebook {display:flex;align-items:center;justify-content:center;gap:11px;border:1px solid #1877f2;background:#1877f2;color:#fff}
      #zedAuthScreen .zed-facebook-f {width:21px;height:21px;display:block;flex:0 0 21px;fill:currentColor}
      #zedAuthScreen .zed-google-g {width:21px;height:21px;display:block;flex:0 0 21px}
      #zedAuthScreen .zed-auth-divider {display:flex;align-items:center;gap:13px;color:#7f8da3;font-size:11px;letter-spacing:1.5px;text-transform:uppercase;margin:3px 0}
      #zedAuthScreen .zed-auth-divider::before,#zedAuthScreen .zed-auth-divider::after {content:"";height:1px;flex:1;background:rgba(180,202,237,.15)}
      #zedAuthScreen .zed-auth-actions {display:grid;grid-template-columns:1fr 1fr;gap:10px}
      #zedAuthScreen #emailLogin {border:0;background:linear-gradient(110deg,#8fc0ff,#5f98f5);color:#071326;box-shadow:0 9px 25px rgba(69,135,238,.2)}
      #zedAuthScreen #emailSignup {border:1px solid rgba(181,205,244,.22);background:rgba(255,255,255,.055);color:#eaf1ff}
      #zedAuthScreen #authMessage {min-height:20px;margin-top:2px;text-align:center;color:#ff9b9b;font-size:12px;line-height:1.5}
      #zedAuthScreen .zed-auth-footnote {margin:16px 0 0;text-align:center;color:#71819a;font-size:11px}
      @keyframes zed-auth-enter {from{opacity:0;transform:translateY(22px) scale(.975);filter:blur(8px)}to{opacity:1;transform:translateY(0) scale(1);filter:blur(0)}}
      @keyframes zed-auth-type {from{width:0}to{width:14ch}}
      @keyframes zed-auth-caret {0%,49%{border-color:rgba(163,202,255,.9)}50%,100%{border-color:transparent}}\n      @keyframes zed-auth-bg-flow {0%{background-position:0% 20%}100%{background-position:100% 80%}}
      @keyframes zed-auth-shimmer {to{background-position:200% center}}
      @keyframes zed-auth-mark {0%,100%{transform:translateY(0) rotate(0)}50%{transform:translateY(-4px) rotate(2deg)}}
      @keyframes zed-auth-drift {to{transform:translate3d(28px,-20px,0) scale(1.06)}}
      @media(max-width:480px) {
        #zedAuthScreen{padding:18px 14px}
        #zedAuthScreen .zed-auth-card{padding:27px 22px;border-radius:23px}
        #zedAuthScreen .zed-auth-mark{width:60px;height:60px;border-radius:19px}
        #zedAuthScreen .zed-auth-mark img{width:48px;height:48px}
      }
      @media(prefers-reduced-motion:reduce) {
        #zedAuthScreen *,#zedAuthScreen::before,#zedAuthScreen::after {animation:none!important;transition:none!important}
        #zedAuthScreen .zed-auth-title{width:auto;border-right:0}
      }
    </style>
    <div class="zed-auth-card">
      <div class="zed-auth-brand">
        <div class="zed-auth-mark"><img src="/super-brain.svg?v=2" alt="Zed logo"></div>
        <h1 class="zed-auth-title">Welcome to Zed</h1>
        <p class="zed-auth-subtitle">Your space to think, create and get things done.</p>
      </div>
      <div class="zed-auth-form">
        <button id="googleLogin" class="zed-auth-button zed-auth-google" type="button">
          <svg class="zed-google-g" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><path fill="#4285F4" d="M43.6 24.5c0-1.4-.1-2.8-.4-4.1H24v7.8h11a9.4 9.4 0 0 1-4.1 6.2v5.1h6.6c3.9-3.6 6.1-8.9 6.1-15z"/><path fill="#34A853" d="M24 44c5.5 0 10.1-1.8 13.5-4.9l-6.6-5.1c-1.8 1.2-4.1 2-6.9 2-5.3 0-9.8-3.6-11.4-8.4H5.8v5.3A20 20 0 0 0 24 44z"/><path fill="#FBBC05" d="M12.6 27.6a12 12 0 0 1 0-7.2v-5.3H5.8a20 20 0 0 0 0 17.8z"/><path fill="#EA4335" d="M24 12c3 0 5.7 1 7.8 3.1l5.8-5.8C34.1 6 29.5 4 24 4A20 20 0 0 0 5.8 15.1l6.8 5.3C14.2 15.6 18.7 12 24 12z"/></svg><span>Continue with Google</span>
        </button>
        <button id="facebookLogin" class="zed-auth-button zed-auth-facebook" type="button">
          <svg class="zed-facebook-f" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7z"/></svg><span>Continue with Facebook</span>
        </button>
        <div class="zed-auth-divider">or continue with email</div>
        <input id="emailInput" class="zed-auth-input" type="email" placeholder="Email address" aria-label="Email address" autocomplete="email" inputmode="email">
        <input id="passwordInput" class="zed-auth-input" type="password" placeholder="Password" aria-label="Password" autocomplete="current-password">
        <div class="zed-auth-actions">
          <button id="emailLogin" class="zed-auth-button" type="button">Log in</button>
          <button id="emailSignup" class="zed-auth-button" type="button">Create account</button>
        </div>
        <div id="phoneAuthSection" hidden>
        <div class="zed-auth-divider">or continue with phone</div>
        <input id="phoneInput" class="zed-auth-input" type="tel" placeholder="097 123 4567 or +260 97 123 4567" aria-label="Phone number with country code" autocomplete="tel" inputmode="tel">
        <button id="phoneLogin" class="zed-auth-button" type="button">Continue with phone</button>
        <div id="phoneCodeStage" class="zed-auth-phone-code" hidden>
          <input id="phoneCodeInput" class="zed-auth-input" type="text" placeholder="6-digit verification code" aria-label="SMS verification code" autocomplete="one-time-code" inputmode="numeric" maxlength="6">
          <div class="zed-auth-actions">
            <button id="phoneVerify" class="zed-auth-button" type="button">Verify code</button>
            <button id="phoneChangeNumber" class="zed-auth-button" type="button">Change number</button>
          </div>
        </div>
        <div id="phoneRecaptcha" aria-hidden="true"></div>
        </div>
        <div id="authMessage" role="status" aria-live="polite"></div>
      </div>
      <p class="zed-auth-footnote">Secure sign-in · Your account stays yours</p>
    </div>
  `;

  document.body.appendChild(authScreen);
  googleLogin = document.getElementById("googleLogin");
  facebookLogin = document.getElementById("facebookLogin");
  emailLogin = document.getElementById("emailLogin");
  emailSignup = document.getElementById("emailSignup");
  emailInput = document.getElementById("emailInput");
  passwordInput = document.getElementById("passwordInput");
  authMessage = document.getElementById("authMessage");
  phoneInput = document.getElementById("phoneInput");
  phoneCodeInput = document.getElementById("phoneCodeInput");
  phoneLogin = document.getElementById("phoneLogin");
  phoneVerify = document.getElementById("phoneVerify");
  phoneChangeNumber = document.getElementById("phoneChangeNumber");
  phoneCodeStage = document.getElementById("phoneCodeStage");
  phoneRecaptchaContainer = document.getElementById("phoneRecaptcha");

  // Native haptics are optional: supported Android browsers may vibrate;
  // iOS Safari does not expose the Vibration API, so visual motion remains primary.
  authScreen.querySelectorAll(".zed-auth-button").forEach(button => {
    button.addEventListener("click", () => {
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        navigator.vibrate(12);
      }
    }, { passive: true });
  });
}
// ============================================================
// ACCOUNT PANEL
// ============================================================
function createAccountPanel() {
  if (accountPanel) {
    return;
  }
  accountPanel =
    document.createElement("div");
  accountPanel.style.cssText = `
    position:fixed;
    right:16px;
    top:68px;
    z-index:600;
    width:280px;
    background:rgba(42,44,51,.78);
    border:1px solid rgba(255,255,255,.12);
    border-radius:20px;
    padding:18px;
    box-shadow:
      0 20px 60px rgba(0,0,0,.35),
      inset 0 1px 0 rgba(255,255,255,.14);
    backdrop-filter:blur(30px) saturate(150%);
    -webkit-backdrop-filter:blur(30px) saturate(150%);
    display:none;
  `;
  accountPanel.innerHTML = `
    <div id="zedAccountName"
      style="font-weight:700;font-size:15px;margin-bottom:5px;">
    </div>
    <div id="zedAccountEmail"
      style="color:#a7a7a7;font-size:12px;margin-bottom:18px;">
    </div>
    <button id="zedLogout"
      style="
        width:100%;
        height:40px;
        border:1px solid rgba(255,255,255,.10);
        border-radius:12px;
        background:rgba(255,255,255,.08);
        color:#fff;
        cursor:pointer;
      ">
      Log out
    </button>
  `;
  document.body.appendChild(accountPanel);
  document
    .getElementById("zedLogout")
    .addEventListener(
      "click",
      async () => {
        try {
          await signOut(firebaseAuth);
        } catch (error) {
          console.error(error);
        }
      }
    );
}
function updateGoogleProfileAvatar() {
  const user = state.firebaseUser;
  const photoURL = user?.photoURL || "";
  const initials = (user?.displayName || user?.email || "U")
    .trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase();

  const renderAvatar = (button, className, includeLabel = false) => {
    if (!button) return;
    const avatar = document.createElement("span");
    avatar.className = "account-avatar-wrap";
    if (photoURL) {
      const image = document.createElement("img");
      image.className = className;
      image.src = photoURL;
      image.alt = "Google account profile";
      image.referrerPolicy = "no-referrer";
      image.addEventListener("error", () => {
        const fallback = document.createElement("span");
        fallback.className = "profile-avatar-fallback";
        fallback.textContent = initials || "U";
        avatar.replaceChildren(fallback);
      }, { once: true });
      avatar.appendChild(image);
    } else {
      const fallback = document.createElement("span");
      fallback.className = "profile-avatar-fallback";
      fallback.textContent = initials || "U";
      avatar.appendChild(fallback);
    }
    button.replaceChildren(avatar);
    if (includeLabel) {
      const label = document.createElement("span");
      label.className = "sidebar-account-label";
      label.textContent = "Profile";
      button.appendChild(label);
    }
  };

  renderAvatar(profileBtn, "profile-avatar-image");
  renderAvatar(accountBtn, "sidebar-account-avatar", true);
  if (profileBtn) {
    profileBtn.setAttribute("aria-label", user
      ? `Account: ${user.displayName || user.email || "signed in"}`
      : "Account");
    profileBtn.title = user?.displayName || user?.email || "Account";
  }
}

function updateAccountPanel() {
  updateGoogleProfileAvatar();
  if (!accountPanel) return;
  const name = document.getElementById("zedAccountName");
  const email = document.getElementById("zedAccountEmail");
  if (name) name.textContent = state.firebaseUser?.displayName || "Zed User";
  if (email) email.textContent = state.firebaseUser?.email || "";
}
// ============================================================
// SETTINGS PANEL
// ============================================================
function createSettingsPanel() {
  if (settingsPanel) return;
  settingsPanel = document.createElement("section");
  settingsPanel.id = "zedSettingsPanel";
  settingsPanel.className = "zed-settings-workspace";
  settingsPanel.setAttribute("role", "dialog");
  settingsPanel.setAttribute("aria-modal", "true");
  settingsPanel.setAttribute("aria-labelledby", "zedSettingsTitle");
  settingsPanel.innerHTML = `
    <style>
      #zedSettingsPanel, #zedSettingsPanel * { box-sizing:border-box; }
      #zedSettingsPanel {
        --settings-bg:var(--panel-bg,#202127);
        position:fixed; inset:4vh 4vw; z-index:1000; display:none;
        max-width:1120px; max-height:92vh; margin:auto; overflow:hidden;
        color:var(--text-primary,#f5f5f5); background:var(--settings-bg);
        border:1px solid var(--border-color,rgba(255,255,255,.12)); border-radius:22px;
        box-shadow:0 28px 90px rgba(0,0,0,.48);
        font:inherit;
      }
      #zedSettingsPanel .settings-head {display:flex;align-items:center;justify-content:space-between;padding:22px 26px;border-bottom:1px solid rgba(255,255,255,.09)}
      #zedSettingsPanel .settings-heading {font-size:22px;font-weight:700;letter-spacing:-.4px}
      #zedSettingsPanel .settings-subtitle {margin-top:4px;color:var(--text-secondary,#9b9ba4);font-size:13px}
      #zedSettingsPanel .settings-close {width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:inherit;font-size:22px;cursor:pointer}
      #zedSettingsPanel .settings-layout {display:grid;grid-template-columns:230px minmax(0,1fr);min-height:0;height:calc(100% - 83px)}
      #zedSettingsPanel .settings-nav {padding:18px 12px;border-right:1px solid rgba(255,255,255,.09);overflow:auto}
      #zedSettingsPanel .settings-search-wrap {padding:0 8px 14px;}
      #zedSettingsPanel .settings-search {width:100%;min-width:0;padding:11px 12px;border:1px solid rgba(255,255,255,.14);border-radius:11px;background:rgba(255,255,255,.045);color:inherit;font:inherit;font-size:13px;outline-offset:3px}
      #zedSettingsPanel .settings-search::placeholder {color:var(--text-secondary,#999)}
      #zedSettingsPanel .settings-nav button[hidden], #zedSettingsPanel .settings-nav-label[hidden] {display:none!important}
      #zedSettingsPanel .settings-search-empty {padding:10px 12px;color:var(--text-secondary,#999);font-size:12px;line-height:1.5}
      html[data-theme="light"] #zedSettingsPanel .settings-search {background:#fff;border-color:#ddd;color:#202123}
      @media(max-width:700px) {#zedSettingsPanel .settings-search-wrap {min-width:190px;padding:0 6px 0 0;display:flex;align-items:center} #zedSettingsPanel .settings-search {min-width:190px}}
      #zedSettingsPanel .settings-nav-label {padding:8px 12px;color:var(--text-secondary,#999);font-size:11px;font-weight:700;letter-spacing:1px;text-transform:uppercase}
      #zedSettingsPanel .settings-nav button {display:flex;align-items:center;gap:10px;width:100%;padding:11px 12px;margin:2px 0;border:0;border-radius:10px;background:transparent;color:inherit;text-align:left;font:inherit;font-size:13px;cursor:pointer}
      #zedSettingsPanel .settings-nav button[aria-current="page"] {background:rgba(120,160,255,.16);color:var(--text-primary,#fff)}
      #zedSettingsPanel .settings-content {padding:28px 32px;overflow:auto}
      #zedSettingsPanel .settings-section-title {margin:0 0 6px;font-size:19px;font-weight:650}
      #zedSettingsPanel .settings-section-copy {margin:0 0 24px;color:var(--text-secondary,#999);font-size:13px;line-height:1.55}
      #zedSettingsPanel .settings-group {margin:0 0 16px;padding:18px 20px;border:1px solid rgba(255,255,255,.1);border-radius:15px;background:rgba(255,255,255,.035)}
      #zedSettingsPanel .settings-row {display:flex;align-items:center;justify-content:space-between;gap:20px}
      #zedSettingsPanel .settings-row + .settings-row {margin-top:18px;padding-top:18px;border-top:1px solid rgba(255,255,255,.08)}
      #zedSettingsPanel .settings-label {font-size:14px;font-weight:600}
      #zedSettingsPanel .settings-help {margin-top:5px;color:var(--text-secondary,#999);font-size:12px;line-height:1.45}
      #zedSettingsPanel select {min-width:150px;padding:10px 12px;border:1px solid rgba(255,255,255,.17);border-radius:10px;background:var(--settings-bg);color:inherit;font:inherit;font-size:13px}
      #zedSettingsPanel input:not([type="checkbox"]) {min-width:0;flex:1;padding:10px 12px;border:1px solid rgba(255,255,255,.17);border-radius:10px;background:var(--settings-bg);color:inherit;font:inherit;font-size:13px}
      #zedSettingsPanel .settings-action {padding:10px 14px;border:1px solid rgba(120,160,255,.35);border-radius:10px;background:rgba(120,160,255,.14);color:inherit;font:inherit;font-size:13px;cursor:pointer}
      #zedSettingsPanel .settings-action:disabled {opacity:.45;cursor:not-allowed}
      #zedSettingsPanel .settings-status {font-size:12px;font-weight:600;white-space:nowrap}
      #zedSettingsPanel .settings-memory-list {display:flex;flex-direction:column;gap:10px;margin-top:12px}
      #zedSettingsPanel .settings-nav-label {padding:12px 10px 4px;color:var(--settings-muted);font-size:10px;font-weight:700;letter-spacing:.08em;text-transform:uppercase}
      #zedSettingsPanel input[type="checkbox"] {width:18px;height:18px;accent-color:var(--settings-accent);flex:0 0 auto}
      #zedSettingsPanel .settings-memory-item {display:flex;align-items:flex-start;justify-content:space-between;gap:12px;padding:12px;border:1px solid rgba(255,255,255,.12);border-radius:10px}
      #zedSettingsPanel .settings-memory-content {min-width:0;flex:1;font-size:13px;line-height:1.5;overflow-wrap:anywhere}
      html[data-theme="light"] #zedSettingsPanel .settings-memory-item {border-color:#e5e5e5}
      @media(max-width:700px) {#zedSettingsPanel .settings-memory-item {gap:8px} #zedSettingsPanel .settings-memory-item .settings-action {padding:8px 10px}}
      #zedSettingsPanel .settings-saved {min-height:18px;margin-top:14px;color:#80c99a;font-size:12px}
      #zedSettingsPanel .settings-account {font-size:13px;color:var(--text-secondary,#999);overflow-wrap:anywhere}
      html[data-theme="light"] #zedSettingsPanel {background:#fff;color:#202123;border-color:#e5e5e5}
      html[data-theme="light"] #zedSettingsPanel .settings-head,
      html[data-theme="light"] #zedSettingsPanel .settings-nav {border-color:#e8e8e8}
      html[data-theme="light"] #zedSettingsPanel .settings-subtitle,
      html[data-theme="light"] #zedSettingsPanel .settings-help,
      html[data-theme="light"] #zedSettingsPanel .settings-account {color:#686868}
      html[data-theme="light"] #zedSettingsPanel .settings-group {background:#fafafa;border-color:#e8e8e8}
      html[data-theme="light"] #zedSettingsPanel .settings-nav button[aria-current="page"] {background:#edf3ff;color:#174ea6}
      html[data-theme="light"] #zedSettingsPanel .settings-nav button:not(:disabled):hover {background:#f0f0f0}
      html[data-theme="light"] #zedSettingsPanel .settings-close {background:#f5f5f5;color:#202123;border-color:#e5e5e5}
      html[data-theme="light"] #zedSettingsPanel select {background:#fff;color:#202123;border-color:#d8d8d8}
      html[data-theme="light"] #zedSettingsPanel input:not([type="checkbox"]) {background:#fff;color:#202123;border-color:#d8d8d8}
\n      html[data-text-size="small"] {font-size:14px}\n      html[data-text-size="medium"] {font-size:16px}\n      html[data-text-size="large"] {font-size:18px}\n      html[data-interface-density="compact"] .message {margin-bottom:18px}\n      html[data-interface-density="compact"] .recent-chat, html[data-interface-density="compact"] .sidebar-item {min-height:36px;padding-top:6px!important;padding-bottom:6px!important}\n      html[data-interface-density="compact"] .composer {min-height:56px;padding:5px}\n      html[data-interface-density="compact"] .messages {padding-top:22px}
      @media(max-width:700px) {
        #zedSettingsPanel {inset:0;max-width:none;max-height:none;border-radius:0;border:0}
        #zedSettingsPanel .settings-head {padding:17px 18px}
        #zedSettingsPanel .settings-layout {grid-template-columns:1fr;grid-template-rows:auto minmax(0,1fr);height:calc(100% - 75px)}
        #zedSettingsPanel .settings-nav {display:flex;gap:6px;padding:9px 12px;border-right:0;border-bottom:1px solid rgba(255,255,255,.09);overflow-x:auto}
        #zedSettingsPanel .settings-nav-label {display:none}
        #zedSettingsPanel .settings-nav button {width:auto;white-space:nowrap;padding:9px 12px}
        #zedSettingsPanel .settings-content {padding:22px 16px}
        #zedSettingsPanel .settings-group {padding:15px}
      }
      @media(prefers-reduced-motion:reduce) {#zedSettingsPanel * {scroll-behavior:auto!important;transition:none!important}}
    </style>
    <header class="settings-head">
      <div><div id="zedSettingsTitle" class="settings-heading">Settings</div><div class="settings-subtitle">Make Zed work the way you prefer</div></div>
      <button id="zedSettingsClose" class="settings-close" type="button" aria-label="Close settings">×</button>
    </header>
    <div class="settings-layout">
      <nav class="settings-nav" aria-label="Settings sections">
        <div class="settings-search-wrap"><input class="settings-search" id="zedSettingsSearch" type="search" placeholder="Search settings…" aria-label="Search settings" autocomplete="off"></div>
        <div class="settings-nav-label">Preferences</div>
        <button type="button" data-settings-page="appearance" aria-current="page" aria-controls="zedSettingsContent">◐ <span>Appearance</span></button>
        <div class="settings-nav-label">Account</div>
        <button type="button" data-settings-page="account" aria-controls="zedSettingsContent">♙ <span>Account</span></button>
        <button type="button" data-settings-page="personalisation" aria-controls="zedSettingsContent">✧ <span>Personalisation</span></button>
        <div class="settings-nav-label">Intelligence</div>
        <button type="button" data-settings-page="intelligence" aria-controls="zedSettingsContent">✦ <span>AI &amp; Intelligence</span></button>
        <div class="settings-nav-label">Your data</div>
        <button type="button" data-settings-page="memory" aria-controls="zedSettingsContent">▤ <span>Chat &amp; Memory</span></button>
        <div class="settings-nav-label">Experience</div>
        <button type="button" data-settings-page="voice" aria-controls="zedSettingsContent">♫ <span>Voice</span></button>
        <button type="button" data-settings-page="files" aria-controls="zedSettingsContent">▧ <span>Files &amp; Storage</span></button>
        <div class="settings-nav-label">Security</div>
        <button type="button" data-settings-page="privacy" aria-controls="zedSettingsContent">♢ <span>Privacy &amp; Security</span></button>
        <button type="button" data-settings-page="about" aria-controls="zedSettingsContent">ⓘ <span>About Zed</span></button>
      </nav>
      <main class="settings-content" id="zedSettingsContent">
        <h2 class="settings-section-title">Appearance</h2>
        <p class="settings-section-copy">Choose how Zed looks and feels on this device. Your choices are saved automatically.</p>
        <div class="settings-group">
          <div class="settings-row">
            <div><div class="settings-label">Theme</div><div class="settings-help">Switch between dark and light appearance.</div></div>
            <select id="zedSettingsTheme" aria-label="Theme"><option value="dark">Dark</option><option value="light">Light</option></select>
          </div>
          <div class="settings-row">
            <div><div class="settings-label">Text size</div><div class="settings-help">Adjust the overall interface text size.</div></div>
            <select id="zedSettingsTextSize" aria-label="Text size"><option value="small">Small</option><option value="medium">Default</option><option value="large">Large</option></select>
          </div>
          <div class="settings-row">
            <div><div class="settings-label">Interface density</div><div class="settings-help">Choose how compact or spacious interface elements feel.</div></div>
            <select id="zedSettingsDensity" aria-label="Interface density"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select>
          </div>
        </div>
        <div class="settings-account">Signed in as <span id="zedSettingsAccount"></span></div>
        <div id="zedSettingsSaved" class="settings-saved" role="status" aria-live="polite"></div>
      </main>
    </div>
  `;
  document.body.appendChild(settingsPanel);
  document.getElementById("zedSettingsClose")?.addEventListener("click", closeSettings);
  settingsPanel.querySelectorAll("[data-settings-page]").forEach(button => {
    button.addEventListener("click", () => {
      const page = button.dataset.settingsPage;
      settingsPanel.querySelectorAll(".settings-nav button").forEach(item => {
        if (item.dataset.settingsPage === page) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
      });
      renderSettingsPage(page);
    });
  });

  const settingsSearch = settingsPanel.querySelector("#zedSettingsSearch");
  settingsSearch?.addEventListener("input", () => {
    const query = settingsSearch.value.trim().toLocaleLowerCase();
    const buttons = [...settingsPanel.querySelectorAll("[data-settings-page]")];
    let visibleCount = 0;
    buttons.forEach(button => {
      const label = button.textContent.trim().toLocaleLowerCase();
      const page = button.dataset.settingsPage;
      const keywords = ({
        appearance: "theme colour color display layout text size density",
        account: "profile email password sign in login google",
        personalisation: "personalization preferences response tone memory",
        intelligence: "ai brain assistant status search live information",
        memory: "chat history conversations saved memories delete",
        voice: "speech spoken replies microphone language speed",
        files: "storage library uploads documents delete",
        privacy: "security privacy sign out reset account",
        about: "version information help zed"
      })[page] || "";
      const match = !query || label.includes(query) || keywords.includes(query);
      button.hidden = !match;
      if (match) visibleCount += 1;
    });
    let empty = settingsPanel.querySelector(".settings-search-empty");
    if (!visibleCount && query) {
      if (!empty) {
        empty = document.createElement("div");
        empty.className = "settings-search-empty";
        empty.textContent = "No matching settings. Try another search.";
        settingsSearch.parentElement.insertAdjacentElement("afterend", empty);
      }
    } else empty?.remove();
  });
  settingsSearch?.addEventListener("keydown", event => {
    if (event.key === "Escape") {
      settingsSearch.value = "";
      settingsSearch.dispatchEvent(new Event("input", { bubbles: true }));
      settingsSearch.blur();
    }
    if (event.key === "Enter") {
      const firstVisible = [...settingsPanel.querySelectorAll("[data-settings-page]")].find(button => !button.hidden);
      firstVisible?.click();
    }
  });

  const saved = readAppearancePreferences();
  const theme = document.getElementById("zedSettingsTheme");
  const textSize = document.getElementById("zedSettingsTextSize");
  const density = document.getElementById("zedSettingsDensity");
  if (theme) theme.value = document.documentElement.dataset.theme === "light" ? "light" : saved.theme;
  if (textSize) textSize.value = saved.textSize;
  if (density) density.value = saved.density;
  theme?.addEventListener("change", () => {
    window.zedApplyTheme?.(theme.value);
    saveAppearancePreferences({ theme: theme.value });
  });
  textSize?.addEventListener("change", () => saveAppearancePreferences({ textSize: textSize.value }));
  density?.addEventListener("change", () => saveAppearancePreferences({ density: density.value }));
}

let settingsPreferences = { responseLength: "concise", tone: "natural", useMemory: true };
let settingsPreferencesLoaded = false;

function renderSettingsPage(page) {
  const content = document.getElementById("zedSettingsContent");
  if (!content) return;

  if (page === "appearance") {
    content.innerHTML = `
      <h2 class="settings-section-title">Appearance</h2>
      <p class="settings-section-copy">Choose how Zed looks and feels on this device. Your choices are saved automatically.</p>
      <div class="settings-group">
        <div class="settings-row">
          <div><div class="settings-label">Theme</div><div class="settings-help">Switch between dark and light appearance.</div></div>
          <select id="zedSettingsTheme" aria-label="Theme"><option value="dark">Dark</option><option value="light">Light</option></select>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Text size</div><div class="settings-help">Adjust the overall interface text size.</div></div>
          <select id="zedSettingsTextSize" aria-label="Text size"><option value="small">Small</option><option value="medium">Default</option><option value="large">Large</option></select>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Interface density</div><div class="settings-help">Choose how compact or spacious interface elements feel.</div></div>
          <select id="zedSettingsDensity" aria-label="Interface density"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select>
        </div>
      </div>
      <div class="settings-account">Signed in as <span id="zedSettingsAccount">${escapeSettingsText(state.firebaseUser?.email || "Signed in user")}</span></div>
      <div id="zedSettingsSaved" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const saved = readAppearancePreferences();
    const theme = content.querySelector("#zedSettingsTheme");
    const textSize = content.querySelector("#zedSettingsTextSize");
    const density = content.querySelector("#zedSettingsDensity");
    if (theme) theme.value = document.documentElement.dataset.theme === "light" ? "light" : saved.theme;
    if (textSize) textSize.value = saved.textSize;
    if (density) density.value = saved.density;
    theme?.addEventListener("change", () => {
      window.zedApplyTheme?.(theme.value);
      saveAppearancePreferences({ theme: theme.value });
    });
    textSize?.addEventListener("change", () => saveAppearancePreferences({ textSize: textSize.value }));
    density?.addEventListener("change", () => saveAppearancePreferences({ density: density.value }));
    return;
  }

  if (page === "voice") {
    content.innerHTML = `
      <h2 class="settings-section-title">Voice</h2>
      <p class="settings-section-copy">Control spoken replies. Voice dictation and live voice availability also depend on your browser and device permissions.</p>
      <div class="settings-group">
        <div class="settings-row">
          <div><div class="settings-label">Spoken replies</div><div class="settings-help">Let Zed read normal chat replies aloud.</div></div>
          <input type="checkbox" id="zedVoiceSpoken" aria-label="Enable spoken replies">
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Speech speed</div><div class="settings-help">Adjust how quickly replies are spoken.</div></div>
          <select id="zedVoiceRate" aria-label="Speech speed"><option value="0.8">Slower</option><option value="1">Normal</option><option value="1.2">Faster</option></select>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Speech language</div><div class="settings-help">Choose the language setting for browser speech synthesis.</div></div>
          <select id="zedVoiceLanguage" aria-label="Speech language"><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option></select>
        </div>
      </div>
      <div class="settings-help">Live voice conversations have their own voice configuration and are not changed by these spoken-reply settings.</div>
      <div id="zedVoiceSettingsStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const prefs = readVoicePreferences();
    const spoken = content.querySelector("#zedVoiceSpoken");
    const rate = content.querySelector("#zedVoiceRate");
    const language = content.querySelector("#zedVoiceLanguage");
    if (spoken) spoken.checked = prefs.enabled;
    if (rate) rate.value = String(prefs.rate);
    if (language) language.value = prefs.language;
    const save = changes => {
      const next = { ...readVoicePreferences(), ...changes };
      try {
        localStorage.setItem("zed-voice-preferences", JSON.stringify(next));
        window.zedVoiceSetEnabled?.(next.enabled);
        const status = content.querySelector("#zedVoiceSettingsStatus");
        if (status) status.textContent = "Voice preferences saved on this device.";
      } catch {
        const status = content.querySelector("#zedVoiceSettingsStatus");
        if (status) status.textContent = "Voice preferences could not be saved in this browser.";
      }
    };
    spoken?.addEventListener("change", () => save({ enabled: spoken.checked }));
    rate?.addEventListener("change", () => save({ rate: Number(rate.value) }));
    language?.addEventListener("change", () => save({ language: language.value }));
    return;
  }

  if (page === "files") {
    content.innerHTML = `
      <h2 class="settings-section-title">Files &amp; Storage</h2>
      <p class="settings-section-copy">Review files saved in your private Zed Library. Deleting a library file does not remove copies already downloaded to your device.</p>
      <div class="settings-group">
        <div class="settings-row"><div><div class="settings-label">Library usage</div><div class="settings-help" id="zedLibraryUsage">Loading your files…</div></div><button type="button" class="settings-action" id="zedLibraryRefresh">Refresh</button></div>
        <div id="zedLibraryList" class="settings-memory-list" aria-live="polite"></div>
      </div>
      <div id="zedLibraryStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const list = content.querySelector("#zedLibraryList");
    const usage = content.querySelector("#zedLibraryUsage");
    const status = content.querySelector("#zedLibraryStatus");
    const formatBytes = bytes => {
      const size = Number(bytes) || 0;
      if (size < 1024) return size + " B";
      if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
      return (size / (1024 * 1024)).toFixed(1) + " MB";
    };
    const load = async () => {
      list?.replaceChildren();
      if (usage) usage.textContent = "Loading your files…";
      if (status) status.textContent = "";
      try {
        const response = await apiFetch("/api/library");
        const data = await response.json();
        if (!response.ok || !data.ok || !Array.isArray(data.files)) throw new Error(data.error || "Your Library could not be loaded.");
        const total = data.files.reduce((sum, file) => sum + (Number(file.size) || 0), 0);
        if (usage) usage.textContent = data.files.length + " files · " + formatBytes(total) + " total";
        if (!data.files.length) {
          const empty = document.createElement("p");
          empty.className = "settings-help";
          empty.textContent = "Your Library is empty.";
          list?.appendChild(empty);
          return;
        }
        for (const file of data.files) {
          const row = document.createElement("div");
          row.className = "settings-memory-item";
          const details = document.createElement("div");
          details.className = "settings-memory-content";
          const name = document.createElement("div");
          name.textContent = String(file.name || "File");
          const meta = document.createElement("div");
          meta.className = "settings-help";
          meta.textContent = formatBytes(file.size) + (file.contentType ? " · " + file.contentType : "");
          details.append(name, meta);
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "settings-action";
          remove.textContent = "Delete";
          remove.setAttribute("aria-label", "Delete " + String(file.name || "file"));
          remove.addEventListener("click", async () => {
            if (!window.confirm("Delete this file from your Zed Library?")) return;
            remove.disabled = true;
            try {
              const result = await apiFetch("/api/library/" + encodeURIComponent(file.id), { method: "DELETE" });
              const body = await result.json();
              if (!result.ok || !body.ok || !body.deleted) throw new Error(body.error || "File could not be deleted.");
              if (status) status.textContent = "File deleted from your Library.";
              await load();
            } catch (error) {
              remove.disabled = false;
              if (status) status.textContent = error.message || "File could not be deleted.";
            }
          });
          row.append(details, remove);
          list?.appendChild(row);
        }
      } catch (error) {
        if (usage) usage.textContent = "Library status unavailable.";
        if (status) status.textContent = error.message || "Please try again.";
      }
    };
    content.querySelector("#zedLibraryRefresh")?.addEventListener("click", () => void load());
    void load();
    return;
  }

  if (page === "privacy") {
    const user = state.firebaseUser;
    const providers = Array.isArray(user?.providerData)
      ? user.providerData.map(provider => provider.providerId === "google.com" ? "Google" : provider.providerId === "facebook.com" ? "Facebook" : provider.providerId === "password" ? "Email and password" : provider.providerId).join(", ")
      : "Unknown";
    content.innerHTML = `
      <h2 class="settings-section-title">Privacy &amp; Security</h2>
      <p class="settings-section-copy">Review your sign-in details and manage this device's local Zed preferences.</p>
      <div class="settings-group">
        <div class="settings-label">Signed-in account</div>
        <div class="settings-help">${escapeSettingsText(user?.email || "No email address available")}</div>
        <div class="settings-help" style="margin-top:6px">Sign-in method: ${escapeSettingsText(providers || "Unknown")} · Email ${user?.emailVerified ? "verified" : "not verified"}</div>
      </div>
      <div class="settings-group">
        <div class="settings-label">Local preferences</div>
        <div class="settings-help">Reset appearance and spoken-reply preferences saved in this browser. This does not delete account data, chats, or Library files.</div>
        <button type="button" class="settings-action" id="zedResetLocalSettings" style="margin-top:12px">Reset local preferences</button>
      </div>
      <div class="settings-group">
        <div class="settings-label">Sign out</div>
        <div class="settings-help">Sign out of Zed on this device. This does not delete your account or saved information.</div>
        <button type="button" class="settings-action" id="zedSettingsSignOut" style="margin-top:12px">Sign out</button>
      </div>
      <div id="zedPrivacyStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    content.querySelector("#zedResetLocalSettings")?.addEventListener("click", () => {
      if (!window.confirm("Reset appearance and spoken-reply preferences on this device?")) return;
      try {
        localStorage.removeItem("zed-appearance");
        localStorage.removeItem("zed-theme");
        localStorage.removeItem("zed-voice-preferences");
        document.documentElement.dataset.theme = "dark";
        document.documentElement.dataset.textSize = "medium";
        document.documentElement.dataset.interfaceDensity = "comfortable";
        window.zedApplyTheme?.("dark");
        window.zedVoiceSetEnabled?.(false);
        const status = content.querySelector("#zedPrivacyStatus");
        if (status) status.textContent = "Local preferences reset.";
      } catch (error) {
        const status = content.querySelector("#zedPrivacyStatus");
        if (status) status.textContent = "Local preferences could not be reset.";
      }
    });
    content.querySelector("#zedSettingsSignOut")?.addEventListener("click", async () => {
      if (!window.confirm("Sign out of Zed on this device?")) return;
      const button = content.querySelector("#zedSettingsSignOut");
      const status = content.querySelector("#zedPrivacyStatus");
      if (button) button.disabled = true;
      try {
        if (!firebaseAuth || !signOut) throw new Error("Sign out is currently unavailable.");
        await signOut(firebaseAuth);
        closeSettings();
      } catch (error) {
        if (button) button.disabled = false;
        if (status) status.textContent = error.message || "Could not sign out. Please try again.";
      }
    });
    return;
  }

  if (page === "about") {
    content.innerHTML = `
      <h2 class="settings-section-title">About Zed</h2>
      <p class="settings-section-copy">Your AI assistant, with connected tools for research, files, memory and more.</p>
      <div class="settings-group">
        <div class="settings-row"><div><div class="settings-label">Application</div><div class="settings-help">Zed</div></div></div>
        <div class="settings-row"><div><div class="settings-label">Version</div><div class="settings-help">2.0.0</div></div></div>
        <div class="settings-row"><div><div class="settings-label">Account</div><div class="settings-help">${escapeSettingsText(state.firebaseUser?.email || "Signed in user")}</div></div></div>
      </div>
      <div class="settings-help">Zed's available features depend on your account, connected services and current service status.</div>
    `;
    return;
  }

  if (page === "intelligence") {
    content.innerHTML = `
      <h2 class="settings-section-title">AI &amp; Intelligence</h2>
      <p class="settings-section-copy">Check whether Zed's main assistant and live information services are currently available.</p>
      <div class="settings-group">
        <div class="settings-row">
          <div><div class="settings-label">Zed assistant</div><div class="settings-help">Availability of the main response and verification service.</div></div>
          <span id="zedIntelligenceAssistant" class="settings-status" role="status">Checking…</span>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Live information</div><div class="settings-help">Availability of connected web information sources.</div></div>
          <span id="zedIntelligenceSearch" class="settings-status" role="status">Checking…</span>
        </div>
      </div>
      <div class="settings-help" id="zedIntelligenceCheckedAt" aria-live="polite"></div>
      <button id="zedIntelligenceRefresh" type="button" class="settings-action" style="margin-top:16px">Refresh status</button>
      <div id="zedIntelligenceError" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const refresh = async () => {
      const assistant = content.querySelector("#zedIntelligenceAssistant");
      const search = content.querySelector("#zedIntelligenceSearch");
      const checked = content.querySelector("#zedIntelligenceCheckedAt");
      const errorBox = content.querySelector("#zedIntelligenceError");
      if (assistant) assistant.textContent = "Checking…";
      if (search) search.textContent = "Checking…";
      if (errorBox) errorBox.textContent = "";
      try {
        const response = await apiFetch("/api/settings/intelligence");
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Status could not be loaded.");
        if (assistant) assistant.textContent = data.assistant?.ready ? "Available" : "Not ready";
        if (search) search.textContent = data.liveInformation?.available
          ? "Available · " + Number(data.liveInformation.enabledSources || 0) + " sources"
          : "Unavailable";
        if (checked) checked.textContent = data.assistant?.checkedAt
          ? "Last readiness check: " + new Date(data.assistant.checkedAt).toLocaleString()
          : "No readiness check time is available.";
      } catch (error) {
        if (assistant) assistant.textContent = "Status unavailable";
        if (search) search.textContent = "Status unavailable";
        if (errorBox) errorBox.textContent = error.message || "Could not check Zed's status.";
      }
    };
    content.querySelector("#zedIntelligenceRefresh")?.addEventListener("click", () => void refresh());
    void refresh();
    return;
  }

  if (page === "memory") {
    content.innerHTML = `
      <h2 class="settings-section-title">Chat &amp; Memory</h2>
      <p class="settings-section-copy">Review saved memories associated with your account. Removing a memory does not delete chat conversations.</p>
      <div class="settings-group">
        <div class="settings-row">
          <div><div class="settings-label">Chat history</div><div class="settings-help" id="zedChatHistorySummary">Checking saved conversations…</div></div>
          <span class="settings-status" id="zedChatHistoryStatus">Checking…</span>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Saved memories</div><div class="settings-help" id="zedMemorySummary">Loading your saved memories…</div></div>
          <button id="zedMemoryRefresh" type="button" class="settings-action">Refresh</button>
        </div>
      </div>
      <div class="settings-group">
        <div class="settings-label">Your saved memories</div>
        <div id="zedMemoryList" class="settings-memory-list" aria-live="polite"></div>
        <button id="zedMemoryClearAll" type="button" class="settings-action" style="margin-top:14px" disabled>Delete all saved memories</button>
      </div>
      <div id="zedMemoryStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const list = content.querySelector("#zedMemoryList");
    const summary = content.querySelector("#zedMemorySummary");
    const status = content.querySelector("#zedMemoryStatus");
    const clearAll = content.querySelector("#zedMemoryClearAll");
    const load = async () => {
      if (list) list.replaceChildren();
      if (summary) summary.textContent = "Loading your saved memories…";
      if (status) status.textContent = "";
      try {
        const [memoryResponse, chatsResponse] = await Promise.all([
          apiFetch("/api/memory"),
          apiFetch("/api/chats")
        ]);
        const [memoryData, chatsData] = await Promise.all([memoryResponse.json(), chatsResponse.json()]);
        if (!memoryResponse.ok || !memoryData.ok) throw new Error(memoryData.error || "Saved memories could not be loaded.");
        if (summary) summary.textContent = (memoryData.memories?.length || 0) + " saved memories";
        if (clearAll) clearAll.disabled = !Array.isArray(memoryData.memories) || memoryData.memories.length === 0;
        const chatSummary = content.querySelector("#zedChatHistorySummary");
        const chatStatus = content.querySelector("#zedChatHistoryStatus");
        if (chatSummary) chatSummary.textContent = chatsData?.persistent
          ? (chatsData.chats?.length || 0) + " conversations saved to your account."
          : "Chat history is not currently confirmed as persistent.";
        if (chatStatus) chatStatus.textContent = chatsData?.persistent ? "Available" : "Unavailable";
        if (!Array.isArray(memoryData.memories) || memoryData.memories.length === 0) {
          if (list) {
            const empty = document.createElement("p");
            empty.className = "settings-help";
            empty.textContent = "You have no saved memories.";
            list.appendChild(empty);
          }
          return;
        }
        for (const memoryItem of memoryData.memories) {
          const row = document.createElement("div");
          row.className = "settings-memory-item";
          const details = document.createElement("div");
          details.className = "settings-memory-content";
          details.textContent = String(memoryItem.content || "Saved memory");
          const remove = document.createElement("button");
          remove.type = "button";
          remove.className = "settings-action";
          remove.textContent = "Delete";
          remove.setAttribute("aria-label", "Delete saved memory");
          remove.addEventListener("click", async () => {
            remove.disabled = true;
            try {
              const response = await apiFetch("/api/memory/" + encodeURIComponent(memoryItem.id), { method: "DELETE" });
              const data = await response.json();
              if (!response.ok || !data.ok || !data.deleted) throw new Error(data.error || "Memory could not be deleted.");
              if (status) status.textContent = "Saved memory deleted.";
              await load();
            } catch (error) {
              remove.disabled = false;
              if (status) status.textContent = error.message || "Memory could not be deleted.";
            }
          });
          row.append(details, remove);
          list?.appendChild(row);
        }
      } catch (error) {
        if (summary) summary.textContent = "Could not load saved memories.";
        if (status) status.textContent = error.message || "Please try again.";
        if (clearAll) clearAll.disabled = true;
      }
    };
    content.querySelector("#zedMemoryRefresh")?.addEventListener("click", () => void load());
    clearAll?.addEventListener("click", async () => {
      if (!state.userId || !window.confirm("Delete all saved memories for this account? This cannot be undone.")) return;
      clearAll.disabled = true;
      try {
        const response = await apiFetch("/api/memory/user/" + encodeURIComponent(state.userId), { method: "DELETE" });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Saved memories could not be deleted.");
        if (status) status.textContent = "All saved memories were deleted.";
        await load();
      } catch (error) {
        if (status) status.textContent = error.message || "Saved memories could not be deleted.";
        clearAll.disabled = false;
      }
    });
    void load();
    return;
  }

  if (page === "account") {
    const user = state.firebaseUser;
    const providers = Array.isArray(user?.providerData)
      ? user.providerData.map(provider => provider.providerId === "google.com" ? "Google" : provider.providerId === "facebook.com" ? "Facebook" : provider.providerId === "password" ? "Email and password" : provider.providerId).join(", ")
      : "Firebase";
    content.innerHTML = `
      <h2 class="settings-section-title">Account</h2>
      <p class="settings-section-copy">Manage your Zed profile and sign-in security.</p>
      <div class="settings-group">
        <div class="settings-label">Profile name</div>
        <div class="settings-help">This name is shown on your Zed account.</div>
        <div class="settings-row" style="margin-top:12px">
          <input id="zedAccountDisplayName" type="text" maxlength="80" value="${escapeSettingsText(user?.displayName || "")}" aria-label="Profile name" placeholder="Your name">
          <button id="zedAccountSaveName" type="button" class="settings-action">Save name</button>
        </div>
      </div>
      <div class="settings-group">
        <div class="settings-label">Email address</div>
        <div class="settings-help">${escapeSettingsText(user?.email || "No email address available")}</div>
        <div class="settings-help" style="margin-top:8px">${user?.emailVerified ? "Email verified" : "Email not verified"} · Sign-in method: ${escapeSettingsText(providers || "Unknown")}</div>
        ${user?.email && !user.emailVerified ? '<button id="zedAccountVerifyEmail" type="button" class="settings-action" style="margin-top:12px">Send verification email</button>' : ""}
      </div>
      <div class="settings-group">
        <div class="settings-label">Connected sign-in methods</div>
        <div class="settings-help">Connect Facebook to this existing Zed account. Your account ID, chats and projects stay with this account.</div>
        ${user?.providerData?.some(provider => provider.providerId === "facebook.com")
          ? '<div class="settings-help" style="margin-top:10px;color:#269b69">Facebook is connected to this account.</div>'
          : '<button id="zedAccountLinkFacebook" type="button" class="settings-action" style="margin-top:12px">Connect Facebook</button>'}
      </div>
      <div class="settings-group">
        <div class="settings-label">Password</div>
        <div class="settings-help">Send a secure password-reset link to your account email.</div>
        <button id="zedAccountResetPassword" type="button" class="settings-action" style="margin-top:12px" ${user?.email ? "" : "disabled"}>Send password reset</button>
      </div>
      <div id="zedAccountStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    content.querySelector("#zedAccountSaveName")?.addEventListener("click", async () => {
      const name = content.querySelector("#zedAccountDisplayName")?.value.trim();
      const status = content.querySelector("#zedAccountStatus");
      if (!name || name.length > 80) { if (status) status.textContent = "Enter a name up to 80 characters."; return; }
      try {
        if (!state.firebaseUser || !updateProfile) throw new Error("Please sign in again.");
        await updateProfile(state.firebaseUser, { displayName: name });
        updateAccountPanel();
        if (status) status.textContent = "Profile name updated.";
      } catch (error) { if (status) status.textContent = error.message || "Profile name could not be updated."; }
    });
    content.querySelector("#zedAccountVerifyEmail")?.addEventListener("click", async () => {
      const status = content.querySelector("#zedAccountStatus");
      try {
        if (!state.firebaseUser || !sendEmailVerification) throw new Error("Please sign in again.");
        await sendEmailVerification(state.firebaseUser);
        if (status) status.textContent = "Verification email sent. Check your inbox.";
      } catch (error) { if (status) status.textContent = error.message || "Verification email could not be sent."; }
    });
    content.querySelector("#zedAccountResetPassword")?.addEventListener("click", async () => {
      const status = content.querySelector("#zedAccountStatus");
      try {
        if (!firebaseAuth || !state.firebaseUser?.email || !sendPasswordResetEmail) throw new Error("Password reset is unavailable for this account.");
        await sendPasswordResetEmail(firebaseAuth, state.firebaseUser.email);
        if (status) status.textContent = "Password-reset email sent. Check your inbox.";
      } catch (error) { if (status) status.textContent = error.message || "Password-reset email could not be sent."; }
    });
    content.querySelector("#zedAccountLinkFacebook")?.addEventListener("click", async event => {
      const button = event.currentTarget;
      const status = content.querySelector("#zedAccountStatus");
      try {
        if (!state.firebaseUser || !linkWithPopup || !FacebookAuthProvider) {
          throw new Error("Please sign in with Google again before connecting Facebook.");
        }
        button.disabled = true;
        button.textContent = "Connecting Facebook…";
        if (status) status.textContent = "Complete the Facebook authorization window to connect your accounts.";
        const provider = new FacebookAuthProvider();
        const result = await linkWithPopup(state.firebaseUser, provider);
        state.firebaseUser = result.user;
        renderSettingsPage("account");
        const refreshedStatus = content.querySelector("#zedAccountStatus");
        if (refreshedStatus) refreshedStatus.textContent = "Facebook successfully connected to your existing Zed account.";
      } catch (error) {
        console.error("Facebook account linking error:", error);
        const messages = {
          "auth/provider-already-linked": "A Facebook account is already connected to this Zed account.",
          "auth/credential-already-in-use": "That Facebook account is already connected to another Zed account. No accounts were merged.",
          "auth/popup-blocked": "Your browser blocked the Facebook window. Allow pop-ups for Zed and try again.",
          "auth/popup-closed-by-user": "Facebook authorization was closed before linking finished.",
          "auth/account-exists-with-different-credential": "This Facebook login is already registered separately. Sign out of Zed, sign in using Facebook once, then sign out and sign in with Google. Contact support before merging accounts; Zed will not overwrite your existing chats."
        };
        if (status) status.textContent = messages[error?.code] || error?.message || "Facebook could not be connected. Your existing account has not been changed.";
      } finally {
        if (button?.isConnected) {
          button.disabled = false;
          button.textContent = "Connect Facebook";
        }
      }
    });
    return;
  }

  if (page === "personalisation") {
    content.innerHTML = `
      <h2 class="settings-section-title">Personalisation</h2>
      <p class="settings-section-copy">Choose how Zed communicates and whether it can use your saved memories to add relevant context.</p>
      <div class="settings-group">
        <div class="settings-row">
          <div><div class="settings-label">Response length</div><div class="settings-help">Set the usual level of detail in answers.</div></div>
          <select id="zedPreferenceLength" aria-label="Response length">
            <option value="concise">Concise</option><option value="standard">Balanced</option><option value="detailed">Detailed</option>
          </select>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Communication style</div><div class="settings-help">Choose the default tone Zed should use.</div></div>
          <select id="zedPreferenceTone" aria-label="Communication style">
            <option value="natural">Natural</option><option value="professional">Professional</option><option value="friendly">Friendly</option>
          </select>
        </div>
        <div class="settings-row">
          <div><div class="settings-label">Use saved memories</div><div class="settings-help">Allow Zed to use your saved memories when they are relevant. This does not delete existing memories.</div></div>
          <input id="zedPreferenceMemory" type="checkbox" aria-label="Use saved memories">
        </div>
      </div>
      <div id="zedPreferencesStatus" class="settings-saved" role="status" aria-live="polite"></div>
    `;
    const length = content.querySelector("#zedPreferenceLength");
    const tone = content.querySelector("#zedPreferenceTone");
    const memory = content.querySelector("#zedPreferenceMemory");
    if (length) length.value = settingsPreferences.responseLength;
    if (tone) tone.value = settingsPreferences.tone;
    if (memory) memory.checked = settingsPreferences.useMemory;
    const save = async changes => {
      const status = content.querySelector("#zedPreferencesStatus");
      try {
        const response = await apiFetch("/api/settings/preferences", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(changes)
        });
        const data = await response.json();
        if (!response.ok || !data.ok) throw new Error(data.error || "Preferences could not be saved.");
        settingsPreferences = data.preferences;
        if (status) status.textContent = "Personalisation saved to your account.";
      } catch (error) {
        if (status) status.textContent = error.message || "Could not save personalisation.";
      }
    };
    length?.addEventListener("change", () => void save({ responseLength: length.value }));
    tone?.addEventListener("change", () => void save({ tone: tone.value }));
    memory?.addEventListener("change", () => void save({ useMemory: memory.checked }));
  }
}

function escapeSettingsText(value) {
  return String(value || "").replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

async function loadSettingsPreferences() {
  try {
    const response = await apiFetch("/api/settings/preferences");
    const data = await response.json();
    if (!response.ok || !data.ok) throw new Error(data.error || "Preferences unavailable.");
    settingsPreferences = data.preferences;
    settingsPreferencesLoaded = true;
    const currentPage = settingsPanel?.querySelector('[data-settings-page][aria-current="page"]')?.dataset.settingsPage;
    if (currentPage === "personalisation") renderSettingsPage("personalisation");
  } catch (error) {
    settingsPreferencesLoaded = false;
    const status = document.getElementById("zedPreferencesStatus");
    if (status) status.textContent = error.message || "Personalisation could not be loaded.";
  }
}

function readAppearancePreferences() {
  const defaults = { theme: "dark", textSize: "medium", density: "comfortable" };
  try {
    const stored = JSON.parse(localStorage.getItem("zed-appearance") || "{}");
    return {
      theme: stored.theme === "light" ? "light" : "dark",
      textSize: ["small", "medium", "large"].includes(stored.textSize) ? stored.textSize : defaults.textSize,
      density: stored.density === "compact" ? "compact" : "comfortable"
    };
  } catch { return defaults; }
}
function saveAppearancePreferences(changes) {
  const current = readAppearancePreferences();
  const next = { ...current, ...changes };
  try {
    localStorage.setItem("zed-appearance", JSON.stringify(next));
    const root = document.documentElement;
    root.dataset.textSize = next.textSize;
    root.dataset.interfaceDensity = next.density;
    const saved = document.getElementById("zedSettingsSaved");
    if (saved) saved.textContent = "Changes saved on this device";
  } catch {
    const saved = document.getElementById("zedSettingsSaved");
    if (saved) saved.textContent = "Could not save these settings in this browser";
  }
}
function openSettings() {
  if (!settingsPanel) createSettingsPanel();
  if (accountPanel) accountPanel.style.display = "none";
  const accountText = document.getElementById("zedSettingsAccount");
  if (accountText) accountText.textContent = state.firebaseUser?.email || "Signed in user";
  const saved = readAppearancePreferences();
  document.documentElement.dataset.textSize = saved.textSize;
  document.documentElement.dataset.interfaceDensity = saved.density;
  const themeSelect = document.getElementById("zedSettingsTheme");
  if (themeSelect) themeSelect.value = document.documentElement.dataset.theme === "light" ? "light" : saved.theme;
  settingsPanel.style.display = "block";
  state.settingsOpen = true;
  void loadSettingsPreferences();
  document.getElementById("zedSettingsClose")?.focus();
}
function closeSettings() {
  if (!settingsPanel) return;
  settingsPanel.style.display = "none";
  state.settingsOpen = false;
  settingsBtn?.focus();
}
// ============================================================
// MENU BACKDROP
// ============================================================
function createMenuBackdrop() {
  if (menuBackdrop) {
    return;
  }
  menuBackdrop =
    document.createElement("div");
  menuBackdrop.id =
    "zedMenuBackdrop";
  menuBackdrop.style.cssText = `
    position:fixed;
    inset:0;
    z-index:90;
    background:rgba(0,0,0,.28);
    backdrop-filter:blur(3px);
    -webkit-backdrop-filter:blur(3px);
    display:none;
  `;
  document.body.appendChild(menuBackdrop);
  menuBackdrop.addEventListener(
    "click",
    closeSidebar
  );
}
// ============================================================
// SIDEBAR
// ============================================================
function syncSidebarAccessibility() {
  const expanded = Boolean(sidebar?.classList.contains("open"));
  menuBtn?.setAttribute("aria-expanded", String(expanded));
  menuBtn?.setAttribute("aria-label", expanded ? "Close menu" : "Open menu");
}
function openSidebar() {
  if (!sidebar) return;
  sidebar.classList.add("open");
  if (menuBackdrop && window.innerWidth <= 700) menuBackdrop.style.display = "block";
  syncSidebarAccessibility();
}
function closeSidebar() {
  if (!sidebar) return;
  sidebar.classList.remove("open");
  if (menuBackdrop) menuBackdrop.style.display = "none";
  syncSidebarAccessibility();
}
function toggleSidebar() {
  if (!sidebar) return;
  if (sidebar.classList.contains("open")) closeSidebar();
  else openSidebar();
}
menuBtn?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    if (window.innerWidth <= 700) {
      toggleSidebar();
    }
  }
);
// Close sidebar when switching to desktop
window.addEventListener(
  "resize",
  () => {
    if (window.innerWidth > 700) {
      closeSidebar();
    }
  }
);
// ============================================================
// ACCOUNT
// ============================================================
function toggleAccountPanel() {
  if (!accountPanel) {
    return;
  }
  if (
    accountPanel.style.display ===
    "none" ||
    !accountPanel.style.display
  ) {
    updateAccountPanel();
    accountPanel.style.display =
      "block";
  } else {
    accountPanel.style.display =
      "none";
  }
}
profileBtn?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    closeSettings();
    toggleAccountPanel();
  }
);
accountBtn?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    closeSidebar();
    closeSettings();
    toggleAccountPanel();
  }
);
// ============================================================
// SETTINGS BUTTON
// ============================================================
document.getElementById("aboutBtn")?.addEventListener("click", event => {
  event.preventDefault();
  closeSidebar();
  const content = document.createElement("div");
  content.append(featureCard(
    "About Zed",
    "Zed is your AI workspace for conversations, research, writing, learning, files and real-time voice. More tools will appear here as they become available.",
    null,
    null
  ));
  openFeaturePanel("About Zed", content);
});
settingsBtn?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    closeSidebar();
    if (accountPanel) {
      accountPanel.style.display =
        "none";
    }
    openSettings();
  }
);
// ============================================================
// CLOSE FLOATING PANELS
// ============================================================
document.addEventListener(
  "click",
  event => {
    if (
      accountPanel &&
      !accountPanel.contains(event.target) &&
      event.target !== profileBtn &&
      event.target !== accountBtn
    ) {
      accountPanel.style.display =
        "none";
    }
  }
);
// ============================================================
// AUTH HELPERS
// ============================================================
function showAuthMessage(
  message = ""
) {
  if (authMessage) {
    authMessage.textContent =
      message;
  }
}
function showAuth() {
  if (authScreen) {
    authScreen.style.display =
      "flex";
  }
  if (app) {
    app.style.display =
      "none";
  }
}
function showApp() {
  if (authScreen) {
    authScreen.style.display =
      "none";
  }
  if (app) {
    app.style.display =
      "flex";
  }
}
// ============================================================
// AUTH BUTTONS
// ============================================================
function setupAuthButtons() {
  googleLogin?.addEventListener(
    "click",
    async () => {
      try {
        showAuthMessage("");
        googleLogin.disabled =
          true;
        const provider =
          new GoogleAuthProvider();
        const result = await signInWithPopup(firebaseAuth, provider);
        if (pendingFacebookCredential) {
          const expectedEmail = String(pendingFacebookEmail || "").trim().toLowerCase();
          const signedInEmail = String(result.user?.email || "").trim().toLowerCase();
          if (!expectedEmail || !signedInEmail || expectedEmail !== signedInEmail) {
            pendingFacebookCredential = null;
            pendingFacebookEmail = null;
            await signOut(firebaseAuth);
            showAuthMessage("That Google account does not match the email on the Facebook account. Please try again with the matching Google account.");
            return;
          }
          try {
            const linked = await linkWithCredential(result.user, pendingFacebookCredential);
            state.firebaseUser = linked.user;
            pendingFacebookCredential = null;
            pendingFacebookEmail = null;
            window.alert("Facebook is now connected to your existing Zed account. Your chats and projects remain in place.");
          } catch (linkError) {
            console.error("Completing Facebook account link failed:", linkError);
            if (linkError?.code === "auth/credential-already-in-use") {
              pendingFacebookCredential = null;
              pendingFacebookEmail = null;
              window.alert("This Facebook account is already attached to a different Zed account. No accounts or chats were merged or deleted. Contact support before proceeding.");
            } else {
              window.alert("You are signed in with Google, but Facebook could not be linked yet: " + (linkError?.message || "Please try again from Settings → Account."));
            }
          }
        }
      } catch (error) {
        console.error(
          "Google login error:",
          error
        );
        showAuthMessage(
          error.message
        );
      } finally {
        googleLogin.disabled =
          false;
      }
    }
  );
  facebookLogin?.addEventListener("click", async () => {
    try {
      showAuthMessage("");
      facebookLogin.disabled = true;
      const provider = new FacebookAuthProvider();
      await signInWithPopup(firebaseAuth, provider);
    } catch (error) {
      console.error("Facebook login error:", error);
      if (error?.code === "auth/account-exists-with-different-credential") {
        const credential = FacebookAuthProvider?.credentialFromError?.(error);
        const email = error?.customData?.email || error?.email || "";
        if (credential && email) {
          pendingFacebookCredential = credential;
          pendingFacebookEmail = email;
          showAuthMessage("This email already has a Zed account. Choose Continue with Google using the same email; Zed will then connect Facebook to that account.");
        } else {
          showAuthMessage("This email already has a Zed account. Sign in with the existing Google account, then try connecting Facebook again in Settings → Account.");
        }
      } else {
        showAuthMessage(getSocialAuthErrorMessage(error, "Facebook"));
      }
    } finally {
      facebookLogin.disabled = false;
    }
  });
  emailLogin?.addEventListener(
    "click",
    async () => {
      try {
        showAuthMessage("");
        const email =
          emailInput.value.trim();
        const password =
          passwordInput.value;
        if (!email || !password) {
          throw new Error(
            "Enter your email and password."
          );
        }
        emailLogin.disabled =
          true;
        await signInWithEmailAndPassword(
          firebaseAuth,
          email,
          password
        );
      } catch (error) {
        console.error(
          "Email login error:",
          error
        );
        showAuthMessage(
          error.message
        );
      } finally {
        emailLogin.disabled =
          false;
      }
    }
  );
  emailSignup?.addEventListener(
    "click",
    async () => {
      try {
        showAuthMessage("");
        const email =
          emailInput.value.trim();
        const password =
          passwordInput.value;
        if (!email || !password) {
          throw new Error(
            "Enter an email and password."
          );
        }
        if (password.length < 6) {
          throw new Error(
            "Password must contain at least 6 characters."
          );
        }
        emailSignup.disabled =
          true;
        await createUserWithEmailAndPassword(
          firebaseAuth,
          email,
          password
        );
      } catch (error) {
        console.error(
          "Signup error:",
          error
        );
        showAuthMessage(
          error.message
        );
      } finally {
        emailSignup.disabled =
          false;
      }
    }
  );

  phoneLogin?.addEventListener("click", async () => {
    try {
      showAuthMessage("");
      const phoneNumber = normalizePhoneNumber(phoneInput?.value || "");
      if (!phoneNumber) {
        throw new Error("Enter a valid Zambian number (for example 097 123 4567) or an international number with its country code.");
      }
      phoneLogin.disabled = true;
      resetPhoneRecaptcha();
      phoneRecaptchaVerifier = new RecaptchaVerifier(firebaseAuth, phoneRecaptchaContainer, {
        size: "invisible",
        callback: () => {}
      });
      phoneConfirmation = await signInWithPhoneNumber(
        firebaseAuth,
        phoneNumber,
        phoneRecaptchaVerifier
      );
      phoneInput.disabled = true;
      phoneLogin.hidden = true;
      phoneCodeStage.hidden = false;
      phoneCodeInput?.focus();
      showAuthMessage("A verification code has been sent by SMS. Enter it below to sign in.");
    } catch (error) {
      console.error("Phone sign-in error:", error);
      resetPhoneRecaptcha();
      showAuthMessage(getPhoneAuthErrorMessage(error));
    } finally {
      phoneLogin.disabled = false;
    }
  });

  phoneVerify?.addEventListener("click", async () => {
    try {
      showAuthMessage("");
      const code = String(phoneCodeInput?.value || "").trim();
      if (!phoneConfirmation) {
        throw new Error("Request a verification code first.");
      }
      if (!/^\d{6}$/.test(code)) {
        throw new Error("Enter the 6-digit code sent to your phone.");
      }
      phoneVerify.disabled = true;
      await phoneConfirmation.confirm(code);
    } catch (error) {
      console.error("Phone verification error:", error);
      showAuthMessage(getPhoneAuthErrorMessage(error));
    } finally {
      phoneVerify.disabled = false;
    }
  });

  phoneChangeNumber?.addEventListener("click", () => {
    phoneConfirmation = null;
    if (phoneCodeInput) phoneCodeInput.value = "";
    if (phoneInput) phoneInput.disabled = false;
    if (phoneLogin) phoneLogin.hidden = false;
    if (phoneCodeStage) phoneCodeStage.hidden = true;
    resetPhoneRecaptcha();
    showAuthMessage("");
    phoneInput?.focus();
  });
}
function getSocialAuthErrorMessage(error, providerName) {
  const messages = {
    "auth/popup-closed-by-user": "The sign-in window was closed before completing. Please try again.",
    "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups for Zed and try again.",
    "auth/account-exists-with-different-credential": "This email already has a Zed account. Sign in with the existing Google account, then connect Facebook from Settings → Account.",
    "auth/operation-not-allowed": providerName + " sign-in is not enabled in Firebase yet.",
    "auth/unauthorized-domain": "This Zed staging domain is not yet authorized in Firebase Authentication.",
    "auth/invalid-credential": "Facebook could not verify this sign-in. Check the Facebook provider setup and try again."
  };
  return messages[error?.code] || error?.message || providerName + " sign-in could not be completed. Please try again.";
}

function normalizePhoneNumber(value) {
  let phone = String(value || "").trim().replace(/[\s().-]/g, "");
  if (phone.startsWith("00")) phone = "+" + phone.slice(2);
  if (!phone.startsWith("+")) {
    const localDigits = phone.replace(/\D/g, "");
    if (localDigits.length === 10 && localDigits.startsWith("0")) {
      phone = "+260" + localDigits.slice(1);
    } else if (localDigits.length === 9) {
      phone = "+260" + localDigits;
    } else {
      return null;
    }
  }
  if (!/^\+[1-9]\d{7,14}$/.test(phone)) return null;
  return phone;
}

function resetPhoneRecaptcha() {
  if (phoneRecaptchaVerifier) {
    try { phoneRecaptchaVerifier.clear(); } catch {}
    phoneRecaptchaVerifier = null;
  }
  phoneRecaptchaContainer?.replaceChildren();
}

function getPhoneAuthErrorMessage(error) {
  const messages = {
    "auth/invalid-phone-number": "That phone number is not valid. Include the country code, for example +260.",
    "auth/too-many-requests": "Too many attempts. Please wait before requesting another code.",
    "auth/quota-exceeded": "SMS verification has reached its current limit. Please try again later.",
    "auth/operation-not-allowed": "Phone sign-in is not enabled for Zed yet.",
    "auth/captcha-check-failed": "The security check could not be completed. Please try again.",
    "auth/invalid-verification-code": "That verification code is incorrect. Check the SMS and try again.",
    "auth/code-expired": "That verification code has expired. Request a new one."
  };
  return messages[error?.code] || error?.message || "Phone sign-in could not be completed. Please try again.";
}

// ============================================================
// HELPERS
// ============================================================
function escapeHtml(
  value = ""
) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}
async function parseResponse(
  response
) {
  const text =
    await response.text();
  if (!text) {
    return {};
  }
  try {
    return JSON.parse(text);
  } catch {
    return {
      ok: false,
      error:
        "The server returned an invalid response."
    };
  }
}
function setSending(
  value
) {
  state.sending =
    value;
  if (sendBtn) {
    sendBtn.disabled =
      value;
  }
  if (attachBtn) {
    attachBtn.disabled =
      value;
  }
  if (messageInput) {
    messageInput.disabled =
      value;
  }
}
// ============================================================
// SAFE MARKDOWN RENDERING
// ============================================================
// Build DOM nodes instead of injecting model output as HTML.
function appendInlineMarkdown(parent, source) {
  const text = String(source || "");
  const tokenPattern = /(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|\*\*([^*]+)\*\*|__([^_]+)__|\x60([^\x60]+)\x60|\*([^*\n]+)\*|_([^_\n]+)_)/g;
  let cursor = 0;
  let match;
  while ((match = tokenPattern.exec(text))) {
    if (match.index > cursor) parent.appendChild(document.createTextNode(text.slice(cursor, match.index)));
    let node;
    if (match[2] && match[3]) {
      try {
        const url = new URL(match[3]);
        if (url.protocol === "http:" || url.protocol === "https:") {
          node = document.createElement("a");
          node.href = url.href;
          node.target = "_blank";
          node.rel = "noopener noreferrer";
          node.textContent = match[2];
        }
      } catch {}
    } else if (match[4] || match[5]) {
      node = document.createElement("strong");
      node.textContent = match[4] || match[5];
    } else if (match[6]) {
      node = document.createElement("code");
      node.textContent = match[6];
    } else if (match[7] || match[8]) {
      node = document.createElement("em");
      node.textContent = match[7] || match[8];
    }
    parent.appendChild(node || document.createTextNode(match[0]));
    cursor = tokenPattern.lastIndex;
  }
  if (cursor < text.length) parent.appendChild(document.createTextNode(text.slice(cursor)));
}

function renderMarkdownInto(container, markdown) {
  const lines = String(markdown || "").replace(/\r\n?/g, "\n").split("\n");
  let index = 0;
  const isTableDivider = line => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
  const splitTableRow = line => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map(cell => cell.trim());

  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index++; continue; }

    if (/^\s{0,3}\x60\x60\x60/.test(line)) {
      index++;
      const codeLines = [];
      while (index < lines.length && !/^\s{0,3}\x60\x60\x60/.test(lines[index])) codeLines.push(lines[index++]);
      if (index < lines.length) index++;
      const pre = document.createElement("pre");
      const code = document.createElement("code");
      code.textContent = codeLines.join("\n");
      pre.appendChild(code);
      container.appendChild(pre);
      continue;
    }

    const heading = line.match(/^\s{0,3}(#{1,4})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const h = document.createElement("h" + Math.min(4, heading[1].length + 1));
      appendInlineMarkdown(h, heading[2]);
      container.appendChild(h);
      index++;
      continue;
    }

    if (index + 1 < lines.length && line.includes("|") && isTableDivider(lines[index + 1])) {
      const headers = splitTableRow(line);
      const table = document.createElement("table");
      const thead = document.createElement("thead");
      const headerRow = document.createElement("tr");
      headers.forEach(value => {
        const th = document.createElement("th");
        appendInlineMarkdown(th, value);
        headerRow.appendChild(th);
      });
      thead.appendChild(headerRow);
      table.appendChild(thead);
      index += 2;
      const tbody = document.createElement("tbody");
      while (index < lines.length && lines[index].trim() && lines[index].includes("|")) {
        const values = splitTableRow(lines[index++]);
        const row = document.createElement("tr");
        headers.forEach((_, cellIndex) => {
          const td = document.createElement("td");
          appendInlineMarkdown(td, values[cellIndex] || "");
          row.appendChild(td);
        });
        tbody.appendChild(row);
      }
      table.appendChild(tbody);
      container.appendChild(table);
      continue;
    }

    const listMatch = line.match(/^\s{0,3}([-*+]|\d+[.)])\s+(.+)$/);
    if (listMatch) {
      const ordered = /^\d/.test(listMatch[1]);
      const list = document.createElement(ordered ? "ol" : "ul");
      while (index < lines.length) {
        const itemMatch = lines[index].match(/^\s{0,3}([-*+]|\d+[.)])\s+(.+)$/);
        if (!itemMatch || /^\d/.test(itemMatch[1]) !== ordered) break;
        const item = document.createElement("li");
        appendInlineMarkdown(item, itemMatch[2]);
        list.appendChild(item);
        index++;
      }
      container.appendChild(list);
      continue;
    }

    if (/^\s{0,3}>\s?/.test(line)) {
      const quote = document.createElement("blockquote");
      while (index < lines.length && /^\s{0,3}>\s?/.test(lines[index])) {
        const paragraph = document.createElement("p");
        appendInlineMarkdown(paragraph, lines[index++].replace(/^\s{0,3}>\s?/, ""));
        quote.appendChild(paragraph);
      }
      container.appendChild(quote);
      continue;
    }

    const paragraphLines = [];
    while (index < lines.length && lines[index].trim()) {
      if (/^\s{0,3}(#{1,4}\s|\x60\x60\x60|>\s?|([-*+]|\d+[.)])\s+)/.test(lines[index])) break;
      if (index + 1 < lines.length && lines[index].includes("|") && isTableDivider(lines[index + 1])) break;
      paragraphLines.push(lines[index++].trim());
    }
    if (paragraphLines.length) {
      const paragraph = document.createElement("p");
      appendInlineMarkdown(paragraph, paragraphLines.join(" "));
      container.appendChild(paragraph);
    } else {
      container.appendChild(document.createTextNode(line));
      index++;
    }
  }
}

// ============================================================
// MESSAGE RENDERING
// ============================================================
function renderMessages() {
  if (!messages) {
    return;
  }
  messages.innerHTML =
    "";
  if (!state.messages.length) {
    if (welcome) welcome.classList.remove("is-hidden");
    return;
  }
  if (welcome) welcome.classList.add("is-hidden");
  for (
    const message of state.messages
  ) {
    const wrapper =
      document.createElement("div");
    wrapper.className =
      "message " +
      (
        message.role === "user"
          ? "message-user"
          : "message-assistant"
      );
    const content =
      document.createElement("div");
    content.className =
      "message-content";
    if (message.role === "assistant") {
      renderMarkdownInto(content, message.content || "");
    } else {
      content.textContent = message.content || "";
    }
    wrapper.appendChild(
      content
    );
    if (message.role === "assistant" && message.predictionCard &&
        typeof window.renderZedFootballPredictionCard === "function") {
      window.renderZedFootballPredictionCard(wrapper, message.predictionCard);
    }
    if (message.imageAttachment?.id || message.image) {
      const image = document.createElement("img");
      image.className = "message-uploaded-image";
      image.alt = message.imageAttachment?.name || message.imageName || "Uploaded image";
      image.loading = "lazy";

      // Prefer the authenticated, persistent image over a temporary blob URL.
      // Local previews are used only until the saved attachment metadata arrives.
      if (message.imageAttachment?.id) {
        image.dataset.attachmentId = message.imageAttachment.id;
        // Keep the current local/persistent preview visible while the
        // authenticated attachment is refreshed in the background.
        const fallbackPreview = message._previewObjectUrl || message.image;
        if (fallbackPreview) image.src = fallbackPreview;
      } else if (message.image) {
        image.src = message.image;
      }
      content.appendChild(image);

      if (message.imageAttachment?.id) {
        image.dataset.attachmentId = message.imageAttachment.id;
        const loadPersistentPreview = async () => {
          const response = await apiFetch(
            "/api/library/" + encodeURIComponent(message.imageAttachment.id) + "/content"
          );
          if (!response.ok) {
            const failure = await parseResponse(response).catch(() => ({}));
            throw new Error(failure?.error || "Image preview is unavailable.");
          }

          const imageBlob = await response.blob();
          if (!imageBlob.size || !imageBlob.type.startsWith("image/")) {
            throw new Error("The stored file did not return valid image data.");
          }

          const nextObjectUrl = URL.createObjectURL(imageBlob);
          try {
            // Decode the candidate before replacing the visible preview.
            const candidate = new Image();
            candidate.src = nextObjectUrl;
            if (typeof candidate.decode === "function") {
              await candidate.decode();
            } else {
              await new Promise((resolve, reject) => {
                candidate.onload = resolve;
                candidate.onerror = () => reject(new Error("The saved image could not be decoded."));
              });
            }

            if (!image.isConnected) {
              URL.revokeObjectURL(nextObjectUrl);
              return;
            }

            const previousObjectUrl = message._previewObjectUrl;
            image.src = nextObjectUrl;
            message._previewObjectUrl = nextObjectUrl;

            // Only release the previous preview after the new one is ready.
            if (previousObjectUrl && previousObjectUrl !== nextObjectUrl) {
              URL.revokeObjectURL(previousObjectUrl);
            }
            if (message.image && message.image.startsWith("blob:")) {
              URL.revokeObjectURL(message.image);
              message.image = null;
            }
          } catch (error) {
            URL.revokeObjectURL(nextObjectUrl);
            throw error;
          }
        };

        loadPersistentPreview().catch(error => {
          console.warn("Uploaded image could not be restored:", error.message);
          if (image.isConnected && !image.getAttribute("src")) {
            image.alt = "Saved image preview is temporarily unavailable.";
          }
        });
      }
    }
    if (message.role === "user" && message.fileAttachment && !message.imageAttachment && !message.image) {
      const fileChip = document.createElement("div");
      fileChip.className = "message-file-chip";
      fileChip.setAttribute("aria-label", "Attached file");
      const fileIcon = createDocumentIcon("message-file-icon");
      const fileLabel = document.createElement("span");
      fileLabel.textContent = "File";
      fileChip.append(fileIcon, fileLabel);
      content.appendChild(fileChip);
    }
    // Display search-result links without implying article-page verification.
    if (message.role === "assistant" && Array.isArray(message.webSources) && message.webSources.length) {
      const sourcePanel = document.createElement("section");
      sourcePanel.className = "web-sources";
      sourcePanel.style.cssText = "margin-top:14px;padding-top:10px;border-top:1px solid rgba(255,255,255,.10);display:flex;flex-direction:column;gap:8px;";
      const sourceHeading = document.createElement("div");
      sourceHeading.textContent = "Sources — publisher pages checked where possible";
      sourceHeading.style.cssText = "font-size:12px;font-weight:600;color:var(--text-secondary,#a0a0a0);";
      sourcePanel.appendChild(sourceHeading);

      for (const source of message.webSources.slice(0, 8)) {
        let parsedUrl;
        try {
          parsedUrl = new URL(source.url);
        } catch {
          continue;
        }
        if (!["http:", "https:"].includes(parsedUrl.protocol)) continue;

        const link = document.createElement("a");
        link.href = parsedUrl.href;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = source.title || source.source || parsedUrl.hostname;
        link.style.cssText = "color:var(--text-secondary,#a0a0a0);font-size:13px;text-decoration:underline;text-underline-offset:3px;overflow-wrap:anywhere;";
        link.title = [source.source, source.published, source.pagePublishedAt].filter(Boolean).join(" · ");
        sourcePanel.appendChild(link);

        const verificationLabel = document.createElement("div");
        verificationLabel.style.cssText = "font-size:11px;color:var(--text-tertiary,var(--text-secondary,#888));margin-top:-5px;overflow-wrap:anywhere;";
        const status = source.verificationStatus || "not_checked";
        verificationLabel.textContent = status === "page_retrieved_headline_matched"
          ? "Publisher page opened · headline matched · claims not independently corroborated"
          : status === "page_retrieved_headline_mismatch"
            ? "Publisher page opened · headline mismatch"
            : status === "page_retrieved_insufficient_text"
              ? "Publisher page opened · insufficient readable article text"
              : status === "page_unavailable"
                ? "Publisher page could not be checked"
                : status === "not_checked_limit"
                  ? "Not checked · verification limit reached"
                  : "Publisher page not checked";
        sourcePanel.appendChild(verificationLabel);
      }
      if (sourcePanel.childElementCount > 1) wrapper.appendChild(sourcePanel);
    }

    // Provide a safe copy action for each message without interpreting text as HTML.
    const actions = document.createElement("div");
    actions.className = "message-actions";
    const copyButton = document.createElement("button");
    copyButton.type = "button";
    copyButton.className = "message-action message-copy-button";
    copyButton.textContent = "⧉";
    copyButton.title = message.role === "user" ? "Copy message" : "Copy response";
    copyButton.setAttribute(
      "aria-label",
      message.role === "user" ? "Copy your message" : "Copy Zed's response"
    );
    copyButton.addEventListener("click", async () => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(message.content || "");
        } else {
          const temporary = document.createElement("textarea");
          temporary.value = message.content || "";
          temporary.setAttribute("readonly", "");
          temporary.style.position = "fixed";
          temporary.style.opacity = "0";
          document.body.appendChild(temporary);
          temporary.select();
          const copied = document.execCommand("copy");
          temporary.remove();
          if (!copied) throw new Error("Copy is not available in this browser.");
        }
        copyButton.textContent = "✓";
        copyButton.title = "Copied";
        copyButton.setAttribute("aria-label", "Copied");
      } catch (error) {
        console.warn("Unable to copy message:", error);
        copyButton.textContent = "!";
        copyButton.title = "Copy failed";
        copyButton.setAttribute("aria-label", "Copy failed");
      }
      window.setTimeout(() => {
        if (!copyButton.isConnected) return;
        copyButton.textContent = "⧉";
        copyButton.title = message.role === "user" ? "Copy message" : "Copy response";
        copyButton.setAttribute(
          "aria-label",
          message.role === "user" ? "Copy your message" : "Copy Zed's response"
        );
      }, 1400);
    });
    actions.appendChild(copyButton);
    wrapper.appendChild(actions);

    messages.appendChild(
      wrapper
    );
  }
  requestAnimationFrame(
    () => {
      const chatArea =
        document.querySelector(
          ".chat-area"
        );
      if (chatArea) {
        chatArea.scrollTop =
          chatArea.scrollHeight;
      }
    }
  );
}
// ============================================================
// THINKING
// ============================================================
function showThinking() {
  const wrapper = document.createElement("div");
  wrapper.className = "message message-assistant thinking-indicator";
  wrapper.id = "thinkingMessage";
  wrapper.setAttribute("role", "status");
  wrapper.setAttribute("aria-label", "Zed is responding");
  const content = document.createElement("div");
  content.className = "message-content thinking-content";
  const label = document.createElement("span");
  label.textContent = "Zed is responding";
  const dots = document.createElement("span");
  dots.className = "thinking-dots";
  dots.setAttribute("aria-hidden", "true");
  dots.textContent = "•••";
  content.append(label, dots);
  wrapper.appendChild(content);
  messages?.appendChild(wrapper);
}
function removeThinking() {
  document
    .getElementById(
      "thinkingMessage"
    )
    ?.remove();
}
// ============================================================
// LOAD CHATS
// ============================================================
async function loadChats() {
  const requestUid = state.userId;
  const requestGeneration = state.authGeneration;
  if (!requestUid || !state.firebaseUser || state.firebaseUser.uid !== requestUid) return;
  try {
    const response = await apiFetch(`/api/chats?userId=${encodeURIComponent(requestUid)}`);
    const data = await parseResponse(response);
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    if (!response.ok || !data.ok) throw new Error(data.error || "Unable to load chats.");
    if (data.persistent === false) {
      // A temporary Firestore outage is not an empty history. Keep any
      // already-rendered conversations visible and mark the list unavailable.
      state.chatHistoryUnavailable = true;
      renderRecentChats();
      return;
    }
    state.chats = Array.isArray(data.chats) ? data.chats : [];
    state.chatHistoryUnavailable = false;
    renderRecentChats();
  } catch (error) {
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    console.error("Load chats error:", error);
    // Preserve the last known list on transient network/provider failures.
    state.chatHistoryUnavailable = true;
    renderRecentChats();
  }
}
// ============================================================
// RECENT CHATS
// ============================================================
function renderRecentChats() {
  if (!recentChats) {
    return;
  }
  recentChats.innerHTML =
    "";
  if (!state.chats.length) {
    const empty =
      document.createElement("div");
    empty.style.cssText = `
      color:#777;
      font-size:12px;
      padding:10px;
    `;
    empty.textContent = state.chatHistoryUnavailable
      ? "Chat history is temporarily unavailable. Check your connection and try again."
      : "No conversations yet.";
    recentChats.appendChild(
      empty
    );
    return;
  }
  for (
    const chat of state.chats
  ) {
    const id =
      chat.id ||
      chat.conversationId;
    if (!id) {
      continue;
    }
    const item =
      document.createElement("button");
    item.className =
      "recent-chat";
    item.type =
      "button";
    item.textContent =
      chat.title ||
      "New chat";
    item.addEventListener(
      "click",
      async () => {
        await loadConversation(id);
        closeSidebar();
      }
    );
    recentChats.appendChild(
      item
    );
  }
}
// ============================================================
// LOAD CONVERSATION
// ============================================================
async function loadConversation(conversationId) {
  const requestUid = state.userId;
  const requestGeneration = state.authGeneration;
  if (!requestUid || !conversationId || !state.firebaseUser || state.firebaseUser.uid !== requestUid) return;
  try {
    const response = await apiFetch(`/api/chat/${encodeURIComponent(conversationId)}?userId=${encodeURIComponent(requestUid)}`);
    const data = await parseResponse(response);
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    if (!response.ok || !data.ok) throw new Error(data.error || "Unable to load conversation.");
    state.conversationId = data.conversation.id;
    state.messages = Array.isArray(data.conversation.messages) ? data.conversation.messages : [];
    renderMessages();
  } catch (error) {
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    console.error("Conversation error:", error);
  }
}
// ============================================================
// NEW CHAT
// ============================================================
async function createNewChat() {
  if (state.sending || !state.userId || !state.firebaseUser || state.firebaseUser.uid !== state.userId) return;
  const requestUid = state.userId;
  const requestGeneration = state.authGeneration;
  try {
    const response = await apiFetch("/api/new-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: requestUid })
    });
    const data = await parseResponse(response);
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    if (!response.ok || !data.ok) throw new Error(data.error || "Unable to create a new chat.");
    state.conversationId = data.conversationId || data.conversation?.id || null;
    releaseMessagePreviewUrls(state.messages);
    state.messages = [];
    clearSelectedFile();
    renderMessages();
    await loadChats();
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    closeSidebar();
    messageInput?.focus();
  } catch (error) {
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    console.error("New chat error:", error);
  }
}
newChatBtn?.addEventListener(
  "click",
  createNewChat
);
// ============================================================
// FILE READER
// ============================================================
function readFileAsDataURL(
  file
) {
  return new Promise(
    (resolve, reject) => {
      const reader =
        new FileReader();
      reader.onload =
        () => {
          resolve({
            name:
              file.name,
            mimeType:
              file.type,
            data:
              reader.result
          });
        };
      reader.onerror =
        reject;
      reader.readAsDataURL(
        file
      );
    }
  );
}
async function optimizeImageForUpload(file) {
  const MAX_EDGE = 2048;
  const MAX_OUTPUT_BYTES = 12 * 1024 * 1024;
  if (!file?.type?.startsWith("image/")) return file;
  if (file.size <= MAX_OUTPUT_BYTES && !["image/heic", "image/heif"].includes(file.type)) return file;
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
    throw new Error("This image is too large to upload. Please convert it to JPEG, PNG, or WebP and try again.");
  }

  let bitmap;
  let sourceUrl;
  try {
    if (typeof createImageBitmap === "function") {
      bitmap = await createImageBitmap(file);
    } else {
      const image = new Image();
      sourceUrl = URL.createObjectURL(file);
      bitmap = await new Promise((resolve, reject) => {
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error("Zed could not read this image. Please try another image."));
        image.src = sourceUrl;
      });
    }
    const width = bitmap.width || bitmap.naturalWidth;
    const height = bitmap.height || bitmap.naturalHeight;
    if (!width || !height) throw new Error("Zed could not read this image.");

    const scale = Math.min(1, MAX_EDGE / Math.max(width, height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image preparation is not available in this browser.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const toBlob = (type, quality) => new Promise(resolve => canvas.toBlob(resolve, type, quality));
    let outputType = file.type === "image/png" ? "image/png" : "image/webp";
    let blob = await toBlob(outputType, 0.82);
    if (!blob && outputType === "image/webp") {
      outputType = "image/jpeg";
      blob = await toBlob(outputType, 0.82);
    }
    if (!blob) throw new Error("Zed could not prepare this image for upload.");
    if (blob.size > MAX_OUTPUT_BYTES && outputType !== "image/jpeg") {
      outputType = "image/jpeg";
      blob = await toBlob(outputType, 0.76);
    }
    if (!blob || blob.size > MAX_OUTPUT_BYTES) {
      throw new Error("This image is still too large after compression. Please choose a smaller image.");
    }

    const extension = outputType === "image/png" ? ".png" : outputType === "image/jpeg" ? ".jpg" : ".webp";
    const baseName = String(file.name || "uploaded-image").replace(/\.[^.]+$/, "");
    return new File([blob], baseName + extension, { type: outputType, lastModified: Date.now() });
  } finally {
    if (bitmap && typeof bitmap.close === "function") bitmap.close();
    if (sourceUrl) URL.revokeObjectURL(sourceUrl);
  }
}
// ============================================================
// SEND MESSAGE
// ============================================================
async function sendMessage() {
  if (
    state.sending ||
    !state.userId ||
    !state.firebaseUser ||
    state.firebaseUser.uid !== state.userId
  ) {
    return;
  }
  const requestUid = state.userId;
  const requestGeneration = state.authGeneration;
  const requestFile = state.selectedFile;
  const requestConversationId = state.conversationId;
  const text =
    messageInput?.value.trim() ||
    "";
  if (
    !text &&
    !state.selectedFile
  ) {
    return;
  }
  const isImageUpload = Boolean(requestFile?.type?.startsWith("image/"));
  const maxOriginalBytes = isImageUpload ? 30 * 1024 * 1024 : 18 * 1024 * 1024;
  if (requestFile && requestFile.size > maxOriginalBytes) {
    state.messages.push({
      role: "assistant",
      content: isImageUpload
        ? "This image is too large for the browser to prepare safely. Please choose an image smaller than 30 MB."
        : "This file is too large to analyse. Please choose a file smaller than 18 MB."
    });
    renderMessages();
    return;
  }
  setSending(true);
  const previousMessages =
    state.messages.slice();
  const selectedImage = requestFile && requestFile.type?.startsWith("image/")
    ? requestFile
    : null;
  const localImagePreview = selectedImage ? URL.createObjectURL(selectedImage) : null;
  const optimisticUserMessage = {
    role: "user",
    content: text || "Please analyze this uploaded file.",
    ...(localImagePreview ? { image: localImagePreview, imageName: selectedImage.name } : {}),
    ...(requestFile && !isImageUpload ? { fileAttachment: { kind: "file" } } : {})
  };
  let sendSucceeded = false;
  state.messages.push(optimisticUserMessage);
  renderMessages();
  messageInput.value =
    "";
  messageInput.style.height =
    "auto";
  let filePayload =
    null;
  try {
    if (requestFile) {
      const uploadFile = isImageUpload
        ? await optimizeImageForUpload(requestFile)
        : requestFile;
      filePayload = await readFileAsDataURL(uploadFile);
    }
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return null;
    showThinking();
    const chatRequestBody = {
      message: text,
      userId: requestUid,
      conversationId: requestConversationId,
      conversation: previousMessages.map(message => ({
        role: message.role,
        text: message.content
      })),
      file: filePayload
    };
    let response = await apiFetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(chatRequestBody)
    });
    let data = await parseResponse(response);

    // A stale or inaccessible conversation must never block a user's first message.
    // Create a fresh conversation under the currently authenticated UID, then retry once.
    if (
      response.status === 404 &&
      requestConversationId &&
      /conversation not found/i.test(String(data.error || data.answer || ""))
    ) {
      const newChatResponse = await apiFetch("/api/new-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: requestUid })
      });
      const newChatData = await parseResponse(newChatResponse);
      if (
        state.authGeneration !== requestGeneration ||
        state.userId !== requestUid
      ) return null;
      const freshConversationId =
        newChatData.conversationId || newChatData.conversation?.id;
      if (!newChatResponse.ok || !newChatData.ok || !freshConversationId) {
        throw new Error(newChatData.error || "A fresh chat could not be created. Please try again.");
      }
      state.conversationId = freshConversationId;
      chatRequestBody.conversationId = freshConversationId;
      response = await apiFetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(chatRequestBody)
      });
      data = await parseResponse(response);
    }
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return null;
    removeThinking();
    if (!response.ok || !data.ok) {
      throw new Error(
        data.error ||
        data.answer ||
        "Zed could not respond."
      );
    }
    sendSucceeded = true;
    state.conversationId =
      data.conversationId ||
      state.conversationId;
    const currentUserMessage = [...state.messages].reverse().find(message => message.role === "user");
    if (currentUserMessage && data.imageAttachment) {
      currentUserMessage.imageAttachment = data.imageAttachment;
    }
    if (currentUserMessage && data.fileAttachment) {
      currentUserMessage.fileAttachment = data.fileAttachment;
    }
    if (currentUserMessage && selectedImage && !data.imageAttachment) {
      currentUserMessage.imageSaveWarning = true;
    }
    const assistantAnswer = data.answer || data.reply || "Zed did not return an answer.";
    state.messages.push({
      role:"assistant",
      content: assistantAnswer,
      webSearch: data.webSearch === true,
      webSources: Array.isArray(data.webSources) ? data.webSources : [],
      predictionCard: data.predictionCard && typeof data.predictionCard === "object"
        ? data.predictionCard
        : null
    });
    speakZedResponse(assistantAnswer);
    if (data.chatPersistent === false) {
      state.messages.push({
        role:"assistant",
        content:"Warning: this reply could not be saved to your chat history. Copy anything important before leaving this conversation."
      });
    }
    renderMessages();
    await loadChats();
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return null;
    return assistantAnswer;
  } catch (error) {
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) {
      console.info("Discarded a chat response after the signed-in account changed.");
      return null;
    }
    console.error(
      "Chat error:",
      error
    );
    removeThinking();
    const failedMessageIndex = state.messages.indexOf(optimisticUserMessage);
    if (failedMessageIndex >= 0) state.messages.splice(failedMessageIndex, 1);
    if (localImagePreview) URL.revokeObjectURL(localImagePreview);
    if (text && messageInput && !messageInput.value.trim()) {
      messageInput.value = text;
      messageInput.style.height = "auto";
    }
    state.messages.push({
      role: "assistant",
      content: "I couldn't complete that request.\n\n" + error.message
    });
    renderMessages();
    return null;
  } finally {
    if (state.authGeneration === requestGeneration && state.userId === requestUid) {
      if (sendSucceeded) clearSelectedFile();
      setSending(false);
      messageInput?.focus();
    }
  }
}
// Voice submits recognised speech through this same authenticated chat pipeline.
window.zedVoiceSubmitTranscript = async transcript => {
  const spokenText = String(transcript || "").trim();
  if (!spokenText) return "";
  if (state.sending) throw new Error("Zed is still completing the previous request.");
  if (!state.userId || !state.firebaseUser) throw new Error("Please sign in to use voice chat.");
  messageInput.value = spokenText;
  const requestUid = state.userId;
  const answer = await sendMessage();
  if (state.userId !== requestUid) {
    throw new Error("Your Zed account changed during the voice request. Please restart voice chat.");
  }
  if (typeof answer !== "string" || !answer.trim()) {
    throw new Error("Zed could not complete that voice request. Please try again.");
  }
  return answer.trim();
};

sendBtn?.addEventListener(
  "click",
  sendMessage
);
// ============================================================
// INPUT
// ============================================================
messageInput?.addEventListener(
  "keydown",
  event => {
    if (
      event.key === "Enter" &&
      !event.shiftKey
    ) {
      event.preventDefault();
      sendMessage();
    }
  }
);
messageInput?.addEventListener(
  "input",
  () => {
    messageInput.style.height =
      "auto";
    messageInput.style.height =
      Math.min(
        messageInput.scrollHeight,
        180
      ) + "px";
  }
);
// ============================================================
// ATTACHMENTS
// ============================================================
attachBtn?.addEventListener(
  "click",
  event => {
    event.stopPropagation();
    if (state.sending) {
      return;
    }
    attachMenu?.classList.toggle(
      "show"
    );
  }
);
document.addEventListener(
  "click",
  event => {
    if (
      attachMenu &&
      !attachMenu.contains(event.target) &&
      event.target !== attachBtn
    ) {
      attachMenu.classList.remove(
        "show"
      );
    }
  }
);
uploadPhotoBtn?.addEventListener(
  "click",
  () => {
    attachMenu?.classList.remove(
      "show"
    );
    fileInput?.click();
  }
);
uploadFileBtn?.addEventListener(
  "click",
  () => {
    attachMenu?.classList.remove(
      "show"
    );
    fileInput?.click();
  }
);
fileInput?.addEventListener(
  "change",
  () => {
    const file =
      fileInput.files?.[0];
    if (!file) {
      return;
    }

    const maxUploadBytes =
      18 * 1024 * 1024;

    if (file.size > maxUploadBytes) {
      clearSelectedFile();
      alert(
        "This file is too large. Please choose a file smaller than 18 MB."
      );
      return;
    }

    if (state.selectedFilePreviewUrl) {
      URL.revokeObjectURL(state.selectedFilePreviewUrl);
      state.selectedFilePreviewUrl = null;
    }
    const originalName = String(file.name || "");
    const extensionMatch = originalName.match(/(\.[a-z0-9]{1,12})$/i);
    const safeDisplayName = "File" + (extensionMatch ? extensionMatch[1] : "");
    state.selectedFile = new File([file], safeDisplayName, {
      type: file.type,
      lastModified: file.lastModified
    });
    renderSelectedFileChip();
    // Keep the user's composer text unchanged when an attachment is selected.
    // The user decides what Zed should do with the attached file.
    messageInput.focus();
  }
);
// ============================================================
// IMAGE GENERATION
// ============================================================
async function createImage() {
  if (
    state.sending ||
    !state.userId
  ) {
    return;
  }
  const prompt =
    messageInput?.value.trim();
  if (!prompt) {
    alert(
      "Describe the image you want Zed to create."
    );
    return;
  }
  attachMenu?.classList.remove(
    "show"
  );
  setSending(true);
  state.messages.push({
    role:"user",
    content:
      "Create an image: " +
      prompt
  });
  renderMessages();
  messageInput.value =
    "";
  showThinking();
  try {
    const response =
      await apiFetch(
        "/api/generate-image",
        {
          method:"POST",
          headers:{
            "Content-Type":
              "application/json"
          },
          body:JSON.stringify({
            prompt
          })
        }
      );
    const data =
      await parseResponse(
        response
      );
    removeThinking();
    if (!response.ok || !data.ok) {
      throw new Error(
        data.error ||
        "Image generation failed."
      );
    }
    const result =
      data.result || {};
    let imageSource =
      null;
    if (
      result.image &&
      result.contentType
    ) {
      imageSource =
        `data:${result.contentType};base64,${result.image}`;
    } else if (
      data.image
    ) {
      imageSource =
        data.image;
    }
    state.messages.push({
      role:"assistant",
      content:
        imageSource
          ? "I created the image you requested."
          : "The image service returned a result, but no image could be displayed.",
      image:
        imageSource
    });
    renderMessages();
    if (imageSource && imageSource.startsWith("data:")) {
      try {
        const extension = result.contentType === "image/webp" ? "webp" :
          result.contentType === "image/jpeg" ? "jpg" :
          result.contentType === "image/gif" ? "gif" : "png";
        const saved = await apiFetch("/api/library", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: "zed-image-" + Date.now() + "." + extension, dataUrl: imageSource })
        });
        const savedData = await parseResponse(saved);
        if (!saved.ok || !savedData.ok) console.warn("Generated image was not saved to Library:", savedData.error);
      } catch (saveError) {
        console.warn("Generated image could not be saved to Library:", saveError.message);
      }
    }
    await loadChats();
  } catch (error) {
    console.error(
      "Image generation error:",
      error
    );
    removeThinking();
    state.messages.push({
      role:"assistant",
      content:
        "I couldn't create that image right now.\n\n" +
        error.message
    });
    renderMessages();
  } finally {
    setSending(false);
    messageInput?.focus();
  }
}
createImageBtn?.addEventListener(
  "click",
  createImage
);
// ============================================================
// VOICE INPUT
// ============================================================
let recognition = null;
const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;
if (SpeechRecognition) {
  recognition =
    new SpeechRecognition();
  recognition.lang =
    (navigator.languages && navigator.languages[0]) ||
    navigator.language ||
    "en";
  recognition.interimResults = true;
  recognition.continuous = false;
  recognition.onresult = event => {
    const transcript = Array.from(event.results)
      .slice(event.resultIndex)
      .map(result => result[0]?.transcript || "")
      .join("")
      .trim();
    if (!messageInput || !transcript) return;
    const start = Number.isInteger(messageInput.selectionStart)
      ? messageInput.selectionStart
      : messageInput.value.length;
    const end = Number.isInteger(messageInput.selectionEnd)
      ? messageInput.selectionEnd
      : start;
    messageInput.setRangeText(transcript, start, end, "end");
    messageInput.dispatchEvent(new Event("input", { bubbles: true }));
    messageInput.focus();
  };
  recognition.onstart = () => {
    voiceInputBtn?.classList.add("is-listening");
    voiceInputBtn?.setAttribute("aria-pressed", "true");
    voiceInputBtn?.setAttribute("aria-label", "Listening");
    if (voiceInputBtn) voiceInputBtn.title = "Listening — tap again to stop";
  };
  recognition.onerror = error => {
    console.error("Voice recognition error:", error);
    if (voiceInputBtn) {
      voiceInputBtn.classList.remove("is-listening");
      voiceInputBtn.setAttribute("aria-pressed", "false");
      voiceInputBtn.setAttribute("aria-label", "Dictate a message");
      voiceInputBtn.title = error?.error === "not-allowed"
        ? "Allow microphone access to use dictation"
        : "Speak to fill the message box";
    }
  };
}
const voiceInputBtn = document.getElementById("voiceInputBtn");
const voiceModeBtn = document.getElementById("voiceModeBtn");
function readVoicePreferences() {
  try {
    const saved = JSON.parse(localStorage.getItem("zed-voice-preferences") || "{}");
    return {
      enabled: saved.enabled === true,
      rate: [0.8, 1, 1.2].includes(Number(saved.rate)) ? Number(saved.rate) : 1,
      language: ["en-US", "en-GB"].includes(saved.language) ? saved.language : "en-US"
    };
  } catch {
    return { enabled: false, rate: 1, language: "en-US" };
  }
}
let voiceModeEnabled = readVoicePreferences().enabled;

window.zedVoiceSetEnabled = enabled => {
  voiceModeEnabled = Boolean(enabled);
  if (!voiceModeEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
  voiceModeBtn?.setAttribute("aria-pressed", String(voiceModeEnabled));
};

function speakZedResponse(text) {
  // Dedicated voice mode speaks the reply itself after the shared chat request resolves.
  if (window.ZedVoiceMode?.isActive) return;
  if (!voiceModeEnabled || !("speechSynthesis" in window) || !text) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(String(text).slice(0, 5000));
  const voicePreferences = readVoicePreferences();
  utterance.lang = voicePreferences.language;
  utterance.rate = voicePreferences.rate;
  utterance.onstart = () => window.dispatchEvent(new CustomEvent("zed:voice-speaking", { detail: { speaking: true } }));
  utterance.onend = () => window.dispatchEvent(new CustomEvent("zed:voice-speaking", { detail: { speaking: false } }));
  utterance.onerror = () => window.dispatchEvent(new CustomEvent("zed:voice-speaking", { detail: { speaking: false } }));
  window.speechSynthesis.speak(utterance);
}

voiceInputBtn?.addEventListener("click", () => {
  if (!recognition) {
    alert("Voice dictation is not supported by this browser. You can still type your message.");
    return;
  }
  try {
    if (recognition && voiceInputBtn?.classList.contains("is-listening")) {
      recognition.stop();
      return;
    }
    recognition.start();
  } catch (error) {
    console.warn("Voice input could not start:", error);
  }
});

recognition && (recognition.onend = () => {
  voiceInputBtn?.classList.remove("is-listening");
  voiceInputBtn?.setAttribute("aria-pressed", "false");
  voiceInputBtn?.setAttribute("aria-label", "Dictate a message");
  if (voiceInputBtn) voiceInputBtn.title = "Speak to fill the message box";
});

voiceModeBtn?.setAttribute("aria-pressed", String(voiceModeEnabled));
voiceModeBtn?.addEventListener("click", () => {
  voiceModeEnabled = !voiceModeEnabled;
  voiceModeBtn.setAttribute("aria-pressed", String(voiceModeEnabled));
  voiceModeBtn.setAttribute("aria-label", voiceModeEnabled ? "Turn off spoken responses" : "Turn on spoken responses");
  if (!voiceModeEnabled && "speechSynthesis" in window) window.speechSynthesis.cancel();
  if (voiceModeEnabled) {
    const latest = [...state.messages].reverse().find(item => item.role === "assistant" && item.content);
    if (latest) speakZedResponse(latest.content);
  }
});
// ============================================================
// AUTH STATE
// ============================================================
function setupAuthListener() {
  onAuthStateChanged(
    firebaseAuth,
    async user => {
      const nextUid = user?.uid || null;
      if (state.userId !== nextUid) {
        state.authGeneration += 1;
        state.sending = false;
        setSending(false);
        clearSelectedFile();
        releaseMessagePreviewUrls(state.messages);
        state.messages = [];
        state.chats = [];
        state.chatHistoryUnavailable = false;
        if (fileInput) fileInput.value = "";
        removeThinking();
        window.ZedVoiceMode?.stop?.();
        renderRecentChats();
        document.getElementById("projectList")?.replaceChildren();
      }
      state.firebaseUser =
        user || null;
      updateGoogleProfileAvatar();
      state.userId =
        user?.uid || null;
      if (user) {
        state.conversationId =
          null;
        state.messages =
          [];
        updateAccountPanel();
        showApp();
        renderMessages();
        await loadChats();
        await loadProjects();
        checkDueScheduledTasks();
        messageInput?.focus();
      } else {
        state.userId =
          null;
        state.firebaseUser =
          null;
        state.conversationId =
          null;
        state.messages =
          [];
        state.chats =
          [];
        closeSidebar();
        closeFeaturePanel();
        closeSettings();
        if (accountPanel) {
          accountPanel.style.display =
            "none";
        }
        renderMessages();
        showAuth();
      }
    }
  );
}
// ============================================================
// SIDEBAR FEATURES: SEARCH, PROJECTS, LIBRARY, IMAGES, EXPLORE
// ============================================================
const chatSearchInput = document.getElementById("chatSearchInput");
const sidebarSearchToggle = document.getElementById("sidebarSearchToggle");
const sidebarSearchWrap = document.getElementById("sidebarSearchWrap");
const projectList = document.getElementById("projectList");
const addProjectBtn = document.getElementById("addProjectBtn");
const seeAllChatsBtn = document.getElementById("seeAllChatsBtn");
let showAllChats = false;
let featurePanel = null;

function ensureFeaturePanel() {
  if (featurePanel) return featurePanel;
  featurePanel = document.createElement("section");
  featurePanel.className = "zed-feature-panel";
  featurePanel.id = "zedFeaturePanel";
  featurePanel.setAttribute("aria-live", "polite");
  document.body.appendChild(featurePanel);
  return featurePanel;
}

function closeFeaturePanel() {
  featurePanel?.classList.remove("open");
}

function openFeaturePanel(title, content) {
  const panel = ensureFeaturePanel();
  panel.replaceChildren();
  const head = document.createElement("div");
  head.className = "zed-feature-head";
  const heading = document.createElement("h2");
  heading.textContent = title;
  const close = document.createElement("button");
  close.className = "zed-feature-close";
  close.type = "button";
  close.setAttribute("aria-label", "Close");
  close.textContent = "×";
  close.addEventListener("click", closeFeaturePanel);
  head.append(heading, close);
  panel.append(head, content);
  panel.classList.add("open");
}

function featureCard(title, description, actionLabel, action) {
  const card = document.createElement("article");
  card.className = "zed-feature-card";
  const heading = document.createElement("h3");
  heading.textContent = title;
  const copy = document.createElement("p");
  copy.textContent = description;
  card.append(heading, copy);
  if (actionLabel && action) {
    const button = document.createElement("button");
    button.className = "zed-feature-action";
    button.type = "button";
    button.textContent = actionLabel;
    button.addEventListener("click", action);
    card.append(button);
  }
  return card;
}

async function openImagesView() {
  const content = document.createElement("div");
  const status = document.createElement("p");
  status.className = "zed-library-status";
  status.textContent = "Loading your saved images…";
  const grid = document.createElement("div");
  grid.className = "zed-image-grid";
  const create = document.createElement("button");
  create.type = "button";
  create.className = "zed-feature-action";
  create.textContent = "＋ Create an image";
  create.addEventListener("click", () => {
    closeFeaturePanel();
    messageInput.value = "Create an image: ";
    messageInput.focus();
  });
  content.append(create, status, grid);
  openFeaturePanel("Images", content);
  try {
    const response = await apiFetch("/api/library");
    const data = await parseResponse(response);
    if (!response.ok || !data.ok) throw new Error(data.error || "Images could not be loaded.");
    const images = (data.files || []).filter(file => String(file.contentType || "").startsWith("image/"));
    status.textContent = images.length ? images.length + " saved image(s)" : "No saved images yet. Images you create with Zed will appear here.";
    for (const file of images) {
      const card = document.createElement("article");
      card.className = "zed-feature-card";
      const image = document.createElement("img");
      image.alt = file.name || "Image created with Zed";
      image.loading = "lazy";
      image.style.cssText = "width:100%;aspect-ratio:1;object-fit:contain;border-radius:12px;background:#f5f5f5;";
      const caption = document.createElement("p");
      caption.textContent = file.name;
      card.append(image, caption);
      grid.append(card);
      try {
        const previewResponse = await apiFetch("/api/library/" + encodeURIComponent(file.id) + "/preview");
        const preview = await parseResponse(previewResponse);
        if (previewResponse.ok && preview.ok) image.src = preview.url;
      } catch (error) {
        caption.textContent += " · Preview unavailable";
      }
    }
  } catch (error) {
    status.textContent = error.message || "Your image library is temporarily unavailable.";
  }
}

async function openLibraryView() {
  const content = document.createElement("div");
  const intro = document.createElement("p");
  intro.textContent = "Save files privately to your Zed account and access them across devices.";
  intro.style.color = "#707070";
  content.append(intro);
  const upload = document.createElement("button");
  upload.className = "zed-feature-action";
  upload.type = "button";
  upload.textContent = "＋ Upload a file";
  const picker = document.createElement("input");
  picker.type = "file";
  picker.accept = ".pdf,.txt,.csv,.json,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.webp,.gif";
  picker.hidden = true;
  const list = document.createElement("div");
  list.className = "zed-library-list";
  const status = document.createElement("p");
  status.className = "zed-library-status";
  status.textContent = "Loading saved files…";
  content.append(upload, picker, status, list);
  upload.addEventListener("click", () => picker.click());
  picker.addEventListener("change", async () => {
    const file = picker.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      status.textContent = "Choose a file smaller than 15 MB.";
      picker.value = "";
      return;
    }
    status.textContent = "Uploading " + file.name + "…";
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(new Error("The file could not be read."));
        reader.readAsDataURL(file);
      });
      const response = await apiFetch("/api/library", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, dataUrl })
      });
      const data = await parseResponse(response);
      if (!response.ok || !data.ok) throw new Error(data.error || "Upload failed.");
      status.textContent = "Saved " + file.name + " to your Library.";
      await refreshLibrary();
    } catch (error) {
      status.textContent = error.message || "Upload failed. Try again.";
    } finally {
      picker.value = "";
    }
  });
  async function refreshLibrary() {
    list.replaceChildren();
    try {
      const response = await apiFetch("/api/library");
      const data = await parseResponse(response);
      if (!response.ok || !data.ok) throw new Error(data.error || "Library unavailable.");
      const files = Array.isArray(data.files) ? data.files : [];
      status.textContent = files.length ? files.length + " saved file(s)" : "Your library is empty. Upload a file to get started.";
      for (const file of files) {
        const row = document.createElement("article");
        row.className = "zed-feature-card zed-library-row";
        const heading = document.createElement("h3");
        heading.textContent = file.name;
        const meta = document.createElement("p");
        meta.textContent = (file.contentType || "File") + " · " + formatFileSize(file.size) + " · " + new Date(file.createdAt).toLocaleDateString();
        const actions = document.createElement("div");
        actions.className = "zed-library-actions";
        const download = document.createElement("button");
        download.type = "button";
        download.className = "zed-feature-action";
        download.textContent = "Download";
        download.addEventListener("click", async () => {
          try {
            const result = await apiFetch("/api/library/" + encodeURIComponent(file.id) + "/download");
            const payload = await parseResponse(result);
            if (!result.ok || !payload.ok || !payload.url) throw new Error(payload.error || "Download unavailable.");
            window.open(payload.url, "_blank", "noopener");
          } catch (error) { status.textContent = error.message; }
        });
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "zed-library-delete";
        remove.textContent = "Delete";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Delete " + file.name + " from your Library?")) return;
          try {
            const result = await apiFetch("/api/library/" + encodeURIComponent(file.id), { method: "DELETE" });
            const payload = await parseResponse(result);
            if (!result.ok || !payload.ok || !payload.deleted) throw new Error(payload.error || "Delete failed.");
            await refreshLibrary();
          } catch (error) { status.textContent = error.message; }
        });
        actions.append(download, remove);
        row.append(heading, meta, actions);
        list.append(row);
      }
    } catch (error) {
      status.textContent = error.message || "Library could not be loaded.";
    }
  }
  openFeaturePanel("Library", content);
  await refreshLibrary();
}

function formatFileSize(bytes = 0) {
  const size = Number(bytes) || 0;
  if (size < 1024) return size + " B";
  if (size < 1024 * 1024) return (size / 1024).toFixed(1) + " KB";
  return (size / (1024 * 1024)).toFixed(1) + " MB";
}

async function loadProjects() {
  const requestUid = state.userId;
  const requestGeneration = state.authGeneration;
  if (!projectList || !requestUid || !state.firebaseUser || state.firebaseUser.uid !== requestUid) return;
  projectList.replaceChildren();
  const loading = document.createElement("div");
  loading.className = "sidebar-empty";
  loading.textContent = "Loading projects…";
  projectList.append(loading);
  try {
    const response = await apiFetch("/api/projects");
    const data = await parseResponse(response);
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    if (!response.ok || !data.ok) throw new Error(data.error || "Projects could not be loaded.");
    projectList.replaceChildren();
    const projects = Array.isArray(data.projects) ? data.projects : [];
    if (!projects.length) {
      const empty = document.createElement("div");
      empty.className = "sidebar-empty";
      empty.textContent = "Your projects will appear here.";
      projectList.append(empty);
      return;
    }
    for (const project of projects) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "project-link";
      const icon = document.createElement("span");
      icon.textContent = "▱";
      const label = document.createElement("span");
      label.textContent = project.name || "Untitled project";
      button.append(icon, label);
      button.addEventListener("click", () => openProjectView(project));
      projectList.append(button);
    }
  } catch (error) {
    if (state.authGeneration !== requestGeneration || state.userId !== requestUid) return;
    projectList.replaceChildren();
    const failed = document.createElement("div");
    failed.className = "sidebar-empty";
    failed.textContent = "Projects are temporarily unavailable. Try again.";
    projectList.append(failed);
    console.error("Project list error:", error);
  }
}
function openProjectView(project) {
  const content = document.createElement("div");
  content.append(featureCard(
    project.name || "Project",
    project.description || "Your project workspace.",
    "Start a chat about this project",
    () => {
      closeFeaturePanel();
      createNewChat().then(() => {
        messageInput.value = "I want to work on the project: " + (project.name || "this project") + ". ";
        messageInput.focus();
      });
    }
  ));
  openFeaturePanel(project.name || "Project", content);
}

async function createProjectFromPrompt() {
  if (!state.firebaseUser) return;
  const name = window.prompt("Name your new project");
  if (!name || !name.trim()) return;
  try {
    const response = await apiFetch("/api/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: name.trim(), description: "" })
    });
    const data = await parseResponse(response);
    if (!response.ok || !data.ok) throw new Error(data.error || "Project could not be created.");
    await loadProjects();
  } catch (error) {
    alert(error.message || "Project could not be created.");
  }
}

function openExploreView() {
  const content = document.createElement("div");
  content.append(
    featureCard("Writing and editing", "Draft, rewrite, proofread and improve messages or documents.", "Start writing", () => { closeFeaturePanel(); messageInput.value = "Help me write or edit: "; messageInput.focus(); }),
    featureCard("Study assistant", "Get explanations, guided lessons, summaries and practice questions.", "Start studying", () => { closeFeaturePanel(); messageInput.value = "Help me study: "; messageInput.focus(); }),
    featureCard("CV and cover letter maker", "Build a professional CV, tailor work experience and prepare job applications using details you provide.", "Create a CV", () => { closeFeaturePanel(); messageInput.value = "Help me create a professional CV. Ask me for the information you need: "; messageInput.focus(); }),
    featureCard("Business assistant", "Work through business ideas, planning, marketing and practical documents.", "Explore business", () => { closeFeaturePanel(); messageInput.value = "Help me with a business task: "; messageInput.focus(); }),
    featureCard("Research assistant", "Research a topic, compare evidence and organise findings. Ask for current sources when freshness matters.", "Start research", () => { closeFeaturePanel(); messageInput.value = "Research this topic and provide reliable sources: "; messageInput.focus(); }),
    featureCard("File analysis", "Upload supported documents, spreadsheets, code or images for analysis.", "Upload a file", () => { closeFeaturePanel(); fileInput?.click(); }),
    featureCard("Football analysis", "Ask about fixtures, results, team data and match analysis where reliable data is available.", "Analyse a match", () => { closeFeaturePanel(); messageInput.value = "Analyse this football match using available verified data: "; messageInput.focus(); })
  );
  openFeaturePanel("Explore Zed", content);
}

async function openZedPredictionHistoryView() {
  const content = document.createElement("div");
  const intro = document.createElement("p");
  intro.textContent = "Review your Zed prediction history, see recorded accuracy by competition and compare goal-market performance. Zed saves predictions only when the available evidence passes its checks.";
  intro.style.cssText = "color:#777;line-height:1.55;margin-bottom:14px;";
  const actions = document.createElement("div");
  actions.className = "zed-library-actions";
  const refreshButton = document.createElement("button");
  refreshButton.type = "button";
  refreshButton.className = "zed-feature-action";
  refreshButton.textContent = "Refresh";
  const analyseButton = document.createElement("button");
  analyseButton.type = "button";
  analyseButton.className = "zed-feature-action";
  analyseButton.textContent = "Analyse a match";
  analyseButton.addEventListener("click", () => {
    closeFeaturePanel();
    messageInput.value = "Analyse this football match using Zed's verified data and evidence checks: ";
    messageInput.focus();
  });
  actions.append(refreshButton, analyseButton);
  const notice = document.createElement("p");
  notice.className = "zed-library-status";
  notice.textContent = "Loading prediction history…";
  const stats = document.createElement("div");
  stats.style.cssText = "display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px;margin:14px 0;";
  const competitionHeading = document.createElement("h3");
  competitionHeading.textContent = "Performance by competition";
  competitionHeading.style.cssText = "font-size:15px;margin:18px 0 8px;";
  const competitions = document.createElement("div");
  competitions.className = "zed-library-list";
  const marketHeading = document.createElement("h3");
  marketHeading.textContent = "Goal-market performance";
  marketHeading.style.cssText = "font-size:15px;margin:18px 0 8px;";
  const markets = document.createElement("div");
  markets.className = "zed-library-list";
  const historyHeading = document.createElement("h3");
  historyHeading.textContent = "Prediction history";
  historyHeading.style.cssText = "font-size:15px;margin:18px 0 8px;";
  const filter = document.createElement("select");
  filter.setAttribute("aria-label", "Filter prediction history");
  filter.style.cssText = "width:100%;max-width:240px;padding:10px;border:1px solid var(--border-color,#d4d8df);border-radius:10px;background:var(--surface,#fff);color:inherit;margin-bottom:10px;";
  for (const [value, label] of [["all","All predictions"],["pending","Awaiting result"],["settled","Results recorded"]]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    filter.append(option);
  }
  const list = document.createElement("div");
  list.className = "zed-library-list";
  content.append(intro, actions, notice, stats, competitionHeading, competitions, marketHeading, markets, historyHeading, filter, list);
  openFeaturePanel("Zed Predictions", content);
  let records = [];
  let loading = false;

  function stat(label, value, detail) {
    const card = document.createElement("article");
    card.className = "zed-feature-card";
    card.style.cssText = "padding:14px;min-width:0;";
    const name = document.createElement("p");
    name.textContent = label;
    name.style.cssText = "font-size:12px;color:#777;margin-bottom:8px;";
    const metric = document.createElement("strong");
    metric.textContent = value;
    metric.style.cssText = "display:block;font-size:24px;line-height:1.2;overflow-wrap:anywhere;";
    const caption = document.createElement("p");
    caption.textContent = detail;
    caption.style.cssText = "font-size:11px;color:#888;margin-top:6px;line-height:1.4;";
    card.append(name, metric, caption);
    return card;
  }

  function renderHistory() {
    list.replaceChildren();
    const visible = records.filter(record =>
      filter.value === "all" ||
      (filter.value === "pending" && record.status === "PENDING_RESULT") ||
      (filter.value === "settled" && record.status === "SETTLED_MANUAL")
    );
    if (!visible.length) {
      const empty = document.createElement("p");
      empty.className = "zed-library-status";
      empty.textContent = records.length ? "There are no predictions in this filter." :
        "No verified predictions have been saved yet. Zed adds eligible predictions here automatically.";
      list.append(empty);
      return;
    }
    for (const record of visible) {
      const card = document.createElement("article");
      card.className = "zed-feature-card zed-library-row";
      const heading = document.createElement("h3");
      heading.textContent = (record.match?.homeTeam || "Home") + " vs " + (record.match?.awayTeam || "Away");
      const kickoff = new Date(record.match?.kickoffTime || "");
      const meta = document.createElement("p");
      meta.textContent = (record.match?.competition || "Competition not supplied") +
        (Number.isFinite(kickoff.getTime()) ? " · " + kickoff.toLocaleString() : "");
      const pick = document.createElement("p");
      const probability = Number(record.pick?.probability);
      pick.textContent = "Most-likely 1X2 pick: " + (record.pick?.label || "Not available") +
        (Number.isFinite(probability) ? " (" + probability.toFixed(1) + "%)" : "");
      const resultLabel = document.createElement("p");
      resultLabel.style.cssText = "font-size:12px;color:#777;margin-top:5px;";
      if (record.status === "SETTLED_MANUAL" && record.result) {
        resultLabel.textContent = "Final score: " + record.result.homeGoals + "–" + record.result.awayGoals +
          " · " + (record.result.correct ? "Correct pick" : "Incorrect pick") +
          " · Manually entered, not provider-verified";
      } else {
        resultLabel.textContent = "Awaiting final result";
      }
      card.append(heading, meta, pick, resultLabel);
      if (record.status === "PENDING_RESULT") {
        const unlockAt = kickoff.getTime() + 150 * 60 * 1000;
        if (Number.isFinite(unlockAt) && Date.now() >= unlockAt) {
          const form = document.createElement("form");
          form.style.cssText = "display:flex;flex-wrap:wrap;align-items:end;gap:8px;margin-top:14px;";
          const makeScoreField = (labelText, name) => {
            const wrap = document.createElement("label");
            wrap.style.cssText = "display:grid;gap:5px;font-size:12px;color:#777;";
            wrap.textContent = labelText;
            const input = document.createElement("input");
            input.type = "number";
            input.name = name;
            input.min = "0";
            input.max = "30";
            input.step = "1";
            input.required = true;
            input.inputMode = "numeric";
            input.setAttribute("aria-label", labelText);
            input.style.cssText = "width:88px;padding:10px;border:1px solid var(--border-color,#d4d8df);border-radius:9px;background:var(--surface,#fff);color:inherit;";
            wrap.append(input);
            return input;
          };
          const home = makeScoreField(record.match?.homeTeam || "Home", "homeGoals");
          const away = makeScoreField(record.match?.awayTeam || "Away", "awayGoals");
          const save = document.createElement("button");
          save.type = "submit";
          save.className = "zed-feature-action";
          save.textContent = "Record final score";
          form.append(home.parentElement, away.parentElement, save);
          form.addEventListener("submit", async event => {
            event.preventDefault();
            save.disabled = true;
            save.textContent = "Saving…";
            try {
              const response = await apiFetch("/api/zed/predictions/" + encodeURIComponent(record.id) + "/result", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ homeGoals: home.value, awayGoals: away.value })
              });
              const data = await parseResponse(response);
              if (!response.ok || !data.ok) throw new Error(data.error || "The score could not be saved.");
              await refresh();
              notice.textContent = "Final score saved. This result is marked as manually entered.";
            } catch (error) {
              notice.textContent = error.message || "The final score could not be saved.";
              save.disabled = false;
              save.textContent = "Record final score";
            }
          });
          card.append(form);
        } else {
          const waiting = document.createElement("p");
          waiting.style.cssText = "font-size:12px;color:#888;margin-top:10px;";
          waiting.textContent = "Final-score entry opens 150 minutes after scheduled kickoff.";
          card.append(waiting);
        }
      }
      list.append(card);
    }
  }

  async function refresh() {
    if (loading) return;
    loading = true;
    notice.textContent = "Loading prediction history…";
    refreshButton.disabled = true;
    try {
      const response = await apiFetch("/api/zed/predictions");
      const data = await parseResponse(response);
      if (!response.ok || !data.ok) throw new Error(data.error || "Prediction history is unavailable.");
      records = Array.isArray(data.predictions) ? data.predictions : [];
      const summary = data.summary || {};
      stats.replaceChildren(
        stat("Predictions", String(summary.total ?? records.length), "Evidence-backed predictions saved"),
        stat("Awaiting results", String(summary.pending ?? 0), "Not yet settled"),
        stat("Correct / incorrect", String(summary.correct ?? 0) + " / " + String(summary.incorrect ?? 0), "From recorded scores"),
        stat("Recorded accuracy", summary.accuracyPercent == null ? "—" : Number(summary.accuracyPercent).toFixed(1) + "%", "Manual results; not independently verified")
      );
      competitions.replaceChildren();
      const leagueRows = Array.isArray(summary.byCompetition) ? summary.byCompetition : [];
      if (!leagueRows.length) {
        const empty = document.createElement("p");
        empty.className = "zed-library-status";
        empty.textContent = "Competition accuracy appears after scores have been recorded.";
        competitions.append(empty);
      } else {
        for (const row of leagueRows) {
          const item = document.createElement("div");
          item.className = "zed-feature-card";
          const name = document.createElement("strong");
          name.textContent = row.competition;
          const value = document.createElement("p");
          value.textContent = row.accuracyPercent.toFixed(1) + "% · " + row.correct + " correct from " + row.settled;
          item.append(name, value);
          competitions.append(item);
        }
      }
      markets.replaceChildren();
      for (const [key, label] of [["total15","Over / under 1.5 goals"],["total25","Over / under 2.5 goals"],["total35","Over / under 3.5 goals"],["btts","Both teams to score"]]) {
        const item = document.createElement("div");
        item.className = "zed-feature-card";
        const name = document.createElement("strong");
        name.textContent = label;
        const metric = summary.markets?.[key] || { settled: 0, correct: 0, accuracyPercent: null };
        const value = document.createElement("p");
        value.textContent = metric.accuracyPercent == null ? "No settled records yet" :
          metric.accuracyPercent.toFixed(1) + "% · " + metric.correct + " correct from " + metric.settled;
        item.append(name, value);
        markets.append(item);
      }
      notice.textContent = records.length + " saved prediction(s). Results entered here are user-reported, not independently verified.";
      renderHistory();
    } catch (error) {
      notice.textContent = error.message || "Your prediction tracker could not be loaded.";
    } finally {
      loading = false;
      refreshButton.disabled = false;
    }
  }
  refreshButton.addEventListener("click", refresh);
  filter.addEventListener("change", renderHistory);
  await refresh();
}

function toLocalDateTimeInput(date) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

async function openScheduledView() {
  const content = document.createElement("div");
  const intro = document.createElement("p");
  intro.textContent = "Create reminders and manage upcoming tasks. In this version, alerts are checked while Zed is open; device push notifications when the app is closed are not yet configured.";
  intro.style.color = "#707070";
  const permissionButton = document.createElement("button");
  permissionButton.type = "button";
  permissionButton.className = "zed-library-delete";
  permissionButton.textContent = ("Notification" in window && Notification.permission === "granted")
    ? "Notifications enabled"
    : "Enable browser notifications";
  permissionButton.disabled = !("Notification" in window) || Notification.permission === "granted";
  permissionButton.addEventListener("click", async () => {
    if (!("Notification" in window)) {
      status.textContent = "This browser does not support notifications. Zed can still show in-app reminder alerts while open.";
      return;
    }
    const permission = await Notification.requestPermission();
    permissionButton.textContent = permission === "granted" ? "Notifications enabled" : "Notifications not enabled";
    permissionButton.disabled = permission === "granted";
    status.textContent = permission === "granted"
      ? "Browser notifications are enabled for reminders while Zed is open."
      : "Notification permission was not granted. In-app alerts will still appear while Zed is open.";
  });
  const form = document.createElement("form");
  form.className = "zed-schedule-form";
  const title = document.createElement("input");
  title.type = "text";
  title.maxLength = 160;
  title.required = true;
  title.placeholder = "What should Zed remind you about?";
  const due = document.createElement("input");
  due.type = "datetime-local";
  due.required = true;
  due.min = toLocalDateTimeInput(new Date(Date.now() + 60000));
  due.value = toLocalDateTimeInput(new Date(Date.now() + 60 * 60000));
  const notes = document.createElement("textarea");
  notes.rows = 2;
  notes.maxLength = 1000;
  notes.placeholder = "Notes (optional)";
  const submit = document.createElement("button");
  submit.type = "submit";
  submit.className = "zed-feature-action";
  submit.textContent = "＋ Create reminder";
  form.append(title, due, notes, submit);
  const status = document.createElement("p");
  status.className = "zed-library-status";
  const list = document.createElement("div");
  list.className = "zed-scheduled-list";
  content.append(intro, permissionButton, form, status, list);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    submit.disabled = true;
    status.textContent = "Saving reminder…";
    try {
      const response = await apiFetch("/api/scheduled", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.value.trim(), notes: notes.value.trim(), dueAt: new Date(due.value).toISOString() })
      });
      const data = await parseResponse(response);
      if (!response.ok || !data.ok) throw new Error(data.error || "Reminder could not be saved.");
      title.value = "";
      notes.value = "";
      status.textContent = "Reminder saved.";
      await refreshScheduled();
    } catch (error) {
      status.textContent = error.message || "Reminder could not be saved.";
    } finally {
      submit.disabled = false;
    }
  });

  async function refreshScheduled() {
    list.replaceChildren();
    try {
      const response = await apiFetch("/api/scheduled");
      const data = await parseResponse(response);
      if (!response.ok || !data.ok) throw new Error(data.error || "Scheduled tasks unavailable.");
      const tasks = Array.isArray(data.tasks) ? data.tasks : [];
      const active = tasks.filter(task => task.status !== "completed");
      status.textContent = active.length + " upcoming · " + (tasks.length - active.length) + " completed";
      for (const task of tasks) {
        const row = document.createElement("article");
        row.className = "zed-feature-card zed-scheduled-row";
        const heading = document.createElement("h3");
        heading.textContent = task.title;
        const meta = document.createElement("p");
        meta.textContent = new Date(task.dueAt).toLocaleString() + " · " + (task.status === "completed" ? "Completed" : "Scheduled");
        row.append(heading, meta);
        if (task.notes) {
          const detail = document.createElement("p");
          detail.textContent = task.notes;
          row.append(detail);
        }
        const actions = document.createElement("div");
        actions.className = "zed-library-actions";
        if (task.status !== "completed") {
          const done = document.createElement("button");
          done.type = "button";
          done.className = "zed-feature-action";
          done.textContent = "Mark complete";
          done.addEventListener("click", async () => {
            try {
              const result = await apiFetch("/api/scheduled/" + encodeURIComponent(task.id), {
                method: "PATCH", headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: "completed" })
              });
              const payload = await parseResponse(result);
              if (!result.ok || !payload.ok) throw new Error(payload.error || "Could not update reminder.");
              await refreshScheduled();
            } catch (error) { status.textContent = error.message; }
          });
          actions.append(done);
        }
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "zed-library-delete";
        remove.textContent = "Delete";
        remove.addEventListener("click", async () => {
          if (!window.confirm("Delete this reminder?")) return;
          try {
            const result = await apiFetch("/api/scheduled/" + encodeURIComponent(task.id), { method: "DELETE" });
            const payload = await parseResponse(result);
            if (!result.ok || !payload.ok || !payload.deleted) throw new Error(payload.error || "Could not delete reminder.");
            await refreshScheduled();
          } catch (error) { status.textContent = error.message; }
        });
        actions.append(remove);
        row.append(actions);
        list.append(row);
      }
    } catch (error) {
      status.textContent = error.message || "Scheduled tasks could not be loaded.";
    }
  }
  openFeaturePanel("Scheduled", content);
  await refreshScheduled();
}

let scheduledCheckInProgress = false;
async function checkDueScheduledTasks() {
  if (!state.firebaseUser || scheduledCheckInProgress) return;
  scheduledCheckInProgress = true;
  try {
    const response = await apiFetch("/api/scheduled");
    const data = await parseResponse(response);
    if (!response.ok || !data.ok) return;
    const dueTasks = (data.tasks || []).filter(task =>
      task.status === "scheduled" && !task.notifiedAt && Number(task.dueAt) <= Date.now()
    );
    for (const task of dueTasks) {
      const message = "Zed reminder: " + task.title;
      if ("Notification" in window && Notification.permission === "granted") {
        new Notification("Zed reminder", { body: message });
      } else {
        const notice = document.createElement("div");
        notice.className = "zed-reminder-toast";
        notice.textContent = message;
        document.body.append(notice);
        window.setTimeout(() => notice.remove(), 12000);
      }
      await apiFetch("/api/scheduled/" + encodeURIComponent(task.id), {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notified: true })
      });
    }
  } catch (error) {
    console.warn("Scheduled reminder check failed:", error.message);
  } finally {
    scheduledCheckInProgress = false;
  }
}


document.querySelectorAll("[data-zed-view]").forEach(button => {
  button.addEventListener("click", () => {
    const view = button.dataset.zedView;
    closeSidebar();
    if (view === "images") openImagesView();
    else if (view === "library") openLibraryView();
    else if (view === "projects") {
      const content = document.createElement("div");
      content.append(featureCard("Your projects", "Create and organise workspaces using Zed's existing project service.", "Create project", createProjectFromPrompt));
      openFeaturePanel("Projects", content);
      loadProjects();
    } else if (view === "scheduled") openScheduledView();
    else if (view === "predictions") openZedPredictionHistoryView();
    else if (view === "explore") openExploreView();
  });
});

sidebarSearchToggle?.addEventListener("click", () => {
  sidebarSearchWrap?.classList.toggle("open");
  if (sidebarSearchWrap?.classList.contains("open")) chatSearchInput?.focus();
});
chatSearchInput?.addEventListener("input", () => {
  const query = chatSearchInput.value.trim().toLowerCase();
  recentChats?.querySelectorAll(".recent-chat").forEach(item => {
    item.hidden = !item.textContent.toLowerCase().includes(query);
  });
});
seeAllChatsBtn?.addEventListener("click", () => {
  showAllChats = !showAllChats;
  recentChats?.classList.toggle("show-all", showAllChats);
  seeAllChatsBtn.textContent = showAllChats ? "Show less" : "See all";
});
addProjectBtn?.addEventListener("click", createProjectFromPrompt);

document.getElementById("upgradeBtn")?.addEventListener("click", () => {
  const content = document.createElement("div");
  content.append(featureCard(
    "Zed plans",
    "The upgrade screen is ready as a navigation entry, but subscription plans, billing and payment processing are not connected in this project yet. No payment will be requested here.",
    null,
    null
  ));
  openFeaturePanel("Upgrade", content);
});

document.querySelectorAll("[data-zed-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    messageInput.value = button.dataset.zedPrompt || "";
    messageInput.focus();
    messageInput.setSelectionRange(messageInput.value.length, messageInput.value.length);
  });
});

document.querySelector('[data-zed-action="image"]')?.addEventListener("click", () => {
  const prompt = window.prompt("Describe the image you want Zed to create:");
  if (!prompt || !prompt.trim()) return;
  messageInput.value = prompt.trim();
  createImage();
});

if (!window.__zedScheduledReminderTimer) {
  window.__zedScheduledReminderTimer = window.setInterval(checkDueScheduledTasks, 30000);
}

// ============================================================
// START
// ============================================================
async function initialize() {
  createAuthScreen();
  createAccountPanel();
  createSettingsPanel();
  createMenuBackdrop();
  showAuth();
  try {
    await initializeFirebase();
    setupAuthButtons();
    setupAuthListener();
  } catch (error) {
    console.error(
      "Firebase initialization failed:",
      error
    );
    showAuthMessage(
      "Zed could not connect to the account system."
    );
  }
}
initialize();
