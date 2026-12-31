import { AudioContext, OfflineAudioContext } from "react-native-audio-api";
import { setAudioHost } from "./core/host.js";
import { nativeHost } from "./core/native-context.js";

setAudioHost(nativeHost({ AudioContext, OfflineAudioContext }));

export * from "./index.js";
export { useHold, useSound, useTheme } from "./react.js";
