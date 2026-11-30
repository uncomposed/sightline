// Patient and equipment status for each femoral PCI step (keyed by state id in femoral.js).
// Typical only: most femoral PCI is done under moderate ("conscious") sedation, not general anaesthesia.
// Status: authored, NOT yet clinician-reviewed.

// Levels, in order. `level` drives a small 0-3 meter on the patient card (text always shown too).
export const SEDATION = {
  none: { level: -1, label: 'No patient' },
  awake: { level: 0, label: 'Awake' },
  light: { level: 1, label: 'Light sedation' },
  moderate: { level: 2, label: 'Moderate sedation' },
  easing: { level: 1, label: 'Sedation easing off' },
};
export const GA_NOTE = 'Some patients, often very sick ones, have general anaesthesia instead: fully asleep, with a breathing tube and an anaesthesia team.';

const IDLE_IMG = { 'c-arm': 'Parked toward the head, out of the way.' };
const CASE_ON = {
  'hemodynamic-system': 'Recording the ECG, blood pressure and oxygen, and logging events.',
  'anesthesia-area': 'Sedation nurse at the head, watching breathing and comfort.',
};

export const STATUS = {
  'room-ready': {
    sedation: 'none', patient: 'No patient yet.',
    equipment: { ...IDLE_IMG, 'contrast-injector': 'Being loaded with dye and purged of air.', 'hemodynamic-system': 'Case being set up in the software.',
      'back-table': 'Bare, waiting for the sterile set-up.', 'oct-console': 'Off.' },
  },
  'patient-arrives': {
    sedation: 'awake', patient: 'Awake and talking. ECG stickers, blood pressure cuff, finger oxygen probe and often oxygen by nose go on.',
    equipment: { ...IDLE_IMG, ...CASE_ON, 'hemodynamic-system': 'Starts showing the patient\'s ECG, pressure and oxygen.', 'oct-console': 'Off.' },
  },
  'scrub-sets-up': {
    sedation: 'awake', patient: 'Awake. Sedation is usually started around now or during prep.',
    equipment: { ...IDLE_IMG, ...CASE_ON, 'back-table': 'Draped and being laid out by the scrub.', manifold: 'Being assembled and flushed on the back table.' },
  },
  prep: {
    sedation: 'light', patient: 'Lightly sedated: relaxed, drowsy, still answers. Both groins are cleaned, which feels cold.',
    equipment: { ...IDLE_IMG, ...CASE_ON },
  },
  drape: {
    sedation: 'moderate', patient: 'Moderately sedated: sleepy but responds to voice. Covered by a large drape, with a window at the groin.',
    equipment: { ...IDLE_IMG, ...CASE_ON, 'patient-table': 'Draped; the table is now the sterile field.' },
  },
  access: {
    sedation: 'moderate', patient: 'Moderately sedated. Local anaesthetic numbs the groin; they may feel pressure, not sharp pain.',
    equipment: { ...CASE_ON, 'c-arm': 'Over the hip for a quick live look at the femoral head.', 'ceiling-shield': 'Pulled in toward the operator.' },
  },
  'wire-catheter-up': {
    sedation: 'moderate', patient: 'Moderately sedated. Usually feels nothing as the wire travels up.',
    equipment: { ...CASE_ON, 'c-arm': 'Straight down (AP), live x-ray following the wire.', manifold: 'Connected to the catheter; flushing and measuring pressure.',
      'hemodynamic-system': 'Now also showing pressure from the catheter tip.' },
  },
  'left-coronary-pictures': {
    sedation: 'moderate', patient: 'Moderately sedated. Asked to hold their breath for each run; dye can feel warm.',
    equipment: { ...CASE_ON, 'c-arm': 'Angled RAO caudal, recording cine.', 'contrast-injector': 'Injecting dye for each recording.', 'monitor-bank': 'Live and replayed pictures of the left artery.' },
  },
  'right-coronary-pictures': {
    sedation: 'moderate', patient: 'Moderately sedated. Breath holds again for each run.',
    equipment: { ...CASE_ON, 'c-arm': 'Angled LAO, recording cine.', 'contrast-injector': 'Injecting dye for each recording.', 'monitor-bank': 'Pictures of the right artery.' },
  },
  'decide-to-treat': {
    sedation: 'moderate', patient: 'Moderately sedated. Often told what the team found and what happens next.',
    equipment: { ...CASE_ON, 'c-arm': 'Moved to the working view; x-ray off.', 'monitor-bank': 'Replaying the pictures while the team decides.', 'contrast-injector': 'Idle.' },
  },
  'wire-across': {
    sedation: 'moderate', patient: 'Moderately sedated. Lying very still matters now.',
    equipment: { ...CASE_ON, 'c-arm': 'Working view, live x-ray.', 'monitor-bank': 'Live view of the wire crossing the narrowing.' },
  },
  'balloon-pre-dilation': {
    sedation: 'moderate', patient: 'Moderately sedated. May feel brief chest discomfort while the balloon is up.',
    equipment: { ...CASE_ON, 'c-arm': 'Working view, live x-ray.', 'hemodynamic-system': 'Watched closely for ECG changes during inflation.' },
  },
  stent: {
    sedation: 'moderate', patient: 'Moderately sedated. Brief chest pressure is common during deployment.',
    equipment: { ...CASE_ON, 'c-arm': 'Working view, recording cine.', 'contrast-injector': 'Injecting dye to check stent position.' },
  },
  'post-dilation': {
    sedation: 'moderate', patient: 'Moderately sedated. Another short inflation.',
    equipment: { ...CASE_ON, 'c-arm': 'Working view, live x-ray.' },
  },
  'oct-check': {
    sedation: 'moderate', patient: 'Moderately sedated. Breath hold during the pullback.',
    equipment: { ...CASE_ON, 'oct-console': 'On: recording the pullback and showing cross-section images.', 'contrast-injector': 'Flushing to clear blood for the OCT picture.',
      'c-arm': 'Working view; x-ray used briefly.' },
  },
  'final-pictures': {
    sedation: 'moderate', patient: 'Moderately sedated. Last breath holds.',
    equipment: { ...CASE_ON, 'c-arm': 'Same views as before, recording cine.', 'contrast-injector': 'Injecting dye for final runs.', 'oct-console': 'Finished; images saved.' },
  },
  closure: {
    sedation: 'easing', patient: 'Sedation easing off. Told to keep the right leg straight. Soon moves to recovery.',
    equipment: { ...CASE_ON, 'c-arm': 'Parked toward the head; x-ray off.', 'contrast-injector': 'Idle.', 'hemodynamic-system': 'Finishing the case record.',
      'back-table': 'Counted and cleared.' },
  },
};
