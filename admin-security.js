/* Two-step sign-in for administrators: the password, then a 6-digit code from an authenticator app.
   The database checks it as well (migration 010), so for anyone who has switched it on, a stolen password is not enough. */

// The signed-in person's confirmed authenticator app, or null.
async function hopeAuthenticator() {
  const { data, error } = await db.auth.mfa.listFactors();
  if (error) throw error;
  return data.totp[0] || null;
}

// The authenticator app that still has to confirm this sign-in, or null when nothing more is needed.
async function hopePendingAuthenticator() {
  const factor = await hopeAuthenticator();
  if (!factor) return null;
  const { data, error } = await db.auth.mfa.getAuthenticatorAssuranceLevel();
  if (error) throw error;
  return data.currentLevel === "aal2" ? null : factor;
}

// Checks a code with Supabase. Returns "" when it is right, otherwise what to tell the person.
async function hopeCodeProblem(factorId, code) {
  try {
    const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code: String(code || "").replace(/\D/g, "") });
    if (!error) return "";
    if (error.status >= 400 && error.status < 500 && error.status !== 429) {
      return "That code did not work. Wait for the next code in your app and try again. If it keeps failing, check that your phone sets its clock automatically.";
    }
    return "The code could not be checked: " + error.message;
  } catch (error) {
    return "The code could not be checked: " + error.message;
  }
}

function hopeShowPasswordStep() {
  $("#codeform").classList.add("hidden");
  $("#codeform").reset();
  $("#passwordstep").classList.remove("hidden");
}
function hopeAskForCode(factor) {
  $("#workspace").classList.add("hidden");
  $("#login").classList.remove("hidden");
  $("#passwordstep").classList.add("hidden");
  $("#codeform").classList.remove("hidden");
  const input = $("#codeform [name=code]");
  input.focus();
  say("");
  $("#codeform").onsubmit = async (event) => {
    event.preventDefault();
    say("Checking your code…");
    try {
      const problem = await hopeCodeProblem(factor.id, input.value);
      if (problem) {
        input.value = "";
        input.focus();
        say(problem);
        return;
      }
      hopeShowPasswordStep();
      await enter();
    } catch (error) {
      say(error.message);
    }
  };
  $("#codecancel").onclick = async () => {
    await db.auth.signOut({ scope: "local" });
    hopeShowPasswordStep();
    say("");
  };
}

async function loadSecurity() {
  const panel = $("#security");
  const factor = await hopeAuthenticator();
  if (factor) {
    panel.innerHTML = '<h2>Two-step sign-in is on</h2><p>Signing in to your account needs your password and a code from your authenticator app.</p>' +
      '<button type="button" class="b danger" id="mfa-off">Turn off two-step sign-in</button>';
    $("#mfa-off").onclick = async () => {
      if (!confirm("Turn off two-step sign-in? Anyone who learns your password could then get in.")) return;
      const { error } = await db.auth.mfa.unenroll({ factorId: factor.id });
      if (error) { say("Could not turn it off: " + error.message); return; }
      await loadSecurity();
      say("Two-step sign-in is off.");
    };
    return;
  }
  panel.innerHTML = '<h2>Two-step sign-in is off</h2>' +
    '<p>Your password is the only thing protecting the donation account number, visitors\' messages and private photos. Two-step sign-in also asks for a code from your phone.</p>' +
    '<p>You need a free authenticator app on your phone, such as Google Authenticator or Microsoft Authenticator.</p>' +
    '<button type="button" class="b primary" id="mfa-start">Set up two-step sign-in</button><div id="mfa-setup"></div>';
  $("#mfa-start").onclick = async () => {
    say("Preparing…");
    try { await hopeSetUpAuthenticator(); say(""); }
    catch (error) { say("Could not start the setup: " + error.message); }
  };
}

async function hopeSetUpAuthenticator() {
  const { data: existing, error: listError } = await db.auth.mfa.listFactors();
  if (listError) throw listError;
  // A setup that was started but never finished would block this one.
  for (const unfinished of existing.all.filter((item) => item.factor_type === "totp" && item.status === "unverified")) {
    const { error } = await db.auth.mfa.unenroll({ factorId: unfinished.id });
    if (error) throw error;
  }
  const { data, error } = await db.auth.mfa.enroll({ factorType: "totp", friendlyName: "HopeAlive admin" });
  if (error) throw error;
  $("#mfa-start").classList.add("hidden");
  $("#mfa-setup").innerHTML = '<ol><li>In the authenticator app, choose “Scan a QR code” and scan this picture:<br><img id="mfa-qr" alt="QR code for your authenticator app" width="200" height="200"></li>' +
    '<li>Write down this setup key and keep it somewhere safe. If you lose your phone, it lets you add the account to a new one:<br><code id="mfa-key" style="overflow-wrap:anywhere;font-size:18px"></code></li>' +
    '<li>Type the 6-digit code the app shows now:<form id="mfa-confirm"><label>6-digit code<input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="7" required></label><button class="b primary">Turn on two-step sign-in</button></form></li></ol>';
  $("#mfa-qr").src = data.totp.qr_code;
  $("#mfa-key").textContent = data.totp.secret;
  $("#mfa-confirm").onsubmit = async (event) => {
    event.preventDefault();
    const input = $("#mfa-confirm [name=code]");
    say("Checking your code…");
    const problem = await hopeCodeProblem(data.id, input.value);
    if (problem) {
      input.value = "";
      say(problem);
      return;
    }
    await loadSecurity();
    say("Two-step sign-in is on. You will be asked for a code the next time you sign in.");
  };
}
