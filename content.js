// ─────────────────────────────────────────────
//  LinkedIn Slop Detector — content.js
//  Rewritten with smarter post detection
//  and URL-aware scoring
// ─────────────────────────────────────────────
// Reset storage every time LinkedIn is freshly loaded.
// content.js only runs on a fresh page load, so this
// is the most reliable signal for "new session".
chrome.storage.local.set({ flagged: [], scanned: 0, session: '' });

// ── PART 1: SLOP SIGNALS ─────────────────────
// Each phrase has a score and a reason.
// Scores add up — if total crosses FLAG_THRESHOLD
// the post gets flagged.

const SLOP_SIGNALS = [
  { phrase: "comment interested",          score: 40, reason: "asks you to comment before sharing the link" },
  { phrase: "comment yes",                 score: 35, reason: "asks you to comment before sharing the link" },
  { phrase: "comment true",                score: 35, reason: "asks you to comment before sharing the link" },
  { phrase: "type interested",             score: 40, reason: "asks you to comment before sharing the link" },
  { phrase: "type yes",                    score: 35, reason: "asks you to comment before sharing the link" },
  { phrase: "dm me for the link",          score: 45, reason: "link only shared privately via DM" },
  { phrase: "dm me for link",              score: 45, reason: "link only shared privately via DM" },
  { phrase: "i'll dm you",                 score: 40, reason: "link only shared privately via DM" },
  { phrase: "i will dm you",              score: 40, reason: "link only shared privately via DM" },
  { phrase: "follow me and comment",       score: 45, reason: "forces you to follow before getting the link" },
  { phrase: "follow and comment",          score: 40, reason: "forces you to follow before getting the link" },
  { phrase: "follow me to receive",        score: 45, reason: "forces you to follow before getting the link" },
  { phrase: "follow me for the link",      score: 45, reason: "forces you to follow before getting the link" },
  { phrase: "to get the link",             score: 35, reason: "link is hidden until you take an action" },
  { phrase: "to get the application link", score: 40, reason: "link is hidden until you take an action" },
  { phrase: "get the application link",    score: 35, reason: "link is hidden until you take an action" },
  { phrase: "send me a message",           score: 25, reason: "link only shared privately via DM" },
  { phrase: "message me for",              score: 30, reason: "link only shared privately via DM" },
  { phrase: "like the post",               score: 25, reason: "asking for likes before sharing the link" },
  { phrase: "connect with me",             score: 20, reason: "forcing a connection to get the link" },
  { phrase: "drop your email",             score: 35, reason: "collecting your personal contact info" },
  { phrase: "comment your email",          score: 40, reason: "collecting your personal contact info" },
  { phrase: "only 5 spots",                score: 20, reason: "fake urgency — probably not true" },
  { phrase: "only 10 spots",               score: 20, reason: "fake urgency — probably not true" },
  { phrase: "limited spots",               score: 15, reason: "fake urgency — probably not true" },
  { phrase: "first 50 people",             score: 20, reason: "fake urgency — probably not true" },
  { phrase: "first 100 people",            score: 20, reason: "fake urgency — probably not true" },
  { phrase: "guaranteed placement",        score: 25, reason: "unrealistic promise — no one can guarantee this" },
  { phrase: "100% placement",              score: 25, reason: "unrealistic promise — no one can guarantee this" },
];


// ── PART 2: URL CHECKER ──────────────────────
// Returns true if the post text contains a
// real direct link like https://careers.google.com
// Genuine posts almost always have one.
// Slop posts structurally cannot — withholding
// the link IS the point of the scam.

function containsDirectURL(text) {
  // This is called a "regular expression" — a pattern matcher.
  // It looks for anything starting with http:// or https://
  const urlPattern = /https?:\/\/[^\s]+/i;
  return urlPattern.test(text);
}


// ── PART 3: SCORING FUNCTION ─────────────────
// Analyses one post's text.
// Returns { score, reasons }

function analysePost(text) {
  const lower = text.toLowerCase();
  let totalScore = 0;
  let reasons = [];

  // Check each signal phrase
  SLOP_SIGNALS.forEach(function(signal) {
    if (lower.includes(signal.phrase)) {
      totalScore += signal.score;
      if (!reasons.includes(signal.reason)) {
        reasons.push(signal.reason);
      }
    }
  });

  // ★ KEY IMPROVEMENT: if the post has a direct URL,
  // cut the score in half. Genuine posts include links.
  // Slop posts hide them behind follows/comments.
  if (containsDirectURL(text)) {
    totalScore = Math.floor(totalScore * 0.5);
    // Add a note so we can see this in debugging
    reasons.push("direct link found — score halved");
  }

  return { score: totalScore, reasons: reasons };
}


// ── PART 4: WARNING BANNER ───────────────────
// Injects a visible warning onto a flagged post.

function injectWarning(postElement, analysis) {
  if (postElement.querySelector('.slop-warning')) return;

  const displayReasons = analysis.reasons
    .filter(r => r !== "direct link found — score halved")
    .join(' · ');

  const banner = document.createElement('div');
  banner.className = 'slop-warning';
  banner.innerHTML = `
    <div class="slop-warning-inner">
      <div class="slop-warning-icon">⚠️</div>
      <div class="slop-warning-body">
        <div class="slop-warning-header">
          <span class="slop-warning-title">Slop Detected</span>
          <span class="slop-warning-score">${analysis.score} pts</span>
        </div>
        <div class="slop-warning-reasons">${displayReasons}</div>
        <div class="slop-warning-tip">This post may be using engagement bait to withhold a job link.</div>
      </div>
    </div>
  `;

  postElement.insertBefore(banner, postElement.firstChild);
}


