# TinyASR Live

Dictate into a BB draft using [TinyASR](https://github.com/dkaraush/tinyasr) on the device in front of you. The plugin adds a waveform button to the expanded composer. It leaves the standard voice input selection alone.

![Live transcript in the composer](screenshots/live.jpg)

## Get started

1. Install **TinyASR Live** from the BB Marketplace. Open the waveform button or **Settings → Plugins → TinyASR Live**.
2. Download your languages. You can install English, Russian and Ukrainian together or search for individual languages. The size next to each language includes any missing shared files.
3. Click **Record** and allow microphone access. After setup the waveform button starts recording directly. Expand the composer or check **More plugin actions** if the button is hidden.
4. Click **Stop**. Listen back, edit the transcript, then choose **Insert into draft** or **Discard**. Nothing is sent automatically.

![Recording playback and editable transcript](screenshots/review.jpg)

## Settings

On phones, the waveform button opens a separate dialog that stays open when the keyboard appears or the screen rotates. If recording has already started, choose **Cancel → Settings** to change your preferences. You can also open **Settings → Plugins → TinyASR Live** without starting a recording.

| Control | Behavior |
| --- | --- |
| Language | Auto detect chooses one installed language per recording. Select a specific language for short phrases or closely related languages. Removing that language restores Auto detect. |
| Recognition | Live + refinement runs an extra full-recording pass. Live uses streaming output. After recording skips the live preview. |
| Unload after use | Release the recognition worker after processing, or reuse it for 1, 5 or 15 minutes. Cancellation always terminates the active worker. |
| Custom vocabulary | Enter names or technical terms as hints, up to 2,048 characters total. |
| Installed languages | Add or remove languages individually. A shared model is deleted with its last language. Remove all languages to delete the shared runtime and detector too. |

![Language downloads and recognition options](screenshots/settings.jpg)

## Privacy and requirements

- The button uses your browser's microphone and runs one recognition worker locally, including when the BB server is on another machine. The plugin has no server-side transcription endpoint. It does not register as a service for the stock BB microphone.
- The recording is held in memory for recognition and playback. Closing the popup discards it. Text inserted into the editor follows BB's usual draft and message handling. The plugin has no analytics or paid services.
- Only language installation fetches external files. GitHub receives ordinary download requests, including the requested file and your IP address. The plugin checks file sizes and SHA-256 against the pinned [manifest](src/assets.ts). After download the recognizer can run offline while the BB UI is available.
- Models, vocabulary and preferences use IndexedDB per browser profile and origin. Different BB URLs on the same device can have separate downloads. Clear languages and vocabulary before uninstalling if you want to erase local data. Clearing browser site data also removes these settings.
- Requires BB 0.52 or later and a secure context (HTTPS or localhost) with AudioWorklet, WebAssembly SIMD, Workers, IndexedDB and DecompressionStream. No external compiler, FFmpeg or cloud account is needed for dictation. Tested in Chromium on macOS. Browser support and available memory vary on mobile.
- A recording stops after ten minutes. Keep the dictation window open while recording. Resizing a desktop window across BB's compact layout breakpoint can interrupt a desktop popup. Auto detection uses an initial speech sample for live modes. Select a fixed language when the first words are ambiguous. Norwegian writing variants use the same spoken language, so select one explicitly if spelling matters.

## Development

Use Node.js 22 and the BB CLI.

```sh
npm ci
bb plugin types --check
npm run typecheck
npm test
npm run build
bb plugin install "path:$PWD"
```

To include the offline recognition test, set `TINYASR_TEST_DIR` to a directory containing `tinyasr.wasm`, `silero_vad.onnx.gz`, `tinylid.bin.gz`, `en-ru-uk.tzf.gz` at the manifest revision and `sample.raw` with a few seconds of clear 16 kHz mono Russian speech in float32 little-endian format. Test audio stays outside the repository.

## Credits and licensing

The plugin code is distributed under the [MIT license](LICENSE). This is an independent integration. The recognition runtime and model weights download on demand from [TinyASR](https://github.com/dkaraush/tinyasr/tree/c2e03f26442ab2e4b9e14c3919a85eede2f86d84). See the [Telegram TinyASR model card](https://huggingface.co/TelegramMessenger/TinyASR), [Apache 2.0 license](licenses/LICENSE-TinyASR) and [Silero VAD MIT license](licenses/LICENSE-Silero-VAD).
