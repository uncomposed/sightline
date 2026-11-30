// Every URL below was fetched and checked on 2026-11-29. Kinds: reference, clinician, regulatory, procedure, patient.
//
// How each source was checked:
// - Wikipedia, Radiopaedia, NHLBI, SCAI SecondsCount: page fetched, HTTP 200, title and body confirmed on topic.
// - FDA product classification: each page fetched and its device name, product code and class confirmed.
//   URLs use the product code as the id (classification.cfm?id=DQX), which the FDA site accepts and is stable.
// - StatPearls (NCBI Bookshelf): the Bookshelf serves automated clients a reCAPTCHA page, so pages cannot be
//   machine-fetched. Each NBK id was instead confirmed through NCBI's official E-utilities API (title, current,
//   not archived). Spot-check these in a real browser before release.
//
// Left out on purpose:
// - Paywalled or login-only clinician resources: UpToDate (subscription), Medscape/eMedicine (free login),
//   Braunwald's Heart Disease and the Grossman & Baim cath textbook (paid), ACC and SCAI member education (members).
// - EU registries: EMDN codes have per-code pages at webgate.ec.europa.eu/dyna2/emdn/<code>, but that site is the
//   proposal-submission platform and renders the term with JavaScript; EUDAMED's public site is a single-page app
//   with hash routes. Neither gives a stable, readable page per device category, so no EU links are included.
// - Procedure walkthrough apps (none linked; all app-only):
//   - Touch Surgery (Medtronic): surgical step-through simulations; no cath or PCI module found.
//   - AngioAID 3D (iPad, free): diagnostic coronary angiography simulator (wire and catheter engagement).
//   - PCI App (Krutsch Associates): step-by-step PCI algorithm with case videos, not a simulator.
//   - Mentice VIST and Simbionix ANGIO Mentor: hardware cath/PCI simulators in training centres, not apps.
// - No free, stable hospital explainer video for femoral PCI was found that met the bar; Mayo Clinic and AHA pages
//   blocked automated checks, so they are not listed.
// - No good specific page found for: patient-table, monitor-bank, back-table, control-room-window.

