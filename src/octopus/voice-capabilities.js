const hasFunction = (value, key) => typeof value?.[key] === "function";

export function detectVoiceCapabilities(environment = globalThis) {
  const Recognition = environment?.SpeechRecognition || environment?.webkitSpeechRecognition;
  const speechInput = typeof Recognition === "function";
  const speechOutput = Boolean(environment?.speechSynthesis)
    && typeof environment?.SpeechSynthesisUtterance === "function";
  const microphoneCapture = hasFunction(environment?.navigator?.mediaDevices, "getUserMedia");
  const audioContext = typeof environment?.AudioContext === "function"
    || typeof environment?.webkitAudioContext === "function";
  return Object.freeze({
    speechInput,
    speechOutput,
    microphoneCapture,
    audioContext,
    advancedTransport: false
  });
}

export function resolveVoiceMode(requestedMode, capabilities) {
  const requested = ["auto", "local", "advanced"].includes(requestedMode)
    ? requestedMode : "auto";
  const localAvailable = Boolean(capabilities?.speechInput || capabilities?.speechOutput);
  const advancedAvailable = capabilities?.advancedTransport === true;
  if (requested === "advanced") {
    return advancedAvailable
      ? { mode: "advanced", available: true, fallback: false, reason: "ADVANCED_TRANSPORT_READY" }
      : { mode: localAvailable ? "local" : "text", available: false, fallback: true, reason: "ADVANCED_TRANSPORT_NOT_CONFIGURED" };
  }
  if (requested === "local") {
    return localAvailable
      ? { mode: "local", available: true, fallback: false, reason: "BROWSER_VOICE_AVAILABLE" }
      : { mode: "text", available: false, fallback: true, reason: "BROWSER_VOICE_UNAVAILABLE" };
  }
  if (advancedAvailable) {
    return { mode: "advanced", available: true, fallback: false, reason: "ADVANCED_TRANSPORT_READY" };
  }
  return localAvailable
    ? { mode: "local", available: true, fallback: false, reason: "BROWSER_VOICE_AVAILABLE" }
    : { mode: "text", available: false, fallback: true, reason: "TEXT_ONLY_FALLBACK" };
}
