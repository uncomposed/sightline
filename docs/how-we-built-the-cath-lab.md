# How we built the cath lab experience

Written by Claude with Cole, 29 November 2026, at the end of the first build day. It's meant as a playbook for the next experience, such as a central line, a biology lab or a Pap smear room. It describes an approach, not a toolchain. Models and agent harnesses will change; the shape of the work should still hold.

Status of the cath lab itself: `verified` in a desktop browser, partly tried by Cole on his phone. Nothing here is clinician-reviewed yet.

## 1. What we built, in order

1. **Research, in parallel.** Three background researchers looked at competitors, ways to get 3D models, and phone look-around tech, all from real, dated sources. Meanwhile the main session set up the repo and a small spike. We went with low-poly geometry built in code rather than downloaded models. It avoids licensing questions and keeps the scene light on phones.
2. **A module contract before any fan-out.** `app/src/CONTRACT.md` fixed the coordinates (metres, Y up, head toward -Z), the C-arm angle signs, the exact export shape of every module, and the content rules: no dose numbers, never "safe", colourblind-safe palette, and the triangle and draw-call budgets. It took a few minutes, and it gave the separately built modules one shared set of facts to plug into.
3. **Parallel build of the MVP.** One helper each built the room, the sterile layer plus card text, and the radiation layer. Each owned exactly one or two files and coded against the contract, not against each other's half-written files. The main session built `main.js`, the page, the look controls and the integration, then checked it all in the browser.
4. **Hosting so people could try it.** A LAN server for people in the room, plus an HTTPS quick tunnel, because phone motion sensors only work over HTTPS.
5. **Rounds of feedback from Cole's phone.** Each round was small and specific: the view was blocked, caps clipped, the balloon was turned the wrong way, there was no way to jump between steps, and so on. Most of the lessons below came from these rounds.
6. **Depth, again in parallel.** Next came a 17-step procedure (femoral PCI), close-up 3D models of devices, checked "Learn more" links, and status for the patient, equipment and staff at each step. Helpers wrote the data and models; the main session wrote the engine and UI that use them, at the same time.
7. **Polish.** Tappable staff, the closure model reused in the scene, the head-end screen removed, and a single view switcher (Room, Equipment, Sterile field, Radiation, Privacy) instead of a growing row of toggles.

## 2. What worked with background agents and dividing the work

1. **Write the contract first, then fan out.** Shared facts go in a file every helper reads first: coordinates, conventions, export shapes and rules. Helpers working in parallel can't ask each other questions, so the contract has to answer them in advance.
2. **One owner per file.** Each brief said "you own only this file; touch nothing else; do not commit". This was the single most useful rule. There were no merge fights and no surprise edits, and integration was predictable.
3. **Fix the data shape in the brief.** For content helpers, give the exact export shape with field names and an example entry. Then the main session can build the consumer at the same time, against the same shape.
4. **Split on independent axes.** Data vs code, content vs engine, research vs setup. Splitting one feature into halves that depend on each other in detail works badly. Splitting into "you write the 17 steps, I write the engine that plays them" works well.
5. **Name the shared resources and who has them.** One browser pane, one dev server, one git index. Briefs said "don't use the browser pane, someone else is; use web search instead". Without that, helpers collide on anything stateful.
6. **Give helpers the tone, not just the task.** Point them at an existing file to match, such as the card text, so the voice stays consistent: plain words, short sentences, written for the ear.
7. **Time-box when racing.** "Aim for about 20 minutes" kept the first round inside the hour Cole had reviewers available.
8. **Ask researchers for real, fetched sources with dates.** Then spot-check a few. The links helper reported which sources were paywalled and why some registries weren't usable, which was more useful than a longer list.
9. **The main session integrates and verifies; helpers don't commit.** A helper's report is a claim. Load the page, look at it, and run a check before calling it done. One person, the integrator, commits, with one idea per commit.
10. **Load modules defensively.** Each optional module is loaded so that a broken one shows an error instead of blanking the page. That let parallel work land one piece at a time, and a bad piece couldn't take down the rest.
11. **Know when not to delegate.** Small feedback fixes, one file and a few lines, were faster done directly than briefed. Delegation paid off for bulk content, research and self-contained modules.

