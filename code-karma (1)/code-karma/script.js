// ============================================================
// script.js — CODE KARMA  |  Shared Application Logic
// Covers: Auth state, Navbar, Toast, Karma Engine, Helpers
// FR-01, FR-02, FR-07, FR-08, FR-09, FR-10, FR-11
// ============================================================

// ─────────────────────────────────────────────
// 1. GLOBAL STATE
// ─────────────────────────────────────────────
let currentUser  = null;   // Firebase Auth user object
let currentProfile = null; // Firestore /users document data

// ─────────────────────────────────────────────
// 2. AUTH STATE LISTENER  (FR-02)
//    Single source of truth for auth across all pages.
//    Called once on every page via initPage().
// ─────────────────────────────────────────────
function initPage(options = {}) {
  const {
    requireAuth  = true,   // redirect to login if not authed
    requireAdmin = false,  // redirect if not admin role
    onReady      = null    // callback(user, profile) when ready
  } = options;

  auth.onAuthStateChanged(async (user) => {
    if (!user) {
      if (requireAuth) {
        window.location.href = 'login.html';
        return;
      }
      // Public page — just hide loading
      hideLoading();
      if (onReady) onReady(null, null);
      return;
    }

    currentUser = user;

    // Fetch Firestore profile
    try {
      const snap = await db.collection('users').doc(user.uid).get();
      if (snap.exists) {
        currentProfile = snap.data();
      } else {
        // Profile missing — create a default one
        currentProfile = await createUserProfile(user);
      }
    } catch (e) {
      console.error('Profile fetch error:', e);
      currentProfile = { displayName: user.email, karmaBalance: 0, role: 'student' };
    }

    if (requireAdmin && currentProfile.role !== 'admin') {
      window.location.href = 'dashboard.html';
      return;
    }

    renderNavbar();
    hideLoading();
    if (onReady) onReady(user, currentProfile);
  });
}

// ─────────────────────────────────────────────
// 3. CREATE USER PROFILE IN FIRESTORE  (FR-01)
// ─────────────────────────────────────────────
async function createUserProfile(user, extraData = {}) {
  const profile = {
    uid:          user.uid,
    email:        user.email,
    displayName:  extraData.displayName || user.email.split('@')[0],
    profilePicURL:'',
    karmaBalance: 0,
    role:         'student',
    joinDate:     firebase.firestore.FieldValue.serverTimestamp(),
    submissionCount: 0,
    reviewCount:     0,
    ...extraData
  };
  await db.collection('users').doc(user.uid).set(profile);
  return profile;
}

// ─────────────────────────────────────────────
// 4. NAVBAR RENDER
//    Shows username + karma for authed users,
//    login/register links for guests.
// ─────────────────────────────────────────────
function renderNavbar() {
  const guestNav   = document.getElementById('guest-nav');
  const userNav    = document.getElementById('user-nav');
  const karmaBadge = document.getElementById('nav-karma');
  const userNameEl = document.getElementById('nav-username');
  const adminLink  = document.getElementById('nav-admin');

  if (!currentUser) {
    if (guestNav) guestNav.classList.remove('hidden');
    if (userNav)  userNav.classList.add('hidden');
    return;
  }

  if (guestNav) guestNav.classList.add('hidden');
  if (userNav)  userNav.classList.remove('hidden');
  if (karmaBadge) karmaBadge.textContent = '⚡ ' + (currentProfile?.karmaBalance ?? 0) + ' karma';
  if (userNameEl) userNameEl.textContent = currentProfile?.displayName || currentUser.email.split('@')[0];
  if (adminLink)  adminLink.classList.toggle('hidden', currentProfile?.role !== 'admin');

  // Highlight active nav link
  const path = window.location.pathname.split('/').pop();
  document.querySelectorAll('.navbar-nav a').forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === path);
  });
}

// ─────────────────────────────────────────────
// 5. LOGOUT
// ─────────────────────────────────────────────
async function logout() {
  await auth.signOut();
  window.location.href = 'login.html';
}