export const LINKS = {
  'patient-table': [],
  'c-arm': [
    { label: 'Fluoroscopy', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Fluoroscopy' },
    { label: 'Fluoroscopy (C-arm set-ups)', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/fluoroscopy' },
    { label: 'Interventional fluoroscopic x-ray system', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=OWB' },
  ],
  'ceiling-shield': [
    { label: 'Radiation safety in medical imaging', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK557499/' },
    { label: 'Personnel protective shield', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=KPY' },
  ],
  'table-shield': [
    { label: 'Radiation safety in medical imaging', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK557499/' },
    { label: 'Personnel protective shield', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=KPY' },
  ],
  'monitor-bank': [],
  'contrast-injector': [
    { label: 'Radiocontrast agent', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Radiocontrast_agent' },
    { label: 'Fluoroscopy contrast materials', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK572082/' },
    { label: 'Pressure (power) injector', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/pressure-injector-2' },
    { label: 'Angiographic injector and syringe', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DXT' },
  ],
  'manifold': [
    { label: 'Stopcock (manifold valves)', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Stopcock' },
  ],
  'back-table': [],
  'oct-console': [
    { label: 'Intravascular OCT', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Endoscopic_optical_coherence_tomography_imaging' },
  ],
  'hemodynamic-system': [
    { label: 'Left heart catheterization', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK564323/' },
    { label: 'Right heart catheterization', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK557404/' },
  ],
  'crash-cart': [
    { label: 'Crash cart', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Crash_cart' },
    { label: 'Defibrillation', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK499899/' },
    { label: 'Advanced cardiac life support', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK613285/' },
    { label: 'DC defibrillator', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=LDD' },
  ],
  'anesthesia-area': [
    { label: 'Procedural sedation and analgesia', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Procedural_sedation_and_analgesia' },
    { label: 'Procedural sedation', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK551685/' },
  ],
  'control-room-window': [],
  'lead-aprons': [
    { label: 'Lead shielding', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Lead_shielding' },
    { label: 'Lead-equivalent protective equipment', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/lead-equivalent-personal-protective-equipment' },
    { label: 'Radiation safety in medical imaging', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK557499/' },
    { label: 'Personnel protective shield', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=KPY' },
  ],

  'sheath': [
    { label: 'Seldinger technique', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Seldinger_technique' },
    { label: 'Seldinger technique', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/seldinger-technique' },
    { label: 'Left heart catheterization', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK564323/' },
    { label: 'Catheter introducer', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DYB' },
  ],
  'wire': [
    { label: 'Seldinger technique', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Seldinger_technique' },
    { label: 'Guidewires', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/guidewires' },
    { label: 'Catheter guide wire', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DQX' },
  ],
  'diag-catheter': [
    { label: 'Coronary catheterization', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Coronary_catheterization' },
    { label: 'Left heart catheterization', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK564323/' },
    { label: 'Angiography catheters', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/angiography-catheter-overview' },
    { label: 'Diagnostic intravascular catheter', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DQO' },
  ],
  'guide-catheter': [
    { label: 'Percutaneous coronary intervention', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK556123/' },
    { label: 'Percutaneous catheter', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DQY' },
  ],
  'coronary-wire': [
    { label: 'Percutaneous coronary intervention', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK556123/' },
    { label: 'Guidewires', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/guidewires' },
    { label: 'Catheter guide wire', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=DQX' },
  ],
  'balloon': [
    { label: 'Balloon catheter', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Balloon_catheter' },
    { label: 'Percutaneous coronary intervention', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK556123/' },
    { label: 'Angioplasty', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/angioplasty' },
    { label: 'Coronary angioplasty (PTCA) catheter', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=LOX' },
  ],
  'stent': [
    { label: 'Coronary stent', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Coronary_stent' },
    { label: 'Drug-eluting stent compounds', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK537349/' },
    { label: 'Coronary stent', source: 'Radiopaedia', kind: 'clinician', url: 'https://radiopaedia.org/articles/coronary-stent' },
    { label: 'Coronary drug-eluting stent', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=NIQ' },
  ],
  'oct': [
    { label: 'Intravascular OCT', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Endoscopic_optical_coherence_tomography_imaging' },
    { label: 'Intravascular OCT catheter', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=ORD' },
  ],
  'closure': [
    { label: 'Vascular closure device', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Vascular_closure_device' },
    { label: 'Femoral vascular closure devices', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK557472/' },
    { label: 'Vascular hemostasis device', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=MGB' },
  ],
  'micropuncture': [
    { label: 'Seldinger technique', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Seldinger_technique' },
  ],
  'inflation-device': [
    { label: 'Balloon inflation syringe', source: 'FDA', kind: 'regulatory', url: 'https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfPCD/classification.cfm?id=MAV' },
  ],

  'patient': [
    { label: 'Percutaneous coronary intervention', source: 'Wikipedia', kind: 'reference', url: 'https://en.wikipedia.org/wiki/Percutaneous_coronary_intervention' },
    { label: 'Percutaneous coronary intervention', source: 'StatPearls', kind: 'clinician', url: 'https://www.ncbi.nlm.nih.gov/books/NBK556123/' },
    { label: 'What happens during a heart cath', source: 'NHLBI', kind: 'procedure', url: 'https://www.nhlbi.nih.gov/health/cardiac-catheterization/during' },
    { label: 'Angiogram: what you can expect', source: 'SCAI SecondsCount', kind: 'patient', url: 'https://www.secondscount.org/test/angiogramcardiac-catheterization/what-you-can-expect-0' },
  ],
};

export const SOURCES = {
  Wikipedia: 'Free encyclopedia',
  StatPearls: 'Free, peer-reviewed clinician summaries (NCBI Bookshelf)',
  Radiopaedia: 'Free, peer-edited radiology reference',
  FDA: 'US FDA medical device product classification',
  NHLBI: 'US National Heart, Lung, and Blood Institute (NIH) patient information',
  'SCAI SecondsCount': 'Patient site of the Society for Cardiovascular Angiography & Interventions',
};
