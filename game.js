(() => {
  "use strict";

  const canvas = document.getElementById("game-canvas");
  const ctx = canvas.getContext("2d");
  const touchPointers = new Map();
  const directionKeys = { up: "arrowup", down: "arrowdown", left: "arrowleft", right: "arrowright" };
  const W = 960;
  const H = 600;
  const HEARTS = 5;
  const FLOWER_POINTS = 15;
  const PENDING_SIGNUP_KEY = "flowerGardenDashPendingSignup";
  const SIGNUP_RESEND_COOLDOWN_SECONDS = 100;
  const GARDEN_STAGES = [
    { threshold: 0, name: "Base Garden", sky: ["#8BBFE5", "#B5D9F0", "#DCEFE5", "#D5E5C5"], tint: "#FFFFFF", tintAlpha: 0 },
    { threshold: 1000, name: "Golden Meadow", sky: ["#E5C5A3", "#F0D3B0", "#F3E2CB", "#DFE0B7"], tint: "#FFE1A8", tintAlpha: .14 },
    { threshold: 5000, name: "Twilight Blossom", sky: ["#AFA7C9", "#C5B8D1", "#E7CEDB", "#9EA8C6"], tint: "#817BA8", tintAlpha: .2 },
    { threshold: 10000, name: "Starlit Fairy Glade", sky: ["#454A79", "#555F91", "#8B91B8", "#7786A4"], tint: "#6878A8", tintAlpha: .25 },
    { threshold: 15000, name: "Final Celestial Garden", sky: ["#BD93A8", "#D5B0B5", "#C7E4D2", "#B5D5BE"], tint: "#F0C9B6", tintAlpha: .19 }
  ];
  const GARDEN_TRANSITION_SECONDS = 2.8;
  const spriteFiles = {
    idle: ["girl_sprite_idle.png", 960, 1080, 2],
    walk: ["girl_sprite_walk.png", 960, 1080, 3],
    hurt: ["girl_sprite_hurt.png", 960, 1080, 1],
    flower: ["flower_sprite_idle.png", 50, 50, 2],
    bee: ["bee_sprite_idle.png", 50, 50, 2]
  };
  const sprites = {};

  for (const [name, [file]] of Object.entries(spriteFiles)) {
    const image = new Image();
    image.src = `assets/${file}`;
    sprites[name] = image;
  }

  const ui = {
    score: document.getElementById("score"),
    hearts: document.getElementById("hearts"),
    best: document.getElementById("best-score"),
    menuBest: document.getElementById("menu-best"),
    pauseButton: document.getElementById("pause-button"),
    menu: document.getElementById("menu-screen"),
    stage: document.getElementById("game-stage"),
    touchControls: document.getElementById("touch-controls"),
    pause: document.getElementById("pause-screen"),
    gameover: document.getElementById("gameover-screen"),
    how: document.getElementById("how-screen"),
    account: document.getElementById("account-screen"),
    finalScore: document.getElementById("final-score"),
    finalBest: document.getElementById("final-best"),
    newBest: document.getElementById("new-best"),
    sound: document.getElementById("sound-button"),
    soundState: document.getElementById("sound-state"),
    gameToast: document.getElementById("game-toast"),
    accountTitle: document.getElementById("account-title"),
    accountLink: document.getElementById("account-link"),
    menuAccountStatus: document.getElementById("menu-account-status"),
    menuAccountCopy: document.getElementById("menu-account-copy"),
    authPanel: document.getElementById("auth-panel"),
    profilePanel: document.getElementById("profile-panel"),
    accountEmail: document.getElementById("account-email"),
    profileNickname: document.getElementById("profile-nickname"),
    authEmail: document.getElementById("auth-email"),
    signupNickname: document.getElementById("signup-nickname"),
    signupEmail: document.getElementById("signup-email"),
    signupPassword: document.getElementById("signup-password"),
    signupPasswordRepeat: document.getElementById("signup-password-repeat"),
    verifyAccountButton: document.getElementById("verify-account-button"),
    resendSignupButton: document.getElementById("resend-signup-button"),
    cancelSignupButton: document.getElementById("cancel-signup-button"),
    signupVerificationStatus: document.getElementById("signup-verification-status"),
    createAccountButton: document.getElementById("email-signup-button"),
    cloudBestScore: document.getElementById("cloud-best-score"),
    accountFeedback: document.getElementById("account-feedback"),
    loginView: document.getElementById("login-view"),
    signupView: document.getElementById("signup-view"),
    recoveryRequestView: document.getElementById("recovery-request-view"),
    recoveryUpdateView: document.getElementById("recovery-update-view"),
    googleSigninButtons: document.querySelectorAll(".button-google"),
    emailAuthForm: document.getElementById("email-auth-form"),
    emailSignupForm: document.getElementById("email-signup-form"),
    recoveryRequestForm: document.getElementById("recovery-request-form"),
    recoveryUpdateForm: document.getElementById("recovery-update-form"),
    sendRecoveryButton: document.getElementById("send-recovery-button"),
    recoveryResendWrap: document.getElementById("recovery-resend-wrap"),
    resendRecoveryButton: document.getElementById("resend-recovery-button"),
    profileForm: document.getElementById("profile-form"),
    signoutButton: document.getElementById("signout-button"),
    guestContinue: document.getElementById("account-ok-button")
  };

  const clouds = [
    { x: 90, y: 80, s: 1.05, speed: 5 },
    { x: 385, y: 125, s: .72, speed: 3 },
    { x: 725, y: 72, s: .9, speed: 4 }
  ];
  const flowerSpots = [
    { x: 168, y: 489 }, { x: 245, y: 436 }, { x: 312, y: 526 },
    { x: 390, y: 455 }, { x: 488, y: 475 }, { x: 560, y: 540 },
    { x: 632, y: 432 }, { x: 718, y: 520 }, { x: 804, y: 438 },
    { x: 878, y: 460 }, { x: 280, y: 452 }, { x: 694, y: 422 }
  ];
  const bees = [
    { x: 720, y: 230, anchorX: 720, drift: 1, phase: .3, ampX: 120, ampY: 108, direction: 1 },
    { x: 365, y: 285, anchorX: 365, drift: -1, phase: 2.4, ampX: 95, ampY: 92, direction: 1 },
    { x: 820, y: 340, anchorX: 820, drift: .8, phase: 4.1, ampX: 60, ampY: 78, direction: 1 }
  ];
  const beeBaseHeights = [230, 285, 340];
  const keys = new Set();
  const player = { x: 150, y: 550, facing: 1, walkClock: 0, hurtFor: 0, invulnerable: 0, moving: false };
  const verticalBounds = { min: 192, max: 584 };
  let flowers = [];
  let state = "menu";
  let score = 0;
  let hearts = HEARTS;
  let best = readBest();
  let newBestThisRun = false;
  let muted = false;
  let audioContext = null;
  let masterGain = null;
  let musicBusGain = null;
  let effectsBusGain = null;
  let musicTrackGain = null;
  let musicTrackName = null;
  let musicScheduler = null;
  let musicBarIndex = 0;
  let nextMusicBarAt = 0;
  const musicTracks = {
    menu: {
      bpm: 76,
      chords: [
        [261.63, 329.63, 392, 493.88],
        [196, 246.94, 293.66, 392],
        [220, 261.63, 329.63, 392],
        [174.61, 220, 261.63, 329.63]
      ],
      melody: [
        [523.25, null, 587.33, null, 659.25, null, 587.33, null],
        [493.88, null, 587.33, null, 659.25, null, 587.33, null],
        [523.25, null, 659.25, null, 783.99, null, 659.25, null],
        [587.33, null, 523.25, null, 493.88, null, 523.25, null]
      ]
    },
    gameplay: {
      bpm: 70,
      chords: [
        [220, 261.63, 329.63, 392],
        [174.61, 220, 261.63, 349.23],
        [196, 246.94, 293.66, 392],
        [146.83, 196, 220, 261.63]
      ],
      melody: [
        [440, null, 523.25, null, 493.88, null, 392, null],
        [440, null, 523.25, null, 587.33, null, 523.25, null],
        [392, null, 493.88, null, 587.33, null, 493.88, null],
        [349.23, null, 392, null, 440, null, 392, null]
      ]
    }
  };
  let elapsed = 0;
  let lastTime = 0;
  let beeClock = 0;
  let runElapsed = 0;
  let cameraX = 0;
  let randomSeed = 5729;
  let heartSpawnAt = null;
  let heartPickup = null;
  let activeGardenTier = 0;
  let fromGardenTier = 0;
  let gardenTransitionAt = 0;
  let gameToastUntil = 0;
  let supabaseClient = null;
  let authUser = null;
  let currentProfile = null;
  let accountView = "login";
  let isPasswordRecovery = false;
  let pendingSignup = null;
  let signupAuthEventsSuppressed = false;
  let signupResendInterval = null;
  let signupResendSeconds = SIGNUP_RESEND_COOLDOWN_SECONDS;
  let recoveryResendInterval = null;
  let recoveryResendSeconds = 300;
  let authRevision = 0;
  let bestSyncInProgress = false;
  let previousBeePositions = bees.map(bee => ({ x: bee.x, y: bee.y }));

  function readBest() {
    try {
      return Math.max(0, Number(localStorage.getItem("flowerGardenDashBest")) || 0);
    } catch (error) {
      return 0;
    }
  }

  function saveBest() {
    persistBestLocally();
    void syncBestScore();
  }

  function persistBestLocally() {
    try {
      localStorage.setItem("flowerGardenDashBest", String(best));
    } catch (error) {
      // The game remains playable when browser storage is unavailable.
    }
  }

  function setAccountFeedback(message, success = false) {
    ui.accountFeedback.textContent = message;
    ui.accountFeedback.classList.toggle("success", success);
  }

  function getPendingSignup() {
    if (pendingSignup) return pendingSignup;
    try {
      const saved = JSON.parse(localStorage.getItem(PENDING_SIGNUP_KEY) || "null");
      if (saved && typeof saved.email === "string" && typeof saved.nickname === "string") {
        pendingSignup = saved;
      }
    } catch (error) {
      setAccountFeedback(`Couldn't restore your pending signup: ${getAuthErrorMessage(error)}`);
    }
    return pendingSignup;
  }

  function persistPendingSignup() {
    try {
      localStorage.setItem(PENDING_SIGNUP_KEY, JSON.stringify(pendingSignup));
      return true;
    } catch (error) {
      setAccountFeedback(`Couldn't save your pending signup in this browser: ${getAuthErrorMessage(error)}`);
      return false;
    }
  }

  function clearPendingSignup() {
    try {
      localStorage.removeItem(PENDING_SIGNUP_KEY);
      pendingSignup = null;
      return true;
    } catch (error) {
      setAccountFeedback(`Couldn't clear pending signup details: ${getAuthErrorMessage(error)}`);
      return false;
    }
  }

  function setAccountView(view) {
    accountView = view;
    ui.loginView.classList.toggle("hidden", view !== "login");
    ui.signupView.classList.toggle("hidden", view !== "signup");
    ui.recoveryRequestView.classList.toggle("hidden", view !== "recovery-request");
    ui.recoveryUpdateView.classList.toggle("hidden", view !== "recovery-update");
    if (view === "recovery-update") ui.accountTitle.textContent = "Reset your password";
    else if (!authUser) ui.accountTitle.textContent = "Garden account";
  }

  function hasPasswordRecoveryCallback() {
    const queryParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    return queryParams.get("type") === "recovery" || hashParams.get("type") === "recovery";
  }

  function getAuthErrorMessage(error) {
    return error && error.message ? error.message : "Something went wrong. Please try again.";
  }

  async function loadOrCreateProfile(user, displayNameOverride = null) {
    const columns = "id, display_name, best_score, updated_at";
    async function applyDisplayNameOverride(profile) {
      if (displayNameOverride === null || profile.display_name === displayNameOverride) return profile;
      const { data: updated, error: updateError } = await supabaseClient
        .from("profiles")
        .update({
          display_name: displayNameOverride,
          updated_at: new Date().toISOString()
        })
        .eq("id", user.id)
        .select(columns)
        .single();
      if (updateError) throw updateError;
      return updated;
    }

    const { data: existing, error: readError } = await supabaseClient
      .from("profiles")
      .select(columns)
      .eq("id", user.id)
      .maybeSingle();
    if (readError) throw readError;
    if (existing) return applyDisplayNameOverride(existing);

    const metadata = user.user_metadata || {};
    const displayName = displayNameOverride !== null
      ? displayNameOverride
      : metadata.nickname || metadata.full_name || metadata.name || null;
    const { data: created, error: insertError } = await supabaseClient
      .from("profiles")
      .insert({
        id: user.id,
        display_name: displayName,
        best_score: 0,
        updated_at: new Date().toISOString()
      })
      .select(columns)
      .single();
    if (!insertError) return created;
    if (insertError.code !== "23505") throw insertError;

    const { data: racedProfile, error: rereadError } = await supabaseClient
      .from("profiles")
      .select(columns)
      .eq("id", user.id)
      .maybeSingle();
    if (rereadError) throw rereadError;
    if (racedProfile) return applyDisplayNameOverride(racedProfile);
    throw insertError;
  }

  async function handleAuthUser(user) {
    const revision = ++authRevision;
    authUser = user || null;
    currentProfile = null;
    const savedSignup = authUser ? getPendingSignup() : null;
    const emailConfirmed = authUser && (authUser.email_confirmed_at || authUser.confirmed_at);
    const isSignupCompletion = Boolean(
      savedSignup
      && emailConfirmed
      && authUser.email
      && authUser.email.toLowerCase() === savedSignup.email.toLowerCase()
    );
    const showAuthPanel = !authUser || isPasswordRecovery || isSignupCompletion;
    ui.authPanel.classList.toggle("hidden", !showAuthPanel);
    ui.profilePanel.classList.toggle("hidden", !authUser || isPasswordRecovery || isSignupCompletion);
    ui.guestContinue.classList.toggle("hidden", Boolean(authUser));
    ui.accountLink.textContent = authUser ? "Profile" : "Log in / Sign up";
    ui.menuAccountStatus.textContent = authUser ? "Signed in" : "Playing as a guest";
    ui.menuAccountCopy.textContent = authUser ? "· Best score syncs to your profile." : "· Want to save your score?";
    ui.accountTitle.textContent = isSignupCompletion
      ? "Email verified"
      : authUser && !isPasswordRecovery ? "Your garden profile" : "Garden account";
    if (isPasswordRecovery && authUser) {
      setAccountView("recovery-update");
      setAccountFeedback("Choose a new password to finish resetting your account.");
      showOnly("account");
      return;
    }
    if (isSignupCompletion) {
      clearInterval(signupResendInterval);
      signupResendInterval = null;
      ui.signupNickname.value = savedSignup.nickname;
      ui.signupEmail.value = authUser.email;
      ui.signupPassword.value = "";
      ui.signupPasswordRepeat.value = "";
      ui.signupNickname.disabled = false;
      setSignupFieldsDisabled(true);
      ui.verifyAccountButton.disabled = true;
      ui.verifyAccountButton.textContent = "Email verified";
      ui.resendSignupButton.classList.add("hidden");
      ui.cancelSignupButton.classList.add("hidden");
      ui.createAccountButton.disabled = false;
      setSignupVerificationStatus("Email verified. Click Create account below to finish signup.", true);
      setAccountView("signup");
      setAccountFeedback("Your email is verified. Complete account creation below.", true);
      showOnly("account");
      return;
    }
    if (!authUser) {
      ui.cloudBestScore.textContent = "0";
      if (isPasswordRecovery) {
        setAccountView("recovery-update");
        setAccountFeedback("Couldn't verify this reset link. Request a fresh reset link.");
        showOnly("account");
      } else {
        setAccountView("login");
        if (supabaseClient) setAccountFeedback("Signed out. You can continue playing as a guest.", true);
      }
      return;
    }

    ui.accountEmail.textContent = authUser.email || "Google account";
    setAccountFeedback("Loading your profile…");
    try {
      const profile = await loadOrCreateProfile(authUser);
      if (revision !== authRevision) return;
      currentProfile = profile;
      ui.profileNickname.value = profile.display_name || "";
      if (profile.display_name) {
        ui.menuAccountStatus.textContent = `Welcome back, ${profile.display_name}`;
      }
      const cloudBest = Math.max(0, Number(profile.best_score) || 0);
      ui.cloudBestScore.textContent = String(cloudBest);
      best = Math.max(best, cloudBest);
      persistBestLocally();
      updateHud();
      setAccountFeedback("Profile loaded. Your best score is syncing across devices.", true);
      void syncBestScore();
    } catch (error) {
      if (revision !== authRevision) return;
      setAccountFeedback(`Couldn't load your profile: ${getAuthErrorMessage(error)}`);
    }
  }

  async function syncBestScore() {
    if (!supabaseClient || !authUser || !currentProfile || bestSyncInProgress) return;
    bestSyncInProgress = true;
    const userId = authUser.id;
    let syncSucceeded = false;
    try {
      while (authUser && authUser.id === userId && currentProfile && best > (Number(currentProfile.best_score) || 0)) {
        const scoreToSave = best;
        const { data: updated, error: updateError } = await supabaseClient
          .from("profiles")
          .update({ best_score: scoreToSave, updated_at: new Date().toISOString() })
          .eq("id", userId)
          .lt("best_score", scoreToSave)
          .select("best_score")
          .maybeSingle();
        if (updateError) throw updateError;

        let cloudBest = updated ? Number(updated.best_score) || 0 : null;
        if (cloudBest === null) {
          const { data: latest, error: readError } = await supabaseClient
            .from("profiles")
            .select("best_score")
            .eq("id", userId)
            .maybeSingle();
          if (readError) throw readError;
          if (!latest) throw new Error("Your profile row is unavailable for score sync.");
          cloudBest = Number(latest.best_score) || 0;
          if (cloudBest < scoreToSave) {
            throw new Error("The profile score was not updated. Check the profiles table permissions.");
          }
        }
        if (!authUser || authUser.id !== userId || !currentProfile) return;
        currentProfile.best_score = cloudBest;
        ui.cloudBestScore.textContent = String(cloudBest);
        if (cloudBest > best) {
          best = cloudBest;
          persistBestLocally();
          updateHud();
        }
      }
      syncSucceeded = true;
      if (authUser && authUser.id === userId) {
        setAccountFeedback("Profile and best score are up to date.", true);
      }
    } catch (error) {
      if (authUser && authUser.id === userId) {
        setAccountFeedback(`Cloud sync failed; your local best is safe. ${getAuthErrorMessage(error)}`);
      }
    } finally {
      bestSyncInProgress = false;
      if (syncSucceeded && authUser && currentProfile && best > (Number(currentProfile.best_score) || 0)) {
        void syncBestScore();
      }
    }
  }

  function initializeSupabase() {
    if (hasPasswordRecoveryCallback()) {
      isPasswordRecovery = true;
      setAccountView("recovery-update");
      setAccountFeedback("Verifying your password reset link…");
      showOnly("account");
    }

    const config = window.FLOWER_GARDEN_SUPABASE;
    const configuredKey = config && config.anonKey
      && config.anonKey !== "PASTE_YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY_HERE";
    if (!config || !config.url || !configuredKey) {
      setAccountFeedback("Cloud accounts are not configured. Guest play and local scores still work.");
      return;
    }
    if (!window.supabase || typeof window.supabase.createClient !== "function") {
      setAccountFeedback("The account service couldn't load. Guest play and local scores still work.");
      return;
    }
    try {
      supabaseClient = window.supabase.createClient(config.url, config.anonKey);
      supabaseClient.auth.onAuthStateChange((event, session) => {
        if (signupAuthEventsSuppressed) return;
        if (event === "PASSWORD_RECOVERY") {
          isPasswordRecovery = true;
          setAccountView("recovery-update");
          showOnly("account");
        } else if (event === "USER_UPDATED") {
          isPasswordRecovery = false;
        }
        window.setTimeout(() => {
          void handleAuthUser(session ? session.user : null);
        }, 0);
      });
      supabaseClient.auth.getSession().then(({ data, error }) => {
        if (error) {
          setAccountFeedback(`Couldn't restore your session: ${getAuthErrorMessage(error)}`);
          return;
        }
        void handleAuthUser(data.session ? data.session.user : null);
      }).catch(error => {
        setAccountFeedback(`Couldn't restore your session: ${getAuthErrorMessage(error)}`);
      });
    } catch (error) {
      supabaseClient = null;
      setAccountFeedback(`Account setup failed. Guest play still works. ${getAuthErrorMessage(error)}`);
    }
  }

  async function signInWithGoogle() {
    if (!supabaseClient) return;
    setAccountFeedback("Opening Google sign-in…");
    try {
      const { error } = await supabaseClient.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: "https://flower-garden-dash.vercel.app" }
      });
      if (error) setAccountFeedback(`Google sign-in failed: ${getAuthErrorMessage(error)}`);
    } catch (error) {
      setAccountFeedback(`Google sign-in failed: ${getAuthErrorMessage(error)}`);
    }
  }

  async function submitEmailAuth() {
    if (!supabaseClient) {
      setAccountFeedback("Cloud accounts are unavailable. You can continue playing as a guest.");
      return;
    }
    const email = document.getElementById("auth-email").value.trim();
    const password = document.getElementById("auth-password").value;
    setAccountFeedback("Logging in…");
    try {
      const result = await supabaseClient.auth.signInWithPassword({ email, password });
      if (result.error) {
        setAccountFeedback(`Log in failed: ${getAuthErrorMessage(result.error)}`);
        return;
      }
      setAccountFeedback("Logged in. Loading your profile…", true);
    } catch (error) {
      setAccountFeedback(`Log in failed: ${getAuthErrorMessage(error)}`);
    }
  }

  function setSignupFieldsDisabled(disabled) {
    [
      ui.signupEmail,
      ui.signupPassword,
      ui.signupPasswordRepeat
    ].forEach(input => { input.disabled = disabled; });
  }

  function unlockSignupFieldsForUpdate() {
    setSignupFieldsDisabled(false);
    ui.verifyAccountButton.disabled = false;
    ui.verifyAccountButton.textContent = "Verify account";
    setSignupVerificationStatus("Email is still not verified. You can now edit your details or resend the confirmation link.");
  }

  function setSignupVerificationStatus(message, success = false) {
    ui.signupVerificationStatus.textContent = message;
    ui.signupVerificationStatus.classList.toggle("hidden", !message);
    ui.signupVerificationStatus.classList.toggle("success", success);
    ui.signupVerificationStatus.classList.toggle("pending", Boolean(message) && !success);
  }

  function showPendingSignup(pending) {
    pendingSignup = pending;
    ui.signupNickname.value = pending.nickname;
    ui.signupEmail.value = pending.email;
    setSignupFieldsDisabled(true);
    ui.verifyAccountButton.disabled = true;
    ui.verifyAccountButton.textContent = "Email sent";
    ui.createAccountButton.disabled = true;
    ui.resendSignupButton.classList.remove("hidden");
    ui.cancelSignupButton.classList.remove("hidden");
    ui.cancelSignupButton.disabled = false;
    setSignupVerificationStatus("Email not verified yet. Check your inbox and click the confirmation link.");
    setAccountFeedback("Confirmation link sent. Check your email to verify your account.", true);
    setAccountView("signup");
    startSignupResendCooldown(pending.sentAt);
  }

  function cancelPendingSignup() {
    if (!clearPendingSignup()) return;
    resetSignupVerificationUi();
    setSignupVerificationStatus("Verification cancelled. You can edit your details and try again.");
    setAccountFeedback("Pending signup cancelled in this browser. Any confirmation email already sent may still work until it expires.");
  }

  function savePendingSignupNickname() {
    if (!pendingSignup) return;
    pendingSignup.nickname = ui.signupNickname.value.trim();
    persistPendingSignup();
  }

  function resetSignupVerificationUi() {
    window.clearInterval(signupResendInterval);
    signupResendInterval = null;
    signupResendSeconds = SIGNUP_RESEND_COOLDOWN_SECONDS;
    setSignupFieldsDisabled(false);
    ui.signupNickname.disabled = false;
    ui.verifyAccountButton.disabled = false;
    ui.verifyAccountButton.textContent = "Verify account";
    ui.resendSignupButton.classList.add("hidden");
    ui.resendSignupButton.disabled = true;
    ui.resendSignupButton.textContent = `Resend ${SIGNUP_RESEND_COOLDOWN_SECONDS}s`;
    ui.cancelSignupButton.classList.add("hidden");
    ui.cancelSignupButton.disabled = false;
    ui.createAccountButton.disabled = true;
    setSignupVerificationStatus("");
  }

  function restorePendingSignup() {
    const pending = getPendingSignup();
    if (!pending) return false;
    showPendingSignup(pending);
    return true;
  }

  async function requestSignupVerification() {
    if (!ui.emailSignupForm.reportValidity()) return;
    const nickname = ui.signupNickname.value.trim();
    const email = ui.signupEmail.value.trim();
    const password = ui.signupPassword.value;
    const repeatedPassword = ui.signupPasswordRepeat.value;
    if (!nickname || !email) {
      setAccountFeedback("Enter your nickname and email address.");
      return;
    }
    if (password !== repeatedPassword) {
      setAccountFeedback("The passwords don't match.");
      ui.signupPasswordRepeat.focus();
      return;
    }
    if (!supabaseClient) {
      setAccountFeedback("Cloud accounts are unavailable. You can continue playing as a guest.");
      return;
    }
    if (getPendingSignup() && signupResendSeconds > 0) {
      showPendingSignup(pendingSignup);
      setAccountFeedback("A confirmation link has already been sent. Use it or resend after the timer reaches zero.");
      return;
    }

    ui.verifyAccountButton.disabled = true;
    ui.signupNickname.disabled = true;
    ui.cancelSignupButton.disabled = Boolean(pendingSignup);
    setSignupVerificationStatus("Sending a confirmation link to your email…");
    setAccountFeedback("");
    signupAuthEventsSuppressed = true;
    try {
      const { data, error } = await supabaseClient.auth.signUp({
        email,
        password,
        options: {
          data: { nickname },
          emailRedirectTo: window.location.origin
        }
      });
      if (error) {
        setAccountFeedback(`Couldn't send the confirmation link: ${getAuthErrorMessage(error)}`);
        setSignupVerificationStatus("");
        return;
      }
      if (data.session) {
        const { error: signOutError } = await supabaseClient.auth.signOut({ scope: "local" });
        if (signOutError) {
          setAccountFeedback(`Email confirmation is disabled, and the signup session couldn't be cleared: ${getAuthErrorMessage(signOutError)}`);
        } else {
          setAccountFeedback("Enable email confirmation in Supabase Auth to require verification before account creation.");
        }
        setSignupVerificationStatus("");
        return;
      }

      pendingSignup = { email, nickname, sentAt: Date.now() };
      const stateSaved = persistPendingSignup();
      showPendingSignup(pendingSignup);
      if (!stateSaved) {
        setAccountFeedback("The confirmation email was sent, but this browser couldn't save signup progress. Keep this tab open until you verify.");
      } else {
        setAccountFeedback("Confirmation link sent. Open it from your email to verify.", true);
      }
    } catch (error) {
      setAccountFeedback(`Couldn't send the confirmation link: ${getAuthErrorMessage(error)}`);
      setSignupVerificationStatus("");
    } finally {
      signupAuthEventsSuppressed = false;
      ui.signupNickname.disabled = false;
      if (pendingSignup) ui.cancelSignupButton.disabled = false;
      if (signupResendSeconds === 0) {
        ui.verifyAccountButton.disabled = false;
      } else if (!pendingSignup) {
        ui.verifyAccountButton.disabled = false;
      }
    }
  }

  function startSignupResendCooldown(sentAt = Date.now()) {
    window.clearInterval(signupResendInterval);
    const secondsSinceSent = Math.max(0, Math.floor((Date.now() - sentAt) / 1000));
    signupResendSeconds = Math.max(0, SIGNUP_RESEND_COOLDOWN_SECONDS - secondsSinceSent);
    ui.resendSignupButton.classList.remove("hidden");
    ui.resendSignupButton.disabled = signupResendSeconds > 0;
    ui.resendSignupButton.textContent = `Resend ${signupResendSeconds}s`;
    if (signupResendSeconds === 0) {
      unlockSignupFieldsForUpdate();
      return;
    }
    signupResendInterval = window.setInterval(() => {
      signupResendSeconds -= 1;
      if (signupResendSeconds <= 0) {
        signupResendSeconds = 0;
        window.clearInterval(signupResendInterval);
        signupResendInterval = null;
        ui.resendSignupButton.disabled = false;
        ui.resendSignupButton.textContent = "Resend 0s";
        unlockSignupFieldsForUpdate();
        return;
      }
      ui.resendSignupButton.textContent = `Resend ${signupResendSeconds}s`;
    }, 1000);
  }

  async function resendSignupConfirmationEmail() {
    const pending = getPendingSignup();
    if (!supabaseClient || !pending || signupResendSeconds > 0) {
      return;
    }
    ui.resendSignupButton.disabled = true;
    ui.resendSignupButton.textContent = "Sending…";
    ui.signupNickname.disabled = true;
    ui.cancelSignupButton.disabled = true;
    setSignupFieldsDisabled(true);
    ui.verifyAccountButton.disabled = true;
    setSignupVerificationStatus("Resending your confirmation link…");
    try {
      const { error } = await supabaseClient.auth.resend({
        type: "signup",
        email: pending.email,
        options: { emailRedirectTo: window.location.origin }
      });
      if (error) {
        ui.resendSignupButton.disabled = false;
        ui.resendSignupButton.textContent = "Resend 0s";
        unlockSignupFieldsForUpdate();
        setAccountFeedback(`Couldn't resend the confirmation link: ${getAuthErrorMessage(error)}`);
        return;
      }
      pending.sentAt = Date.now();
      pendingSignup = pending;
      const stateSaved = persistPendingSignup();
      showPendingSignup(pending);
      setSignupVerificationStatus("A new confirmation link was sent to your email.");
      setAccountFeedback(
        stateSaved
          ? "A new confirmation link was sent to your email."
          : "A new link was sent, but signup progress couldn't be saved in this browser.",
        stateSaved
      );
    } catch (error) {
      ui.resendSignupButton.disabled = false;
      ui.resendSignupButton.textContent = "Resend 0s";
      unlockSignupFieldsForUpdate();
      setAccountFeedback(`Couldn't resend the confirmation link: ${getAuthErrorMessage(error)}`);
    } finally {
      ui.signupNickname.disabled = false;
      ui.cancelSignupButton.disabled = false;
    }
  }

  async function finishEmailSignup() {
    const pending = getPendingSignup();
    const emailConfirmed = authUser && (authUser.email_confirmed_at || authUser.confirmed_at);
    if (!supabaseClient || !authUser || !pending || !emailConfirmed
      || !authUser.email || authUser.email.toLowerCase() !== pending.email.toLowerCase()) {
      setAccountFeedback("Confirm your email from the link before finishing account creation.");
      return;
    }
    const nickname = ui.signupNickname.value.trim();
    if (!nickname) {
      setAccountFeedback("Enter a nickname to finish creating your account.");
      ui.signupNickname.focus();
      return;
    }
    pending.nickname = nickname;
    if (!persistPendingSignup()) return;

    setAccountFeedback("Finishing your account…");
    try {
      await loadOrCreateProfile(authUser, nickname);
      if (!clearPendingSignup()) {
        setAccountFeedback("Your profile is ready, but this browser couldn't clear the pending signup. Please try again.");
        return;
      }
      const email = authUser.email;
      const { error } = await supabaseClient.auth.signOut({ scope: "local" });
      if (error) {
        await handleAuthUser(authUser);
        setAccountFeedback(`Your account is ready, but sign-out failed: ${getAuthErrorMessage(error)}`);
        return;
      }

      ui.authEmail.value = email;
      resetSignupVerificationUi();
      ui.emailSignupForm.reset();
      await handleAuthUser(null);
      setAccountView("login");
      setAccountFeedback("Account created. Log in with your email and password.", true);
    } catch (error) {
      setAccountFeedback(`Couldn't finish creating your account: ${getAuthErrorMessage(error)}`);
    }
  }

  function createEmailAccount(event) {
    event.preventDefault();
    void finishEmailSignup();
  }

  function startRecoveryResendCooldown() {
    window.clearInterval(recoveryResendInterval);
    recoveryResendSeconds = 300;
    ui.recoveryResendWrap.classList.remove("hidden");
    ui.resendRecoveryButton.disabled = true;
    ui.resendRecoveryButton.textContent = `Resend reset link (${recoveryResendSeconds}s)`;
    recoveryResendInterval = window.setInterval(() => {
      recoveryResendSeconds -= 1;
      if (recoveryResendSeconds <= 0) {
        window.clearInterval(recoveryResendInterval);
        recoveryResendInterval = null;
        ui.resendRecoveryButton.disabled = false;
        ui.resendRecoveryButton.textContent = "Resend reset link";
        return;
      }
      ui.resendRecoveryButton.textContent = `Resend reset link (${recoveryResendSeconds}s)`;
    }, 1000);
  }

  async function sendPasswordRecovery(event, isResend = false) {
    if (event) event.preventDefault();
    if (!supabaseClient) {
      setAccountFeedback("Cloud accounts are unavailable. You can continue playing as a guest.");
      return;
    }
    const email = document.getElementById("recovery-email").value.trim();
    const requestButton = isResend ? ui.resendRecoveryButton : ui.sendRecoveryButton;
    requestButton.disabled = true;
    setAccountFeedback("Sending password reset link…");
    try {
      const { error } = await supabaseClient.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      });
      if (error) {
        requestButton.disabled = false;
        setAccountFeedback(`Couldn't send the reset link: ${getAuthErrorMessage(error)}`);
        return;
      }
      ui.sendRecoveryButton.disabled = true;
      startRecoveryResendCooldown();
      setAccountFeedback("If an account exists for that email, a password reset link is on its way.", true);
    } catch (error) {
      requestButton.disabled = false;
      setAccountFeedback(`Couldn't send the reset link: ${getAuthErrorMessage(error)}`);
    }
  }

  async function updateRecoveredPassword(event) {
    event.preventDefault();
    const password = document.getElementById("recovery-new-password").value;
    const repeatedPassword = document.getElementById("recovery-repeat-password").value;
    if (password !== repeatedPassword) {
      setAccountFeedback("The passwords don't match.");
      document.getElementById("recovery-repeat-password").focus();
      return;
    }
    if (!supabaseClient || !authUser) {
      setAccountFeedback("Open the password reset link from your email to continue.");
      return;
    }
    setAccountFeedback("Updating your password…");
    try {
      const { error } = await supabaseClient.auth.updateUser({ password });
      if (error) {
        setAccountFeedback(`Couldn't update your password: ${getAuthErrorMessage(error)}`);
        return;
      }
      isPasswordRecovery = false;
      setAccountView("login");
      setAccountFeedback("Password updated. You can now log in with your new password.", true);
      const { error: signOutError } = await supabaseClient.auth.signOut();
      if (signOutError) {
        setAccountFeedback(`Password updated, but couldn't sign out: ${getAuthErrorMessage(signOutError)}`);
      }
    } catch (error) {
      setAccountFeedback(`Couldn't update your password: ${getAuthErrorMessage(error)}`);
    }
  }

  async function saveProfile(event) {
    event.preventDefault();
    if (!supabaseClient || !authUser || !currentProfile) return;
    const nickname = ui.profileNickname.value.trim();
    if (!nickname || nickname.length > 30) {
      setAccountFeedback("Nickname must contain between 1 and 30 characters.");
      ui.profileNickname.focus();
      return;
    }
    setAccountFeedback("Saving your profile…");
    try {
      const { data, error } = await supabaseClient
        .from("profiles")
        .update({
          display_name: nickname,
          updated_at: new Date().toISOString()
        })
        .eq("id", authUser.id)
        .select("id, display_name, best_score, updated_at")
        .single();
      if (error) {
        setAccountFeedback(`Couldn't save your profile: ${getAuthErrorMessage(error)}`);
        return;
      }
      currentProfile = { ...currentProfile, ...data };
      ui.profileNickname.value = data.display_name || "";
      ui.menuAccountStatus.textContent = `Welcome back, ${data.display_name}`;
      ui.cloudBestScore.textContent = String(Number(data.best_score) || 0);
      setAccountFeedback("Nickname saved.", true);
    } catch (error) {
      setAccountFeedback(`Couldn't save your profile: ${getAuthErrorMessage(error)}`);
    }
  }

  function random() {
    randomSeed = (randomSeed * 16807) % 2147483647;
    return (randomSeed - 1) / 2147483646;
  }

  function getGardenTier(scoreValue) {
    let tier = 0;
    for (let i = 1; i < GARDEN_STAGES.length; i += 1) {
      if (scoreValue >= GARDEN_STAGES[i].threshold) tier = i;
    }
    return tier;
  }

  function showGameToast(message, duration = 3.5) {
    ui.gameToast.textContent = message;
    ui.gameToast.classList.add("visible");
    gameToastUntil = elapsed + duration;
  }

  function resetGardenTier() {
    activeGardenTier = 0;
    fromGardenTier = 0;
    gardenTransitionAt = elapsed;
    gameToastUntil = 0;
    ui.gameToast.classList.remove("visible");
    ui.gameToast.textContent = "";
  }

  function updateGardenTier() {
    const nextTier = getGardenTier(score);
    if (nextTier === activeGardenTier) return;
    fromGardenTier = activeGardenTier;
    activeGardenTier = nextTier;
    gardenTransitionAt = elapsed;
    if (nextTier > 0) showGameToast(`New Garden Unlocked! ${GARDEN_STAGES[nextTier].name}`);
  }

  function getGardenTierWeights() {
    const weights = Array(GARDEN_STAGES.length).fill(0);
    if (fromGardenTier === activeGardenTier) {
      weights[activeGardenTier] = 1;
      return weights;
    }
    const rawProgress = Math.max(0, Math.min(1, (elapsed - gardenTransitionAt) / GARDEN_TRANSITION_SECONDS));
    const progress = rawProgress * rawProgress * (3 - 2 * rawProgress);
    weights[fromGardenTier] = 1 - progress;
    weights[activeGardenTier] = progress;
    return weights;
  }

  function blendHexColors(colors, weights) {
    let red = 0;
    let green = 0;
    let blue = 0;
    for (let i = 0; i < colors.length; i += 1) {
      const color = colors[i];
      const weight = weights[i];
      red += parseInt(color.slice(1, 3), 16) * weight;
      green += parseInt(color.slice(3, 5), 16) * weight;
      blue += parseInt(color.slice(5, 7), 16) * weight;
    }
    return `#${[red, green, blue].map(value => Math.round(value).toString(16).padStart(2, "0")).join("")}`;
  }

  function getBlendedSkyColors(weights) {
    return [0, 1, 2, 3].map(stop => blendHexColors(
      GARDEN_STAGES.map(stage => stage.sky[stop]),
      weights
    ));
  }

  function makeFlower() {
    let flower;
    for (let attempt = 0; attempt < 30; attempt += 1) {
      flower = {
        x: player.x - W / 2 + 42 + random() * 876,
        y: 420 + random() * 135,
        phase: random() * Math.PI * 2
      };
      const tooCloseToPlayer = Math.hypot(flower.x - player.x, flower.y - player.y) < 105;
      const tooCloseToBee = bees.some(bee => Math.hypot(flower.x - bee.x, flower.y - bee.y) < 52);
      const tooCloseToAnotherFlower = flowers.some(existing => Math.hypot(flower.x - existing.x, flower.y - existing.y) < 86);
      if (!tooCloseToPlayer && !tooCloseToBee && !tooCloseToAnotherFlower) break;
    }
    return flower;
  }

  function makeHeartPickup() {
    let pickup;
    const minY = Math.max(16, verticalBounds.min - 132 + 18);
    const maxY = Math.min(H - 16, verticalBounds.max + 2 - 18);
    for (let attempt = 0; attempt < 30; attempt += 1) {
      pickup = {
        x: player.x + player.facing * (120 + random() * 110),
        y: minY + random() * Math.max(1, maxY - minY),
        phase: random() * Math.PI * 2
      };
      const tooCloseToPlayer = Math.hypot(pickup.x - player.x, pickup.y - player.y) < 125;
      const tooCloseToBee = bees.some(bee => Math.hypot(pickup.x - bee.x, pickup.y - bee.y) < 95);
      if (!tooCloseToPlayer && !tooCloseToBee) break;
    }
    return pickup;
  }

  function resetRun() {
    score = 0;
    hearts = HEARTS;
    runElapsed = 0;
    heartSpawnAt = null;
    heartPickup = null;
    resetGardenTier();
    newBestThisRun = false;
    player.x = 110;
    player.y = clampPlayerY(550);
    cameraX = player.x - W / 2;
    const beeOffsets = [-W * .34, 0, W * .34];
    bees.forEach((bee, index) => {
      bee.anchorX = player.x + beeOffsets[index];
      bee.x = bee.anchorX;
    });
    previousBeePositions = bees.map(bee => ({ x: bee.x, y: bee.y }));
    player.facing = 1;
    player.walkClock = 0;
    player.hurtFor = 0;
    player.invulnerable = 0;
    player.moving = false;
    flowers = flowerSpots.map((spot, index) => ({ ...spot, phase: index * 1.73 }));
    clearMovementInputs();
    updateHud();
  }

  function updateHud() {
    ui.score.textContent = String(score);
    ui.hearts.textContent = Array.from({ length: HEARTS }, (_, i) => i < hearts ? "♥" : "♡").join(" ");
    ui.best.textContent = String(best);
    ui.menuBest.textContent = String(best);
    ui.pauseButton.disabled = state !== "playing" && state !== "paused";
    ui.pauseButton.setAttribute("aria-label", state === "paused" ? "Resume game" : "Pause game");
  }

  function showOnly(name) {
    for (const screen of [ui.menu, ui.pause, ui.gameover, ui.how, ui.account]) screen.classList.add("hidden");
    if (name) ui[name].classList.remove("hidden");
  }

  function startGame() {
    resetRun();
    state = "playing";
    ui.stage.classList.add("is-playing");
    updateHud();
    showOnly(null);
    resumeAudio();
  }

  function goHome() {
    state = "menu";
    ui.stage.classList.remove("is-playing");
    clearMovementInputs();
    score = 0;
    hearts = HEARTS;
    runElapsed = 0;
    heartSpawnAt = null;
    heartPickup = null;
    resetGardenTier();
    player.x = 150;
    player.y = clampPlayerY(550);
    cameraX = 0;
    const previewBeePositions = [150, 480, 810];
    bees.forEach((bee, index) => {
      bee.anchorX = previewBeePositions[index];
      bee.x = bee.anchorX;
    });
    player.hurtFor = 0;
    player.invulnerable = 0;
    player.moving = false;
    clearMovementInputs();
    showOnly("menu");
    updateHud();
    resumeAudio();
  }

  function setPaused() {
    if (state === "playing") {
      state = "paused";
      ui.stage.classList.remove("is-playing");
      clearMovementInputs();
      showOnly("pause");
    } else if (state === "paused") {
      state = "playing";
      ui.stage.classList.add("is-playing");
      showOnly(null);
    }
    updateHud();
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    const scale = Math.max(rect.width / W, rect.height / H);
    const offsetX = (rect.width - W * scale) / 2;
    const offsetY = (rect.height - H * scale) / 2;
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * offsetX, dpr * offsetY);
    verticalBounds.min = -offsetY / scale + 132;
    verticalBounds.max = (-offsetY + rect.height) / scale - 2;
    player.y = clampPlayerY(player.y);
  }

  function clampPlayerY(y) {
    return Math.max(verticalBounds.min, Math.min(verticalBounds.max, y));
  }

  function drawCloud(x, y, scale) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(scale, scale);
    ctx.shadowColor = "rgba(90, 122, 150, .12)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = "rgba(255,255,255,.76)";
    ctx.beginPath();
    ctx.moveTo(-53, 15);
    ctx.bezierCurveTo(-68, 6, -55, -12, -38, -11);
    ctx.bezierCurveTo(-35, -31, -8, -36, 4, -20);
    ctx.bezierCurveTo(22, -38, 51, -26, 51, -6);
    ctx.bezierCurveTo(76, -8, 82, 13, 61, 20);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function noiseValue(index, seed) {
    const value = Math.sin(index * 127.1 + seed * 311.7) * 43758.5453;
    return (value - Math.floor(value)) * 2 - 1;
  }

  function smoothNoise(worldX, cellSize, seed) {
    const position = worldX / cellSize;
    const cell = Math.floor(position);
    const fraction = position - cell;
    const blend = fraction * fraction * (3 - 2 * fraction);
    return noiseValue(cell, seed) * (1 - blend) + noiseValue(cell + 1, seed) * blend;
  }

  function drawTerrainLayer(baseY, amplitude, cellSize, seed, parallax, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let x = 0; x <= W; x += 16) {
      const worldX = (cameraX + x) * parallax;
      const broad = smoothNoise(worldX, cellSize, seed);
      const detail = smoothNoise(worldX, cellSize * .38, seed + 3);
      const y = baseY + amplitude * (broad * .78 + detail * .22);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
  }

  function drawMeadowDetails() {
    const firstBlade = Math.floor(cameraX / 38) - 1;
    const lastBlade = Math.ceil((cameraX + W) / 38) + 1;
    for (let i = firstBlade; i <= lastBlade; i += 1) {
      const x = i * 38 + (noiseValue(i, 9) + 1) * 15 - cameraX;
      const y = 425 + (noiseValue(i, 11) + 1) * 82;
      ctx.strokeStyle = i % 2 ? "rgba(243, 246, 202, .27)" : "rgba(76, 115, 61, .19)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y + 7);
      ctx.quadraticCurveTo(x - 4, y + 1, x - 3, y - 5);
      ctx.moveTo(x, y + 7);
      ctx.quadraticCurveTo(x + 4, y + 2, x + 5, y - 4);
      ctx.stroke();
    }

    const firstBloom = Math.floor(cameraX / 132) - 1;
    const lastBloom = Math.ceil((cameraX + W) / 132) + 1;
    for (let i = firstBloom; i <= lastBloom; i += 1) {
      const worldX = i * 132 + 24 + (noiseValue(i, 17) + 1) * 34;
      const x = worldX - cameraX;
      const y = 438 + (noiseValue(i, 19) + 1) * 67;
      const radius = 2 + (noiseValue(i, 23) + 1) * .8;
      ctx.strokeStyle = "rgba(83, 119, 62, .55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y + 8);
      ctx.quadraticCurveTo(x - 1, y + 3, x, y);
      ctx.stroke();
      ctx.fillStyle = i % 3 === 0 ? "rgba(246, 190, 202, .92)" : i % 3 === 1 ? "rgba(255, 246, 223, .95)" : "rgba(240, 212, 139, .92)";
      for (let petal = 0; petal < 5; petal += 1) {
        const angle = petal * Math.PI * 2 / 5;
        ctx.beginPath();
        ctx.arc(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius, radius * .62, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "rgba(224, 173, 91, .95)";
      ctx.beginPath();
      ctx.arc(x, y, radius * .48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawDistantBushes() {
    const spacing = 152;
    const parallax = .52;
    const first = Math.floor(cameraX * parallax / spacing) - 1;
    const last = Math.ceil((cameraX * parallax + W) / spacing) + 1;
    for (let i = first; i <= last; i += 1) {
      const screenX = i * spacing + noiseValue(i, 31) * 28 - cameraX * parallax;
      const width = 64 + (noiseValue(i, 37) + 1) * 24;
      const height = 28 + (noiseValue(i, 41) + 1) * 9;
      const baseline = 394 + noiseValue(i, 43) * 7;
      const green = i % 2 ? "rgba(113, 151, 103, .66)" : "rgba(130, 163, 111, .7)";
      const canopy = ctx.createLinearGradient(0, baseline - height, 0, baseline);
      canopy.addColorStop(0, "rgba(168, 193, 139, .78)");
      canopy.addColorStop(1, green);
      ctx.fillStyle = canopy;
      ctx.beginPath();
      ctx.moveTo(screenX - width / 2, baseline);
      ctx.bezierCurveTo(screenX - width * .58, baseline - height * .38, screenX - width * .45, baseline - height * .72, screenX - width * .23, baseline - height * .69);
      ctx.bezierCurveTo(screenX - width * .1, baseline - height * 1.18, screenX + width * .23, baseline - height * 1.08, screenX + width * .28, baseline - height * .68);
      ctx.bezierCurveTo(screenX + width * .52, baseline - height * .8, screenX + width * .62, baseline - height * .35, screenX + width / 2, baseline);
      ctx.closePath();
      ctx.fill();
    }
  }

  function drawDistantTrees() {
    const spacing = 390;
    const parallax = .42;
    const first = Math.floor(cameraX * parallax / spacing) - 1;
    const last = Math.ceil((cameraX * parallax + W) / spacing) + 1;
    for (let i = first; i <= last; i += 1) {
      const scale = .78 + (noiseValue(i, 59) + 1) * .19;
      const x = i * spacing + noiseValue(i, 61) * 80 - cameraX * parallax;
      const baseline = 398 + noiseValue(i, 67) * 12;
      const trunkWidth = 9 * scale;
      const trunkHeight = 58 * scale;
      ctx.fillStyle = "#987454";
      ctx.beginPath();
      ctx.moveTo(x - trunkWidth / 2, baseline);
      ctx.lineTo(x - trunkWidth * .4, baseline - trunkHeight);
      ctx.quadraticCurveTo(x, baseline - trunkHeight - 5, x + trunkWidth * .4, baseline - trunkHeight);
      ctx.lineTo(x + trunkWidth / 2, baseline);
      ctx.closePath();
      ctx.fill();

      const canopyWidth = 108 * scale;
      const canopyHeight = 91 * scale;
      const canopy = ctx.createLinearGradient(x, baseline - canopyHeight, x, baseline - 12);
      canopy.addColorStop(0, "#F4C8D6");
      canopy.addColorStop(.48, "#E5A0B7");
      canopy.addColorStop(1, "#BE7E98");
      ctx.fillStyle = canopy;
      ctx.beginPath();
      ctx.moveTo(x - canopyWidth * .5, baseline - 18);
      ctx.bezierCurveTo(x - canopyWidth * .62, baseline - canopyHeight * .42, x - canopyWidth * .39, baseline - canopyHeight, x - canopyWidth * .12, baseline - canopyHeight * .82);
      ctx.bezierCurveTo(x + canopyWidth * .06, baseline - canopyHeight * 1.2, x + canopyWidth * .38, baseline - canopyHeight * .98, x + canopyWidth * .38, baseline - canopyHeight * .63);
      ctx.bezierCurveTo(x + canopyWidth * .62, baseline - canopyHeight * .66, x + canopyWidth * .58, baseline - canopyHeight * .28, x + canopyWidth * .5, baseline - 18);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "rgba(255, 237, 241, .62)";
      for (let bloom = 0; bloom < 5; bloom += 1) {
        const bloomX = x + (noiseValue(i * 7 + bloom, 83) * .31) * canopyWidth;
        const bloomY = baseline - canopyHeight * (.35 + (noiseValue(i * 11 + bloom, 89) + 1) * .2);
        ctx.beginPath();
        ctx.arc(bloomX, bloomY, 3.2 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawBackFence() {
    const spacing = 34;
    const parallax = .88;
    const offset = cameraX * parallax;
    const first = Math.floor(offset / spacing) - 1;
    const last = Math.ceil((offset + W) / spacing) + 1;
    const rail = ctx.createLinearGradient(0, 384, 0, 412);
    rail.addColorStop(0, "#D2A578");
    rail.addColorStop(.45, "#B98B67");
    rail.addColorStop(1, "#94735A");
    ctx.fillStyle = "rgba(91, 73, 43, .14)";
    ctx.fillRect(0, 405, W, 12);
    ctx.fillStyle = rail;
    ctx.fillRect(0, 386, W, 7);
    ctx.fillRect(0, 403, W, 7);

    for (let i = first; i <= last; i += 1) {
      const x = i * spacing - offset;
      const picket = ctx.createLinearGradient(x - 5, 0, x + 5, 0);
      picket.addColorStop(0, "#9A765A");
      picket.addColorStop(.4, "#D0A57D");
      picket.addColorStop(1, "#A78161");
      ctx.fillStyle = picket;
      ctx.beginPath();
      ctx.moveTo(x - 5, 411);
      ctx.lineTo(x - 4, 377);
      ctx.quadraticCurveTo(x, 369, x + 4, 377);
      ctx.lineTo(x + 5, 411);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "rgba(255, 239, 211, .68)";
      ctx.fillRect(x - 2, 380, 1.5, 25);
    }
  }

  function drawGardenCottage(x, baseline, scale) {
    ctx.save();
    ctx.translate(x, baseline);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(76, 80, 45, .2)";
    ctx.beginPath();
    ctx.ellipse(0, 3, 83, 15, 0, 0, Math.PI * 2);
    ctx.fill();

    const wall = ctx.createLinearGradient(-53, -75, 58, 0);
    wall.addColorStop(0, "#FFF8EB");
    wall.addColorStop(1, "#E9DCC6");
    ctx.fillStyle = wall;
    ctx.fillRect(-53, -72, 106, 72);
    ctx.fillStyle = "#DCCBAF";
    ctx.beginPath();
    ctx.moveTo(53, -72);
    ctx.lineTo(68, -61);
    ctx.lineTo(68, -3);
    ctx.lineTo(53, 0);
    ctx.closePath();
    ctx.fill();

    const roof = ctx.createLinearGradient(0, -132, 0, -68);
    roof.addColorStop(0, "#E4AF78");
    roof.addColorStop(.55, "#D49570");
    roof.addColorStop(1, "#C37D69");
    ctx.fillStyle = roof;
    ctx.beginPath();
    ctx.moveTo(-78, -67);
    ctx.lineTo(-5, -136);
    ctx.lineTo(78, -67);
    ctx.lineTo(64, -63);
    ctx.lineTo(-64, -63);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(151, 101, 80, .55)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#987454";
    ctx.fillRect(-63, -70, 127, 7);
    ctx.fillStyle = "rgba(255, 220, 174, .52)";
    ctx.beginPath();
    ctx.moveTo(-64, -72);
    ctx.lineTo(-5, -126);
    ctx.lineTo(-4, -119);
    ctx.lineTo(-59, -68);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#987454";
    ctx.fillRect(-18, -44, 34, 44);
    ctx.fillStyle = "#C7956F";
    ctx.fillRect(-14, -40, 26, 40);
    ctx.fillStyle = "#E8CC83";
    ctx.beginPath();
    ctx.arc(7, -21, 2, 0, Math.PI * 2);
    ctx.fill();
    for (const windowX of [-42, 30]) {
      ctx.fillStyle = "#987454";
      ctx.fillRect(windowX - 10, -54, 22, 23);
      ctx.fillStyle = "#8ED5E6";
      ctx.fillRect(windowX - 7, -51, 16, 17);
      ctx.strokeStyle = "#F3E8D2";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(windowX + 1, -51);
      ctx.lineTo(windowX + 1, -34);
      ctx.moveTo(windowX - 7, -43);
      ctx.lineTo(windowX + 9, -43);
      ctx.stroke();
    }
    ctx.fillStyle = "#BD7867";
    ctx.fillRect(31, -122, 13, 30);
    ctx.fillStyle = "#F3E8D2";
    ctx.fillRect(34, -122, 7, 7);
    ctx.restore();
  }

  function drawGardenWell(x, baseline, scale) {
    ctx.save();
    ctx.translate(x, baseline);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(76, 80, 45, .2)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 43, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#987454";
    ctx.fillRect(-31, -62, 7, 62);
    ctx.fillRect(24, -62, 7, 62);
    ctx.fillStyle = "#D49B70";
    ctx.beginPath();
    ctx.moveTo(-42, -61);
    ctx.lineTo(0, -93);
    ctx.lineTo(42, -61);
    ctx.lineTo(34, -57);
    ctx.lineTo(0, -83);
    ctx.lineTo(-34, -57);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#BD7867";
    ctx.fillRect(-37, -60, 74, 5);

    const stones = ctx.createLinearGradient(0, -30, 0, 3);
    stones.addColorStop(0, "#E9DFCE");
    stones.addColorStop(1, "#B6A38A");
    ctx.fillStyle = stones;
    ctx.beginPath();
    ctx.moveTo(-37, -31);
    ctx.lineTo(-31, -37);
    ctx.lineTo(31, -37);
    ctx.lineTo(37, -31);
    ctx.lineTo(32, -4);
    ctx.lineTo(-32, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#8ED5E6";
    ctx.beginPath();
    ctx.ellipse(0, -28, 27, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#987454";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-5, -64);
    ctx.lineTo(10, -64);
    ctx.lineTo(10, -31);
    ctx.stroke();
    ctx.fillStyle = "#E8CC83";
    ctx.beginPath();
    ctx.arc(10, -57, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawGardenTable(x, baseline, scale) {
    ctx.save();
    ctx.translate(x, baseline);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(76, 80, 45, .18)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 55, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#987454";
    ctx.fillRect(-23, -38, 5, 38);
    ctx.fillRect(20, -38, 5, 38);
    ctx.fillStyle = "#D49B70";
    ctx.beginPath();
    ctx.moveTo(-38, -40);
    ctx.lineTo(36, -40);
    ctx.lineTo(30, -30);
    ctx.lineTo(-32, -30);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#E8CC83";
    ctx.beginPath();
    ctx.arc(0, -43, 4, 0, Math.PI * 2);
    ctx.fill();

    for (const stoolX of [-48, 47]) {
      ctx.fillStyle = "#987454";
      ctx.fillRect(stoolX - 3, -18, 6, 18);
      ctx.fillStyle = "#E9B8C6";
      ctx.beginPath();
      ctx.ellipse(stoolX, -19, 13, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawGardenBarrel(x, baseline, scale) {
    ctx.save();
    ctx.translate(x, baseline);
    ctx.scale(scale, scale);
    ctx.fillStyle = "rgba(76, 80, 45, .16)";
    ctx.beginPath();
    ctx.ellipse(0, 2, 20, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    const wood = ctx.createLinearGradient(-15, 0, 15, 0);
    wood.addColorStop(0, "#987454");
    wood.addColorStop(.45, "#C89A72");
    wood.addColorStop(1, "#A78161");
    ctx.fillStyle = wood;
    ctx.beginPath();
    ctx.moveTo(-14, -31);
    ctx.quadraticCurveTo(-20, -15, -13, -2);
    ctx.lineTo(13, -2);
    ctx.quadraticCurveTo(20, -15, 14, -31);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#80644B";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, -25);
    ctx.lineTo(16, -25);
    ctx.moveTo(-15, -7);
    ctx.lineTo(15, -7);
    ctx.stroke();
    ctx.restore();
  }

  function drawSteppingStones(x, y) {
    for (let i = 0; i < 5; i += 1) {
      const stoneX = x + i * 19;
      const stoneY = y + (i % 2) * 4;
      ctx.fillStyle = "rgba(77, 89, 49, .15)";
      ctx.beginPath();
      ctx.ellipse(stoneX, stoneY + 3, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i % 2 ? "#B7A58A" : "#D0C0A2";
      ctx.beginPath();
      ctx.ellipse(stoneX, stoneY, 8, 4, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPerimeterGarden() {
    const spacing = 1700;
    const parallax = .25;
    const offset = cameraX * parallax;
    const first = Math.floor(offset / spacing) - 1;
    const last = Math.ceil((offset + W) / spacing) + 1;
    for (let i = first; i <= last; i += 1) {
      const base = i * spacing - offset;
      drawGardenCottage(base + 20, 463, .76);
      drawSteppingStones(base + 88, 461);
      drawGardenTable(base + 155, 460, .78);
      drawGardenBarrel(base + 275, 461, .8);
      drawGardenWell(base + 650, 460, .82);
      drawSteppingStones(base + 710, 461);
      drawGardenCottage(base + 840, 463, .52);
    }
  }

  function drawDistantMushrooms() {
    const spacing = 520;
    const parallax = .72;
    const first = Math.floor(cameraX * parallax / spacing) - 1;
    const last = Math.ceil((cameraX * parallax + W) / spacing) + 1;
    for (let i = first; i <= last; i += 1) {
      const scale = .78 + (noiseValue(i, 71) + 1) * .17;
      const x = i * spacing + 230 + noiseValue(i, 73) * 90 - cameraX * parallax;
      const baseline = 405 + noiseValue(i, 79) * 9;
      const stemWidth = 19 * scale;
      const stemHeight = 43 * scale;
      const capWidth = 84 * scale;
      const capHeight = 48 * scale;

      const stem = ctx.createLinearGradient(x - stemWidth / 2, 0, x + stemWidth / 2, 0);
      stem.addColorStop(0, "rgba(238, 224, 198, .88)");
      stem.addColorStop(.5, "rgba(255, 246, 224, .96)");
      stem.addColorStop(1, "rgba(222, 209, 185, .9)");
      ctx.fillStyle = stem;
      ctx.beginPath();
      ctx.moveTo(x - stemWidth * .38, baseline);
      ctx.quadraticCurveTo(x - stemWidth * .56, baseline - stemHeight * .48, x - stemWidth * .36, baseline - stemHeight);
      ctx.quadraticCurveTo(x, baseline - stemHeight - 5, x + stemWidth * .36, baseline - stemHeight);
      ctx.quadraticCurveTo(x + stemWidth * .56, baseline - stemHeight * .48, x + stemWidth * .38, baseline);
      ctx.closePath();
      ctx.fill();

      const capY = baseline - stemHeight + 5;
      const cap = ctx.createLinearGradient(x, capY - capHeight, x, capY + 4);
      cap.addColorStop(0, "rgba(247, 177, 198, .98)");
      cap.addColorStop(.62, "rgba(232, 139, 165, .98)");
      cap.addColorStop(1, "rgba(208, 112, 142, .96)");
      ctx.fillStyle = cap;
      ctx.beginPath();
      ctx.moveTo(x - capWidth / 2, capY);
      ctx.bezierCurveTo(x - capWidth * .55, capY - capHeight * .48, x - capWidth * .25, capY - capHeight, x, capY - capHeight);
      ctx.bezierCurveTo(x + capWidth * .33, capY - capHeight * 1.04, x + capWidth * .58, capY - capHeight * .4, x + capWidth / 2, capY);
      ctx.quadraticCurveTo(x + capWidth * .22, capY + 8 * scale, x, capY + 4 * scale);
      ctx.quadraticCurveTo(x - capWidth * .27, capY + 9 * scale, x - capWidth / 2, capY);
      ctx.fill();

      ctx.fillStyle = "rgba(255, 240, 233, .82)";
      for (let spot = -1; spot <= 1; spot += 1) {
        const spotX = x + spot * capWidth * .22;
        const spotY = capY - capHeight * (.47 + (spot % 2) * .08);
        ctx.beginPath();
        ctx.ellipse(spotX, spotY, 3.2 * scale, 4.3 * scale, spot * .18, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  function drawMeadowWashes() {
    const spacing = 310;
    const first = Math.floor(cameraX / spacing) - 1;
    const last = Math.ceil((cameraX + W) / spacing) + 1;
    for (let i = first; i <= last; i += 1) {
      const x = i * spacing + 130 + noiseValue(i, 47) * 70 - cameraX;
      const y = 470 + noiseValue(i, 53) * 46;
      const wash = ctx.createRadialGradient(x, y, 4, x, y, 150);
      wash.addColorStop(0, "rgba(225, 233, 165, .16)");
      wash.addColorStop(.55, "rgba(211, 227, 151, .08)");
      wash.addColorStop(1, "rgba(211, 227, 151, 0)");
      ctx.fillStyle = wash;
      ctx.fillRect(x - 150, y - 150, 300, 300);
    }
  }

  function drawGardenTint(weights) {
    const tint = blendHexColors(GARDEN_STAGES.map(stage => stage.tint), weights);
    const opacity = GARDEN_STAGES.reduce((sum, stage, index) => sum + stage.tintAlpha * weights[index], 0);
    if (opacity <= 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "soft-light";
    ctx.globalAlpha = opacity;
    ctx.fillStyle = tint;
    ctx.fillRect(0, 325, W, H - 325);
    ctx.restore();
  }

  function drawGoldenMeadow(alpha) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();

    ctx.globalAlpha = alpha * .2;
    for (let i = 0; i < 5; i += 1) {
      const startX = 695 + i * 48;
      const endX = startX - 185 + i * 92;
      const beam = ctx.createLinearGradient(startX, 100, endX, 430);
      beam.addColorStop(0, "rgba(255, 247, 215, .34)");
      beam.addColorStop(1, "rgba(255, 247, 215, 0)");
      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(startX - 15, 100);
      ctx.lineTo(endX - 38, 430);
      ctx.lineTo(endX + 38, 430);
      ctx.lineTo(startX + 15, 100);
      ctx.closePath();
      ctx.fill();
    }

    for (let i = 0; i < 9; i += 1) {
      const x = ((i * 149 + elapsed * (11 + i % 3 * 3)) % (W + 50)) - 25;
      const y = 365 + (i * 53) % 205 + Math.sin(elapsed * .7 + i) * 12;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(elapsed * .6 + i) * .8);
      ctx.globalAlpha = alpha * (.5 + (i % 3) * .12);
      ctx.fillStyle = i % 2 ? "#F3C3CA" : "#FFF0CE";
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function drawFireflies(alpha) {
    for (let i = 0; i < 13; i += 1) {
      const x = ((i * 173 + elapsed * (5 + i % 4)) % (W + 30)) - 15;
      const y = 385 + (i * 47) % 195 + Math.sin(elapsed * .8 + i * 1.7) * 14;
      const pulse = .35 + (Math.sin(elapsed * 2.2 + i * 2.1) + 1) * .3;
      const radius = 8 + pulse * 7;
      const glow = ctx.createRadialGradient(x, y, 0, x, y, radius);
      glow.addColorStop(0, "rgba(255, 246, 184, .9)");
      glow.addColorStop(.25, "rgba(255, 228, 149, .62)");
      glow.addColorStop(1, "rgba(255, 222, 140, 0)");
      ctx.save();
      ctx.globalAlpha = alpha * pulse;
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFF4BE";
      ctx.beginPath();
      ctx.arc(x, y, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function drawStarlitSky(alpha) {
    for (let i = 0; i < 42; i += 1) {
      const x = (i * 193 + i * i * 7) % W;
      const y = 18 + (i * 61) % 225;
      const twinkle = .25 + (Math.sin(elapsed * 2.4 + i * 1.9) + 1) * .34;
      const radius = i % 5 === 0 ? 2 : 1.15;
      ctx.save();
      ctx.globalAlpha = alpha * twinkle;
      ctx.fillStyle = i % 3 === 0 ? "#FFEBCB" : "#E8E7FF";
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      if (i % 5 === 0) {
        ctx.fillRect(x - .55, y - 4, 1.1, 8);
        ctx.fillRect(x - 4, y - .55, 8, 1.1);
      }
      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, 310);
    ctx.clip();
    ctx.lineCap = "round";
    ctx.shadowBlur = 24;
    for (let band = 0; band < 3; band += 1) {
      const y = 95 + band * 58 + Math.sin(elapsed * .3 + band) * 9;
      const aurora = ctx.createLinearGradient(0, y - 24, W, y + 34);
      aurora.addColorStop(0, "rgba(190, 219, 218, 0)");
      aurora.addColorStop(.3, band % 2 ? "rgba(212, 188, 226, .42)" : "rgba(170, 223, 208, .48)");
      aurora.addColorStop(.68, band % 2 ? "rgba(166, 192, 226, .4)" : "rgba(225, 190, 213, .38)");
      aurora.addColorStop(1, "rgba(194, 212, 231, 0)");
      ctx.globalAlpha = alpha * .38;
      ctx.strokeStyle = aurora;
      ctx.shadowColor = band % 2 ? "rgba(208, 174, 231, .7)" : "rgba(166, 229, 210, .7)";
      ctx.lineWidth = 25 - band * 4;
      ctx.beginPath();
      ctx.moveTo(-20, y);
      ctx.bezierCurveTo(W * .25, y - 48, W * .48, y + 42, W * .71, y - 11);
      ctx.bezierCurveTo(W * .85, y - 39, W * .94, y + 18, W + 30, y - 12);
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.globalAlpha = alpha * .36;
    ctx.strokeStyle = "rgba(239, 228, 255, .9)";
    ctx.shadowColor = "rgba(218, 214, 255, .9)";
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.strokeRect(7, 7, W - 14, H - 14);
    ctx.restore();

    for (let i = 0; i < 17; i += 1) {
      const x = (i * 113 + elapsed * (3 + i % 3)) % W;
      const y = 330 + (i * 37) % 245;
      const shimmer = .3 + (Math.sin(elapsed * 2.6 + i) + 1) * .28;
      ctx.save();
      ctx.globalAlpha = alpha * shimmer;
      ctx.fillStyle = "#E8E6FF";
      ctx.beginPath();
      ctx.moveTo(x, y - 4);
      ctx.lineTo(x + 1.5, y - 1.5);
      ctx.lineTo(x + 4, y);
      ctx.lineTo(x + 1.5, y + 1.5);
      ctx.lineTo(x, y + 4);
      ctx.lineTo(x - 1.5, y + 1.5);
      ctx.lineTo(x - 4, y);
      ctx.lineTo(x - 1.5, y - 1.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  function drawCelestialWisps(alpha) {
    for (let i = 0; i < 6; i += 1) {
      const x = ((i * 181 + elapsed * (4 + i % 3 * 2)) % (W + 60)) - 30;
      const y = 100 + (i * 79) % 420 + Math.sin(elapsed * .55 + i * 2) * 20;
      const radius = 24 + (Math.sin(elapsed + i) + 1) * 7;
      const wisp = ctx.createRadialGradient(x, y, 0, x, y, radius);
      wisp.addColorStop(0, "rgba(255, 238, 219, .52)");
      wisp.addColorStop(.32, i % 2 ? "rgba(234, 205, 230, .28)" : "rgba(190, 231, 211, .3)");
      wisp.addColorStop(1, "rgba(230, 215, 230, 0)");
      ctx.save();
      ctx.globalAlpha = alpha * .8;
      ctx.fillStyle = wisp;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    drawStarlitSky(alpha * .8);
  }

  function drawTierEffects(weights) {
    if (weights[1] > .01) drawGoldenMeadow(weights[1]);
    if (weights[2] > .01) drawFireflies(weights[2]);
    if (weights[3] > .01) drawStarlitSky(weights[3]);
    if (weights[4] > .01) drawCelestialWisps(weights[4]);
  }

  function drawBackground() {
    const tierWeights = getGardenTierWeights();
    const skyColors = getBlendedSkyColors(tierWeights);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, skyColors[0]);
    sky.addColorStop(.38, skyColors[1]);
    sky.addColorStop(.72, skyColors[2]);
    sky.addColorStop(1, skyColors[3]);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);

    const skyWash = ctx.createRadialGradient(170, 95, 10, 170, 95, 390);
    skyWash.addColorStop(0, "rgba(255, 248, 229, .38)");
    skyWash.addColorStop(1, "rgba(255, 248, 229, 0)");
    ctx.fillStyle = skyWash;
    ctx.fillRect(0, 0, W, 330);

    const sunX = ((818 - cameraX * .035) % (W + 160) + W + 160) % (W + 160) - 80;
    const sunGlow = ctx.createRadialGradient(sunX, 112, 14, sunX, 112, 112);
    sunGlow.addColorStop(0, "rgba(255, 249, 218, .68)");
    sunGlow.addColorStop(.45, "rgba(255, 245, 211, .24)");
    sunGlow.addColorStop(1, "rgba(255, 245, 211, 0)");
    ctx.fillStyle = sunGlow;
    ctx.fillRect(sunX - 115, 0, 230, 230);
    const sun = ctx.createRadialGradient(sunX - 8, 98, 4, sunX, 112, 49);
    sun.addColorStop(0, "rgba(255, 252, 231, .7)");
    sun.addColorStop(1, "rgba(245, 229, 185, .3)");
    ctx.fillStyle = sun;
    ctx.beginPath();
    ctx.arc(sunX, 112, 43, 0, Math.PI * 2);
    ctx.fill();

    clouds.forEach(cloud => {
      const driftX = (cloud.x + elapsed * cloud.speed) % (W + 140) - 70;
      drawCloud(driftX, cloud.y, cloud.s);
    });

    const farHills = ctx.createLinearGradient(0, 300, 0, 440);
    farHills.addColorStop(0, "rgba(166, 204, 187, .92)");
    farHills.addColorStop(1, "rgba(153, 191, 142, .98)");
    drawTerrainLayer(310, 72, 140, 2, .4, farHills);
    const middleHills = ctx.createLinearGradient(0, 350, 0, 470);
    middleHills.addColorStop(0, "#B0D39A");
    middleHills.addColorStop(1, "#9CC47E");
    drawTerrainLayer(346, 42, 235, 8, .48, middleHills);
    drawDistantTrees();
    drawBackFence();
    drawDistantBushes();
    const meadow = ctx.createLinearGradient(0, 390, 0, H);
    meadow.addColorStop(0, "#A9CF80");
    meadow.addColorStop(.42, "#9BC675");
    meadow.addColorStop(1, "#88B66D");
    drawTerrainLayer(376, 19, 210, 14, .92, meadow);
    drawDistantMushrooms();
    drawPerimeterGarden();
    drawMeadowWashes();
    drawMeadowDetails();
    drawGardenTint(tierWeights);
    drawTierEffects(tierWeights);
  }

  function drawFallback(name, x, y, width, height, frame) {
    if (name === "flower") {
      ctx.save();
      ctx.translate(x + width / 2, y + height / 2);
      ctx.fillStyle = "#668b42";
      ctx.fillRect(-1.5, 0, 3, height / 2);
      for (let i = 0; i < 6; i += 1) {
        ctx.rotate(Math.PI / 3);
        ctx.fillStyle = frame ? "#f7c4d2" : "#f7b2c4";
        ctx.beginPath();
        ctx.ellipse(0, -height * .2, width * .13, height * .21, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = "#edc66c";
      ctx.beginPath();
      ctx.arc(0, 0, width * .12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }
    if (name === "bee") {
      ctx.fillStyle = "rgba(255,255,255,.8)";
      ctx.beginPath();
      ctx.ellipse(x + width * .47, y + height * .28, width * .15, height * .2, -.5, 0, Math.PI * 2);
      ctx.ellipse(x + width * .64, y + height * .28, width * .15, height * .2, .5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#e8b94f";
      ctx.beginPath();
      ctx.ellipse(x + width * .53, y + height * .56, width * .32, height * .24, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#59452d";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + width * .48, y + height * .34);
      ctx.lineTo(x + width * .48, y + height * .76);
      ctx.moveTo(x + width * .61, y + height * .34);
      ctx.lineTo(x + width * .61, y + height * .76);
      ctx.stroke();
      return;
    }
    ctx.fillStyle = "#29343a";
    ctx.beginPath();
    ctx.ellipse(x + width / 2, y + height * .68, width * .22, height * .29, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd1b4";
    ctx.beginPath();
    ctx.arc(x + width / 2, y + height * .27, width * .2, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawSprite(name, frame, x, y, width, height, flip = false) {
    const image = sprites[name];
    const [,, , frameCount] = spriteFiles[name];
    const frameWidth = spriteFiles[name][1];
    const frameHeight = spriteFiles[name][2];
    if (!image.complete || !image.naturalWidth) {
      drawFallback(name, x, y, width, height, frame);
      return;
    }
    const sourceFrameWidth = name === "hurt" ? image.naturalWidth : frameWidth;
    const sourceFrameHeight = name === "hurt" ? image.naturalHeight : frameHeight;
    const sourceX = name === "hurt" ? 0 : (frame % frameCount) * sourceFrameWidth;
    ctx.save();
    if (flip) {
      ctx.translate(x + width, y);
      ctx.scale(-1, 1);
      ctx.drawImage(image, sourceX, 0, sourceFrameWidth, sourceFrameHeight, 0, 0, width, height);
    } else {
      ctx.drawImage(image, sourceX, 0, sourceFrameWidth, sourceFrameHeight, x, y, width, height);
    }
    ctx.restore();
  }

  function drawFlower(flower) {
    const size = 26.6;
    const bob = flowerBob(flower);
    const x = flower.x - cameraX;
    drawSprite("flower", Math.floor(elapsed * 3 + flower.phase) % 2, x - size / 2, flower.y - size / 2 + bob, size, size);
  }

  function drawHeartPickup(pickup) {
    const x = pickup.x - cameraX;
    const y = pickup.y + Math.sin(runElapsed * 3 + pickup.phase) * 2;
    const fill = ctx.createLinearGradient(x, y - 17, x, y + 15);
    fill.addColorStop(0, "#F5C7D2");
    fill.addColorStop(1, "#D97F99");
    ctx.save();
    ctx.shadowColor = "rgba(172, 91, 117, .28)";
    ctx.shadowBlur = 12;
    ctx.fillStyle = fill;
    ctx.strokeStyle = "#C8758E";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 13);
    ctx.bezierCurveTo(x - 4, y + 9, x - 16, y + 1, x - 15, y - 7);
    ctx.bezierCurveTo(x - 14, y - 17, x - 3, y - 17, x, y - 9);
    ctx.bezierCurveTo(x + 4, y - 18, x + 15, y - 16, x + 15, y - 7);
    ctx.bezierCurveTo(x + 16, y + 1, x + 4, y + 10, x, y + 13);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, .68)";
    ctx.beginPath();
    ctx.ellipse(x - 6, y - 8, 3, 5, -.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function flowerBob(flower) {
    return Math.sin(elapsed * 2 + flower.phase) * 2;
  }

  function playerOverlapsPickup(x, y, width, height) {
    const playerLeft = player.x - 33;
    const playerRight = player.x + 33;
    const playerTop = player.y - 124;
    const playerBottom = player.y + 1;
    return x + width / 2 >= playerLeft
      && x - width / 2 <= playerRight
      && y + height / 2 >= playerTop
      && y - height / 2 <= playerBottom;
  }

  function touchesPlayer(flower) {
    return playerOverlapsPickup(flower.x, flower.y + flowerBob(flower), 26.6, 26.6);
  }

  function heartBob(pickup) {
    return Math.sin(runElapsed * 3 + pickup.phase) * 2;
  }

  function drawBee(bee) {
    const size = 38.5;
    const x = bee.x - cameraX;
    drawSprite("bee", Math.floor(elapsed * 8 + bee.phase) % 2, x - size / 2, bee.y - size / 2, size, size, bee.direction < 0);
  }

  function drawPlayer() {
    const moving = state === "playing" && player.moving;
    const hurt = player.hurtFor > 0;
    if (player.invulnerable > 0 && Math.floor(elapsed * 17) % 2 === 0 && !hurt) return;
    const name = hurt ? "hurt" : moving ? "walk" : "idle";
    const frame = name === "walk" ? Math.floor(player.walkClock * 8) % 3 : name === "idle" ? Math.floor(elapsed * 1.5) % 2 : 0;
    const width = 142;
    const height = 160;
    const x = player.x - cameraX - width / 2;
    const footPadding = hurt ? 17 : name === "walk" ? [21, 19, 19][frame] : 23;
    const y = player.y - height + footPadding;
    drawSprite(name, frame, x, y, width, height, player.facing < 0);
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    drawBackground();
    flowers.forEach(drawFlower);
    if (heartPickup) drawHeartPickup(heartPickup);
    const sortedActors = bees.map((bee, index) => ({ type: "bee", y: bee.y, index }))
      .concat([{ type: "player", y: player.y, index: 0 }])
      .sort((a, b) => a.y - b.y);
    sortedActors.forEach(actor => actor.type === "bee" ? drawBee(bees[actor.index]) : drawPlayer());
  }

  function ensureAudioGraph() {
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) return false;
    if (audioContext) return true;

    audioContext = new AudioContextConstructor();
    masterGain = audioContext.createGain();
    musicBusGain = audioContext.createGain();
    effectsBusGain = audioContext.createGain();
    masterGain.gain.value = muted ? 0 : .82;
    musicBusGain.gain.value = .28;
    effectsBusGain.gain.value = 1;
    musicBusGain.connect(masterGain);
    effectsBusGain.connect(masterGain);
    masterGain.connect(audioContext.destination);
    return true;
  }

  function scheduleAudioNote(frequency, startAt, duration, volume, type, output, attack) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const attackDuration = Math.min(attack, duration * .35);
    const releaseDuration = Math.min(.3, duration * .35);
    const releaseAt = Math.max(startAt + attackDuration, startAt + duration - releaseDuration);
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, startAt);
    gain.gain.setValueAtTime(.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(volume, startAt + attackDuration);
    gain.gain.setValueAtTime(volume, releaseAt);
    gain.gain.exponentialRampToValueAtTime(.0001, startAt + duration);
    oscillator.connect(gain);
    gain.connect(output);
    oscillator.start(startAt);
    oscillator.stop(startAt + duration + .02);
  }

  function scheduleMusicBar(trackName, barIndex, startAt, output) {
    const track = musicTracks[trackName];
    const barDuration = 4 * 60 / track.bpm;
    const chord = track.chords[barIndex % track.chords.length];
    const melody = track.melody[barIndex % track.melody.length];
    chord.forEach((frequency, index) => {
      scheduleAudioNote(frequency, startAt, barDuration * .96, index === 0 ? .032 : .024, "sine", output, .45);
    });
    scheduleAudioNote(chord[0] / 2, startAt, barDuration * .96, .025, "sine", output, .6);
    melody.forEach((frequency, index) => {
      if (frequency) {
        scheduleAudioNote(frequency, startAt + index * barDuration / melody.length, barDuration / melody.length * .78, .032, "sine", output, .06);
      }
    });
  }

  function scheduleMusic() {
    if (!audioContext || !musicTrackName || !musicTrackGain || muted || audioContext.state !== "running") return;
    const track = musicTracks[musicTrackName];
    const barDuration = 4 * 60 / track.bpm;
    const now = audioContext.currentTime;
    if (nextMusicBarAt < now - barDuration) {
      const skippedBars = Math.floor((now - nextMusicBarAt) / barDuration) + 1;
      musicBarIndex += skippedBars;
      nextMusicBarAt += skippedBars * barDuration;
    }
    while (nextMusicBarAt < now + .25) {
      scheduleMusicBar(musicTrackName, musicBarIndex, nextMusicBarAt, musicTrackGain);
      musicBarIndex += 1;
      nextMusicBarAt += barDuration;
    }
  }

  function fadeOutMusicTrack(trackGain) {
    if (!trackGain || !audioContext) return;
    const now = audioContext.currentTime;
    trackGain.gain.cancelScheduledValues(now);
    trackGain.gain.setTargetAtTime(.0001, now, .06);
    window.setTimeout(() => trackGain.disconnect(), 1000);
  }

  function startBackgroundMusic(trackName) {
    if (!audioContext || !musicBusGain || muted || audioContext.state !== "running") return;
    if (musicTrackName === trackName && musicScheduler !== null) return;
    if (musicScheduler !== null) {
      window.clearInterval(musicScheduler);
      musicScheduler = null;
    }
    fadeOutMusicTrack(musicTrackGain);
    musicTrackName = trackName;
    musicBarIndex = 0;
    nextMusicBarAt = audioContext.currentTime + .05;
    musicTrackGain = audioContext.createGain();
    musicTrackGain.gain.setValueAtTime(.0001, audioContext.currentTime);
    musicTrackGain.gain.linearRampToValueAtTime(1, audioContext.currentTime + .5);
    musicTrackGain.connect(musicBusGain);
    scheduleMusic();
    musicScheduler = window.setInterval(scheduleMusic, 100);
  }

  function stopBackgroundMusic() {
    if (musicScheduler !== null) {
      window.clearInterval(musicScheduler);
      musicScheduler = null;
    }
    const previousGain = musicTrackGain;
    musicTrackGain = null;
    musicTrackName = null;
    fadeOutMusicTrack(previousGain);
  }

  function syncBackgroundMusic() {
    if (!audioContext || muted || audioContext.state !== "running") return;
    const trackName = state === "playing" || state === "paused" || state === "gameover"
      ? "gameplay"
      : "menu";
    startBackgroundMusic(trackName);
  }

  function resumeAudio() {
    if (muted || !ensureAudioGraph()) return;
    if (audioContext.state === "running") {
      syncBackgroundMusic();
      return;
    }
    void audioContext.resume()
      .then(syncBackgroundMusic)
      .catch(error => console.warn("Audio playback could not start:", error));
  }

  function playTone(frequency, duration, type = "sine", volume = .09) {
    if (muted || !ensureAudioGraph()) return;
    if (audioContext.state !== "running") resumeAudio();
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, audioContext.currentTime);
    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(.001, audioContext.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(effectsBusGain);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
  }

  function collectFlower(index) {
    flowers.splice(index, 1);
    flowers.push(makeFlower());
    score += FLOWER_POINTS;
    updateGardenTier();
    if (score > best) {
      best = score;
      newBestThisRun = true;
      saveBest();
    }
    updateHud();
    playTone(740, .16, "sine", .14);
    setTimeout(() => playTone(990, .2, "sine", .11), 65);
  }

  function collectHeart() {
    heartPickup = null;
    hearts = Math.min(HEARTS, hearts + 1);
    heartSpawnAt = null;
    updateHud();
    playTone(880, .2, "sine", .12);
    setTimeout(() => playTone(1100, .22, "sine", .1), 75);
  }

  function hitBee() {
    hearts -= 1;
    player.invulnerable = 1.2;
    player.hurtFor = .38;
    if (hearts > 0 && !heartPickup && heartSpawnAt === null) heartSpawnAt = runElapsed + 60 + random() * 60;
    updateHud();
    playTone(155, .22, "triangle", .17);
    if (hearts <= 0) {
      state = "gameover";
      ui.stage.classList.remove("is-playing");
      clearMovementInputs();
      ui.finalScore.textContent = String(score);
      ui.finalBest.textContent = String(best);
      ui.newBest.classList.toggle("hidden", !newBestThisRun);
      showOnly("gameover");
      updateHud();
    }
  }

  function update(dt) {
    elapsed += dt;
    if (gameToastUntil > 0 && elapsed >= gameToastUntil) {
      ui.gameToast.classList.remove("visible");
      ui.gameToast.textContent = "";
      gameToastUntil = 0;
    }
    beeClock += dt;
    bees.forEach((bee, index) => {
      const before = previousBeePositions[index];
      const phase = beeClock * .75 + bee.phase;
      bee.anchorX += bee.drift * dt;
      if (state === "playing" && Math.abs(bee.anchorX - player.x) > W * .75) {
        bee.anchorX = player.x + (index - 1) * W * .34;
      }
      bee.x = bee.anchorX + Math.sin(phase) * bee.ampX;
      bee.y = beeBaseHeights[index] + Math.sin(phase * 1.3) * bee.ampY + Math.sin(beeClock * 2.3 + bee.phase) * 5;
      bee.direction = bee.x < before.x ? -1 : 1;
      previousBeePositions[index] = { x: bee.x, y: bee.y };
    });

    if (state !== "playing") return;
    runElapsed += dt;
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.hurtFor = Math.max(0, player.hurtFor - dt);
    if (hearts < HEARTS) {
      if (heartPickup === null) {
        if (heartSpawnAt === null) heartSpawnAt = runElapsed + 60 + random() * 60;
        if (runElapsed >= heartSpawnAt) {
          heartPickup = makeHeartPickup();
          heartSpawnAt = null;
          showGameToast("A rare heart appeared nearby!");
        }
      }
    } else {
      heartSpawnAt = null;
    }
    let dx = 0;
    let dy = 0;
    if (isControlDown("arrowleft") || keys.has("a")) dx -= 1;
    if (isControlDown("arrowright") || keys.has("d")) dx += 1;
    if (isControlDown("arrowup") || keys.has("w")) dy -= 1;
    if (isControlDown("arrowdown") || keys.has("s")) dy += 1;
    const moving = dx !== 0 || dy !== 0;
    player.moving = moving;
    if (moving) {
      const length = Math.hypot(dx, dy);
      dx /= length;
      dy /= length;
      const speed = 255;
      player.x += dx * speed * dt;
      player.y = clampPlayerY(player.y + dy * speed * dt);
      cameraX = player.x - W / 2;
      player.walkClock += dt;
      if (dx !== 0) player.facing = dx < 0 ? -1 : 1;
    }

    if (heartPickup && Math.abs(heartPickup.x - player.x) > W * .36) {
      heartPickup = makeHeartPickup();
    }

    for (let i = 0; i < flowers.length; i += 1) {
      if (Math.abs(flowers[i].x - player.x) > W * .7) {
        flowers.splice(i, 1);
        flowers.push(makeFlower());
        i -= 1;
      }
    }

    for (let i = flowers.length - 1; i >= 0; i -= 1) {
      if (touchesPlayer(flowers[i])) collectFlower(i);
    }
    if (heartPickup && playerOverlapsPickup(heartPickup.x, heartPickup.y + heartBob(heartPickup), 36, 36)) {
      collectHeart();
    }
    if (player.invulnerable <= 0) {
      for (const bee of bees) {
        if (Math.hypot(player.x - bee.x, player.y - 66 - bee.y) < 47) {
          hitBee();
          break;
        }
      }
    }
  }

  function frame(timestamp) {
    const dt = lastTime ? Math.min((timestamp - lastTime) / 1000, .04) : 0;
    lastTime = timestamp;
    update(dt);
    render();
    requestAnimationFrame(frame);
  }

  function isControlDown(key) {
    return keys.has(key) || Array.from(touchPointers.values()).includes(key);
  }

  function clearMovementInputs() {
    keys.clear();
    touchPointers.clear();
    ui.touchControls.querySelectorAll(".is-pressed").forEach(button => button.classList.remove("is-pressed"));
  }

  function releaseTouchPointer(event) {
    const key = touchPointers.get(event.pointerId);
    if (!key) return;
    touchPointers.delete(event.pointerId);
    const stillPressed = Array.from(touchPointers.values()).includes(key);
    if (!stillPressed) {
      const direction = Object.keys(directionKeys).find(name => directionKeys[name] === key);
      const button = ui.touchControls.querySelector(`[data-direction="${direction}"]`);
      if (button) button.classList.remove("is-pressed");
    }
  }

  function onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright"].includes(key) || (key === " " && state === "playing")) event.preventDefault();
    if (key === "p" && (state === "playing" || state === "paused")) {
      setPaused();
      return;
    }
    if (state === "playing" && ["arrowup", "arrowdown", "arrowleft", "arrowright", "w", "a", "s", "d"].includes(key)) keys.add(key);
    if (key === "escape" && (!ui.how.classList.contains("hidden") || !ui.account.classList.contains("hidden"))) {
      showOnly("menu");
      state = "menu";
    }
  }

  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }

  document.getElementById("start-button").addEventListener("click", startGame);
  document.getElementById("again-button").addEventListener("click", startGame);
  document.getElementById("pause-button").addEventListener("click", () => {
    if (state === "playing" || state === "paused") setPaused();
  });
  document.getElementById("resume-button").addEventListener("click", setPaused);
  document.getElementById("home-button").addEventListener("click", goHome);
  document.getElementById("pause-home-button").addEventListener("click", goHome);
  document.getElementById("how-button").addEventListener("click", () => showOnly("how"));
  document.getElementById("close-how-button").addEventListener("click", () => showOnly("menu"));
  document.getElementById("got-it-button").addEventListener("click", () => showOnly("menu"));
  document.getElementById("account-link").addEventListener("click", () => {
    if (!authUser && !restorePendingSignup()) setAccountView("login");
    showOnly("account");
  });
  document.getElementById("close-account-button").addEventListener("click", () => showOnly("menu"));
  document.getElementById("account-ok-button").addEventListener("click", () => showOnly("menu"));
  ui.googleSigninButtons.forEach(button => button.addEventListener("click", () => { void signInWithGoogle(); }));
  ui.emailAuthForm.addEventListener("submit", event => {
    event.preventDefault();
    void submitEmailAuth();
  });
  ui.emailSignupForm.addEventListener("submit", event => { void createEmailAccount(event); });
  ui.verifyAccountButton.addEventListener("click", () => { void requestSignupVerification(); });
  ui.resendSignupButton.addEventListener("click", () => { void resendSignupConfirmationEmail(); });
  ui.cancelSignupButton.addEventListener("click", cancelPendingSignup);
  ui.signupNickname.addEventListener("input", savePendingSignupNickname);
  ui.recoveryRequestForm.addEventListener("submit", event => { void sendPasswordRecovery(event); });
  ui.resendRecoveryButton.addEventListener("click", () => { void sendPasswordRecovery(null, true); });
  ui.recoveryUpdateForm.addEventListener("submit", event => { void updateRecoveredPassword(event); });
  document.getElementById("show-signup-button").addEventListener("click", () => {
    if (!restorePendingSignup()) {
      setAccountView("signup");
      setAccountFeedback("");
    }
  });
  document.getElementById("show-login-from-signup").addEventListener("click", () => {
    setAccountView("login");
    setAccountFeedback("");
  });
  document.getElementById("forgot-password-link").addEventListener("click", () => {
    document.getElementById("recovery-email").value = document.getElementById("auth-email").value.trim();
    setAccountView("recovery-request");
    setAccountFeedback("");
  });
  document.getElementById("show-login-from-recovery").addEventListener("click", () => {
    setAccountView("login");
    setAccountFeedback("");
  });
  document.querySelectorAll("[data-password-toggle]").forEach(button => {
    button.addEventListener("click", () => {
      const input = document.getElementById(button.dataset.passwordToggle);
      const showPassword = input.type === "password";
      input.type = showPassword ? "text" : "password";
      button.textContent = showPassword ? "Hide" : "Show";
      button.setAttribute("aria-label", showPassword ? "Hide password" : "Show password");
      button.setAttribute("aria-pressed", String(showPassword));
    });
  });
  ui.profileForm.addEventListener("submit", event => { void saveProfile(event); });
  ui.signoutButton.addEventListener("click", async () => {
    if (!supabaseClient) return;
    setAccountFeedback("Signing out…");
    try {
      const { error } = await supabaseClient.auth.signOut();
      if (error) setAccountFeedback(`Couldn't sign out: ${getAuthErrorMessage(error)}`);
    } catch (error) {
      setAccountFeedback(`Couldn't sign out: ${getAuthErrorMessage(error)}`);
    }
  });
  ui.sound.addEventListener("change", () => {
    muted = !ui.sound.checked;
    ui.soundState.textContent = muted ? "Off" : "On";
    ui.sound.setAttribute("aria-checked", String(ui.sound.checked));
    if (audioContext && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : .82, audioContext.currentTime, .04);
    }
    if (muted) {
      stopBackgroundMusic();
    } else {
      resumeAudio();
      playTone(660, .055, "sine", .045);
    }
  });
  document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;
    const control = event.target.closest("button, a[href], input[type='checkbox'], [role='button'], [role='switch'], label.sound-toggle");
    if (!control || control.disabled || control.getAttribute("aria-disabled") === "true") return;
    playTone(520, .05, "sine", .035);
  });
  window.addEventListener("click", resumeAudio);
  window.addEventListener("keydown", resumeAudio);
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  ui.touchControls.querySelectorAll("button[data-direction]").forEach(button => {
    button.addEventListener("pointerdown", event => {
      if (state !== "playing") return;
      const direction = button.dataset.direction;
      const key = directionKeys[direction];
      if (!key) return;
      event.preventDefault();
      touchPointers.set(event.pointerId, key);
      button.classList.add("is-pressed");
      button.setPointerCapture(event.pointerId);
    });
    button.addEventListener("pointerup", releaseTouchPointer);
    button.addEventListener("pointercancel", releaseTouchPointer);
    button.addEventListener("lostpointercapture", releaseTouchPointer);
  });
  window.addEventListener("blur", clearMovementInputs);
  window.addEventListener("orientationchange", clearMovementInputs);
  window.addEventListener("resize", resizeCanvas);

  resetRun();
  resizeCanvas();
  initializeSupabase();
  resumeAudio();
  requestAnimationFrame(frame);
})();
