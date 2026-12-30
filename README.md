<p align="center"><img src="public/icon.svg" width="224" height="224" alt="Carriage logo"></p>

# Carriage · Public Alpha 0.2.0

[Open Carriage](https://www.carriageshare.pages.dev/) · [Production address](https://carriageshare.pages.dev/) · [Contribute](CONTRIBUTING.md) · [Support Carriage](#support-carriage) · [Release notes](CHANGELOG.md) · [Security](SECURITY.md)

Current test build **0.2.0-alpha.4**. Created by **Chaitanya**. Open source under the [MIT license](LICENSE).

Carriage shares files, folders, text and download links between browsers. No account, subscription or installation is required. This is a public alpha. Please try it with disposable files, report problems in GitHub Issues and open pull requests for improvements. Real-device testing on older phones, TVs and consoles is especially welcome.

## Help test the public alpha

**Can you send a small photo to another device, open it, and send it back?** Try a disposable image first. Keep the originals. The relay can read relayed content, so avoid sensitive data. A successful test is useful even when everything works.

[Report a bug](https://github.com/badhechaitu19-cell/carriage/issues/new?template=bug.md) · [Share a device test](https://github.com/badhechaitu19-cell/carriage/issues/new?template=device-test.md) · [Search existing reports](https://github.com/badhechaitu19-cell/carriage/issues)

We need real tests across models, OS releases, browser versions and input methods. Older versions matter too. Pick any two available devices. There is no need to own every platform.

| Devices to try | What to check |
| --- | --- |
| Windows, Linux, macOS and ChromeOS computers | Keyboard shortcuts, folders, drag and drop, ZIP names and saved files |
| Android phones and tablets, iPhones and iPads | Touch, camera pairing, copy and paste, mobile data and downloads |
| Samsung Tizen, LG webOS, Android TV, Google TV, Fire TV, VIDAA and other TVs | Remote navigation, preview, playback, file picker and permanent saving as separate tests |
| Consoles and handhelds with a browser | Focus, controller input, pairing, sending and receiving |

**If anything fails, even before pairing**, tell us exactly where it stopped. Include both device models, OS or firmware versions, browser names and versions, Carriage builds, network types, pairing method, file type and approximate size. Give repeatable steps, expected and actual results, the error text and how often it happens.

Attach a **cropped screenshot** when possible. If screenshots are unavailable, describe what you saw. Hide pairing codes, QR images, links, device names, addresses, private files and notifications. Check the copied report under **Settings → Diagnostics & feedback** before posting. Use [private security reporting](SECURITY.md) for vulnerabilities.

**Contributors** can [fork the project](https://github.com/badhechaitu19-cell/carriage/fork), work on a branch, run the checks below and open a pull request. Include tested devices, remaining limitations and before/after images for visual changes. See [CONTRIBUTING.md](CONTRIBUTING.md).

![Separate Receive and Send cards in an isolated browser test](screenshots/pair.png)

## Try a transfer

1. Open the same version of Carriage on both screens. Choose an optional device name. A browser may expose a model or platform, but it generally cannot read your private Bluetooth or computer name.
2. Enter the other device’s four-digit code, scan its QR, use a private pairing link or select an active browser from Nearby. Check the requester’s code on their screen before choosing Pair. You can decline or block a request. New code rotates your own invitation.
3. Choose recipients on Devices. Add another device if needed. Next opens Share. Back and Next preserve the current connection, queue and drafts while the page stays open.
4. Select files, drop a folder, paste a screenshot or switch to Text or link. Rename, reorder, remove or undo a removal. Folders normally become a ZIP with their paths. Individual mode sends their contents separately. Give a batch ZIP a custom name before sending.
5. Review the offer. Uncheck unwanted files, change local names or opt into a named batch ZIP where available. Keep both screens awake. Transfers shows progress, speed estimates, remaining time and pause controls. Browser downloads may require permission or a manual click. Verify the saved file before deleting the original.

![Share screen with the test queue](screenshots/share.png)

A public download link is fetched on the receiving device after its user acts. Site permissions, authentication, CORS and browser download rules apply. Open original is available when a direct download fails. Carriage does not bypass access restrictions.

## Where did my file go?

| How you received it | Where to find it later |
| --- | --- |
| View or Play / Pause alone | Temporary preview in this tab. Closing or dismissing it discards the unsaved copy. |
| Keep in browser | Return to the **same address and browser profile** and open **Saved files → Open**. Choose View, Play / Pause, Add to send queue, or an available export action. |
| Browser download | Check Downloads in the browser or file manager. The five-minute link in Carriage is temporary. An actual completed download remains on disk. |
| Save to folder / USB | Look inside the selected location under **Carriage Share**, then Audio, Images, Videos, Documents, Packages or Other. Existing names receive a suffix. |
| History | A record of transfers only. Clear history and delete saved files separately. |

**Save one file.** Choose **Keep in browser** on the preview. If a download link appeared instead, choose **Preview or keep** before the link expires. Wait for **Saved in this browser**. Close the tab and try opening it again. Older previews that were never saved cannot be recovered.

**Save future previews.** In **Settings → Downloads**, turn on **Preview files here instead of downloading** and **Automatically keep accepted previews in Saved files**. Accept the incoming files. Saving is opt-in because TVs and tablets are often shared. If you see **Not saved**, keep the tab open, free space and retry or export a copy.

**Privacy and retention.** Saved files use IndexedDB. Other people using this profile can open them. The www and non-www addresses have separate storage. Private sessions, browser cleanup, permissions and storage limits can remove or prevent saves. If offered, **Request persistent storage** asks the browser to protect site data against automatic eviction. It can decline. Clearing site data still deletes these files. Keep a backup outside the browser. See [browser storage limits](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

**Use a drive.** Connect the USB stick, SSD or hard drive. For one copy choose **Save to folder / USB**. For future transfers choose **Settings → Downloads → Choose Save Folder** and grant access to a writable folder on the drive. A successful choice switches future receipts to folder saving. Wait for the saved path and verify the file outside the browser before unplugging. If disconnected, reconnect the drive, grant permission again and retry. If the browser never lists it, use another device to copy files to the drive.

## Apple devices, Android and computers

- **iPhone and iPad** — Open Carriage in Safari. Preview is the initial setting unless you already chose a different mode. Accept a file, tap **Share / Save to Files** when offered, choose **Save to Files**, select an available folder and tap Save. Check **Files → Browse** or [Downloads](https://support.apple.com/en-us/102440). A [compatible attached drive](https://support.apple.com/en-euro/guide/iphone/-iph95baac91f/ios) may appear in Files. If a download link appears, tap Download or Preview or keep. For sending, choose **Select Multiple Files** and use the system picker.
- **macOS** — In Safari use Downloads or Share file where available. Check Finder and [Safari → Settings → General → File download location](https://support.apple.com/en-au/guide/safari/sfri40598/27.0/mac/27). Use a browser that exposes Choose Save Folder for direct folder writes. Command shortcuts work with a keyboard.
- **Android phones and tablets** — Try an updated Chrome browser. Check Downloads in Files or share to an available app. Look for Choose Save Folder in Settings. Storage permissions and app support vary.
- **Windows, Linux and ChromeOS** — Use a current browser. Try Chrome or Edge for approved folder access. Other browsers can use normal downloads, previews and Saved files when supported.

Native sharing appears only if the browser [accepts the specific file](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/canShare). Check the destination app before dismissing the preview. [WebKit storage policy](https://webkit.org/blog/14403/updates-to-storage-policy/) also applies to Safari and web apps.

## Formats and previews

You can transfer arbitrary file types within browser and storage limits. Carriage uses browser decoders without installing codec packs or sending documents to an online viewer.

| File | What to try |
| --- | --- |
| Audio | MP3, WAV, AAC, M4A, FLAC, Ogg, Opus and AIFF |
| Video | MP4, WebM, MOV, MKV, Ogg video and 3GP |
| Images | JPEG, PNG, GIF, WebP, AVIF, HEIC, HEIF, BMP and TIFF |
| Text | TXT, Markdown, JSON, CSV, XML, YAML, logs and subtitles display as plain text up to 64 KiB |
| PDF | **Open PDF** requests the browser's own viewer when advertised on non-TV, non-console profiles. Otherwise use a local app. |
| Office documents, archives, other formats | Choose **Allow files without preview**, select trusted files individually, then accept, keep, share or export. Open them in an appropriate local app. |

An extension identifies a preview candidate. Codecs, decoder support and memory determine whether it plays. Try a small JPEG or H.264/AAC MP4 as a first test. Never open unexpected attachments.

## Troubleshooting

| Symptom | What to try |
| --- | --- |
| Nothing in Nearby | Open Carriage on both devices, keep both screens awake and try the four-digit code. |
| No file picker or saved file | Check Downloads settings and the [TV guide](#sending-and-receiving-on-tvs-and-consoles). A preview lasts only in this tab. |
| Copy or paste blocked | Focus the text field and try the system edit menu or a connected keyboard. |
| Transfer interrupted | Keep both tabs open for recovery. If the pair expires, reconnect and select the original unchanged file. |
| Update available | Finish transfers, keep any previews you want and dismiss them, preserve drafts and disconnect. Select Reload once. Check the build under Settings → Diagnostics & feedback. If an old tab still shows the prompt, close any idle Carriage tabs and reopen the site. Report both build numbers if it repeats. |

## Controls and settings

- Hover, tap or focus a question mark for guidance. Use Tab or arrows, WASD, Enter, Escape, Ctrl+O, supported gamepads or remote directional keys. Browser and firmware restrictions vary.
- **Device** changes the displayed name. **Privacy** controls Nearby visibility and optional auto-accept for paired devices. Leave auto-accept off unless you trust every paired recipient. Some executable extensions require confirmation.
- **Downloads** selects a folder where supported or uses browser downloads. Default downloads may include a category prefix. A custom file name overrides that prefix. The browser may resolve duplicate names itself.
- **Performance** offers Automatic, Maximum and Low resource modes and a relay-only option for new connections. The smaller peer profile takes precedence. Low resource uses two data channels, 16 KiB chunks, smaller checksum reads and more conservative ZIP memory estimates. Larger profiles can use six channels and 60 KiB chunks. ZIP creation consumes memory. Send individual files if the archive would exceed the device budget.
- **Accessibility** offers reduced motion. Touch targets, wrapped controls and separate cards adapt to available space. TVs and consoles can send and receive through compatible browsers. Some embedded browsers lack secure randomness, storage, camera, gamepad or download support.
- **Diagnostics & feedback** copies a report without filenames or pairing credentials. Add your browser, OS, reproduction steps and expected behavior before filing an issue.

## Connectivity and recovery

Nearby lists active, visible Carriage sessions sharing a public IPv4 address or IPv6 prefix. The service compares hashed network hints. Networks with shared gateways can include unrelated users. Different VPNs, IP versions or isolated networks can hide a device. Nearby never lists codes. The same browser profile is filtered, and similar platform and screen-size hints are hidden by default. Show similar devices can reveal another identical model. Separate browsers cannot reliably identify a single physical device. Use manual pairing when discovery misses a phone.

Signaling uses the same Pages hostname under /v2. The site tries WebSocket and falls back to HTTPS polling. Native WebRTC uses STUN and negotiated data channels. A transfer can start or continue through the Cloudflare service if direct connectivity is unavailable. No PeerJS server, TURN credentials, third-party script CDN, custom DNS or user subscription is required. The network still needs access to Pages. [Cloudflare quotas](https://developers.cloudflare.com/durable-objects/platform/pricing/) and browser storage, session, memory and message limits apply. There is no guarantee of uninterrupted or infinite capacity. The alpha uses one coordination object, a finite four-digit code space, request throttling and up to ten simultaneous peers per session.

The relay can read relayed content. Direct WebRTC uses transport encryption. SHA-256 compares received bytes with the sender's digest before offering a download or closing a file writer. This is an integrity check, not identity verification. See [SECURITY.md](SECURITY.md).

Carriage switches to same-origin HTTPS polling if a socket never acknowledges the session within 3.5 seconds or closes repeatedly. Keep the tabs open during short network outages. A stalled transfer asks the receiver which chunk was committed and automatically resends missing data. Recovery depends on the service still recognizing the approved pair.

A quick same-tab receiver reload can restore an active, approved single-file browser download. It requires IndexedDB, session storage, the original sender tab and the same live pairing. The recovery window is 40 seconds. Paused transfers, folder writers, receiver-built ZIPs, multi-file batches, closed tabs and sender reloads are outside this automatic reload path. An expired session requires new approval.

If recovery is unavailable, keep the original file. Pair again, then choose Retry unfinished or reselect the unchanged files. IndexedDB checkpoints depend on the same receiving browser, file identity, save name and chunk size. Missing storage can force a restart. Reloading discards unsent queue entries and active connections. History is local. Settings, partial files and preferences can be erased by clearing site data. An update prompt waits until the session is idle. The cached app shell alone cannot pair offline.

## Controls and shortcuts

Open **Controls** in the header for device-specific hints. Pairing accepts the number row, a numeric keypad in number mode, mouse clicks, touch and text inserted by a phone remote. Select the input first when using a virtual keyboard. Backspace edits the code and Enter connects.

| Input | Actions |
| --- | --- |
| Windows, Linux and Android keyboards | Ctrl + A, C, X, V and Z use native editing. Ctrl + Enter sends the note. |
| Mac, iPad and iPhone keyboards | Use Command for those shortcuts. Without a keyboard, press and hold text or use Select all, Copy and Paste. |
| TV remote | Arrows move focus. OK selects. Back leaves editing first. If forwarded, Red opens Controls, Green opens Devices, Yellow opens Transfers and Blue opens Settings. |
| Standard gamepad | D-pad or left stick moves, right stick scrolls. A/Cross selects, B/Circle returns, X/Square opens Controls and Y/Triangle opens Transfers. LB/RB or L1/R1 switch panels and sharing modes. |
| Media remote | Play, pause or stop an open player. Rewind and fast forward seek ten seconds where supported. |

On **Text or link**, pasting text keeps the editor open. Switch to **Files** to paste a screenshot. If the browser blocks clipboard access, try the native edit menu. Phone remotes such as SmartThings work only when the TV forwards input to the focused field. A browser may reserve buttons, require a physical click to open a file chooser, or omit gamepad support.

## Sending and receiving on TVs and consoles

### Android TV and Google TV

Try [BrowseHere on Google Play](https://play.google.com/store/apps/details?id=com.tcl.browser) first if it is available for your TV. [BrowseHere](https://www.browsehere.net/en/) documents remote navigation and web downloads. Uploads, saving files generated inside a page and direct folder access are separate capabilities. We have not verified all three in BrowseHere on physical hardware.

1. **Send from the TV.** Open [Carriage](https://www.carriageshare.pages.dev/) on both devices, pair them and select a recipient. On the TV, choose **Next → Files → Select Files**. Pick a small JPEG from the system picker and send it. Start inside Carriage. The file manager's Share menu is not required. If no picker opens, the browser or TV may lack [file chooser support](https://developer.android.com/reference/android/webkit/WebChromeClient#onShowFileChooser(android.webkit.WebView,%20android.webkit.ValueCallback%3Candroid.net.Uri[]%3E,%20android.webkit.WebChromeClient.FileChooserParams)).
2. **Save permanently on the TV.** Open **Settings → Downloads → Choose Save Folder** if available. Select a writable parent folder and grant access. Carriage creates **Carriage Share** there or reuses it if you selected that folder directly. Send a small JPEG to the TV, accept it and wait for verification. Close the tab and open the photo from **Carriage Share → Images** in your file manager. Keep the original until this succeeds. You may need to reconnect the folder on a later visit.
3. **If folder selection is missing or fails**, try **Use browser downloads** if available. Accept a new transfer and select **Download** on the TV. Check the browser's download location. If the file is there, move it into a manually created **Carriage Share** folder. If saving fails, enable preview and keep a permanent copy on another device.

A file manager alone cannot grant the browser [permission to write into a folder](https://developer.chrome.com/docs/capabilities/web-apis/file-system-access). If you report a test, include the TV model, OS version, browser version and which of the three steps worked.

### Samsung Tizen and other TVs with limited downloads

On Samsung The Frame, try the built-in Internet browser with **TV preview** enabled. The [2021 Frame LS03A manual](https://manualsfile.com/product/pfc2m71k3m.html) lists file downloads as unsupported under *Read Before Using the Internet Function*. Capabilities vary by model and firmware. Treat receiving as temporary viewing unless you verify a permanent copy separately.

Open Carriage in the TV browser. Look for **TV preview** below the connection status. If it is missing, open **Settings → Downloads → Preview files here instead of downloading**. This also works in browsers that identify themselves as desktops.

1. Pair the sender and TV. Check the request before accepting.
2. Send a single photo, audio track, video or plain text file. For folders, send individual files and leave ZIP bundling off.
3. Choose **Accept** on the TV. Once verification finishes, select **View** or **Play / Pause**. To keep it, choose **Keep in browser** before dismissing. Test **Saved files** after restarting the TV browser.

Connecting a USB drive alone does not grant a website write access. [Samsung's TV application filesystem](https://developer.samsung.com/smarttv/develop/faq/data-and-file-handling.html) and [LG's USB media player](https://www.lg.com/in/support/product-support/troubleshoot/help-library/cs-CT52006776-20153331760725/) have different capabilities from a browser tab. If the browser cannot save locally, receive on a computer, copy to USB, then use the TV media player. Carriage cannot add images to Samsung Art Mode. On webOS, VIDAA, Fire TV, consoles and other devices, check the actual browser's preview, storage and picker controls. [Roku devices without a web browser](https://support.roku.com/article/can-i-browse-the-internet) need another device.

Preview mode suppresses automatic downloads and popups for received files. It requires explicit acceptance. A large selection above 64 MiB asks for confirmation. For smaller files up to 4 MiB, the viewer can try an alternate in-page representation if local media URLs fail.

The TV profiles in `node tests/browser.cjs "" tizen,tizen6,lg,android,fire,vidaa,cast,generic` simulate user agents and missing browser APIs in Edge. Set TV_MEDIA to a folder containing test.mp3 and test.mp4 to include additional playback fixtures. Use `node tests/browser.cjs "" iphone,ipad,mac` to exercise the Apple interface branches in Edge, including reception of a file with no viewer. These simulations do not run Safari, Apple share sheets or physical TV firmware. Test on real hardware before relying on a particular device.

## Support Carriage

I’m Chaitanya, the developer behind Carriage. My first funding goal is a **custom domain** so you can type a short, memorable address on any device, even with a TV remote.

If you’d like to help cover the domain registration and annual renewals, look for the **Sponsor** button at the top of this GitHub repository. It will appear once sponsorships are enabled. A one-time contribution is welcome.

Carriage is free and open source. Sponsorship is optional. [Testing on two devices](CONTRIBUTING.md), [reporting a bug](https://github.com/badhechaitu19-cell/carriage/issues) or opening a pull request also helps.

## Build and test

Use Node.js, Python 3 for packaging and a current Edge browser for the test suite. The build uses Node built-ins. Browser libraries and licenses are in src/vendor. No npm install is needed for a production build.

~~~powershell
node build.mjs
npm.cmd install --no-save --package-lock=false playwright-core ws jszip
node tests/hub.mjs
node tests/updates.cjs
node tests/reconnect.cjs
node tests/layout.cjs
node tests/inputs.cjs
node tests/touch.cjs
node tests/library.cjs
node tests/preparation.cjs
node tests/preparation.cjs fallback
node tests/browser.cjs
~~~

The local test server binds only to loopback and exercises the hub with a WebSocket adapter. The reconnect suite simulates a missing server greeting, early socket closes, a failed polling request and a stale connection. The hub tests check request approval, privacy, blocking and code rotation. The layout suite measures visible control separation and overflow on 13 viewport profiles. The touch suite checks tap styling, keypad retention and keyboard focus on four touchscreen profiles. The input suite exercises 17 simulated profiles, including synthetic gamepad and remote events. Command-key tests check event handling in Edge. Apple hardware and Safari still need testing. The browser suite also injects HTTP 404 responses during pairing and WebRTC negotiation. The browser suite uses two independent Edge contexts. It checks reloads, discovery privacy, card alignment, pairing, text, selective receipt, renaming, byte comparison, interrupted checkpoint recovery, named ZIPs, undo, corrupt packet rejection and forced relay paths. These simulations do not certify real hardware. Use [the manual test guide](CONTRIBUTING.md) for physical devices.

The library test relaunches a disposable Edge profile and verifies stored bytes, deletion, permission denial, simulated drive removal and quota errors. The touch suite simulates native share APIs. The preparation benchmark checks local sender checksum time only. Small files use native SHA-256 where available with a 1 MiB cap on the low-resource path and 8 MiB otherwise. Larger files and failed native calls use the incremental reader. No change to integrity validation or the transfer protocol.

## Architecture and hosting

| Location | Purpose |
| --- | --- |
| src/index.html and style.css | Semantic screens, responsive layout and controls |
| src/core.js, input.js, controls.js, navigation.js, start.js | Input, device profile, settings, QR, help and routing |
| src/network.js, recovery.js and direct.js | Discovery, signaling, HTTP fallback, WebRTC and reconnect |
| src/queue.js, send.js, receive.js, flows.js | Queue, framing, acceptance, checksums and progress |
| src/storage.js, library.js, viewer.js and messages.js | IndexedDB, file writers, text, links and control messages |
| src/sw.js | Network-first app shell with idle update support |
| relay/hub.mjs | Service-bound Worker and SQLite-backed CarriageHub Durable Object |
| functions/v2 | Same-origin Pages gateway for the ALPHA binding |
| functions/api | Compatibility gateway for the previous RELAY service |
| public | Generated static assets and notices |

The browser source is divided into ordered classic scripts for older engines. Build before serving. The generated HTML includes styles and scripts. QR scanning and ZIP libraries initialize on demand. Vendored dependencies include QRCode.js, jsQR, JSZip and js-sha256. See [third-party notices](public/NOTICE.txt).

To self-host, use your own Cloudflare project and unique Worker name. Update relay/wrangler.toml and both ALPHA service declarations in wrangler.toml. The private Worker has no public route. Keep HUB and its SQLite migration together. The original site's RELAY binding points to carriage-relay for older clients. On a fresh account without that service remove both RELAY entries and functions/api. The alpha does not require ROOMS. Set your Pages project name in wrangler.toml and create that project with main as its production branch before deploying. Run these commands from the package root using a working Wrangler installation.

~~~powershell
npx.cmd wrangler login
npx.cmd wrangler deploy --config relay/wrangler.toml
npx.cmd wrangler pages deploy public --branch alpha-020
~~~

Run the browser suite with the resulting preview URL as its first argument. Run `node tests/live-fallback.cjs` with the same preview URL to check three real polling handshakes while withholding WebSocket responses in the test browser. Only after it passes, deploy public with branch main. The optional www address on this project is a separate Pages branch alias. Deploy the same build to branch www to refresh it. Retain prior deployment IDs for rollback. Uploading the static files alone omits the signaling gateway.

## Versioned releases

Update VERSION, interface labels, service worker version, release notes and screenshots together. Run the tests, then run `python release.py`. Each release gets a new directory under releases with carriage-web-VERSION.zip and carriage-github-VERSION.zip. The script refuses to replace an existing archive. The web ZIP contains deployable Pages assets, Functions and the service Worker project. The GitHub ZIP adds modular sources, tests, documentation, screenshots and build tools. Credentials, Wrangler state and installed packages stay outside both archives.
