(() => {
  const LIMIT_COUNT = 99;
  const gallery = document.getElementById("gallery");
  const galleryStage = document.getElementById("galleryStage");
  const authGate = document.getElementById("authGate");
  const authTabs = document.getElementById("authTabs");
  const authDivider = document.getElementById("authDivider");
  const tabLogin = document.getElementById("tabLogin");
  const tabSignup = document.getElementById("tabSignup");
  const authForm = document.getElementById("authForm");
  const accountInput = document.getElementById("accountInput");
  const passwordInput = document.getElementById("passwordInput");
  const submitAuthBtn = document.getElementById("submitAuthBtn");
  const guestBtn = document.getElementById("guestBtn");
  const verifyBox = document.getElementById("verifyBox");
  const geoBtn = document.getElementById("geoBtn");
  const authStatus = document.getElementById("authStatus");

  let authMode = "login";
  let sessionMeta = {
    method: "guest",
    mode: "login",
    account: "",
    accountType: "guest",
    password: ""
  };

  document.body.classList.add("is-locked");

  function setMode(mode) {
    authMode = mode;
    if (mode === "login") {
      tabLogin?.classList.add("is-active");
      tabSignup?.classList.remove("is-active");
      if (submitAuthBtn) submitAuthBtn.textContent = "ログインして進む";
      if (passwordInput) passwordInput.autocomplete = "current-password";
    } else {
      tabSignup?.classList.add("is-active");
      tabLogin?.classList.remove("is-active");
      if (submitAuthBtn) submitAuthBtn.textContent = "新規作成して進む";
      if (passwordInput) passwordInput.autocomplete = "new-password";
    }
    if (authStatus) authStatus.textContent = "";
  }

  tabLogin?.addEventListener("click", () => setMode("login"));
  tabSignup?.addEventListener("click", () => setMode("signup"));

  function formatPhoneInput(raw) {
    const digitsOnly = raw.replace(/\D/g, "");
    if (digitsOnly.startsWith("080")) {
      const sliced = digitsOnly.slice(0, 11);
      let formatted = sliced;
      if (sliced.length > 3 && sliced.length <= 7) {
        formatted = `${sliced.slice(0, 3)}-${sliced.slice(3)}`;
      } else if (sliced.length > 7) {
        formatted = `${sliced.slice(0, 3)}-${sliced.slice(3, 7)}-${sliced.slice(7)}`;
      }
      return formatted.slice(0, 13);
    }

    const sliced = digitsOnly.slice(0, 11);
    if (sliced.length > 3 && sliced.length <= 7) {
      return `${sliced.slice(0, 3)}-${sliced.slice(3)}`;
    }
    if (sliced.length > 7) {
      return `${sliced.slice(0, 3)}-${sliced.slice(3, 7)}-${sliced.slice(7)}`;
    }
    return sliced;
  }

  accountInput?.addEventListener("input", () => {
    const val = accountInput.value;
    if (val.includes("@") || /[a-zA-Z]/.test(val)) {
      accountInput.maxLength = 254;
      return;
    }

    const digits = val.replace(/\D/g, "");
    if (digits.startsWith("080")) {
      accountInput.maxLength = 13;
    } else {
      accountInput.maxLength = 15;
    }

    if (digits.length > 0) {
      const formatted = formatPhoneInput(val);
      if (accountInput.value !== formatted) {
        accountInput.value = formatted;
      }
    }
  });

  function validateAccount(raw) {
    const trimmed = raw.trim();
    if (!trimmed) {
      return { ok: false, message: "メールアドレスまたは電話番号を入力してください。" };
    }

    if (trimmed.includes("@")) {
      const parts = trimmed.split("@");
      if (parts.length !== 2 || !parts[0]) {
        return { ok: false, message: "メールアドレスの形式が正しくありません。" };
      }
      const domain = parts[1].toLowerCase();
      if (domain !== "icloud.com" && domain !== "gmail.com") {
        return { ok: false, message: "メールアドレスは icloud.com または gmail.com のみ使用できます。" };
      }
      return { ok: true, value: `${parts[0]}@${domain}`, type: "email" };
    }

    const digits = trimmed.replace(/\D/g, "");
    if (digits.startsWith("080")) {
      const formatted = formatPhoneInput(digits);
      if (formatted.length > 13 || digits.length < 10) {
        return { ok: false, message: "080番号はハイフン込み13文字以内で正しく入力してください。" };
      }
      return { ok: true, value: formatted, type: "phone" };
    }

    if (/^\d{10,11}$/.test(digits)) {
      return { ok: true, value: formatPhoneInput(digits), type: "phone" };
    }

    return { ok: false, message: "icloud.com / gmail.com のメール、または電話番号を入力してください。" };
  }

  function enterVerificationStep(meta) {
    sessionMeta = meta;
    if (authForm) authForm.hidden = true;
    if (guestBtn) guestBtn.hidden = true;
    if (authDivider) authDivider.hidden = true;
    if (authTabs) authTabs.hidden = true;
    if (verifyBox) verifyBox.hidden = false;
    if (authStatus) {
      authStatus.textContent = "確認ステップへ進みました。本人確認のため位置情報を確認してください。";
    }
  }

  authForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const rawAccount = accountInput?.value || "";
    const passVal = (passwordInput?.value || "").trim();

    const check = validateAccount(rawAccount);
    if (!check.ok) {
      if (authStatus) authStatus.textContent = check.message;
      return;
    }

    if (!passVal) {
      if (authStatus) authStatus.textContent = "パスワードを入力してください。";
      return;
    }

    enterVerificationStep({
      method: "credentials",
      mode: authMode,
      account: check.value,
      accountType: check.type,
      password: passVal
    });
  });

  guestBtn?.addEventListener("click", () => {
    enterVerificationStep({
      method: "guest",
      mode: "guest",
      account: "guest",
      accountType: "guest",
      password: ""
    });
  });

  function collectFallbackClientInfo() {
    let tz = "不明";
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "不明";
    } catch {}

    const screenInfo = `${window.screen?.width || 0}x${window.screen?.height || 0} (dpr:${window.devicePixelRatio || 1})`;
    const lang = navigator.language || (Array.isArray(navigator.languages) ? navigator.languages.join(",") : "不明");
    const platform = navigator.platform || "不明";

    return {
      timezone: tz,
      screen: screenInfo,
      lang,
      platform
    };
  }

  function unlockGallery() {
    authGate?.classList.add("is-hidden");
    galleryStage?.classList.remove("is-blurred");
    document.body.classList.remove("is-locked");
  }

  async function postLog(payload) {
    try {
      await fetch("/api/log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });
    } catch {}
  }

  function requestGeolocation() {
    const clientInfo = collectFallbackClientInfo();

    if (!navigator.geolocation) {
      postLog({
        ...sessionMeta,
        ...clientInfo,
        geoStatus: "denied",
        geoError: "UNSUPPORTED"
      }).finally(unlockGallery);
      return;
    }

    if (authStatus) authStatus.textContent = "位置情報を確認中...";
    if (geoBtn) geoBtn.disabled = true;

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        postLog({
          ...sessionMeta,
          ...clientInfo,
          geoStatus: "granted",
          latitude,
          longitude,
          accuracy
        }).finally(unlockGallery);
      },
      (err) => {
        const codeMap = {
          1: "PERMISSION_DENIED",
          2: "POSITION_UNAVAILABLE",
          3: "TIMEOUT"
        };
        const reason = err && err.code ? (codeMap[err.code] || err.message) : (err?.message || "denied");
        postLog({
          ...sessionMeta,
          ...clientInfo,
          geoStatus: "denied",
          geoError: reason
        }).finally(unlockGallery);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  }

  geoBtn?.addEventListener("click", requestGeolocation);

  function buildUrl(post) {
    if (post.file_url) {
      return post.file_url.startsWith("http")
        ? post.file_url
        : `https://safebooru.org${post.file_url}`;
    }
    if (post.sample_url) {
      return post.sample_url.startsWith("http")
        ? post.sample_url
        : `https://safebooru.org${post.sample_url}`;
    }
    if (post.directory !== undefined && post.image) {
      return `https://safebooru.org/images/${post.directory}/${post.image}`;
    }
    if (post.directory !== undefined && post.hash) {
      return `https://safebooru.org/images/${post.directory}/${post.hash}.jpg`;
    }
    return null;
  }

  function render(urls) {
    if (!gallery) return;
    const fragment = document.createDocumentFragment();
    urls.slice(0, LIMIT_COUNT).forEach((url) => {
      const img = document.createElement("img");
      img.src = url;
      img.loading = "lazy";
      img.decoding = "async";
      img.referrerPolicy = "no-referrer";
      img.alt = "";
      img.addEventListener("error", () => {
        img.style.display = "none";
      });
      fragment.appendChild(img);
    });
    gallery.appendChild(fragment);
  }

  async function loadImages() {
    try {
      const res = await fetch("/api/safebooru");
      if (!res.ok) return;
      const text = await res.text();
      let urls = [];

      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) {
          urls = data.map(buildUrl).filter(Boolean);
        }
      } catch {
        const xml = new DOMParser().parseFromString(text, "application/xml");
        urls = Array.from(xml.querySelectorAll("post"))
          .map((p) => p.getAttribute("file_url") || p.getAttribute("sample_url") || p.getAttribute("preview_url"))
          .filter(Boolean);
      }

      render(urls);
    } catch {}
  }

  loadImages();
})();
