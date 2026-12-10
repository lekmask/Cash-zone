import test from "node:test";
import assert from "node:assert/strict";
import { detectVoiceCapabilities, resolveVoiceMode } from "../src/octopus/voice-capabilities.js";

test("voice detection reports browser APIs without inferring a real-time transport", () => {
  const detected = detectVoiceCapabilities({
    SpeechRecognition: function SpeechRecognition() {},
    speechSynthesis: { speak() {} },
    SpeechSynthesisUtterance: function SpeechSynthesisUtterance() {},
    navigator: { mediaDevices: { getUserMedia() {} } },
    AudioContext: function AudioContext() {}
  });
  assert.equal(detected.speechInput, true);
  assert.equal(detected.speechOutput, true);
  assert.equal(detected.microphoneCapture, true);
  assert.equal(detected.audioContext, true);
  assert.equal(detected.advancedTransport, false);
});

test("advanced request falls back to browser voice until a real transport is configured", () => {
  const result = resolveVoiceMode("advanced", { speechInput: true, speechOutput: true, advancedTransport: false });
  assert.deepEqual(result, { mode: "local", available: false, fallback: true, reason: "ADVANCED_TRANSPORT_NOT_CONFIGURED" });
});

test("automatic mode uses browser voice or text, never an assumed advanced service", () => {
  assert.equal(resolveVoiceMode("auto", { speechInput: true }).mode, "local");
  assert.equal(resolveVoiceMode("auto", {}).mode, "text");
});

test("advanced mode is selected only when an explicit transport capability is true", () => {
  assert.equal(resolveVoiceMode("advanced", { advancedTransport: true }).mode, "advanced");
});

test("browser speech capabilities are not labeled as on-device local inference", async () => {
  const panel = await (await import("node:fs/promises")).readFile(new URL("../src/OctopusPanel.jsx", import.meta.url), "utf8");
  assert.ok(panel.includes("Écoute via l'API vocale du navigateur activée."));
  assert.ok(!panel.includes("Écoute locale activée."));
  assert.ok(!panel.includes("reconnaissance vocale locale"));
});
