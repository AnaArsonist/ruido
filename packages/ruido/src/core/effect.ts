export interface EffectNodes {
  readonly input: AudioNode;
  readonly output: AudioNode;
}

export interface Effect {
  readonly kind: string;
  readonly mode: "send" | "insert";
  readonly mix: number;
  readonly tail: number;
  build(context: BaseAudioContext): EffectNodes;
}

export interface EffectDefinition {
  kind: string;
  mode: "send" | "insert";
  mix?: number;
  tail?: number;
  build(context: BaseAudioContext): EffectNodes;
}

export function defineEffect(definition: EffectDefinition): Effect {
  return {
    kind: definition.kind,
    mode: definition.mode,
    mix: Math.min(1, Math.max(0, definition.mix ?? (definition.mode === "send" ? 0.25 : 1))),
    tail: Math.max(0, definition.tail ?? 0),
    build: definition.build,
  };
}

const SEND_LINGER = 0.5;

interface SharedSend {
  readonly nodes: EffectNodes;
  users: number;
  timer?: ReturnType<typeof setTimeout>;
}

const sends = new WeakMap<BaseAudioContext, Map<Effect, SharedSend>>();

function entry(context: BaseAudioContext, effect: Effect, destination: AudioNode): SharedSend {
  let cache = sends.get(context);
  if (!cache) sends.set(context, (cache = new Map()));
  const existing = cache.get(effect);
  if (existing) return existing;
  const nodes = effect.build(context);
  nodes.output.connect(destination);
  const created: SharedSend = { nodes, users: 0 };
  cache.set(effect, created);
  return created;
}

export function sharedSend(context: BaseAudioContext, effect: Effect, destination: AudioNode): EffectNodes {
  return entry(context, effect, destination).nodes;
}

export function acquireSend(context: BaseAudioContext, effect: Effect, destination: AudioNode): EffectNodes {
  const send = entry(context, effect, destination);
  if (send.timer !== undefined) clearTimeout(send.timer);
  send.timer = undefined;
  send.users += 1;
  return send.nodes;
}

export function releaseSend(context: BaseAudioContext, effect: Effect): void {
  const cache = sends.get(context);
  const send = cache?.get(effect);
  if (!cache || !send || send.users === 0) return;
  send.users -= 1;
  if (send.users > 0) return;
  send.timer = setTimeout(() => {
    if (send.users > 0 || cache.get(effect) !== send) return;
    cache.delete(effect);
    send.nodes.output.disconnect();
  }, (effect.tail + SEND_LINGER) * 1000);
}

export function insert(context: BaseAudioContext, effect: Effect, source: AudioNode): AudioNode {
  const nodes = effect.build(context);
  const output = context.createGain();
  if (effect.mix >= 1) {
    source.connect(nodes.input);
    nodes.output.connect(output);
    return output;
  }
  const dry = context.createGain();
  dry.gain.value = 1 - effect.mix;
  const wet = context.createGain();
  wet.gain.value = effect.mix;
  source.connect(dry).connect(output);
  source.connect(nodes.input);
  nodes.output.connect(wet).connect(output);
  return output;
}
