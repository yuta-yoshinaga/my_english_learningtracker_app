# 1. Transcribe iOS speech on the server

Status: accepted, 2026-12-26

## Context

On iOS 27, Safari hears only the first `SpeechRecognition` of a tab ([WebKit 326069](https://bugs.webkit.org/show_bug.cgi?id=326069)).
On the user's iPhone (27.2.1 and 27.3.1) later recognitions stayed silent, and recording failed once recognition had
been used. Recording works in a tab that never starts recognition.

Tried on the phone without success: a new recognizer for each take, a short sample voice before listening, and a page
reload between cards.

## Decision

On iOS and iPadOS the app records and sends the clip to its own Worker, which runs Whisper on Workers AI. Other
browsers keep their own recognition. A passcode protects the API because the site is public.

## Consequences

- Recordings leave the phone. The app says so, and neither audio nor text is stored or logged.
- A take needs a network connection and an extra tap to stop, and the text comes after a few seconds.
- When a fixed iOS is common, the browser recognizer could return. Test on a phone first: a fix in WebKit's source
  does not say which iOS release contains it.
