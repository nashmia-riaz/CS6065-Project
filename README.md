# Platformer exploration study: web questionnaires

Flow (the `uid` travels in the URL the whole way):

```
index.html (consent, assigns uid)
  -> background.html?uid=003
  -> hexad.html?uid=003
  -> game/index.html?uid=003      (Unity WebGL; odd uid = patterns, even = no patterns)
  -> geq.html?uid=003             (Unity redirects here when the game ends)
  -> thanks.html?uid=003
```

Each participant gets one Firestore document, `participants/{uid}`:

```
uid, condition ("patterns" | "no_patterns"), updatedAt
consent:    { agreed, statements, userAgent, screen, submittedAt }
background: { answers, submittedAt }
hexad:      { answers {P1..R4}, scores {philanthropist..player}, itemOrder, submittedAt }
geq:        { answers {Q1..Q14}, scores {competence..positive_affect}, itemOrder, submittedAt }
```

## Setup

1. **Firebase**
   - Create a project at console.firebase.google.com.
   - Build > Firestore Database > Create database (production mode).
   - Project settings > Your apps > add a Web app and copy the config object.
   - Firestore > Rules: paste the contents of `firestore.rules` and publish.
2. **Config.** Open `config.js` and paste the Firebase config. Set `gameUrl`, your name and your email.
3. **Unity**
   - Copy `unity/ExperimentBridge.jslib` to `Assets/Plugins/WebGL/`.
   - Copy `unity/ExperimentSession.cs` into `Assets/`.
   - Set `GeqUrl` in it.
   - Use `ExperimentSession.HasPatterns` to switch the cues on or off.
   - Call `ExperimentSession.FinishAndGoToGEQ()` when the game ends.
4. **Build for GitHub Pages.** In Player Settings > Publishing Settings, set Compression Format to *Disabled*, or enable *Decompression Fallback*. GitHub Pages can't send the headers compressed Unity builds need. Put the build in a `game/` folder next to these files.
5. **Push to GitHub.** Turn on Settings > Pages (deploy from branch).

## Testing

- The pages use ES modules, so open them through a server, not by double-clicking. GitHub Pages works, or run `python -m http.server` in this folder and go to `http://localhost:8000`.
- Run through once with an odd uid and once with an even one. Check both documents in the Firestore console.
- Delete your test documents before real data collection.

## Still to do

- `assignUserId()` in `common.js` is a placeholder that returns a random number. Replace it with the Firestore counter. It needs a transaction on something like `meta/counter`, plus a rule allowing that document to be incremented.
- Check the Hexad and iGEQ item wording against the published versions.