// ─────────────────────────────────────────────
// 6. KARMA ENGINE  (FR-08)
//    Formula: karma = min(5 + floor(totalChars / 50), 15)
//    Exact as per report Section 13.4 and FR-08.
// ─────────────────────────────────────────────
function computeKarma(feedbackText) {
  const totalChars = feedbackText.trim().length;
  return Math.min(5 + Math.floor(totalChars / 50), 15);
}

/**
 * Award karma to a user atomically using Firestore batch write.
 * Updates /users karmaBalance AND logs to /karmaTransactions.
 * (FR-08, FR-11)
 *
 * @param {string} userId        - UID of the user receiving karma
 * @param {number} points        - Points to award
 * @param {string} eventType     - 'review_submitted' | 'review_upvoted' | 'bonus'
 * @param {string} referenceId   - reviewId or submissionId for traceability
 * @param {string} description   - Human-readable description for log
 */
async function awardKarma(userId, points, eventType, referenceId, description) {
  const batch = db.batch();

  // 6a. Update user's karmaBalance
  const userRef = db.collection('users').doc(userId);
  batch.update(userRef, {
    karmaBalance: firebase.firestore.FieldValue.increment(points)
  });

  // 6b. Log karma transaction (FR-11)
  const txRef = db.collection('karmaTransactions').doc();
  batch.set(txRef, {
    transactionId: txRef.id,
    userId:        userId,
    eventType:     eventType,
    pointsAwarded: points,
    referenceId:   referenceId,
    description:   description,
    timestamp:     firebase.firestore.FieldValue.serverTimestamp()
  });

  await batch.commit();
}

// ─────────────────────────────────────────────
// 7. REVIEWER ASSIGNMENT  (FR-03 / UC-03)
//    Fisher-Yates shuffle → pick up to 3 reviewers
//    excluding the submitter.
// ─────────────────────────────────────────────
async function assignReviewers(submitterUID, submissionId) {
  // Get all student users except submitter
  const snap = await db.collection('users')
    .where('role', '==', 'student')
    .get();

  let candidates = [];
  snap.forEach(doc => {
    if (doc.id !== submitterUID) candidates.push(doc.id);
  });

  // Fisher-Yates shuffle
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [candidates[i], candidates[j]] = [candidates[j], candidates[i]];
  }

  const reviewers = candidates.slice(0, 3);
  const status    = reviewers.length > 0 ? 'under_review' : 'pending_review';

  await db.collection('submissions').doc(submissionId).update({
    reviewerUIDs: reviewers,
    status:       status
  });

  return reviewers;
}

// ─────────────────────────────────────────────
// 8. LANGUAGE TAG HELPER
// ─────────────────────────────────────────────
function langTag(lang) {
  const map = {
    'Python':     'tag-python',
    'Java':       'tag-java',
    'C++':        'tag-cpp',
    'JavaScript': 'tag-js',
    'C':          'tag-c'
  };
  const cls = map[lang] || 'tag-other';
  return `<span class="tag ${cls}">${lang}</span>`;
}

function statusTag(status) {
  const map = {
    'pending_review': { cls: 'tag-pending',  label: 'Pending' },
    'under_review':   { cls: 'tag-assigned', label: 'Under Review' },
    'reviewed':       { cls: 'tag-reviewed', label: 'Reviewed' }
  };
  const s = map[status] || { cls: 'tag-other', label: status };
  return `<span class="tag ${s.cls}">${s.label}</span>`;
}

function starDisplay(rating) {
  return '★'.repeat(rating) + '☆'.repeat(5 - rating);
}

