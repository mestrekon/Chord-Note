"use strict";

const SoloPreference = (() => {
  const fields = ("notesPerBar pitchSpan strings meanLeap restFraction pitchClassEntropy " +
    "melodicEntropy rhythmEntropy durationEntropy offbeatRate repeatedNoteRate " +
    "motifRepeatRate techniqueRate chordToneFraction strongBeatChordRate hammer pull slide bend vibrato mute").split(" ");

  function validate(model) {
    function validTree(node, depth = 0) {
      if (Number.isFinite(node)) return node >= 1 && node <= 5;
      return depth < 5 && Array.isArray(node) && node.length === 4 &&
        Number.isInteger(node[0]) && node[0] >= 0 && node[0] < fields.length &&
        Number.isFinite(node[1]) && validTree(node[2], depth+1) && validTree(node[3], depth+1);
    }
    if (model?.format !== "chordnote-forest-v1" || !Number.isInteger(model.count) ||
        model.count < 30 || model.count > 2000 ||
        JSON.stringify(model.fields) !== JSON.stringify(fields) ||
        !Array.isArray(model.trees) || model.trees.length !== 64 ||
        !model.trees.every(tree => validTree(tree))) throw new Error("profile");
    return model;
  }

  function predict(model, features) {
    // Match scikit-learn's float32 inputs and missing beat sentinel.
    const x = fields.map(name => Math.fround(features[name] ?? features.techniqueRates[name] ?? -1));
    let sum = 0;
    for (let node of model.trees) {
      while (Array.isArray(node)) node = node[x[node[0]] <= node[1] ? 2 : 3];
      sum += node;
    }
    return sum / model.trees.length;
  }

  function select(input, model, enabled, generator, features) {
    const base = generator.generate(input);
    if (!model) return base;
    const pool = [];
    for (let i=0; i<6; i++) {
      const seed = (input.seed + Math.imul(i, 0x9e3779b9)) >>> 0;
      const batch = i ? generator.generate({...input,seed}) : base;
      for (const raw of batch.variants) {
        const variant = generator.articulate(raw, input.scale, enabled);
        const value = predict(model, features.extract({...variant, chords:input.steps.map(step => ({
          midi:step.notes.map(note => note.midi)
        }))}));
        pool.push({raw, value, signature:generator.fingerprint(variant)});
      }
    }
    // Preserve one card per playing style and discourage similar contours.
    const chosen = [];
    for (const variant of base.variants) {
      const candidates = pool.filter(item => item.raw.id === variant.id);
      for (const item of candidates) {
        const overlap = Math.max(0,...chosen.map(other =>
          generator.similarity(item.signature,other.signature)));
        item.rank = item.value - 2 * Math.max(0,overlap-.65);
      }
      chosen.push(candidates.sort((a,b) => b.rank-a.rank)[0]);
    }
    return {...base, preferenceCount:model.count, variants:chosen.map(item => item.raw)};
  }

  return Object.freeze({validate,predict,select,fields});
})();
if (typeof module !== "undefined" && module.exports) module.exports = SoloPreference;
