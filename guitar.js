"use strict";

// MUSIC DOMAIN — pure functions; no DOM or application state is needed here.
// Strings are stored from the highest (1) to the lowest (6), as shown on screen.
// Tuning profiles use the same order; the header displays them low to high.
const Tunings = Object.freeze([
  { id: "standard", names: { tr: "Standart", en: "Standard" }, midi: [64, 59, 55, 50, 45, 40] },
  { id: "dropD", names: { tr: "Drop D", en: "Drop D" }, midi: [64, 59, 55, 50, 45, 38] },
  { id: "doubleDropD", names: { tr: "Double Drop D", en: "Double Drop D" }, midi: [62, 59, 55, 50, 45, 38] },
  { id: "dadgad", names: { tr: "DADGAD", en: "DADGAD" }, midi: [62, 57, 55, 50, 45, 38] },
  { id: "openD", names: { tr: "Open D", en: "Open D" }, midi: [62, 57, 54, 50, 45, 38] },
  { id: "openG", names: { tr: "Open G", en: "Open G" }, midi: [62, 59, 55, 50, 43, 38] },
  { id: "halfStepDown", names: { tr: "Yarım ses pes", en: "Half step down" }, midi: [63, 58, 54, 49, 44, 39] },
  { id: "wholeStepDown", names: { tr: "Tam ses pes", en: "Whole step down" }, midi: [62, 57, 53, 48, 43, 38] }
].map(tuning => Object.freeze({ ...tuning, names: Object.freeze(tuning.names), midi: Object.freeze(tuning.midi) })));

function getTuning(id = "standard") {
  const tuning = Tunings.find(item => item.id === id);
  if (!tuning) throw new RangeError("Unknown tuning.");
  return tuning;
}

const Guitar = Object.freeze({
  fretCount: 24,
  strings: Object.freeze([
    { number: 1, name: "E", midi: 64 },
    { number: 2, name: "B", midi: 59 },
    { number: 3, name: "G", midi: 55 },
    { number: 4, name: "D", midi: 50 },
    { number: 5, name: "A", midi: 45 },
    { number: 6, name: "E", midi: 40 }
  ].map(Object.freeze)),
  noteNames: Object.freeze({
    sharp: Object.freeze(["C", "C♯", "D", "D♯", "E", "F", "F♯", "G", "G♯", "A", "A♯", "B"]),
    flat: Object.freeze(["C", "D♭", "D", "E♭", "E", "F", "G♭", "G", "A♭", "A", "B♭", "B"])
  })
});

function validatePosition(stringIndex, fret) {
  if (!Number.isInteger(stringIndex) || stringIndex < 0 || stringIndex >= Guitar.strings.length) {
    throw new RangeError("String index must be an integer from 0 to 5.");
  }
  if (fret !== null && (!Number.isInteger(fret) || fret < 0 || fret > Guitar.fretCount)) {
    throw new RangeError("Fret must be null (muted) or an integer from 0 to 24.");
  }
}

function getNote(stringIndex, fret, accidental = "sharp", tuningId = "standard") {
  validatePosition(stringIndex, fret);
  const tuning = getTuning(tuningId);
  if (fret === null) return null;
  if (!Object.hasOwn(Guitar.noteNames, accidental)) throw new RangeError("Unknown accidental style.");
  // One fret raises the open string by one semitone. C4 is MIDI note 60.
  const midi = tuning.midi[stringIndex] + fret;
  const pitchClass = midi % 12;
  const octave = Math.floor(midi / 12) - 1;
  const name = Guitar.noteNames[accidental][pitchClass];
  return { stringNumber: Guitar.strings[stringIndex].number, fret, midi, pitchClass, octave, name, label: `${name}${octave}` };
}

function createSelection() {
  // null = muted, 0 = open string, 1…24 = fretted note. Never use truthiness here:
  // an open string is a valid selection even though its fret number is zero.
  return Guitar.strings.map(() => null);
}

function withStringFret(selection, stringIndex, fret) {
  validatePosition(stringIndex, fret);
  return selection.map((previous, index) => index === stringIndex ? fret : previous);
}

function getSelectedNotes(selection, accidental = "sharp", tuningId = "standard") {
  return selection.flatMap((fret, index) => {
    const note = getNote(index, fret, accidental, tuningId);
    return note === null ? [] : [note];
  });
}

function getSelectionSummary(selection, accidental = "sharp", tuningId = "standard") {
  const notes = getSelectedNotes(selection, accidental, tuningId);
  const ascending = [...notes].sort((a, b) => a.midi - b.midi);
  return {
    notes,
    bass: ascending[0] ?? null,
    // Keep repeated strings in notes, but deduplicate pitch classes for analysis.
    pitchClasses: [...new Set(ascending.map(note => note.pitchClass))]
  };
}

function adaptStandardShape(selection, tuningId = "standard") {
  const tuning = getTuning(tuningId);
  if (!Array.isArray(selection) || selection.length !== Guitar.strings.length) throw new RangeError("Expected six string positions.");
  return selection.map((fret, index) => {
    validatePosition(index, fret);
    if (fret === null) return null;
    const adapted = fret + Guitar.strings[index].midi - tuning.midi[index];
    validatePosition(index, adapted);
    return adapted;
  });
}

// Persist the fingering and a stable interpretation reference, rather than a
// serialized analyzer object. Rebuild the exact interpretation before loading.
function captureChordSnapshot(selection, chord, tuningId, accidental) {
  return { selection: [...selection], tuningId, chordId: chord.id,
    contextId: chord.contextId ?? null, accidental, label: ChordAnalyzer.formatName(chord, accidental) };
}

function restoreChordSnapshot(snapshot) {
  getTuning(snapshot.tuningId);
  const notes = getSelectedNotes(snapshot.selection, snapshot.accidental, snapshot.tuningId);
  const modes = ScaleAnalyzer.search(notes).matches;
  let chord = ChordAnalyzer.getInterpretations(notes, modes, snapshot.contextId, snapshot.accidental).candidates.find(candidate => candidate.id === snapshot.chordId);
  // An older saved reading may no longer be in the shortened display list.
  if (!chord) chord = ChordAnalyzer.analyze(notes).candidates.find(candidate => candidate.id === snapshot.chordId);
  if (!chord) chord = ChordAnalyzer.analyzeWithContext(notes, modes, snapshot.contextId).candidates.find(candidate => candidate.id === snapshot.chordId);
  if (!chord) throw new RangeError("Saved interpretation is unavailable.");
  return { selection: [...snapshot.selection], tuningId: snapshot.tuningId, chord,
    pitchClasses: getSelectionSummary(snapshot.selection, snapshot.accidental, snapshot.tuningId).pitchClasses };
}

function getProgressionPlaybackSteps(entries, accidental = "sharp") {
  return entries.map(entry => ({ id: entry.id, notes: getSelectedNotes(entry.selection, accidental, entry.tuningId) }));
}
