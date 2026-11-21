# Grouped interactive tutorial

New missions land the actual craft on their generated map, then offer training.
Continue restores the saved mission without replaying landing. Training can be
skipped from the welcome, guide card or pause menu. Existing completed/skipped
guides never reactivate automatically.

## Eight chapters

1. Supplies: controls, personal HUD, Tab inventory and taking the construction kit
   from the lander. No mandatory deposit/withdraw/button-press micro-steps.
2. Networks: solar + oxygen generator, both power and oxygen connected to the same
   base or lander. Compatible touching buildings count as connected.
3. Operate: observe oxygen production, refill the suit and carry food. Explain the
   local electrical balance, switches and oxygen/food priority without forcing toggles.
4. Storage: build and power storage and deposit an item. Explain its larger local
   inventory, manual transport and optional batteries/tanks; no forced extra builds.
5. Excavators: fabricate a rover at Storage and observe charging begin. Explain
   resource programs, battery/cargo limits, full-charge departure, recall and waiting.
   Finishing a complete 30-second charge or collection trip is not required.
6. Resources: collect regolith (player or robot) and carry sulfur for the greenhouse.
   Explain the two distant volcanoes and periodic supplies.
7. Greenhouse: build with regolith/sulfur, power it and observe initial growth.
   Do not require waiting for the full crop. Explain local food pickup and the
   accelerated model, finite ice, flask refilling and water extraction.
8. Night checklist: stored power, oxygen, suit refills, provisions and sleep. No
   waiting for night. Finishing resumes normal survival.

Each chapter has two or three live checklist conditions and optional More help.
Only the night checklist is acknowledged manually; practical goals observe real
world state/action evidence. Objectives never grant supplies or move resources.
Display costs, capacities and machine timings come from current balance config.

Time is frozen during planning. Operate, excavators and greenhouse exercises run
only after Ready and have a Pause exercise button. Global pause, inventory and
hidden tabs still freeze simulation. Reload starts a timed exercise paused again.
A chapter completes as soon as its real checks are met; other performed actions
can count later, avoiding pointless repeated work. Skipping never catches up time.

## Persistence and maintenance

The optional tutorial block now has version 2, a stable chapter ID and derived
numeric step, status, action evidence, origin and entry tick. Original version-1
31-step progress maps to the nearest grouped chapter. Late old guides resume at
excavators so players can learn the new mechanic; completed/skipped status and
all real game resources remain unchanged. Unknown chapters and malformed saves
are rejected rather than silently reset.

Whenever adding/changing gameplay, update its relevant chapter, checklist,
optional explanation and all three translations in the same change. Prefer
merging related actions to adding another chapter. Keep waits short, use real
balance parameters, and migrate progress if chapter IDs change. This convention
is also recorded in AGENTS.md.

## Focused verification

`node --test tests/tutorial.test.cjs`

Tests cover eight translated chapters/checklists, physical connection goals,
real evidence, short exercises, schema validation and legacy-progress migration.
Browser checks cover welcome/start, actual inventory/lander transfers, grouped
advancement, checklists, translations, save/Continue, blocked unready exercises
and completion. No broad gameplay suite is required for text/objective edits.

The water-and-crops chapter groups ice extraction, blue water connections, flask
refilling and greenhouse growth. Its checklist requires real pumped water and a
nonempty flask, alongside crop growth. Pumps need adjacent ice and yellow power;
water tanks are optional buffers. The supply chapter mentions the expanded lander
inventory. All explanations are maintained in English, French and Spanish.

The existing excavator chapter now includes optional hazard preparation: recall
robots, fold solar panels, and use R nearby to repair damage with carried regolith.
No waiting for a disaster is required to complete the chapter; IDs are unchanged.

The network and operation chapters now introduce water-fed electrolysis and an
early pump option. Ready accepts either stored connected water or a powered,
connected pump with adjacent active ice, avoiding a frozen-time water prerequisite.
The later greenhouse chapter reinforces the same circuit and specifies drinking
points (base/lander/storage), rather than suggesting filling a flask at the pump.
Chapter IDs, saved completion and eight grouped chapters are retained.

The supplies chapter also explains optional touch controls: four arrows, Interact,
and the construction button. Pause includes a persistent manual override for
capability-based automatic detection. Existing chapter IDs/progress are unchanged.

The same chapters now cover maintenance and local industry: Regolith/Transport
rover programs, volcanic drills feeding nearby storage, sulfur input for every
crop, greenhouse waste and player-selected disposal zones, lasting contamination,
manual oxygen-network solar cleaning and greenhouse repair. No mandatory waiting
or extra chapter was added; existing chapter IDs and terminal progress remain.

Version 2.1 clarifies the transport setup in all three languages: manufacture a rover,
select its Transport program, choose source/destination/resource and apply the route.
It also explains scrolling to the controls and unloading before changing programs.

Network help now introduces explicit neighbouring-screen links (normal placement
is a single tile). Resource help introduces direct sulfur pickup from the drill,
delayed-hover/keyboard/long-press glossary entries and the NASA/game comparison.
All eight chapter IDs and existing progress are preserved in EN/FR/ES.

The resources chapter points all players to the single HUD ⓘ Definitions button;
hover and long press remain available. No chapter IDs or saved progress changed.

## Guide presentation

The eight chapter IDs and requirements remain intact, including legacy migration.
A progress bar measures completed chapters (0–8). Players can minimize checklist
and extended help while retaining the current objective, exercise controls and
clock status. Each new chapter expands again. Minimizing is a presentation-only
choice; it never pauses/resumes simulation or alters completion evidence.

The welcome and first chapter explain the global glossary. Its HUD button is
highlighted during Supplies until opened; `events.glossaryOpened` persists that
acknowledgement without making it mandatory. The event listener is removed when
the scene shuts down. Clock status uses distinct colours for frozen training and
live exercises. All presentation text is maintained in EN/FR/ES.

The supplies help introduces the minimap, its six-zone atlas, waypoints and hide
control. During training the minimap is reduced to a header below the HUD so the
objective card and touch controls remain accessible. Map consultation pauses the
mission through the existing pause mechanism; it grants no tutorial evidence.
