import { SmartSpectraSDK, MetricType, ValidationCode } from '@smartspectra/node-sdk/renderer';
import { decodeMetrics, presage } from '@smartspectra/node-sdk/messages';

const { HAPPY } = presage.smartspectra.ExpressionType;
const last = (arr) => (arr?.length ? arr[arr.length - 1] : undefined);

// Presage SmartSpectra source: pulse, blinks and expressions from the webcam.
export function createCameraSource({ apiKey, telemetry, video, onError }) {
  const state = { pulse: null, happy: 0, blink: false, face: false, hint: 'Starting camera…' };

  const sdk = new SmartSpectraSDK({
    apiKey,
    requestedMetrics: [MetricType.PULSE_RATE, MetricType.BLINKING, MetricType.EXPRESSIONS],
    enableTelemetry: telemetry,
  });

  sdk.on('streamAvailable', (stream) => {
    video.srcObject = stream;
  });

  sdk.on('validationStatus', (code, _ts, hint) => {
    state.face = code !== ValidationCode.kNoFaceFound && code !== ValidationCode.kMultipleFacesFound;
    state.hint = code === ValidationCode.kOk ? '' : hint;
  });

  sdk.on('metrics', (buf) => {
    const m = decodeMetrics(buf);
    const pulse = last(m.cardio?.pulseRate);
    if (pulse?.stable) state.pulse = pulse.value;
    if (m.face?.blinking?.some((b) => b.detected)) state.blink = true;
    const expr = last(m.face?.expression);
    if (expr) state.happy = expr.scores?.find((x) => x.type === HAPPY)?.confidence ?? 0;
  });

  sdk.on('error', (code, message, retryable) => onError?.({ code, message, retryable }));

  return {
    kind: 'camera',
    start: () => sdk.start(),
    async stop() {
      try {
        await sdk.stop();
      } finally {
        sdk.destroy();
        video.srcObject = null;
      }
    },
    read() {
      const snap = { ...state };
      state.blink = false;
      return snap;
    },
  };
}
