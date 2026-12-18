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

const sends = new WeakMap<BaseAudioContext, Map<Effect, EffectNodes>>();

export function sharedSend(context: BaseAudioContext, effect: Effect, destination: AudioNode): EffectNodes {
  let cache = sends.get(context);
  if (!cache) sends.set(context, (cache = new Map()));
  const existing = cache.get(effect);
  if (existing) return existing;
  const nodes = effect.build(context);
  nodes.output.connect(destination);
  cache.set(effect, nodes);
  return nodes;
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