// ── PART 5: STYLES ───────────────────────────
// Injected once into the LinkedIn page.

function injectStyles() {
  if (document.getElementById('slop-styles')) return;

  const style = document.createElement('style');
style.textContent = `
  .slop-warning {
    padding: 10px 16px 0;
    position: relative;
    z-index: 999;
  }
  .slop-warning-inner {
    background: #fef3f0;
    border-left: 4px solid #e85d24;
    border-radius: 6px;
    padding: 10px 14px;
    margin-bottom: 8px;
    display: flex;
    align-items: center;
    gap: 10px;
  }
  .slop-warning-icon {
    font-size: 18px;
    flex-shrink: 0;
  }
  .slop-warning-body { flex: 1; }
  .slop-warning-header {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .slop-warning-title {
    font-weight: 700;
    font-size: 13px;
    color: #c0392b;
    flex: 1;
  }
  .slop-warning-score {
    font-size: 11px;
    font-weight: 700;
    color: #e85d24;
  }
  .slop-warning-reasons {
    font-size: 11px;
    color: #888;
    margin-top: 2px;
  }
`;
  document.head.appendChild(style);
}


// ── PART 6: FIND POST CONTAINER ──────────────
// This is the fix for the selector problem.
//
// Instead of guessing LinkedIn's scrambled class
// names, we find the text box we KNOW exists
// (data-testid="expandable-text-box") and walk
// UP the HTML tree until we find a big enough
// container — that's the full post element.

function getPostContainer(textElement) {
  let el = textElement;

  for (let i = 0; i < 20; i++) {
    el = el.parentElement;
    if (!el) return null;

    // Check for action buttons with various possible aria-labels
    const hasActions = el.querySelector(
      '[aria-label*="Like"], [aria-label*="Comment"], [aria-label*="Repost"], ' +
      '[aria-label*="like"], [aria-label*="comment"], [aria-label*="repost"], ' +
      'button[aria-label*="React"], .react-button__trigger, ' +
      '[data-control-name="comment"]'
    );

    if (hasActions && el.offsetWidth > 300) {
      return el;
    }
  }

  // Fallback — find any sufficiently large parent
  el = textElement;
  for (let i = 0; i < 15; i++) {
    el = el.parentElement;
    if (!el) return null;
    if (el.offsetHeight > 150 && el.offsetWidth > 300) {
      return el;
    }
  }

  return null;
}


// ── PART 7: MAIN SCANNER ─────────────────────

const FLAG_THRESHOLD = 40;
const alreadyScanned = new Set();

// Generate a session ID based on the current date + hour.
// This means counts reset automatically every time you
// open a fresh LinkedIn session (or after an hour gap).
const SESSION_ID = new Date().toISOString().slice(0, 13);

function scanPosts() {
  const textBoxes = document.querySelectorAll(
    '[data-testid="expandable-text-box"]'
  );

  let newlyFlagged = [];
  let scannedThisRound = 0;

  textBoxes.forEach(function(textBox) {
    if (alreadyScanned.has(textBox)) return;
    alreadyScanned.add(textBox);

    const text = textBox.innerText || '';
    if (text.trim().length < 20) return;

    scannedThisRound++;

    const postContainer = getPostContainer(textBox);
    if (!postContainer) return;

    const analysis = analysePost(text);

    if (analysis.score >= FLAG_THRESHOLD) {
      injectWarning(postContainer, analysis);
      const snippet = text.trim().slice(0, 80).replace(/\n/g, ' ') + '…';
      newlyFlagged.push({ snippet, score: analysis.score });
    }
  });

  if (scannedThisRound > 0) {
    chrome.storage.local.get(['session', 'flagged', 'scanned'], function(data) {

      // If the stored session ID is different from current,
      // it means this is a new session — reset everything
      const isSameSession = data.session === SESSION_ID;
      const existing = isSameSession ? (data.flagged || []) : [];
      const scanned  = isSameSession ? (data.scanned  || 0) : 0;

      chrome.storage.local.set({
        session: SESSION_ID,
        flagged: [...existing, ...newlyFlagged],
        scanned: scanned + scannedThisRound
      });
    });
  }
}

// ── PART 8: OBSERVER ─────────────────────────
// Watches for new posts as you scroll.
// LinkedIn loads posts dynamically without
// refreshing the page, so we need this.

function startObserver() {
  const observer = new MutationObserver(function() {
    scanPosts();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true
  });
}
// ── MESSAGE LISTENER ─────────────────────────
// Listens for messages from the popup.
// When "reset" is received, clears the scanned
// memory so posts can be re-scanned fresh.

chrome.runtime.onMessage.addListener(function(message) {
  if (message.action === 'reset') {
    alreadyScanned.clear();
    scanPosts();
  }
});

// ── START ─────────────────────────────────────
injectStyles();
scanPosts();
startObserver();