function formatDate(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(ts) {
  if (!ts) return '—';
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

// Karma tier helper (FR-09 leaderboard tiers)
function karmaTier(pts) {
  if (pts >= 500) return { label: 'Platinum', cls: 'tier-platinum', icon: '💎', next: null, nextPts: 0 };
  if (pts >= 201) return { label: 'Gold',     cls: 'tier-gold',     icon: '🥇', next: 'Platinum', nextPts: 500 };
  if (pts >= 51)  return { label: 'Silver',   cls: 'tier-silver',   icon: '🥈', next: 'Gold',     nextPts: 201 };
  return              { label: 'Bronze',   cls: 'tier-bronze',   icon: '🥉', next: 'Silver',   nextPts: 51  };
}

// ─────────────────────────────────────────────
// 9. TOAST NOTIFICATIONS
// ─────────────────────────────────────────────
function showToast(message, type = 'info', duration = 3500) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', error: '❌', info: '⚡' };
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span>${icons[type] || '⚡'}</span><span>${message}</span>`;
  container.appendChild(toast);

  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 280);
  }, duration);
}

// ─────────────────────────────────────────────
// 10. LOADING OVERLAY
// ─────────────────────────────────────────────
function showLoading(msg = 'Loading...') {
  const el = document.getElementById('loading-overlay');
  if (el) {
    el.classList.remove('hidden');
    const p = el.querySelector('p');
    if (p) p.textContent = msg;
  }
}

function hideLoading() {
  const el = document.getElementById('loading-overlay');
  if (el) el.classList.add('hidden');
}

// ─────────────────────────────────────────────
// 11. FORM VALIDATION HELPERS  (FR-01)
// ─────────────────────────────────────────────

// Password must be min 8 chars, 1 uppercase, 1 digit, 1 special char
function validatePassword(password) {
  const re = /^(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]).{8,}$/;
  return re.test(password);
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showFieldError(inputEl, message) {
  inputEl.style.borderColor = 'var(--red)';
  let errEl = inputEl.parentElement.querySelector('.field-error');
  if (!errEl) {
    errEl = document.createElement('p');
    errEl.className = 'field-error';
    errEl.style.cssText = 'color:var(--red);font-size:0.75rem;margin-top:5px;';
    inputEl.parentElement.appendChild(errEl);
  }
  errEl.textContent = message;
}

function clearFieldErrors(formEl) {
  formEl.querySelectorAll('input, select, textarea').forEach(el => {
    el.style.borderColor = '';
  });
  formEl.querySelectorAll('.field-error').forEach(el => el.remove());
}

// ─────────────────────────────────────────────
// 12. FIRESTORE ERROR MAPPER
// ─────────────────────────────────────────────
function firebaseErrorMessage(code) {
  const map = {
    'auth/email-already-in-use':    'An account with this email already exists.',
    'auth/invalid-email':           'Please enter a valid email address.',
    'auth/weak-password':           'Password is too weak.',
    'auth/user-not-found':          'Invalid email or password.',
    'auth/wrong-password':          'Invalid email or password.',
    'auth/invalid-credential':      'Invalid email or password.',
    'auth/too-many-requests':       'Too many failed attempts. Please try again later.',
    'auth/network-request-failed':  'Network error. Check your internet connection.',
  };
  return map[code] || 'Something went wrong. Please try again.';
}

// ─────────────────────────────────────────────
// 13. SHARED NAVBAR HTML GENERATOR
//     Injected by each page into #navbar-placeholder
// ─────────────────────────────────────────────
function renderNavHTML() {
  return `
  <nav class="navbar">
    <div class="container">
      <a href="dashboard.html" class="navbar-brand">
        <div class="logo-icon">CK</div>
        Code Karma
      </a>
      <ul class="navbar-nav" id="user-nav">
        <li><a href="dashboard.html">🏠 Dashboard</a></li>
        <li><a href="submit.html">📤 Submit</a></li>
        <li><a href="review.html">📝 Review</a></li>
        <li><a href="karma.html">⚡ Karma</a></li>
        <li><a href="admin.html" id="nav-admin" class="hidden">🛡 Admin</a></li>
        <li><span class="karma-badge" id="nav-karma">⚡ 0 karma</span></li>
        <li><a href="#" onclick="logout(); return false;" style="color:var(--red)">Logout (<span id="nav-username"></span>)</a></li>
      </ul>
      <ul class="navbar-nav" id="guest-nav" style="display:flex">
        <li><a href="login.html">Login</a></li>
        <li><a href="register.html" class="btn btn-primary btn-sm">Register</a></li>
      </ul>
    </div>
  </nav>`;
}
