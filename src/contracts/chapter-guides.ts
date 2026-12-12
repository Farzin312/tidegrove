import type { CHAPTERS, Difficulty, LessonGuide } from "./starfall";

type ChapterId = (typeof CHAPTERS)[number]["id"];
type Step = LessonGuide["steps"][number];

const step = (
  title: string,
  formula: string,
  substitution: string,
  result: string,
  explanation: string,
): Step => ({ title, formula, substitution, result, explanation });

const CHAPTER_GUIDES: Record<ChapterId, Record<Difficulty, LessonGuide>> = {
  pier: {
    foundation: {
      insight: "Addition joins two counts of the same thing into one total. Subtraction finds the missing gap between a part and the whole, so adding the parts back always checks your work.",
      scenario: "A dock has 9 lamps. Only 4 are lit. Next, 3 fireflies join a group of 5. Then a tray starts with 8 shells and ends with 3.",
      steps: [
        step("Count the dark lamps", "dark = total − lit", "9 lamps − 4 lamps", "5 dark lamps",
          "Counting up from 4 to 9 gives 5. Check by putting both parts back together: 4 + 5 = 9 lamps."),
        step("Join two groups", "total = first group + second group", "5 fireflies + 3 fireflies", "8 fireflies",
          "Both numbers count fireflies, so adding combines them into one larger group."),
        step("How many shells were taken?", "taken = start − left", "8 − □ = 3 → 8 shells − 3 shells", "5 shells",
          "What stayed and what left rebuild the start: 3 + 5 = 8 shells, so 5 were removed."),
      ],
      misconception: "If a problem says 'more' or has a blank box, you should always add the two numbers shown.",
      reality: "Decide whether the numbers are two parts to join or a whole and a part. When you already know the whole, subtract to find the missing piece.",
    },
    intermediate: {
      insight: "Larger additions and subtractions still follow the same part-whole bar. Bridging through a tidy ten keeps sums and gaps accurate without counting by ones.",
      scenario: "A pier needs 23 lights and 14 are glowing. Next, 16 boats moor beside 9 more. Finally, solve 21 − □ = 8.",
      steps: [
        step("Count the missing lights", "dark = total − lit", "23 − 14 = (23 − 13) − 1", "9 dark lamps",
          "From 14, jump 6 to 20 and 3 more to 23: 6 + 3 = 9 lamps. Check: 14 + 9 = 23."),
        step("Join through a tidy ten", "total = first + second", "16 + 9 = (16 + 4) + 5", "25 boats",
          "Splitting 9 into 4 and 5 reaches a clean 20 first, leaving 5 more for 25 boats."),
        step("Find the amount taken away", "missing = start − remainder", "21 − □ = 8 → 21 − 8", "13",
          "Subtracting either part from the whole leaves the other part. Check: 21 − 13 = 8."),
      ],
      misconception: "In 21 − □ = 8, add 21 + 8 to undo the minus sign.",
      reality: "21 is already the whole. Adding 8 makes the result larger than the start; take 8 from 21 to find the missing 13.",
    },
    synthesis: {
      insight: "Multi-step changes happen in sequence: update the running count after each gain or loss, then compare that new state against the full target.",
      scenario: "Part A: 14 lamps shine, 9 more light up, and wind puts out 5. Part B: 18 hooks get 6 new hooks added, and 11 are lit. Part C: you need 28 lights, hang 20, and wind puts out 4.",
      steps: [
        step("Track a gain then a loss", "shining = start + added − blown out", "14 + 9 − 5 = 23 − 5", "18 shining lamps",
          "Joining gives 23 lamps before the gust removes 5. Every step keeps the same unit: lamps."),
        step("Update the target before subtracting", "dark = (original hooks + new hooks) − lit", "(18 + 6) − 11 = 24 − 11", "13 dark lamps",
          "Find the full hook count first so new hooks are not missed. Check: 11 + 13 = 24 lamps."),
        step("Measure the gap after a setback", "needed = target − (hung − blown out)", "28 − (20 − 4) = 28 − 16", "12 lamps needed",
          "Only 16 stayed lit, so you need 8 unhung hooks plus 4 relights (8 + 4 = 12). Check: 16 + 12 = 28."),
      ],
      misconception: "If you hang 20 of 28 lamps and 4 blow out, you only need 28 − 20 − 4 = 4 more.",
      reality: "Blown-out lamps shrink what stayed lit, so they add to the remaining work. Subtract the setback from the lit lamps first.",
    },
  },

  keeper: {
    foundation: {
      insight: "Every ferry seat belongs to one group: boarded, reserved, or for sale. Because those groups sum to full capacity, knowing any two fixes the third.",
      scenario: "A 9-seat ferry holds 1 reserved seat. First, 4 passengers board. Next, another trip has 3 seats left for sale. Finally, set one fixed deduction for 4 travellers plus 1 reserved seat.",
      steps: [
        step("Find tickets left to sell", "for sale = total − boarded − reserved", "9 seats − 4 seats − 1 seat", "4 tickets",
          "Set aside both occupied and reserved seats before selling. Check backwards: 4 + 4 + 1 = 9 seats."),
        step("Count the passengers on board", "boarded = total − (for sale + reserved)", "9 − (3 + 1) = 9 − 4", "5 passengers",
          "Unsold and reserved places account for 4 seats without passengers; the other 5 hold travellers."),
        step("Find a rule for any boat", "withheld = travellers + reserved", "4 seats + 1 seat", "subtract 5 seats",
          "This rule transfers to any boat: a 9-seat boat sells 9 − 5 = 4 tickets, and an 11-seat boat sells 11 − 5 = 6."),
      ],
      misconception: "A reserved seat is empty, so it still counts among the seats you can sell.",
      reality: "Reserved means held off sale. Remove reserved places alongside occupied seats before counting open tickets.",
    },
    intermediate: {
      insight: "A clean rule separates what stays fixed from what varies. Combining all off-sale seats into one block lets you check any boat capacity in a single subtraction.",
      scenario: "A 16-seat ferry keeps 1 seat reserved. First, 7 passengers are aboard. Next, a ledger shows 6 seats still for sale. Finally, set a counter for a party of 8 plus 1 reserved seat.",
      steps: [
        step("Count remaining tickets", "for sale = capacity − boarded − reserved", "16 − 7 − 1 = 16 − 8", "8 tickets",
          "Seven taken plus 1 reserved puts 8 seats off sale, leaving 8 open. Check: 8 + 7 + 1 = 16 seats."),
        step("Balance the ledger backwards", "boarded = capacity − (for sale + reserved)", "16 − (6 + 1) = 16 − 7", "9 passengers",
          "Group unsold and reserved seats first so the reserved place is never counted as a traveller. Check: 9 + 6 + 1 = 16."),
        step("Generalize the offset rule", "withheld = group + reserved", "8 seats + 1 seat", "subtract 9 seats",
          "A 16-seat boat sells 16 − 9 = 7 tickets; a 20-seat boat sells 20 − 9 = 11. Only capacity changes."),
      ],
      misconception: "When a larger boat arrives, you must raise the machine's subtraction setting to match.",
      reality: "Boat capacity is the changing input. The machine subtracts only the constant off-sale block.",
    },
    synthesis: {
      insight: "When multiple seats stay reserved—such as a crew seat plus a held seat—sum every non-sale claim into one block so single trips and multi-boat rules both stay exact.",
      scenario: "A 24-seat ferry keeps 2 reserved seats. First, 11 passengers board. Next, another trip has 9 seats left for sale. Finally, set a counter for 13 travellers plus 2 reserved seats.",
      steps: [
        step("Account for both reserved seats", "for sale = capacity − boarded − reserved", "24 − 11 − 2 = 24 − 13", "11 tickets",
          "Thirteen seats are claimed or held, leaving 11 to sell. Check by rebuilding the boat: 11 + 11 + 2 = 24 seats."),
        step("Recover boarded count with two holds", "boarded = capacity − (for sale + reserved)", "24 − (9 + 2) = 24 − 11", "13 passengers",
          "Eleven seats are open or reserved, so 13 hold passengers. Check: 13 + 9 + 2 = 24 seats."),
        step("Test the rule on two capacities", "withheld = travellers + reserved", "13 + 2 = 15 → 24 − 15 and 28 − 15", "subtract 15 seats (9 or 13 open)",
          "Adding 4 seats to the boat adds exactly 4 tickets (9 → 13), proving the constant offset holds at every size."),
      ],
      misconception: "With 2 reserved places, subtract 1 for the main reservation and overlook the crew seat.",
      reality: "Every seat kept off sale reduces available tickets equally. Sum all reserved places before subtracting.",
    },
  },

  bells: {
    foundation: {
      insight: "Multiplication counts equal groups quickly; division reverses it either to find how many groups fit or how much belongs in each group.",
      scenario: "Part A: wire 5 stems with 4 bells each. Part B: a basket holds 20 bells and each stem takes 4. Part C: 4 matching stems use 12 bells in all.",
      steps: [
        step("Count equal groups", "bells = stems × bells per stem", "5 stems × 4 bells/stem", "20 bells",
          "Each stem repeats the same 4 bells (4 + 4 + 4 + 4 + 4). Stems cancel out and leave bells."),
        step("Find how many stems fit", "stems = basket ÷ bells per stem", "20 bells ÷ 4 bells/stem", "5 stems",
          "Taking 4 bells at a time empties 20 bells in 5 rounds. Check by multiplying back: 5 × 4 = 20."),
        step("Recover a missing count per stem", "bells per stem = total bells ÷ stems", "12 bells ÷ 4 stems", "3 bells per stem",
          "Sharing 12 bells equally across 4 stems gives 3 on each. Check: 4 stems × 3 bells = 12 bells."),
      ],
      misconception: "5 stems with 4 bells on each need 5 + 4 = 9 bells.",
      reality: "You cannot add stems to bells—their units differ. Each of the 5 stems carries its own 4 bells, so multiply 5 × 4 = 20.",
    },
    intermediate: {
      insight: "Nested groups (bells on stems, stems in bundles) multiply layer by layer, and division peels those same layers off one step at a time.",
      scenario: "Each stem takes 3 bells, and a bundle holds 4 stems. Part A: find bells for 5 bundles. Part B: how many full bundles come from 36 bells? Part C: 4 equal bundles with 3 bells per stem use 60 bells—how many stems per bundle?",
      steps: [
        step("Build one bundle, then scale up", "bells = bundles × (stems/bundle × bells/stem)", "5 × (4 × 3) = 5 × 12", "60 bells",
          "One bundle uses 12 bells, so 5 use 60. Counting stems first agrees: 5 × 4 = 20 stems, and 20 × 3 = 60."),
        step("Group a basket into full bundles", "bundles = basket ÷ bells per bundle", "36 bells ÷ 12 bells/bundle", "3 full bundles",
          "Find one bundle (4 × 3 = 12 bells) first, then count how many 12s fit in 36. Check: 3 × 12 = 36."),
        step("Peel two layers for a missing factor", "stems/bundle = (total ÷ bundles) ÷ bells/stem", "(60 ÷ 4) ÷ 3 = 15 ÷ 3", "5 stems per bundle",
          "Sharing 60 bells across 4 bundles gives 15 bells each; dividing by 3 bells/stem gives 5 stems. Check: 4 × 5 × 3 = 60."),
      ],
      misconception: "Dividing 36 bells by 3 bells per stem gives 12 bundles.",
      reality: "36 ÷ 3 = 12 counts stems, not bundles. You still need to group those 12 stems by 4 to make 3 bundles.",
    },
    synthesis: {
      insight: "Real orders mix full groups with exclusions, remainders, or loose singles. Compute the regular grouped total first, then account for what is excluded or left over.",
      scenario: "Each flowering stem takes 3 bells. Part A: 4 bundles of 5 stems each include 1 plain fern stem (0 bells). Part B: 53 bells fill bundles of 12—how many extra bells finish the started bundle? Part C: 69 bells make 3 bundles of 5 stems plus loose single stems.",
      steps: [
        step("Exclude the plain stem in every bundle", "bells = bundles × (stems − 1) × bells/stem", "4 × (5 − 1) × 3 = 4 × 4 × 3", "48 bells",
          "Each bundle has 4 flowering stems (12 bells), so 4 bundles take 48. Check: 60 minus 4 × 3 fern slots = 48."),
        step("Find what finishes a started bundle", "extra = bundle size − remainder", "53 = 4 × 12 + 5 → 12 − 5", "7 extra bells",
          "Four full bundles use 48 bells, leaving 5 already in the fifth bundle. Adding 7 completes 60 = 5 × 12 bells."),
        step("Separate bundled bells from singles", "singles = (total − bundled bells) ÷ bells/stem", "(69 − 3 × 5 × 3) ÷ 3 = 24 ÷ 3", "8 single stems",
          "The 3 bundles use 45 bells, leaving 24 for singles (8 stems). Check: (15 + 8) × 3 = 69 bells."),
      ],
      misconception: "When 53 bells leave 5 over after full bundles of 12, you need 5 more bells.",
      reality: "5 is what you already have in the unfinished bundle. Subtract from 12 to find the 7 bells still missing.",
    },
  },

  wings: {
    foundation: {
      insight: "A fraction splits a whole into equal bands (the denominator) and takes a count of them (the numerator). A ratio keeps two ingredients in lockstep by multiplying both by the same batch count.",
      scenario: "Part A: find 2/3 of 15 spoons. Part B: a 16-spoon vial loses 1/4—how much stays? Part C: a blend uses 2 spoons of honey to 3 of dew, and you pour 12 spoons of dew.",
      steps: [
        step("Find one band, then take two", "(a/b) of whole = (whole ÷ b) × a", "(15 ÷ 3) × 2 = 5 × 2", "10 spoons",
          "Dividing by 3 makes three equal 5-spoon bands; taking 2 gives 10. Check: 10 taken + 5 left = 15."),
        step("Count the bands left behind", "left = whole − (whole ÷ b) × a", "16 − (16 ÷ 4) × 1 = 16 − 4", "12 spoons left",
          "One quarter is 4 spoons, leaving 3 quarters (3 × 4 = 12 spoons). Check: 4 + 12 = 16."),
        step("Scale a ratio by whole batches", "honey = (poured dew ÷ recipe dew) × recipe honey", "(12 ÷ 3) × 2 = 4 × 2", "8 spoons of honey",
          "Four times the dew needs four times the honey so the blend stays balanced. Check: 8:12 reduces back to 2:3."),
      ],
      misconception: "If 2 honey pairs with 3 dew and you add 9 dew (3 → 12), add 9 honey (2 → 11).",
      reality: "Adding the same number distorts the recipe from 2:3 to 11:12. Multiply both ingredients by the same batch factor instead.",
    },
    intermediate: {
      insight: "One equal band works in both directions: divide by the bottom number to go from whole to part, or divide by the top number to rebuild the whole from a known part.",
      scenario: "Part A: pour 3/5 of a 30-spoon jar. Part B: a recipe is 3 honey to 4 dew and you pour 20 spoons of dew. Part C: another jar is 3/5 full and holds 18 spoons—find its full capacity.",
      steps: [
        step("Move from whole to part", "part = (whole ÷ denominator) × numerator", "(30 ÷ 5) × 3 = 6 × 3", "18 spoons",
          "Five equal bands hold 6 spoons each, so 3 bands hold 18 spoons."),
        step("Scale a non-unit ratio", "honey = (dew ÷ recipe dew) × recipe honey", "(20 ÷ 4) × 3 = 5 × 3", "15 spoons of honey",
          "20 spoons of dew is 5 batches, so honey also scales by 5. Check: divide 15 and 20 by 5 to recover 3 to 4."),
        step("Rebuild the whole from a known part", "whole = (part ÷ numerator) × denominator", "(18 ÷ 3) × 5 = 6 × 5", "30 spoons full",
          "18 spoons fill 3 equal bands, so 1 band is 6 spoons and all 5 bands are 30. Check: 3/5 of 30 = 18."),
      ],
      misconception: "If 3/5 of a jar holds 18 spoons, take 3/5 of 18 to find the full jar.",
      reality: "18 spoons is already the 3/5 part, so the full jar must be larger. Divide by 3 first to find one fifth, then multiply by 5.",
    },
    synthesis: {
      insight: "Always ask 'a fraction or batch of what?' Sequential fractions act on what remains, while total-volume recipes count both ingredients inside one combined batch.",
      scenario: "Part A: from 24 spoons, a first group drinks 1/3, then a second drinks 1/4 of what is left. Part B: at 2 honey to 5 dew, mix 28 spoons in all. Part C: at 2 honey to 3 dew, a jar holds 5 honey and 12 dew—how much more honey fixes it?",
      steps: [
        step("Apply sequential fractions to the remainder", "after = jar − (1/3)jar; left = after − (1/4)after", "24 − 8 = 16 → 16 − (16 ÷ 4) = 16 − 4", "12 spoons remain",
          "The second fraction takes 1/4 of 16 (4 spoons), not 1/4 of 24. Check: 8 + 4 + 12 = 24 spoons."),
        step("Split a combined total by full batches", "batch = honey + dew; honey = (total ÷ batch) × honey", "batch = 2 + 5 = 7 → (28 ÷ 7) × 2 = 4 × 2", "8 spoons of honey",
          "Every 7-spoon batch contains 2 honey and 5 dew, so 4 batches give 8 honey and 20 dew (8 + 20 = 28)."),
        step("Top up a jar to restore the ratio", "extra honey = needed honey − poured honey", "12 dew ÷ 3 = 4 batches → 4 × 2 = 8 → 8 − 5", "3 more spoons of honey",
          "Keep the dew fixed to find the 8 spoons of honey it pairs with, then subtract the 5 already poured. Check: 8:12 = 2:3."),
      ],
      misconception: "Drinking 1/3 and then 1/4 of what is left removes 1/3 + 1/4 of the original jar.",
      reality: "The second fraction applies only to the smaller amount left after the first drink. Update the remainder before taking the next fraction.",
    },
  },

  crown: {
    foundation: {
      insight: "An equation is a level beam: whatever weight you remove, add, or share on one pan must happen identically on the other so both sides stay equal.",
      scenario: "Matching pouches weigh x stones each. Part A: 3 pouches + 4 stones balance 19 stones. Part B: if x = 5, left holds 3 pouches + 2 stones and right holds 6 stones—how many stones level it? Part C: 2 pouches with 3 lifting lilies (−3 stones) balance 7 stones.",
      steps: [
        step("Remove loose stones, then share", "3x + 4 = 19 → 3x = 19 − 4 → x = 15 ÷ 3", "19 − 4 = 15 stones → 15 ÷ 3 pouches", "x = 5 stones per pouch",
          "Take 4 loose stones from both pans, then split 15 equally among 3 pouches. Check: 3 × 5 + 4 = 19."),
        step("Find the weight needed to level a beam", "add to right = left weight − right weight", "(3 × 5 + 2) − 6 = 17 − 6", "add 11 stones",
          "Convert the left pouches into stones (15 + 2 = 17), then compare against the 6 already on the right. Check: 6 + 11 = 17."),
        step("Cancel a lift by adding to both sides", "2x − 3 = 7 → 2x = 7 + 3 → x = 10 ÷ 2", "7 + 3 = 10 stones → 10 ÷ 2 pouches", "x = 5 stones per pouch",
          "Adding 3 stones on the left cancels the 3 lifting lilies, so add 3 on the right too. Check: 2 × 5 − 3 = 7."),
      ],
      misconception: "To solve 2x − 3 = 7, subtract 3 from 7 to get 2x = 4.",
      reality: "A minus sign lifts weight off the left side. Cancel it with the opposite action—add 3 to both sides.",
    },
    intermediate: {
      insight: "When matching pouches sit on both sides, taking the same number off each pan preserves the balance or tilt while shrinking the arithmetic.",
      scenario: "Part A: solve 4x + 7 = 35. Part B: each pouch weighs 6 stones; left holds 4 pouches + 5 stones, right holds 2 pouches + 3 stones—how many stones level the right? Part C: solve 4x − 9 = 19.",
      steps: [
        step("Isolate the pouches before dividing", "4x + 7 = 35 → 4x = 35 − 7 → x = 28 ÷ 4", "35 − 7 = 28 stones → 28 ÷ 4 pouches", "x = 7 stones",
          "Undo addition before multiplication—the reverse of how 4x + 7 is built. Check: 4 × 7 + 7 = 35."),
        step("Strip shared pouches before levelling", "gap = ((left − right pouches) × x + left stones) − right stones", "((4 − 2) × 6 + 5) − 3 = 17 − 3", "add 14 stones",
          "Removing 2 pouches from each pan leaves 2 pouches + 5 stones (17) vs 3 stones. Check full pans: 29 vs 15 + 14 = 29."),
        step("Undo a larger lift cleanly", "4x − 9 = 19 → 4x = 19 + 9 → x = 28 ÷ 4", "19 + 9 = 28 stones → 28 ÷ 4 pouches", "x = 7 stones",
          "Adding 9 stones to both sides cancels the −9 lift and leaves 4x = 28. Check: 4 × 7 − 9 = 19."),
      ],
      misconception: "In 4x + 7 = 35, divide 35 by 4 first and subtract 7 afterward.",
      reality: "The +7 sits outside the 4 pouches. Clear loose stones first so you divide only the weight held by the pouches.",
    },
    synthesis: {
      insight: "When pouches appear on both pans—or a separate weighing fixes the pouch weight first—strip the smaller pouch count from both sides to collect all unknowns on one pan.",
      scenario: "Part A: balance 5x + 6 = 2x + 27. Part B: a proof weighing shows 3 pouches = 21 stones; level 5 pouches + 4 stones against 2 pouches + 9 stones. Part C: balance 5x − 8 = 2x + 13.",
      steps: [
        step("Collect pouches on one side", "5x + 6 = 2x + 27 → 3x + 6 = 27 → 3x = 21", "(5 − 2)x = 27 − 6 → 21 ÷ 3", "x = 7 stones",
          "Take 2x off both pans, then take 6 stones off both pans. Check both sides: 5(7) + 6 = 41 and 2(7) + 27 = 41."),
        step("Use a proof weighing, then level", "x = proof stones ÷ proof pouches; gap = left − right", "21 ÷ 3 = 7 → ((5 − 2) × 7 + 4) − 9 = 25 − 9", "add 16 stones",
          "The first weighing fixes x = 7 stones. Stripping 2 pouches from each side leaves 25 vs 9, so 16 stones level the beam."),
        step("Combine two-sided pouches with a lift", "5x − 8 = 2x + 13 → 3x − 8 = 13 → 3x = 21", "(5 − 2)x = 13 + 8 → 21 ÷ 3", "x = 7 stones",
          "Remove 2x from both sides, then add 8 to cancel the lift. Check: 5(7) − 8 = 27 and 2(7) + 13 = 27."),
      ],
      misconception: "To combine 5x on the left and 2x on the right, add them to make 7x.",
      reality: "Opposite pans pull against each other. Removing 2x from the right means subtracting 2x from both sides, leaving 3x.",
    },
  },

  tides: {
    foundation: {
      insight: "Speed, power, and wave spacing are all steady 'per second' rates. Tracking units (m, s, J, W) shows immediately whether to multiply or divide.",
      scenario: "Part A: a boat crosses 20 m in 5 s. Part B: a 6 W lantern burns for 4 s (1 W = 1 J/s). Part C: waves move at 12 m/s and 3 crests hit the wall each second.",
      steps: [
        step("Find speed from distance and time", "speed = distance ÷ time", "20 m ÷ 5 s", "4 m/s",
          "Sharing 20 metres equally across 5 seconds gives 4 metres each second. Check: 4 m/s × 5 s = 20 m."),
        step("Find energy from power and time", "energy = power × time", "6 J/s × 4 s", "24 J",
          "One watt is one joule per second, so 4 seconds use 4 groups of 6 J. Seconds cancel and leave joules."),
        step("Find wavelength from speed and crest rate", "wavelength = wave speed ÷ frequency", "12 m/s ÷ 3 crests/s", "4 m between crests",
          "Each second brings 12 m of water containing 3 equal crest spacings of 4 m. Check: 3 × 4 m = 12 m."),
      ],
      misconception: "If 3 crests hit the wall each second at 12 m/s, multiply 12 × 3 = 36 m for the distance between crests.",
      reality: "All 3 crests fit inside the 12 m arriving in one second. More crests per second packs them closer together, so divide.",
    },
    intermediate: {
      insight: "Every rate relationship rearranges to solve for time or totals: divide distance by speed (or stored joules by watts) to find seconds, checking that units cancel cleanly.",
      scenario: "Part A: water stays quiet for 10 s while a boat crosses 24 m at 4 m/s—how many quiet seconds remain? Part B: a lamp stores 42 J and draws 6 W. Part C: waves move at 15 m/s with 3 m between crests—how many crests arrive in 4 s?",
      steps: [
        step("Find crossing time, then spare calm water", "time = distance ÷ speed; spare = quiet − time", "24 m ÷ 4 m/s = 6 s → 10 s − 6 s", "4 s to spare",
          "Metres cancel to give 6 s of rowing, leaving 4 quiet seconds. Check: 6 s + 4 s = 10 s."),
        step("Turn stored energy into burn time", "time = stored energy ÷ power", "42 J ÷ 6 J/s", "7 s of light",
          "At 6 joules per second, 42 joules last 7 full seconds. Check: 6 W × 7 s = 42 J."),
        step("Count crests over several seconds", "crests/s = speed ÷ wavelength; total = crests/s × time", "15 m/s ÷ 3 m = 5 crests/s → 5 × 4 s", "20 crests",
          "Five crests arrive each second, so 4 s bring 20. Check by total water: 15 m/s × 4 s = 60 m, and 60 m ÷ 3 m = 20."),
      ],
      misconception: "After computing a 6 s crossing inside a 10 s calm window, 6 s is the final answer.",
      reality: "6 s is how long the crossing takes, not how much calm time remains. Subtract 10 s − 6 s = 4 s to answer the question.",
    },
    synthesis: {
      insight: "Coupled motion, energy, and wave problems share a bridge quantity—net speed, crossing time, or total wave run. Compute that bridge with its units first.",
      scenario: "Part A: row at 5 m/s against a 2 m/s head-current across 18 m. Part B: row 24 m at 4 m/s with a 5 W lantern—find joules used. Part C: 3 crests pass in 6 s on waves moving at 4 m/s—find wavelength.",
      steps: [
        step("Find net speed against a current", "net speed = rowing − current; time = distance ÷ net speed", "5 − 2 = 3 m/s → 18 m ÷ 3 m/s", "6 s",
          "You gain 5 m and slip back 2 m each second, netting 3 m/s over the bed. Check: 5×6 − 2×6 = 30 − 12 = 18 m."),
        step("Bridge distance and power through time", "time = distance ÷ speed; energy = power × time", "24 m ÷ 4 m/s = 6 s → 5 W × 6 s", "30 J",
          "A lantern burns joules per second, not per metre, so find the 6 s crossing first. Check: 30 J ÷ 5 W = 6 s."),
        step("Use total wave run for multi-second counts", "wave run = speed × time; wavelength = wave run ÷ crests", "4 m/s × 6 s = 24 m → 24 m ÷ 3 crests", "8 m between crests",
          "24 m of wave passes during the 6 s count and splits across 3 equal spacings of 8 m. Check: 3 × 8 m = 24 m."),
      ],
      misconception: "To find lantern energy over a 24 m crossing at 5 W, multiply 5 W × 24 m = 120 J.",
      reality: "Watts are joules per second, not per metre. Always turn distance and speed into seconds before multiplying by power.",
    },
  },

  stars: {
    foundation: {
      insight: "Binary place values double from right to left (1, 2, 4, 8), each new lamp doubles the possible patterns, and a fixed-step loop repeats the same addition on a starting number.",
      scenario: "Part A: read 4-lamp binary 1011. Part B: encode 13 in 4 lamps. Part C: count all patterns for 3 lamps. Part D: start at 3 and run a loop adding 4 three times.",
      steps: [
        step("Add the lit place values", "value = sum of lit places (8, 4, 2, 1)", "1011 → 8 + 0 + 2 + 1", "11",
          "Start at 1 on the right and double leftward. Dark lamps (0) add nothing; lit lamps sum to 11."),
        step("Encode with the largest fitting places", "target = sum of powers of 2 (8, 4, 2, 1)", "13 = 8 + 4 + 1 → (1, 1, 0, 1)", "1101",
          "8 fits in 13 (leaving 5), 4 fits in 5 (leaving 1), 2 is too large (0), and 1 finishes it. Check: 8 + 4 + 1 = 13."),
        step("Count all on/off patterns", "patterns = 2^lamps", "2 × 2 × 2", "8 signals",
          "One lamp gives 2 patterns (0, 1); each extra lamp doubles the entire list, including all dark (000)."),
        step("Predict a constant-step loop", "final = start + turns × step", "3 + 3 × 4 = 3 + 12", "15",
          "Only the +4 repeats; the starting 3 counts once. Trace to check: 3 → 7 → 11 → 15."),
      ],
      misconception: "3 lamps make 3 × 2 = 6 signals, and binary 1011 equals 1 + 0 + 1 + 1 = 3.",
      reality: "Each lamp multiplies the pattern list by 2 (2³ = 8), and each binary column has its own doubling weight (8, 4, 2, 1).",
    },
    intermediate: {
      insight: "A fifth lamp adds a 16 place and doubles the signal space again. When a loop starts in binary, decode the starting reading first so every step uses one number system.",
      scenario: "Part A: read 5-lamp binary 10110. Part B: encode 25 in 5 lamps. Part C: count patterns for 5 lamps. Part D: start at binary 1010 and add 5 across 4 loop turns.",
      steps: [
        step("Read five places without labels", "value = sum of lit places (16, 8, 4, 2, 1)", "10110 → 16 + 0 + 4 + 2 + 0", "22",
          "Build place weights from right to left (1, 2, 4, 8, 16). Check: dark lamps sum to 8 + 1 = 9, and 22 + 9 = 31."),
        step("Encode a five-bit number greedily", "target = sum of powers of 2 from 16 to 1", "25 = 16 + 8 + 1 → (1, 1, 0, 0, 1)", "11001",
          "Take 16 (leaves 9), take 8 (leaves 1), skip 4 and 2, take 1. Reading back gives 16 + 8 + 1 = 25."),
        step("Double for each extra lamp", "patterns = 2^lamps", "2⁵ = 2 × 2 × 2 × 2 × 2", "32 signals",
          "Four lamps give 16 signals; the fifth lamp repeats all 16 off and all 16 on, making 32."),
        step("Decode before running the loop", "final = decimal(start) + turns × step", "1010 = 8 + 2 = 10 → 10 + 4 × 5", "30",
          "Convert 1010 to 10 first so it is not read as one thousand ten. Trace: 10 → 15 → 20 → 25 → 30."),
      ],
      misconception: "Binary 10110 reads left-to-right as 1 + 4 + 8 = 13.",
      reality: "Just like decimal, the 1s place sits on the right. Reading from the right gives 16 + 4 + 2 = 22.",
    },
    synthesis: {
      insight: "Harder binary tasks compose simple parts: decode signals before adding, count only lamps free to change, and trace compounding loops one turn at a time.",
      scenario: "Part A: sum flashes 10101 and 01011. Part B: receive 1010 and send back a number 7 greater in binary. Part C: 5 lamps have the left lamp jammed on. Part D: start at binary 101 and run 3 turns of 'double, then add 1'.",
      steps: [
        step("Decode each flash before summing", "total = decimal(first) + decimal(second)", "(16 + 4 + 1) + (8 + 2 + 1) = 21 + 11", "32",
          "Convert each binary signal to decimal before adding—never add binary digits as base-10 integers. Check: 32 − 11 = 21."),
        step("Decode, add, and re-encode", "reply = binary(decimal(signal) + step)", "1010 = 10 → 10 + 7 = 17 = 16 + 1", "10001",
          "Decimal addition gives 17, which lights only the 16-place and 1-place lamps. Check: 16 + 1 = 17."),
        step("Count only the free lamps", "signals = 2^(total lamps − jammed lamps)", "5 − 1 = 4 free lamps → 2⁴", "16 signals",
          "A jammed lamp has 1 fixed state instead of 2, so it multiplies combinations by 1 rather than 2 (1 × 2⁴ = 16)."),
        step("Trace a compounding loop turn by turn", "next = 2 × current + 1 (3 turns)", "101 = 5 → 11 → 23 → 47", "47",
          "Each +1 gets doubled on later turns too. In binary, every turn appends a 1 on the right: 101 → 1011 → 10111 → 101111 = 47."),
      ],
      misconception: "Doubling and adding 1 three times from 5 gives 5 × 2³ + 1 = 41.",
      reality: "The +1 runs inside every turn, so earlier +1s also double on later turns: 5 → 11 → 23 → 47.",
    },
  },

  gears: {
    foundation: {
      insight: "Meshed teeth move one for one, so a small driver turns a big follower more slowly and a big driver turns a small follower faster. Each pair multiplies rpm by driver teeth ÷ follower teeth.",
      scenario: "Available wheels have 12, 18, 24, or 36 teeth. Part A: slow 48 rpm to 24 rpm. Part B: slow 36 rpm to 12 rpm. Part C: speed 24 rpm up to 72 rpm.",
      steps: [
        step("Step down with a larger follower", "rpm out = rpm in × (driver ÷ follower)", "24 ÷ 48 = 1/2 → 48 × (12 ÷ 24)", "24 rpm (design: 12,24)",
          "A 12-tooth driver must turn twice to move all 24 follower teeth once, halving speed. Pair 18,36 gives 1/2 as well."),
        step("Build a one-third reduction", "ratio = target ÷ input = driver ÷ follower", "12 ÷ 36 = 1/3 → 36 × (12 ÷ 36)", "12 rpm (design: 12,36)",
          "With a follower three times as large as the driver, output speed drops to one third."),
        step("Step up with a larger driver", "rpm out = rpm in × (driver ÷ follower)", "72 ÷ 24 = 3 → 24 × (36 ÷ 12)", "72 rpm (design: 36,12)",
          "One turn of a 36-tooth driver pushes 36 teeth past a 12-tooth follower, spinning it 3 full turns."),
      ],
      misconception: "A follower wheel with more teeth spins faster because it is larger.",
      reality: "More teeth on the follower mean more teeth must pass for one full turn. Bigger follower = slower; bigger driver = faster.",
    },
    intermediate: {
      insight: "When one pair cannot reach a deep reduction, chain two pairs in series: their ratios multiply because the first follower's rpm feeds the second driver.",
      scenario: "Available wheels have 12, 18, 24, or 36 teeth. Part A: speed 36 rpm up to 72 rpm in one pair. Part B: slow 96 rpm to 24 rpm in two pairs. Part C: slow 72 rpm to 12 rpm in two pairs.",
      steps: [
        step("Match a single-pair speedup", "ratio = target ÷ input = driver ÷ follower", "72 ÷ 36 = 2 → 36 × (24 ÷ 12)", "72 rpm (design: 24,12)",
          "Any 2:1 pair works—both 24,12 and 36,18 double rpm because only the tooth ratio matters."),
        step("Split a 1/4 reduction across two pairs", "rpm out = rpm in × (d1 ÷ f1) × (d2 ÷ f2)", "24 ÷ 96 = 1/4 = (1/2) × (1/2) → 96 × (12 ÷ 24) × (12 ÷ 24)", "24 rpm (design: 12,24,12,24)",
          "Pair 1 halves 96 rpm to 48 rpm; pair 2 halves 48 rpm to 24 rpm. Series ratios multiply: 1/2 × 1/2 = 1/4."),
        step("Chain unequal reductions for 1/6", "1/6 = (1/3) × (1/2)", "72 × (12 ÷ 36) × (12 ÷ 24) = 24 × (1/2)", "12 rpm (design: 12,36,12,24)",
          "No single pair from 12–36 teeth gives 1/6, so factor 1/6 into 1/3 and 1/2. Either pair order reaches 12 rpm."),
      ],
      misconception: "Two 1/2 gear pairs in series add together to give 1/2 + 1/2 = 1.",
      reality: "The second pair slows down the output of the first pair, so ratios multiply: (1/2) × (1/2) = 1/4.",
    },
    synthesis: {
      insight: "To build any two-stage gearbox, compute the overall ratio (target ÷ input), factor it into two ratios buildable from {12, 18, 24, 36}, and verify each shaft's rpm.",
      scenario: "Available wheels have 12, 18, 24, or 36 teeth. Part A: slow 108 rpm to 18 rpm in two pairs. Part B: speed 24 rpm up to 96 rpm in two pairs. Part C: speed 24 rpm up to 144 rpm in two pairs.",
      steps: [
        step("Factor a compound reduction", "ratio = target ÷ input = (d1 ÷ f1) × (d2 ÷ f2)", "18 ÷ 108 = 1/6 = (1/3) × (1/2) → 108 × (12 ÷ 36) × (18 ÷ 36)", "18 rpm (design: 12,36,18,36)",
          "Stage 1 drops 108 to 36 rpm (×1/3); stage 2 halves 36 to 18 rpm (×1/2). Swapping 18,36 for 12,24 works identically."),
        step("Build a compound 4× overdrive", "ratio = 96 ÷ 24 = 4 = 2 × 2", "24 × (24 ÷ 12) × (24 ÷ 12) = 48 × 2", "96 rpm (design: 24,12,24,12)",
          "The largest single speedup available is 36/12 = 3×, so reaching 4× requires two 2× stages in series."),
        step("Build a compound 6× overdrive", "ratio = 144 ÷ 24 = 6 = 3 × 2", "24 × (36 ÷ 12) × (24 ÷ 12) = 72 × 2", "144 rpm (design: 36,12,24,12)",
          "Factor 6 into 3 × 2 to pick 36,12 and 24,12. Check units all the way through: 24 rpm × 3 × 2 = 144 rpm."),
      ],
      misconception: "Putting the larger ratio in stage 1 produces a different final speed than putting it in stage 2.",
      reality: "Multiplication commutes: (×3) then (×2) gives the exact same final rpm as (×2) then (×3), though the middle shaft speed differs.",
    },
  },

  program: {
    foundation: {
      insight: "A program is a pipeline: each line transforms the number handed down by the line above it. Order changes what gets multiplied, so test every program on several readings.",
      scenario: "Write one command per line using add, sub, mul. Part A: double each reading, then add 5. Part B: remove a bias of 3, then amplify by 2. Test on inputs 0, 4, and 11.",
      steps: [
        step("Trace multiply-then-add", "mul 2, then add 5 → 2x + 5", "0 → 0 → 5; 4 → 8 → 13; 11 → 22 → 27", "0 → 5, 4 → 13, 11 → 27",
          "Line 1 doubles the reading; line 2 adds 5 to that doubled result. Testing 0 immediately shows the +5 offset."),
        step("Trace subtract-then-multiply", "sub 3, then mul 2 → 2(x − 3)", "0 → −3 → −6; 4 → 1 → 2; 11 → 8 → 16", "0 → −6, 4 → 2, 11 → 16",
          "Subtracting first removes the bias before scaling by 2, including when input 0 becomes negative."),
        step("Verify why line order matters", "sub 3, mul 2 vs mul 2, sub 3 at x = 4", "(4 − 3) × 2 = 2 vs (4 × 2) − 3 = 5", "2 ≠ 5",
          "Swapping lines changes 2x − 6 into 2x − 3. Always mirror the exact sequence described in the rule."),
      ],
      misconception: "If a program contains the right commands and numbers, the order of the lines does not matter.",
      reality: "Each line acts on the previous line's output. Multiplying after subtracting scales the bias too; multiplying before does not.",
    },
    intermediate: {
      insight: "To keep readings from dropping below a floor, subtract first and then apply max 0. Testing inputs below, at, and above the cutoff proves both cases behave cleanly.",
      scenario: "Part A: remove a bias of 4, then amplify by 3. Part B: subtract 5 from each reading, never returning below 0. Trace inputs 0, 4, and 11.",
      steps: [
        step("Remove bias before scaling by 3", "sub 4, then mul 3 → 3(x − 4)", "0 → −4 → −12; 4 → 0 → 0; 11 → 7 → 21", "0 → −12, 4 → 0, 11 → 21",
          "At input 4 the bias cancels to 0, so amplifying stays 0—confirming sub came before mul."),
        step("Clamp negatives with max 0", "sub 5, then max 0 → max(x − 5, 0)", "0 → −5 → 0; 4 → −1 → 0; 11 → 6 → 6", "0 → 0, 4 → 0, 11 → 6",
          "max 0 keeps whichever is larger—the current value or 0—lifting negatives to 0 while leaving positives untouched."),
        step("Check across the cutoff boundary", "test x = 4 (below), 5 (at), 6 (above)", "4 → −1 → 0; 5 → 0 → 0; 6 → 1 → 1", "0, 0, 1",
          "Checking one step on each side of 5 verifies the floor catches only negative results."),
      ],
      misconception: "max 0 caps the output at 0 so results can never exceed 0.",
      reality: "max chooses the larger of two numbers, so max 0 sets a lower floor of 0—raising −5 to 0 while keeping 6 as 6.",
    },
    synthesis: {
      insight: "Clamping (max) stops a value at a floor, while modular arithmetic (mod) wraps a value around a ring. Count every mark on the dial—including 0—to choose the modulus.",
      scenario: "Part A: subtract 6 without dropping below 0. Part B: advance 3 places around a dial marked 0 to 4, wrapping back to 0 after 4. Trace inputs 0, 4, and 11.",
      steps: [
        step("Count every dial position including zero", "dial size = highest mark + 1", "marks 0, 1, 2, 3, 4 → 4 + 1", "5 positions (use mod 5)",
          "Because 0 is one of the marks, a 0-to-4 dial has 5 positions per turn, so mod 5 outputs remainders 0 through 4."),
        step("Advance and wrap with add then mod", "add 3, then mod 5 → (x + 3) mod 5", "0 → 3 → 3; 4 → 7 → 2; 11 → 14 → 4", "0 → 3, 4 → 2, 11 → 4",
          "Moving 3 steps past 4 lands at 7, which wraps past 5 to 2 (4 → 0 → 1 → 2). Check 11: 14 = 2 × 5 + 4."),
        step("Contrast floor clamping with dial wrapping", "sub 6, max 0 vs add 3, mod 5", "at 0, 4, 11: clamp → 0, 0, 5; dial → 3, 2, 4", "clamp floors at 0; mod cycles 0..4",
          "Use max 0 when signals must flatten at a floor; use mod N when readings cycle around a ring of N positions."),
      ],
      misconception: "A dial marked 0 to 4 wraps back to 0 using mod 4.",
      reality: "mod 4 can only output 0, 1, 2, or 3—it never shows 4. A 0-to-4 dial holds 5 marks, so wrap with mod 5.",
    },
  },
};

export function chapterGuide(topic: string, level: Difficulty): LessonGuide | undefined {
  if (!Object.hasOwn(CHAPTER_GUIDES, topic)) return undefined;
  const byLevel = CHAPTER_GUIDES[topic as ChapterId];
  if (!Object.hasOwn(byLevel, level)) return undefined;
  return structuredClone(byLevel[level]);
}