## 3. Lessons from the tweaking rounds

1. **Desktop checks miss what the owner's phone finds.** Every feedback round found something the browser checks didn't. Get a build onto the real device early and often, and treat the owner's screenshots as the test that counts.
2. **Look from every viewpoint the user can pick.** The operator view put the camera inside the operator's own figure, so all you saw was the back of a head. Now, figures near the camera hide. For each preset view, look at what it actually shows.
3. **Prove geometry claims with numbers, not one screenshot.** For clipping, we checked the C-arm's vertices against the patient's head at every procedure step, and got a minimum gap instead of "looks fine". Cheap scripted checks like this catch the step you didn't eyeball.
4. **Orient things by the path they ride on.** The balloon and stent were hand-rotated and ended up crosswise to the wire. Aligning them to the wire curve's direction fixed both, and it stays right if the path changes.
5. **Don't add props without a reason from the real room.** A generic "anaesthesia screen" looked plausible, but Cole had never seen one in a cath lab, and it clipped. Domain realism comes from people who've been there. When in doubt, leave it out.
6. **Small anatomy errors read loudly.** A cap sitting on the forehead was more distracting than cylinder-shaped people. Cole was happy with simple figures; what he noticed was wrong placement. Keep shapes simple and get placement right.
7. **One owner per property, too.** The procedure engine and the "hide figures near the camera" code both set visibility, and one overwrote the other. Give each system its own flag, then combine them in one place.
8. **Keep step content in a consistent structure.** Every step got the same fields: what's happening, who does what, where to be, the devices, and the status of the patient and equipment. Add a list of all steps with jump links. People want to review and skip, not only go forward.
9. **Make everything tappable that a newcomer would wonder about,** including people and the patient. "Who is that and what are they doing right now?" turned out to be a core question.
10. **Measure cost before saying no to detail.** The detailed closure model added about 750 triangles to a scene of about 10,800. Count triangles and draw calls, then decide.
11. **Phones need fat lines.** Plain WebGL lines are one pixel wide, which is invisible on a phone. Use screen-space lines for outlines.
12. **Overlays must never steal taps.** Labels, outlines and layer meshes are excluded from tap detection.
13. **Fight UI clutter with one switcher.** Each new layer wanted its own toggle. One view button shows the current and next view; tap it, swipe it, or open the list.
14. **Bake accessibility and honesty into the contract.** Use the Okabe-Ito palette, never red against green, and back colour up with patterns and labels. No dose numbers, radiation always "illustrative", and status words `implemented`, `verified`, `human_validated`. Putting these in the contract meant every helper followed them without being reminded.
15. **Testing hygiene.** Add a throwaway query string to the URL to beat the browser cache after each change. Reset any emulated phone size when done. Keep heavy files off the repo, on the external drive.

## 4. Starting the next experience

1. Write down what the newcomer must not get wrong in this room. For the cath lab it was the sterile field and radiation; for a central line it might be the sterile field and the sharps path.
2. Research in parallel while setting up: other apps that already do this, real-room references, and anything unusual about the setting.
3. Copy and adapt the contract: coordinates, export shapes, content rules and budgets. Reuse the cath lab's shared pieces (look controls, view switcher, cards, close-up viewer, procedure engine) rather than rebuilding them.
4. Fan out by file: room geometry, each layer, card text, procedure steps, device close-ups and links. Keep integration in the main session.
5. Ship an HTTPS link to the owner's phone the same day, then iterate in small, specific rounds.
6. Before calling it ready, get someone who works in that room to walk through it. Until then it is `verified`, not validated.
