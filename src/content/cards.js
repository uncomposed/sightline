// Content as data. A clinician can edit wording here without touching code.
// Source: Sightline spec (PCI + OCT equipment cards, MCW observer guide rules).
// Each field is kept to 20 words or fewer. Positions and rules are typical; labs differ.
// Status: authored, NOT yet clinician-reviewed.

const LOCAL = 'Typical; your host decides.';

export const CARDS = {
  'patient-table': {
    title: 'Patient table',
    what: 'The table at the centre of the room. The patient lies flat, covered in sterile drapes.',
    who: 'The whole team works around it; the scrubbed team touches the draped area.',
    see: 'Drapes go on, then wires and catheters are passed in at the wrist or groin.',
    dont: 'The draped table is sterile. Stay 12 inches away and never reach over it.',
  },
  'c-arm': {
    title: 'C-arm (x-ray tube and detector)',
    what: 'The x-ray tube and detector on a movable arm. Front-on, the tube is under the table.',
    who: 'Operator and imaging staff, using table-side or console controls.',
    see: 'The arm swinging between angles, often before each recording run.',
    dont: 'Never stand in its path. The angle changes the scatter. A draped detector is not for leaning on.',
  },
  'ceiling-shield': {
    title: 'Ceiling-suspended shield',
    what: 'Clear leaded acrylic hanging between the patient and the operator\'s upper body.',
    who: 'The operator and scrub position it.',
    see: 'Staff pulling it close before x-ray, then pushing it aside between runs.',
    dont: 'Do not touch or bump it; it is part of the protection.',
  },
  'table-shield': {
    title: 'Table-side lower shield',
    what: 'Leaded flaps hanging from the table edge toward the floor on the operator\'s side.',
    who: 'Set up by staff before the case.',
    see: 'Usually nothing; it stays in place below the drapes.',
    dont: 'Do not lift it or stand where it is meant to cover.',
  },
  'monitor-bank': {
    title: 'Monitor array',
    what: 'Ceiling-mounted screens across the table from the operator: x-ray images, OCT and vital signs.',
    who: 'Everyone watches it; staff move it to suit the operator.',
    see: 'Live x-ray, replayed runs, and pressure and rhythm tracings.',
    dont: 'Watch from where you are placed. Do not step into the team\'s line of sight.',
  },
  'contrast-injector': {
    title: 'Contrast injection',
    what: 'A hand syringe or powered injector delivering contrast dye into the arteries.',
    who: 'Operator or scrub, with the injector controls set by staff.',
    see: 'A burst of contrast and the vessels lighting up on the monitor.',
    dont: 'Injector lines and syringes are sterile or tethered to sterile items. Keep clear.',
  },
  manifold: {
    title: 'Hemodynamic manifold',
    what: 'A set of valves connecting contrast, saline and the pressure line to the guide catheter.',
    who: 'Scrub and operator.',
    see: 'Small valve handles turned between injections and flushes.',
    dont: 'Part of the sterile field; do not reach toward it.',
  },
  'back-table': {
    title: 'Instrument (back) table',
    what: 'A draped table at the foot of the bed holding sterile catheters, wires and devices.',
    who: 'Scrub, with the operator.',
    see: 'Devices opened and prepared; it is busiest during stenting and OCT.',
    dont: 'Sterile. Stay 12 inches away, never reach over it, never turn your back to it.',
  },
  'oct-console': {
    title: 'OCT console',
    what: 'A mobile cart with a screen and the imaging system, for seeing the artery from inside.',
    who: 'Circulator and scrub, with the operator.',
    see: 'A cart arriving at the foot of the table; a cross-section of the artery on screen.',
    dont: 'Needs floor space and a power and data path. Keep clear. OCT uses light, not x-rays.',
  },
  'hemodynamic-system': {
    title: 'Hemodynamic recording system',
    what: 'Monitors and a recorder for pressure, rhythm and timing.',
    who: 'The monitor or recorder role, in the room or the control room.',
    see: 'Numbers and waveforms on screens, and pressures called out.',
    dont: 'Do not talk over the callouts.',
  },
  'crash-cart': {
    title: 'Defibrillator and crash cart',
    what: 'Emergency equipment kept ready against a wall.',
    who: 'Anyone on the team.',
    see: 'Usually nothing.',
    dont: 'Never block the path to it.',
  },
  'anesthesia-area': {
    title: 'Anesthesia or sedation area',
    what: 'The head end of the table, where the patient\'s airway and vital signs are watched.',
    who: 'Anesthesia or sedation provider, when present; otherwise a nurse.',
    see: 'Someone watching the patient\'s face, breathing and monitors.',
    dont: 'The head end is not sterile, but it is a work area. Stand only where told.',
  },
  'control-room-window': {
    title: 'Control room',
    what: 'A room behind a leaded window, looking into the lab.',
    who: 'In some labs a technologist or recorder monitors and documents from here.',
    see: 'Staff at workstations watching images and tracings.',
    dont: 'Do not lean on controls. Watching from here may be possible. ' + LOCAL,
  },
  'lead-aprons': {
    title: 'Personal protection',
    what: 'Lead apron, thyroid collar, leaded glasses and a dosimeter badge.',
    who: 'Everyone in the room during x-ray.',
    see: 'Staff wearing heavy aprons and badges.',
    dont: 'Wear what the host provides and ask before entering. ' + LOCAL,
  },
};

export const LAYER_TEXT = {
  intro: {
    title: 'Before you go in',
    body:
      'This is orientation only, not medical advice or training. Labs differ, and your host\'s instructions always override this app.',
  },
  sterile: {
    title: 'Stay 12 inches from anything sterile',
    rule:
      'Keep at least 12 inches (30 cm) away. Never reach over it or turn your back to it. If unsure, assume sterile.',
    caption:
      'Blue hatch: the sterile field and scrubbed staff. Orange dashes: keep-away margin. Grey dots: head end, not sterile. ' +
      LOCAL,
  },
  equipment: {
    title: 'Everything outlined can be tapped',
    rule: 'Tap a machine, device or person to see what it is, who uses it, and what to avoid.',
    caption: 'Devices only appear in the steps that use them. Use the step bar to move through the case.',
  },
  privacy: {
    title: 'What you see and hear stays in the room',
    rule: 'No photos, video or audio. Patient names, faces and images on screens are private. The patient stays covered except where the team is working.',
    caption: 'Typical rules only. Your host, the hospital\'s policy and local privacy law decide.',
  },
  radiation: {
    title: 'Distance and shields lower your exposure',
    rule:
      'Never stand in the beam or the C-arm\'s path. Scatter is higher on the tube side. Wear what you are given.',
    caption:
      'Illustrative. Real exposure depends on the equipment, settings, shielding and patient.',
  },
};

export const FIVE_RULES = [
  'Ask where to stand before you go in.',
  'Stay 12 inches from anything sterile and never reach over it or turn your back to it.',
  'Keep out of the C-arm\'s path and wear what you are given.',
  'Do not touch anything you were not told to touch.',
  'Speak up if you may have touched something sterile, or if you feel unwell.',
];
