// Source of truth for the exercise library (edit here, not in the app).
// The app only stores sessions, per-exercise target overrides and notes in the browser (keyed by
// exercise id), so changes here propagate. Keep ids stable.
//
// Exercise fields:
//   group: muscle group bucket (see groups below), used to balance visits
//   target: default prescription { sets, reps (or seconds for holds), load kg|null, rest s } (user can override in-app)
//   ss: superset tag; consecutive exercises with the same tag in a visit are done back-to-back (no rest between)
//   kind: 'reps' | 'hold' (hold => the "reps" number is seconds)
//   perSide: reps/holds are per side
//   loadType: 'kg' (external load), 'bw' (bodyweight, optional added kg), 'none'
//   loads: dumbbells held (2 = one in each hand). Logged kg is always ONE dumbbell (the number printed on it);
//          the app labels it 'kg each' and counts all of them in kg-lifted totals
//   step: default progression increment (kg, or seconds for holds)
//   primary/secondary: atomic muscle names (reuse existing spellings; they're aggregated in the balance view)
//   breath: breathing cue (rule: exhale on the effort, inhale on the way back; keep breathing in holds)
//   sheet: muscles as listed on the trainer's sheet; review: notes from checking the sheet
window.CATALOG = {
  groups: [
    { id: 'legs', name: 'Legs & glutes' },
    { id: 'push', name: 'Push (chest, shoulders, triceps)' },
    { id: 'pull', name: 'Pull (back, rear delts, biceps)' },
    { id: 'core', name: 'Core' },
  ],
  exercises: [
    // ---- Training A ----
    {
      id: 'goblet-step-up', group: 'legs', target: { sets: 3, reps: 8, load: 6, rest: 90 },
      name: 'Goblet step-up', detail: '45 cm box, weight held at chest',
      img: 'img/ex/goblet-step-up.jpg', kind: 'reps', perSide: true, loadType: 'kg', step: 2,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Hamstrings', 'Calves', 'Core'],
      sheet: 'Quads, glutes, calves',
      review: 'Calves are only a minor stabiliser, not a main focus. The diagram highlights hamstrings heavily, barely shows glutes, and leaves calves grey even though it lists them.',
      breath: 'Exhale as you drive up onto the box · inhale as you step back down.',
      tips: ['Drive through the whole foot.', 'Keep your chest up and core tight.', 'Control the movement.'],
    },
    {
      id: 'goblet-box-squat', group: 'legs', target: { sets: 3, reps: 8, load: 12, rest: 90 },
      name: 'Goblet box squat', detail: '45 cm box',
      img: 'img/ex/goblet-box-squat.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Hamstrings', 'Core'],
      sheet: 'Quads, glutes',
      review: 'Muscle list is correct. The diagram over-emphasises hamstrings vs glutes. "Drive through your heels" is a dated cue: use even whole-foot pressure, and touch the box without dropping onto it.',
      breath: 'Inhale and brace as you sit back to the box · exhale as you stand up.',
      tips: ['Sit back and touch the box.', 'Drive through your heels.', 'Keep your core tight and chest up.'],
    },
    {
      id: 'seated-cable-row', group: 'pull', target: { sets: 3, reps: 10, load: 25, rest: 90 }, ss: 'row-facepull',
      name: 'Seated cable row', detail: 'Superset with face pull',
      img: 'img/ex/seated-cable-row.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Lats', 'Rhomboids', 'Mid traps'], secondary: ['Rear delts', 'Biceps', 'Core'],
      sheet: 'Back, rear delts (shared with face pull)',
      review: 'Diagram is wrong: it highlights the front waist/abdomen instead of the back, and the mid-back is left blank. The row mainly works lats + mid-back; rear delts are secondary.',
      breath: 'Exhale as you pull the handle to your belly · inhale as your arms go forward again.',
      tips: ['Pull your shoulder blades back and down.', 'Squeeze your back at the end.', 'Control the movement.'],
    },
    {
      id: 'face-pull', group: 'pull', target: { sets: 3, reps: 12, load: 10, rest: 90 }, ss: 'row-facepull',
      name: 'Face pull', detail: 'Cable, rope attachment',
      img: 'img/ex/face-pull.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Rear delts', 'Rhomboids', 'Mid traps', 'Rotator cuff'], secondary: ['Biceps'],
      sheet: 'Back, rear delts (shared with seated row)',
      review: 'Front-view diagram highlights chest and front delts. That\'s wrong, since face pulls work the opposite side. Scapular retractors are under-highlighted. The sheet gives no rest for the superset (~90 s after the face pull is assumed).',
      breath: 'Exhale as you pull the rope to your face · inhale as you return.',
      tips: ['Pull towards your face.', 'Keep elbows high (comfortably).', 'Squeeze your shoulder blades.'],
    },
    {
      id: 'curl-to-press', group: 'push', target: { sets: 3, reps: 8, load: 6, rest: 90 },
      name: 'Biceps curl into shoulder press', detail: 'Two dumbbells',
      img: 'img/ex/curl-to-press.jpg', kind: 'reps', perSide: false, loadType: 'kg', loads: 2, step: 1,
      primary: ['Biceps', 'Front delts', 'Side delts', 'Triceps'], secondary: ['Upper traps', 'Serratus', 'Core'],
      sheet: 'Biceps, shoulders',
      review: 'Triceps are missing from the list, even though they lock out the press. Shoulders are only faintly highlighted. "2x 6 kg each hand" means one 6 kg dumbbell in each hand.',
      breath: 'Exhale as you curl up · inhale at the shoulders · exhale as you press overhead · inhale as you lower.',
      tips: ['Curl the weights up.', 'Press overhead with control.', 'Keep your core tight.'],
    },
    {
      id: 'cable-trunk-twist', group: 'core', target: { sets: 3, reps: 10, load: 7.5, rest: 90 },
      name: 'Cable trunk twist', detail: 'Med ball on the chest',
      img: 'img/ex/cable-trunk-twist.jpg', kind: 'reps', perSide: true, loadType: 'kg', step: 2.5,
      primary: ['Obliques'], secondary: ['Rectus abdominis', 'Transverse abdominis', 'Hip rotators'],
      sheet: 'Core, obliques',
      review: 'Diagram is wrong: it highlights the front hips/upper thighs instead of the obliques/abs. 7.5 kg is presumably the cable stack, and the med ball weight isn\'t specified. The two photos show the cable from opposite sides (one per side).',
      breath: 'Exhale as you rotate away from the cable · inhale as you come back to the middle.',
      tips: ['Rotate your torso, not your arms.', 'Keep the med ball at chest level.', 'Control the movement and squeeze your core.'],
    },
    // ---- Training B ----
    {
      id: 'isometric-lunge', group: 'legs', target: { sets: 3, reps: 20, load: null, rest: 60 },
      name: 'Isometric lunge', detail: 'Inside ankle high, pressure on the outside of the foot',
      img: 'img/ex/isometric-lunge.jpg', kind: 'hold', perSide: true, loadType: 'none', step: 5,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Foot arch', 'Calves', 'Core'],
      sheet: 'Quads, glutes, adductors',
      review: 'Adductors are secondary at best. The "inside ankle high / outside of the foot" cue targets the foot arch and ankle (tibialis posterior), which isn\'t shown. Glutes aren\'t highlighted. In the photo the rear knee seems to rest on the floor; hover it to keep the hold loaded. Presumably 20 s per side. Don\'t roll fully onto the outer edge; keep big-toe contact.',
      breath: 'Don\'t hold your breath: slow inhale through the nose, long exhale through the mouth (~4 s each), belly stays braced.',
      tips: ['Keep the inside ankle high.', 'Put the pressure to the outside of the foot.', 'Stay upright and engaged.'],
    },
    {
      id: 'bulgarian-split-squat', group: 'legs', target: { sets: 3, reps: 8, load: null, rest: 90 },
      name: 'Bulgarian split squat', detail: 'Rear foot on bench; inside ankle high, pressure on the outside of the foot',
      img: 'img/ex/bulgarian-split-squat.jpg', kind: 'reps', perSide: true, loadType: 'bw', step: 2,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Hamstrings', 'Glute med', 'Foot arch', 'Core'],
      sheet: 'Quads, glutes, hamstrings',
      review: 'Hamstrings are secondary, not a main focus. The diagram highlights only the quads and feet, with no glutes or hamstrings. The sheet omits "each side", but 8 reps is surely per leg.',
      breath: 'Inhale as you lower · exhale as you push back up.',
      tips: ['Keep the inside ankle high.', 'Put the pressure to the outside of the foot.', 'Control the movement.'],
    },
    {
      id: 'kinesis-chest-press', group: 'push', target: { sets: 3, reps: 10, load: 5, rest: 60 },
      name: 'Chest press', detail: 'Kinesis machine, standing',
      img: 'img/ex/kinesis-chest-press.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Chest'], secondary: ['Front delts', 'Triceps', 'Serratus', 'Core'],
      sheet: 'Chest, shoulders, triceps',
      review: 'List and diagram are OK ("shoulders" = front delts). Unclear whether 5 kg is per cable.',
      breath: 'Exhale as you press forward · inhale as the handles come back.',
      tips: ['Keep your core tight and chest up.', 'Press forward and squeeze the chest.', 'Control the movement.'],
    },
    {
      id: 'lat-pulldown', group: 'pull', target: { sets: 3, reps: 10, load: 35, rest: 90 },
      name: 'Lat pulldown', detail: 'Grip a little wider than shoulder width',
      img: 'img/ex/lat-pulldown.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Lats', 'Teres major'], secondary: ['Biceps', 'Mid traps', 'Lower traps', 'Rhomboids', 'Rear delts'],
      sheet: 'Lats, mid back, biceps',
      review: 'List is OK. Diagram is wrong: it highlights the front abdomen instead of the lats on the back, and biceps aren\'t highlighted. Pull the bar to the upper chest (not behind the neck).',
      breath: 'Exhale as you pull the bar down to your chest · inhale as you let it rise.',
      tips: ['Pull elbows down and back.', 'Squeeze your lats at the bottom.', 'Control the movement.'],
    },
    {
      id: 'deadbug-hold', group: 'core', target: { sets: 3, reps: 10, load: null, rest: 60 },
      name: 'Deadbug isometric hold', detail: 'Palms pressed against thighs, 3 s hold per rep',
      img: 'img/ex/deadbug-hold.jpg', kind: 'reps', perSide: false, loadType: 'none', step: 1,
      primary: ['Rectus abdominis', 'Transverse abdominis', 'Obliques'], secondary: ['Hip flexors'],
      sheet: 'Abs, core',
      review: 'Diagram is wrong: it highlights the front thighs instead of the abs. The 2nd photo shows one leg extending (a regular deadbug rep), not a pure hold. Ask whether 10 reps is total or per side.',
      breath: 'Exhale fully as you press palms into thighs and flatten your back · keep breathing gently through the 3 s hold · inhale as you release.',
      tips: ['Keep your lower back pressed into the floor.', 'Press your palms against your thighs.', 'Stay stable and breathe.'],
    },
    // ---- added later ----
    {
      id: 'side-plank-hip-lift', group: 'core', target: { sets: 3, reps: 10, load: null, rest: 60 },
      name: 'Side plank hip lifts', detail: 'Kneeling side plank on forearm: bottom knee bent, top leg straight, top hand on hip',
      img: 'img/ex/side-plank-hip-lift.jpg', kind: 'reps', perSide: true, loadType: 'none', step: 1,
      primary: ['Obliques', 'Glute med'], secondary: ['Quadratus lumborum', 'Transverse abdominis', 'Serratus', 'Rotator cuff'],
      breath: 'Exhale as you lift the hips · inhale as you lower.',
      tips: ['Elbow right under the shoulder, push the floor away.', 'Hips stacked; at the top, knee–hip–shoulder in one line.', 'Lift from the side waist, lower with control. Tap, don\'t flop.'],
    },
    {
      id: 'machine-shoulder-press', group: 'push', target: { sets: 3, reps: 10, load: 10, rest: 90 },
      name: 'Shoulder press (machine)', detail: 'Technogym machine #65, seated',
      img: 'img/ex/machine-shoulder-press.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Front delts', 'Side delts', 'Triceps'], secondary: ['Upper traps', 'Serratus', 'Chest'],
      breath: 'Exhale as you press up · inhale as you lower.',
      tips: ['Set the seat so the handles start at about shoulder height.', 'Back flat against the pad, core braced; don\'t shrug.', 'Press up without slamming the elbows locked, lower slowly to shoulder level.'],
    },
    // ---- added 2026-11-03 ----
    {
      id: 'deficit-reverse-lunge', group: 'legs', target: { sets: 3, reps: 8, load: 7, rest: 90 },
      name: 'Reverse lunge from step', detail: 'Stand on a low aerobic step, step back down to the floor; a dumbbell in each hand',
      img: 'img/ex/stepper-reverse-lunge.jpg', kind: 'reps', perSide: true, loadType: 'kg', loads: 2, step: 1,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Hamstrings', 'Glute med', 'Core'],
      breath: 'Inhale as you step back and lower · exhale as you drive back up onto the step.',
      tips: ['Front foot stays on the step; push back up through the whole front foot.', 'Front knee tracks over the toes, don\'t let it cave in.', 'Brace before stepping back and keep the pelvis level.'],
    },
    {
      id: 'leg-press', group: 'legs', target: { sets: 3, reps: 10, load: 80, rest: 90 },
      name: 'Leg press', detail: 'Technogym machine #55, seated',
      img: 'img/ex/leg-press.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 5,
      primary: ['Quads', 'Glutes'], secondary: ['Adductors', 'Hamstrings'],
      breath: 'Inhale as the knees come towards you · exhale as you press away.',
      tips: ['Feet flat, hip-width; knees in line with the toes.', 'Only go as deep as your pelvis and low back stay on the seat.', 'Don\'t lock the knees at the top.'],
    },
    {
      id: 'one-arm-db-row', group: 'pull', target: { sets: 3, reps: 10, load: 14, rest: 90 },
      name: 'One-arm dumbbell row', detail: 'Kneeling on a flat bench: same-side knee and hand on the bench',
      img: 'img/ex/one-arm-db-row.jpg', kind: 'reps', perSide: true, loadType: 'kg', step: 2,
      primary: ['Lats', 'Rhomboids', 'Mid traps'], secondary: ['Rear delts', 'Biceps', 'Teres major', 'Core'],
      breath: 'Exhale as you pull the dumbbell to your hip · inhale as you lower it.',
      tips: ['Back flat, look at the floor ~1 m ahead of the bench (don\'t let the head hang).', 'Start the pull with the shoulder blade, elbow close to the body towards the hip.', 'Don\'t twist the torso to heave the weight; full stretch at the bottom without rounding the upper back.'],
    },
    {
      id: 'underhand-lat-pulldown', group: 'pull', target: { sets: 3, reps: 10, load: 40, rest: 90 },
      name: 'Underhand lat pulldown', detail: 'Chin-up grip (palms towards you), about shoulder width',
      img: 'img/ex/underhand-lat-pulldown.jpg', kind: 'reps', perSide: false, loadType: 'kg', step: 2.5,
      primary: ['Lats', 'Biceps'], secondary: ['Teres major', 'Lower traps', 'Rhomboids', 'Rear delts'],
      breath: 'Exhale as you pull the bar down to your chest · inhale as you let it rise.',
      tips: ['Start by pulling the shoulders down away from the ears.', 'Bar to the upper chest, elbows down and in.', 'Lean back only slightly, no swinging; neck neutral.'],
    },
    {
      id: 'landmine-press', group: 'push', target: { sets: 3, reps: 10, load: 5, rest: 90 },
      name: 'Landmine press', detail: 'One arm at a time, Olympic bar in a floor landmine; load = plate on the free end (the bar adds more)',
      img: 'img/ex/landmine-press.jpg', kind: 'reps', perSide: true, loadType: 'kg', step: 2.5,
      primary: ['Front delts', 'Chest', 'Triceps'], secondary: ['Serratus', 'Side delts', 'Core'],
      breath: 'Exhale as you press up along the arc · inhale as you lower to the shoulder.',
      tips: ['Ribs down, core braced; don\'t arch the low back to finish the press.', 'Reach through at the top, but don\'t shrug towards the ear.', 'Lunge-like staggered stance (opposite leg forward) or half-kneeling for more stability.'],
    },
    {
      id: 'lateral-raise', group: 'push', target: { sets: 3, reps: 10, load: 4, rest: 60 },
      name: 'Lateral raise', detail: 'A dumbbell in each hand',
      img: 'img/ex/lateral-raise.jpg', kind: 'reps', perSide: false, loadType: 'kg', loads: 2, step: 1,
      primary: ['Side delts'], secondary: ['Front delts', 'Upper traps', 'Serratus'],
      breath: 'Exhale as you raise the arms · inhale as you lower.',
      tips: ['Slight bend in the elbows; lead with the elbows, not the hands.', 'Stop at shoulder height.', 'Don\'t shrug or swing; lower slowly.'],
    },
  ],
  // The trainer's original sheets (shown on the Data tab). Visits can mix any exercises.
  plans: [
    { id: 'A', name: 'Training A', sheet: 'img/sheets/training-a.jpg',
      ex: ['goblet-step-up', 'goblet-box-squat', 'seated-cable-row', 'face-pull', 'curl-to-press', 'cable-trunk-twist'] },
    { id: 'B', name: 'Training B', sheet: 'img/sheets/training-b.jpg',
      ex: ['isometric-lunge', 'bulgarian-split-squat', 'kinesis-chest-press', 'lat-pulldown', 'deadbug-hold'] },
  ],
};
