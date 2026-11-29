// Cards for procedure devices and the patient. Same shape as CARDS in cards.js.
// Plain words, no instructions for use, no numbers. Status: authored, NOT yet clinician-reviewed.

export const DEVICE_CARDS = {
  patient: {
    title: 'The patient (femoral PCI)',
    what: 'Awake or lightly sedated, lying flat. Catheters go in at the right groin to reach the heart.',
    who: 'Everyone. The sedation nurse watches comfort and vital signs; the operator works at the groin.',
    see: 'Monitoring leads, oxygen, a drape tent near the face, and quiet talk with the team.',
    dont: 'Stay out of the sterile field. Ask before talking to the patient; follow your host.',
  },
  micropuncture: {
    title: 'Micropuncture needle',
    what: 'A fine needle and thin wire used for the first entry into the artery.',
    who: 'The operator, after local anaesthetic.',
    see: 'A small flash of blood at the hub, then a wire passed through the needle.',
    dont: 'Sharps are on the field. Keep your hands well back.',
  },
  sheath: {
    title: 'Introducer sheath',
    what: 'A short tube that keeps the artery open so catheters can go in and out.',
    who: 'Placed by the operator; the scrub flushes it.',
    see: 'A hub with a side tube sitting at the groin for the whole case.',
    dont: 'Never touch or bump it. A pulled sheath means bleeding.',
  },
  wire: {
    title: 'Guidewire (J-tip)',
    what: 'A long, flexible wire that leads catheters up the aorta. The curved tip avoids damage.',
    who: 'Operator and scrub, often passing it between them.',
    see: 'A long loop of wire being fed in and wiped, sometimes swinging off the table.',
    dont: 'Wires are long and sterile. Watch for swinging ends and keep clear.',
  },
  'diag-catheter': {
    title: 'Diagnostic catheter',
    what: 'A thin tube with a shaped tip that sits at the opening of a heart artery for dye pictures.',
    who: 'The operator, with the scrub handling the manifold and dye.',
    see: 'Catheter swaps between the left and right arteries, each followed by cine runs.',
    dont: 'Do not touch tubing or the manifold connected to it.',
  },
  'guide-catheter': {
    title: 'Guide catheter',
    what: 'A wider, stiffer catheter that gives support for passing treatment tools to the artery.',
    who: 'The operator places it; the scrub manages the valve at the end.',
    see: 'A Y-shaped valve at the hub with wires and balloons passing through it.',
    dont: 'Keep clear of the table end where tools are being loaded.',
  },
  'coronary-wire': {
    title: 'Coronary guidewire',
    what: 'A very thin wire steered past the narrowing so balloons and stents can follow it.',
    who: 'The operator, turning it with a small clip-on handle.',
    see: 'Fine twisting movements while everyone watches the live x-ray screen.',
    dont: 'Hold still and stay quiet; this is a focused moment.',
  },
  balloon: {
    title: 'Balloon catheter',
    what: 'A small balloon on a thin tube, inflated inside the artery to widen a narrowing.',
    who: 'The operator positions it; a team member works the inflation device.',
    see: 'Short inflations while the team watches the screen and the patient.',
    dont: 'The patient may feel chest discomfort. Stay back and let the team respond.',
  },
  stent: {
    title: 'Stent',
    what: 'A tiny metal mesh tube left in the artery to hold it open. Often drug-coated.',
    who: 'Opened by the operator on its balloon; the scrub prepares it.',
    see: 'Careful positioning, an inflation, then cine pictures to check it.',
    dont: 'The device is expensive and sterile. Never touch its packaging on the field.',
  },
  oct: {
    title: 'OCT imaging catheter',
    what: 'A catheter with a light-based camera that takes cross-section pictures from inside the artery.',
    who: 'Operator at the table; often a second person at the OCT console.',
    see: 'A quick pullback with a flush, then a ring-shaped image on the console screen.',
    dont: 'Stay clear of the cable between the catheter and the console.',
  },
  'inflation-device': {
    title: 'Inflation device',
    what: 'A large screw syringe with a gauge, used to fill the balloon with fluid.',
    who: 'Often the scrub or a second operator, on the operator\'s call.',
    see: 'Someone watching the gauge and calling out as they turn the handle.',
    dont: 'It is on the sterile field. Do not reach for it.',
  },
  closure: {
    title: 'Vascular closure device',
    what: 'A tool that seals the hole in the artery when the sheath comes out.',
    who: 'The operator. Some labs use firm hand pressure instead.',
    see: 'The sheath removed, the device deployed, then a small dressing.',
    dont: 'The patient must keep the leg still. Do not bump the table.',
  },
};

// Staff roles. `role` matches the `who` entries in procedure/femoral.js.
export const PEOPLE_CARDS = {
  operator: {
    role: 'Operator',
    title: 'Operator (interventional cardiologist)',
    what: 'The doctor doing the procedure, standing at the patient\'s right side by the groin.',
    who: 'Leads the team, makes the calls, and works the wires and catheters.',
    see: 'Eyes on the screens, hands at the groin, calling out angles and runs.',
    dont: 'Gowned and sterile once scrubbed. Never touch or brush past them; keep 30 cm (12 in) away.',
  },
  scrub: {
    role: 'Scrub',
    title: 'Scrub nurse or technologist',
    what: 'The sterile assistant beside the operator, often a nurse or a cath lab technologist.',
    who: 'Sets up the back table, passes and prepares devices, and flushes lines.',
    see: 'Loading wires and catheters, wiping wires, prepping balloons and stents.',
    dont: 'Gowned and sterile. Never hand them anything or reach across their space.',
  },
  circulator: {
    role: 'Circulator',
    title: 'Circulating nurse',
    what: 'The non-sterile nurse who keeps the case supplied and looks after the patient\'s needs.',
    who: 'Opens sterile packages onto the field, fetches devices, gives medicines, documents.',
    see: 'Moving around the room, opening packages, checking in with the patient.',
    dont: 'They are your best person to ask where to stand. Stay out of their walking path.',
  },
  recorder: {
    role: 'Recorder',
    title: 'Monitoring and recording technologist',
    what: 'Often in the control room, watching the patient\'s numbers and keeping the case record.',
    who: 'Records pressures, ECG and events, and logs devices and times.',
    see: 'Behind the lead glass at the monitoring desk, talking over the intercom.',
    dont: 'A good spot to watch from if your host allows it, out of the scatter.',
  },
};
