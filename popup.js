// ── TAB CHECK ─────────────────────────────────
// Check if the current tab is LinkedIn.
// If not, show inactive state in the popup.

function checkIfLinkedIn() {
  chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
    const tab = tabs[0];
    const isLinkedIn = tab && tab.url && tab.url.includes('linkedin.com');

    const statusDot   = document.getElementById('statusDot');
    const statusLabel = document.querySelector('.status-label');
    const body        = document.body;

    if (isLinkedIn) {
      // We're on LinkedIn — save this tab's ID so we
      // can check later if it's still open
      chrome.storage.local.set({ activeTabId: tab.id });

      statusDot.style.background = '#4ade80';
      statusLabel.textContent    = 'active';
      body.style.opacity         = '1';

    } else {
      // Not on LinkedIn — check if the LinkedIn tab
      // we were scanning is still open anywhere
      chrome.storage.local.get(['activeTabId'], function(data) {

        if (!data.activeTabId) {
          // No LinkedIn tab was ever opened — just clear
          clearDisplay();
          return;
        }

        // Check if that specific tab still exists
        chrome.tabs.get(data.activeTabId, function(linkedInTab) {
          if (chrome.runtime.lastError || !linkedInTab) {
            // Tab no longer exists — LinkedIn was closed
            // Clear everything
            chrome.storage.local.clear(function() {
              clearDisplay();
            });
          }
          // If tab still exists, keep the count visible
        });
      });

      statusDot.style.background = '#94a3b8';
      statusLabel.textContent    = 'not on LinkedIn';
      body.style.opacity         = '0.6';
    }
  });
}

// Separate function to reset the display
function clearDisplay() {
  flaggedCount.textContent = '0';
  scannedCount.textContent = '0';
  document.getElementById('cleanCount').textContent  = '0';
  document.getElementById('progressBar').style.width = '0%';
  document.getElementById('progressLabel').textContent = 'no posts scanned yet';
  document.getElementById('feedCount').textContent   = '';
  flagFeed.innerHTML = `
    <div class="empty-state">
      <div class="empty-icon">🔍</div>
      <div class="empty-text">No slop detected yet</div>
      <div class="empty-sub">Go scroll your LinkedIn feed</div>
    </div>`;
}

// Run the check when popup opens
checkIfLinkedIn();
const flaggedCount = document.getElementById('flaggedCount');
const scannedCount = document.getElementById('scannedCount');
const flagFeed     = document.getElementById('flagFeed');
const clearBtn     = document.getElementById('clearBtn');

// ── LOAD AND DISPLAY DATA ─────────────────────
// Called every time we want to refresh the popup display

function refreshDisplay() {
  chrome.storage.local.get(['flagged', 'scanned'], function(data) {
    const flagged = data.flagged || [];
    const scanned = data.scanned || 0;

    flaggedCount.textContent = flagged.length;
    scannedCount.textContent = scanned;
    // Update the clean count
const clean = Math.max(0, scanned - flagged.length);
document.getElementById('cleanCount').textContent = clean;

// Update progress bar — what % of scanned posts were slop
const pct = scanned > 0 ? Math.round((flagged.length / scanned) * 100) : 0;
document.getElementById('progressBar').style.width = pct + '%';
document.getElementById('progressLabel').textContent = scanned > 0
  ? `${pct}% of scanned posts were slop`
  : 'no posts scanned yet';

// Update feed count label
document.getElementById('feedCount').textContent = flagged.length > 0
  ? `${flagged.length} found`
  : '';

    if (flagged.length > 0) {
      flagFeed.innerHTML = '';
      flagged.slice().reverse().forEach(function(post) {
        const item = document.createElement('div');
        item.className = 'flag-item';
        item.innerHTML = `
          <div class="flag-dot"></div>
          <div class="flag-text">${post.snippet}</div>
          <div class="flag-score">${post.score}pts</div>
        `;
        flagFeed.appendChild(item);
      });
    } else {
      flagFeed.innerHTML = '<div class="empty-state">No slop detected yet.<br/>Go scroll LinkedIn.</div>';
    }
  });
}

// ── LIVE UPDATES ──────────────────────────────
// This is the key fix for live counting.
// chrome.storage.onChanged fires every time content.js
// saves new scan results — so the popup updates
// automatically as you scroll, no clicking needed.

chrome.storage.onChanged.addListener(function(changes) {
  refreshDisplay();
});

// ── CLEAR BUTTON ──────────────────────────────
clearBtn.addEventListener('click', function() {
  chrome.storage.local.clear(function() {
    flaggedCount.textContent = '0';
    scannedCount.textContent = '0';
    flagFeed.innerHTML = '<div class="empty-state">No slop detected yet.<br/>Go scroll LinkedIn.</div>';

    chrome.tabs.query({ active: true, currentWindow: true }, function(tabs) {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'reset' });
      }
    });
  });
});

// ── INITIAL LOAD ──────────────────────────────
refreshDisplay();