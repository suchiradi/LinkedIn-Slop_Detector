# LinkedIn Slop Detector 🔍

A Chrome extension that flags engagement bait internship/job posts on LinkedIn posts that ask you to follow, comment, or DM before sharing a "link" that often turns out to be a scam or referral trap.

## What it does

- Scans your LinkedIn feed as you scroll
- Flags posts using patterns like "follow me and comment", "DM me for the link", "only 10 spots left"
- Skips posts that contain a real direct link (legit posts almost always have one)
- Shows an inline warning banner on flagged posts
- Popup shows live counts: flagged / scanned / clean

## Install

1. Clone this repo
2. Go to `chrome://extensions`, enable **Developer mode**
3. Click **Load unpacked**, select the project folder
4. Open LinkedIn and scroll

## Project structure

```
content.js     — scans posts, scores them, injects warnings
popup.html/css/js — extension popup UI
manifest.json  — extension config
icons/         — extension icons
```

## Known limitations

- "Recent activity" pages don't work (LinkedIn loads them in sandboxed iframes)
- Phrase-based detection — not AI, so it can miss creative wording
- Desktop only (Chrome extensions don't run on mobile)

