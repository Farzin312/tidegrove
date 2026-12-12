import type { AtlasQuest } from "./atlas-quests";

/** Micro-stories for Matter & light, Silicon & logic, Computer architecture, Code and data, Systems & software, and Intelligence & AI. */
export const COMPUTING_QUESTS: Record<string, AtlasQuest> = {
  // Matter & light (8) — The potter up the lane & her grandson
  "atlas:why-electrons-dont-collapse": {
    task: "Show the potter’s grandson why the charges inside her damp kiln clay stay puffed out instead of collapsing inward.",
    outcome: "He rolls a warm pinch of clay between his palms and grins, amazed that the bricks hold themselves up from the inside.",
  },
  "atlas:accelerating-charge-to-em-wave": {
    task: "Why does heat from the potter’s hot brick wall cross the dark shed without needing a single draft of air?",
    outcome: "His grandmother holds her palm near the peephole and smiles when he describes the invisible ripples brushing her skin.",
  },
  "atlas:voltage-and-flow": {
    task: "The grandson’s salvaged lantern refuses to glow, so what can a voltage reading tell him before any current flows?",
    outcome: "He stops blaming the dead bulb, swaps the tired cell, and spares the shed a fresh smell of scorched cotton wire.",
  },
  "atlas:lesson-photon-energy": {
    task: "Work out why a faint blue test lamp trips the potter’s glaze sensor while her bright red lantern leaves it asleep.",
    outcome: "She chuckles and hangs her red lantern over the bench, glad it can light her bowls without waking the safety relay.",
  },
  "atlas:lesson-nuclear-binding-ledger": {
    task: "Help the boy weigh the missing mass behind the sunlight that once baked the river clay now sitting on his wheel.",
    outcome: "He sets a raw mug in the sun to dry and tells his grandmother they are borrowing fuel from a very old ledger.",
  },
  "atlas:lesson-entropy-counts-arrangements": {
    task: "Count why heat escaping through the potter’s cracked flue spreads into the lane and refuses to crawl back inside.",
    outcome: "The boy stops cracking the kiln door to peek every ten minutes and packs fresh clay around the whistling joint.",
  },
  "atlas:lesson-thermal-glow": {
    task: "Match the shifting glow inside the potter’s peephole to the brick temperature her clouded eyes can no longer read.",
    outcome: "When he calls out dull cherry turning bright orange, she nods with her eyes closed and tells him to hold the damper.",
  },
  "atlas:lesson-changing-flux": {
    task: "Find how briskly the grandson must crank his magnet past the salvaged coil to keep the night-firing bulb alight.",
    outcome: "His forearm aches by midnight, yet the steady golden glow lets them watch the final glaze turn without a single guess.",
  },

  // Silicon & logic (11) — Pip & the hive door counter
  "atlas:lesson-crystal-level-splitting": {
    task: "See how crowd-packed beach-sand atoms split their lone energy rungs into broad bands inside Pip’s sensor crystal.",
    outcome: "Pip rubs a pinch of dry cove sand on her thumb, tickled that her bees are being counted by a cousin of the shore.",
  },
  "atlas:silicon-crystal-energy-bands": {
    task: "Midday sun warms the hive roof and makes Pip’s bare silicon sensor drift, so why does warmer crystal leak more current?",
    outcome: "She tucks a cedar shingle over the little board, and the afternoon drift vanishes before the clover flight begins.",
  },
  "atlas:lesson-dopant-carriers": {
    task: "A bare crystal ignores Pip’s hive gate until a trace of borrowed atoms wakes it, so how much impurity flips the balance?",
    outcome: "A grain too faint to see wakes the whole sensor, and Pip mutters that her bees understand how one worker changes a hive.",
  },
  "atlas:sand-to-silicon-wafer": {
    task: "Check the tiny alignment margin on Pip’s patterned silicon die so the hive-gate contact never misses its pad.",
    outcome: "Under the magnifying glass every trace lands square, leaving room for a bee’s shadow without a single bridged wire.",
  },
  "atlas:mosfet-electric-field-switch": {
    task: "Find the gate voltage that lets Pip’s silent field-effect switch open for a returning worker with no clacking reed.",
    outcome: "The guard bees stop attacking the doorway now that nothing clicks, and the first pollen-heavy forager walks straight in.",
  },
  "atlas:cmos-logic-noise-margin-rc": {
    task: "Square the ragged flicker of a bee’s wing into a crisp digital pulse and time how quickly the hive-gate wire settles.",
    outcome: "Even when two tired foragers brush the lintel together, the counter hears two clean ticks instead of a muddy blur.",
  },
  "atlas:circuits-gates-to-adder": {
    task: "Wire chained logic gates so Pip’s hive counter adds each returning bee and carries cleanly when a row fills up.",
    outcome: "Just like Barnaby’s pier lanterns spilling past the last lamp, the carry ripples down the row without losing one bee.",
  },
  "atlas:clocked-registers-and-timing": {
    task: "Pip’s foragers pour home at dusk, so how early must each wing pulse settle before her counter’s clock edge ticks?",
    outcome: "At sunset the rush pours home three abreast, and every single wing beat lands safely inside the latch.",
  },
  "atlas:ram-dram-capacitor-sram-latch": {
    task: "Tell why one memory cell on Pip’s tally board fades like warm tea while the latched cell holds its count all night.",
    outcome: "She keeps the midnight grand total in the latched bank, and by dawn the missing swarm’s headcount is still waiting.",
  },
  "atlas:capacitor-storage": {
    task: "Measure how much charge sits across Pip’s tiny gate plates whenever a returning bee tips the doorway voltage.",
    outcome: "Pip marvels that a whisper of separated charge can remember a whole afternoon of heather flights.",
  },
  "atlas:switch-path-truth": {
    task: "Trace which pair of closed switches pulls Pip’s hive-alarm wire low so she knows when a wasp tries the narrow door.",
    outcome: "The tiny amber lamp stays dark for bees and blinks once when a bold hornet inspects the sill, sending Pip out with a jar.",
  },

  // Computer architecture (19) — The weaver on the quay & her wedding shawl
  "atlas:ram-dimm-banks-and-cache": {
    task: "Follow why the weaver’s loom box fetches sixty-four bytes of pattern at once when it only asked for a single thread.",
    outcome: "Neighbouring stitches wait ready on the shelf, and the shuttle stops pausing every half-inch along the hem.",
  },
  "atlas:cpu-fetch-decode-execute": {
    task: "Walk one loom-control instruction from memory fetch to final writeback before the weaver blames her aging machine.",
    outcome: "Like the old signal tower obeying one line at a time, the loom chip turns out to be honest and merely busy.",
  },
  "atlas:cpu-die-pipeline-and-package": {
    task: "Spot where a freshly loaded weft colour forces the next pipeline step in the weaver’s box to stall and wait.",
    outcome: "Reordering two harmless setup steps clears the jam, and the humming fan drops a whole note lower.",
  },
  "atlas:motherboard-power-clock-buses": {
    task: "Balance the switching rail that feeds heavy current at one steady volt to the weaver’s hot processor board.",
    outcome: "The loom box stops winking out whenever the kettle clicks on beside the quay window.",
  },
  "atlas:lesson-register-machine-step": {
    task: "Step through the program counter and registers of the weaver’s loom controller across three simple shuttle moves.",
    outcome: "She watches the chalked numbers match the wooden heddles and laughs that the mystery box thinks like a ledger clerk.",
  },
  "atlas:lesson-flags-and-branches": {
    task: "The weaver’s loom keeps knitting fringe across the floorboards, so how does a zero flag teach the chip when to stop?",
    outcome: "The pattern halts cleanly at the last gold knot, saving three yards of yarn and the weaver’s temper.",
  },
  "atlas:instruction-to-bytes": {
    task: "Pack a written shuttle command into the exact byte the weaver’s old controller board knows how to obey.",
    outcome: "Bramble taps the hex code into the patch strip, and the reed lifts on the first try without a single dropped pick.",
  },
  "atlas:lesson-one-statement-three-machines": {
    task: "Compare how the same loom-pattern formula compiles into different machine bytes on three borrowed quay computers.",
    outcome: "The weaver stops trying to copy her cousin’s binary tape straight over and brings the readable source file instead.",
  },
  "atlas:lesson-call-and-return": {
    task: "Track where the loom program tucks its return address before dipping into the tiny boat-border subroutine.",
    outcome: "After stitching twelve crisp little hulls, the machine remembers its place and finishes the bride’s plain cream centre.",
  },
  "atlas:lesson-simd-lanes": {
    task: "Pack eight matching warp threads into one wide vector instruction so the weaver’s repeating motif adds together.",
    outcome: "A whole stripe of shawl maths finishes in a breath, leaving only three stray selvedge threads for cleanup.",
  },
  "atlas:lesson-amdahl-serial-fraction": {
    task: "A neighbour lends the weaver an eight-core board, yet how much speed can extra cores add while setup stays stubbornly serial?",
    outcome: "She returns the pricey board with warm thanks and fixes the slow single-threaded knot instead.",
  },
  "atlas:lesson-program-time-equation": {
    task: "Weigh instruction count, cycles per instruction, and clock rate between the quay’s two dusty loom computers.",
    outcome: "The slower-clocked brass box beats the flashy one by a full hour, earning a fresh dustcloth from the weaver.",
  },
  "atlas:lesson-latency-ladder": {
    task: "Put register, RAM, and old spinning-disk waits on one human clock so the weaver sees where her missing night goes.",
    outcome: "She realises her pattern is hiking to the far end of town for every spool and moves the small table into memory.",
  },
  "atlas:lesson-cache-locality": {
    task: "Flip the weaver’s nested loops so the shawl grid is read along each row rather than leaping down every column.",
    outcome: "The overnight calculation finishes before the kettle whistles, and she runs it twice just to believe her eyes.",
  },
  "atlas:lesson-branch-prediction": {
    task: "See why sorting the weaver’s dye-lot list lets the processor stop guessing wrong and flushing its pipeline.",
    outcome: "Once the blue skeins sit together, the stutters vanish and the progress lamps race steadily across the panel.",
  },
  "atlas:lesson-dependency-chains": {
    task: "Break the weaver’s single running thread-count sum into independent lanes so the processor can finish more per tick.",
    outcome: "Two half-totals add in parallel and join at the end, cutting her yarn tally time neatly in half.",
  },
  "atlas:lesson-measuring-time-honestly": {
    task: "Read seven noisy stopwatch runs of the shawl planner without throwing away the cold-start spike or trusting one lucky try.",
    outcome: "Bramble shows the weaver the true median beside the outlier, saving her from chasing a phantom slowdown.",
  },
  "atlas:lesson-power-wall": {
    task: "Cranking the loom chip’s clock higher heats the tiny quay shed faster than it speeds the shawl, so where does the power wall bite?",
    outcome: "Dropping a notch in voltage keeps the board cool enough for the cat to reclaim its favourite nap spot on the lid.",
  },
  "atlas:lesson-loop-time-budget": {
    task: "Add up base cycles and hidden memory-miss stalls in the weaver’s inner loop to see which piece actually stole midnight.",
    outcome: "With the true culprit circled in chalk, she frees her evening and sneaks a border of tiny boats onto the wedding hem.",
  },

  // Code and data (28) — The harbour fishmonger & her scale
  "atlas:lesson-twos-complement-wheel": {
    task: "The fishmonger’s empty scale shows a monstrous weight, so where does a minus sign hide inside an eight-bit byte?",
    outcome: "The monstrous weight on the empty tray turns back into a modest minus-two tare, and she zeroes the pan with relief.",
  },
  "atlas:lesson-overflow-and-carry": {
    task: "Separate unsigned carry from signed overflow when two heavy cod crates push the fishmonger’s scale past its byte rim.",
    outcome: "The display stops claiming a tub of hake weighs less than air, and the harbour boys stop offering to buy the whole stall.",
  },
  "atlas:lesson-variable-is-an-address": {
    task: "Follow the fishmonger’s running daily total to its exact byte cell in memory while a morning order rings up.",
    outcome: "Barnaby points to the single stubborn slot in the dump, and the mystery of the jumping tally finally sits still.",
  },
  "atlas:lesson-byte-order": {
    task: "The fishmonger’s new printer turns a humble mackerel into forty million pennies, so which end of a number came first?",
    outcome: "Flipping the byte order restores a fair mackerel supper for the lantern-maker and ends a loud laugh along the stall.",
  },
  "atlas:lesson-text-as-bytes": {
    task: "Pack accented fish names into UTF-8 bytes so the harbour scale prints every label cleanly without garbling a letter.",
    outcome: "Like sending a name by pier light, the ticket spits out neat ink and the visiting French captain nods his approval.",
  },
  "atlas:lesson-float-three-fields": {
    task: "Unpack sign, exponent, and fraction bits to check how the fishmonger’s scale stores a six-and-a-quarter pound skate.",
    outcome: "Every quarter-pound lands on an exact binary rung, letting her trust the readout on the morning’s biggest catch.",
  },
  "atlas:lesson-float-gaps-and-rounding": {
    task: "Why does adding a tenth and two tenths of a coin leave the fishmonger’s till short by pennies at market close?",
    outcome: "Switching her till to whole copper pennies settles the evening count, and she stops blaming her apprentice for snacks.",
  },
  "atlas:lesson-tokens-and-tree": {
    task: "Break the fishmonger’s discount formula into tokens and a syntax tree to see whether weight or bonus multiplies first.",
    outcome: "The loyal customer’s penny-off rule stops multiplying the whole crate, sparing the stall an accidental holiday.",
  },
  "atlas:lesson-tree-to-instructions": {
    task: "Walk the price-rule syntax tree into simple machine steps so the fishmonger’s tiny scale chip can run it in order.",
    outcome: "Weight, rate, and ice allowance fall into three crisp steps, and the paper tape clicks out cleanly.",
  },
  "atlas:lesson-optimizer-as-if": {
    task: "Judge which shortcuts the compiler may safely fold inside the scale’s pricing loop without changing a single penny printed.",
    outcome: "The trimmed firmware fits on the old chip with bytes to spare, and every weighed herring still matches her pencil ledger.",
  },
  "atlas:lesson-stack-frame-and-convention": {
    task: "Map where local tare weights and return links sit on the call stack while the scale computes a mixed fish basket.",
    outcome: "The sub-total for mussels stops overwriting the price of hake, ending a week of very suspicious bargains.",
  },
  "atlas:lesson-object-file-and-symbols": {
    task: "Inspect the unfinished scale object file to spot which helper symbols still carry blank holes waiting for addresses.",
    outcome: "Barnaby circles the missing tare routine in red chalk before anyone wastes another hour reflashing half a program.",
  },
  "atlas:lesson-linker-resolves-addresses": {
    task: "Patch the unresolved call offsets across the fishmonger’s two scale modules so they fuse into one working binary.",
    outcome: "When the tray drops, the display jumps straight to the right pricing table instead of freezing on a blank dash.",
  },
  "atlas:lesson-pointer-holds-an-address": {
    task: "Follow the typed pointer aimed at the scale’s calibration cell so a gentle tweak changes the reading and not the pointer.",
    outcome: "A single careful dereference zeroes the rusted pan, and the fishmonger sets her brass reference weight gently beside it.",
  },
  "atlas:lesson-array-is-a-row-of-cells": {
    task: "Compute the exact byte address of the sixth fish price in the stall’s contiguous table so the keypad hits the right slot.",
    outcome: "Pressing the whiting key stops ringing up lobster, much to the relief of a very startled pensioner.",
  },
  "atlas:lesson-type-sizes-on-targets": {
    task: "Compare how a forty-thousand-gram haul fits a desktop integer yet wraps silently on the fishmonger’s sixteen-bit scale.",
    outcome: "Widening the weight field saves the autumn herring landing from registering as a polite debt to the sea.",
  },
  "atlas:lesson-promotion-and-conversion": {
    task: "An empty pan sets off the scale’s overload bell, so why did comparing a small negative tare against an unsigned limit flip?",
    outcome: "With signed comparisons fixed, the empty tray stays quiet and the startled harbour gulls settle back on the pilings.",
  },
  "atlas:lesson-struct-padding-and-alignment": {
    task: "Count the hidden padding bytes inside the fishmonger’s seven-byte catch record so her scale and printer agree on its size.",
    outcome: "Reordering the fields trims wasted space and stops the receipt printer from spitting out half of yesterday’s date.",
  },
  "atlas:lesson-bit-masks-and-shifts": {
    task: "Flip just the tare lamp and metric bit in the scale’s status byte without disturbing the frost alarm beside them.",
    outcome: "The little green lamp blinks on right over grams, while the cellar ice warning stays quietly on guard.",
  },
  "atlas:lesson-unions-and-bit-fields": {
    task: "Four raw bytes arrive from the scale’s load cell, so decode the packed sensor frame by reading the same storage two ways.",
    outcome: "Barnaby translates the hex chatter into a neat quarter-stone reading, and the fishmonger hangs up her old hand spring.",
  },
  "atlas:lesson-function-pointers-and-callbacks": {
    task: "Wire the stall keypad’s index straight into a dispatch table of pricing routines so each fish button picks its own rule.",
    outcome: "Adding smoked kippers to the Friday board takes one new table entry instead of rewriting half the till.",
  },
  "atlas:lesson-storage-duration-and-linkage": {
    task: "Receipts scramble the instant the fishmonger reaches for paper, so which scale values endure and which local buffers vanish?",
    outcome: "Moving the line into lasting storage keeps every inked herring tally legible all the way home in a shopper’s pocket.",
  },
  "atlas:lesson-translation-units-and-preprocessor": {
    task: "Catch the unparenthesised macro expansion that turns a simple squared ice-weight tweak into nonsense across two files.",
    outcome: "Wrapping the helper in a real typed function keeps the harbour ice bill honest through the hottest week of July.",
  },
  "atlas:lesson-const-volatile-restrict": {
    task: "Tell the compiler which scale hardware flag can change behind its back so it stops caching one stale ready bit forever.",
    outcome: "Marking the sensor register volatile wakes the frozen screen, and the fishmonger slaps a whole hake down with a laugh.",
  },
  "atlas:lesson-heap-allocation": {
    task: "Track headers and free blocks on the tiny order-printer heap when three morning restaurant tickets ask for space.",
    outcome: "Knowing where every payload and header sits keeps the busiest Saturday rush from running dry mid-ticket.",
  },
  "atlas:lesson-memory-failures": {
    task: "Pinpoint the off-by-one write that steps past a four-byte fish label and corrupts the neighbour’s weight field.",
    outcome: "Clamping the loop index saves the scale from announcing that two tiny sprats weigh as much as the pier.",
  },
  "atlas:lesson-inline-assembly-and-intrinsics": {
    task: "Compare an eight-step bit-counting loop against a single hardware count intrinsic inside the scale’s noisy-button filter.",
    outcome: "The crisp intrinsic trims cycles to spare, leaving the display steady even when wet gloves slap the keys.",
  },
  "atlas:lesson-undefined-behaviour": {
    task: "See why checking signed overflow after adding let the compiler erase the fishmonger’s safety guard altogether.",
    outcome: "Testing headroom before the sum restores the guard, and she calls her prices across the market with her chin high.",
  },

  // Systems & software (21) — The village hall’s single shared computer
  "atlas:pcie-storage-and-first-boot": {
    task: "The village hall computer wakes so slowly the cook grabs a pencil, so what actually happens from power switch to first lit pixel?",
    outcome: "Finding the sleepy drive link shaves off the long wait, and the supper board wakes before the soup pot simmers.",
  },
  "atlas:running-hello-world-syscall": {
    task: "Trace a single letter from the hall notice program through a kernel system call until it glows on the shared screen.",
    outcome: "Sproutling watches the first ‘H’ of ‘Harvest Supper’ appear and whispers that every letter had to ask politely.",
  },
  "atlas:lesson-libraries-static-and-shared": {
    task: "Compare fifty small hall utilities carrying their own print routines against sharing one common library on the cramped disk.",
    outcome: "Sharing the library frees enough room for both the choir’s hymns and the night school’s winter worksheets.",
  },
  "atlas:lesson-loader-and-process-image": {
    task: "Map how the loader places code, ready values, and zeroed scratch space before the hall’s dinner rota runs its first line.",
    outcome: "The stray leftover names from last Tuesday’s raffle stop haunting the clean Friday volunteer sheet.",
  },
  "atlas:lesson-privilege-and-trap": {
    task: "Show why a night-school student’s script must trap into the kernel rather than scribbling straight onto the hall’s disk.",
    outcome: "The choir’s concert ledger survives a cheerful beginner’s typo, and the teacher sighs with quiet gratitude.",
  },
  "atlas:lesson-stdlib-over-syscalls": {
    task: "Measure why batching letters in a buffer lets the hall printer finish the concert list without nagging the kernel every byte.",
    outcome: "A hundred hymn sheets roll out before rehearsal starts instead of holding up the sopranos in the doorway.",
  },
  "atlas:lesson-interrupt-and-timer-tick": {
    task: "Follow the timer tick that lets the hall’s system snatch the processor back when the choir’s tape program loops forever.",
    outcome: "The kitchen’s pie tally pops back onto the screen right on cue, and the choirmaster sheepishly brings a slice of cake.",
  },
  "atlas:lesson-context-switch": {
    task: "Save and restore one program’s registers and stack pointer so the choir and the kitchen can take clean turns on one core.",
    outcome: "Neither group even notices the handoff, each convinced the quiet hall machine belongs solely to them.",
  },
  "atlas:lesson-scheduling-time-slices": {
    task: "Compare turn-taking rules so a quick kitchen order is no longer trapped behind an hour-long night-school sort.",
    outcome: "The cook’s five-second docket slips through immediately, and the soup arrives hot instead of lukewarm.",
  },
  "atlas:lesson-process-private-addresses": {
    task: "Both the choir’s sheet and the kitchen’s tally claim the same virtual address, so how do their physical frames stay apart?",
    outcome: "Nobody’s tenor part turns into three sacks of onions again, and the hall secretary locks up her emergency notebook.",
  },
  "atlas:lesson-page-fault-on-demand": {
    task: "Trace how demand paging lets the hall’s big choir archive open at once and fetch only the hymn pages people touch.",
    outcome: "The organist pulls up page four in a heartbeat instead of waiting for every dusty carol from nineteen-eighty to load.",
  },
  "atlas:lesson-tlb-and-table-walk": {
    task: "Walk the four-level page table and translation cache that keep every hall program’s private address lookup brisk.",
    outcome: "The night-school typing lesson stays crisp under cold fingers, with the lookup cache quietly catching nearly every step.",
  },
  "atlas:lesson-files-and-descriptors": {
    task: "Track the file offset as the kitchen’s recipe reader asks for thirty bytes at a time until the pot-pie card ends.",
    outcome: "The missing last line about nutmeg finally prints on the card, and Thursday’s crust tastes like home again.",
  },
  "atlas:lesson-devices-and-blocking-io": {
    task: "The hall’s sign-in desk roars its fan while waiting for a visitor, so how does blocking input beat a busy spin loop?",
    outcome: "The little cooling fan falls silent between keystrokes, and the choir’s quiet recording loses its background buzz.",
  },
  "atlas:lesson-threads-share-memory": {
    task: "Weigh eight lightweight worker threads sharing one hall memory map against eight heavy separate copies of the seating app.",
    outcome: "The old computer handles the whole winter fair signup without paging itself to a crawl.",
  },
  "atlas:lesson-data-race-lost-update": {
    task: "Two neighbours claim supper bowls in the same instant yet the hall tally climbs by one, so which interleaving dropped a plate?",
    outcome: "Sproutling pins the exact interleaving on the corkboard so nobody blames the cook when a bowl goes missing.",
  },
  "atlas:lesson-locks-and-atomics": {
    task: "Wrap the dinner counter’s load, add, and store in an atomic lock so forty-one signups never shrink to forty.",
    outcome: "Thursday serves forty-one full bowls, and the quiet man whose name used to vanish sees a drawn star beside it.",
  },
  "atlas:lesson-socket-is-a-descriptor": {
    task: "Count how a volunteer’s hall-supper photo splits into full TCP segments across the wire using the same descriptor rules as a file.",
    outcome: "The mainland sister hall receives the picture intact and sends back a recipe for rhubarb crumble.",
  },
  "atlas:lesson-tree-walking-interpreter": {
    task: "Step through how the night school’s lab interpreter walks a small syntax tree node by node to compute a student’s sum.",
    outcome: "A nervous adult learner watches the branches light up in order and whispers that coding makes sense after all.",
  },
  "atlas:lesson-bytecode-stack-machine": {
    task: "Trace how real Python compiles a student’s arithmetic into compact stack bytecode instead of walking the raw tree each time.",
    outcome: "Her village-census script finishes before tea cools, and she stays ten minutes late to tidy her variable names.",
  },
  "atlas:lesson-garbage-collection": {
    task: "Trace which bottled voices in Bramble’s archive remain reachable from the catalogue and which isolated loops can be reclaimed.",
    outcome: "Reclaiming the unreachable glass clears a quiet shelf for a child’s song while keeping every linked voice safe.",
  },

  // Intelligence & AI (5) — The old boatbuilder & his word helper
  "atlas:boltzmann-to-softmax-attention": {
    task: "Adjust the sharpness dial on the boatbuilder’s word helper so ‘keel’ and ‘tide’ outweigh stray kitchen chatter.",
    outcome: "The screen stops offering ‘teacup’ in the middle of a hull story and waits quietly with oak, pine, and larch.",
  },
  "atlas:score-and-mix": {
    task: "Compute how one attention head blends the boatbuilder’s earlier nouns into a weighted read for his missing last word.",
    outcome: "When he speaks of caulking and ribs, the helper leans straight toward planking instead of guessing from yesterday’s weather.",
  },
  "atlas:lesson-brain-vs-silicon-energy-budget": {
    task: "The boatbuilder’s word helper hums hot beside his lamp, so how does his twenty-watt mind outthink a whole bench of silicon?",
    outcome: "He pats his forehead, glances at the warm humming box, and tells Sproutling he still beats it on fuel economy.",
  },
  "atlas:lesson-landauer-limit-and-biophysical-efficiency": {
    task: "Find the tiny heat tax physics charges whenever the helper erases a wrong guess, and compare it with today’s silicon.",
    outcome: "Sproutling realizes the old man’s tired mind still runs orders of magnitude nearer nature’s floor than the warm box.",
  },
  "atlas:lesson-parallel-hardware-for-ai": {
    task: "Count the parallel multiply-add lanes that let a graphics chip score the boatbuilder’s words fast enough to stay polite.",
    outcome: "Now the guesses arrive so swiftly the helper can pause two full beats, giving the old man room to say ‘larch’ himself.",
  },
};
