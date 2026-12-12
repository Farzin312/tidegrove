import type { Book, Scene } from "./storybook";

export const places = {
  greenhouse: "Glasshouse", ford: "River crossing", signal: "Lighthouse",
  cottage: "Root Cottage", clock: "Tide clock", lens: "Lantern room", cistern: "Rain vault",
};

export function blankScene(): Scene {
  return { guide: "pip", place: "greenhouse", story: "", topic: "", lesson: "", question: "",
    choices: ["", "", ""], correct: 0, hint: "", explanation: "" };
}

export function blankBook(): Book {
  return { version: 1, title: "", goal: "", scenes: [blankScene(), blankScene()], ending: "" };
}

export const midnightGarden: Book = {
  version: 1, title: "The garden that opens at midnight",
  goal: "Use equal groups and fractions to plan a garden for the night moths.",
  scenes: [
    {
      guide: "pip", place: "greenhouse", topic: "bells",
      story: "I promised the night moths a feast. Then a gust of wind blew every label off my pots. Help me count before the moon comes up.",
      lesson: "Equal rows let you count by groups. Two rows of five pots give 5 + 5, or 2 × 5 = 10 pots.",
      question: "Pip has three rows of four pots each. How many pots are there?",
      choices: ["7 pots", "12 pots", "16 pots"], correct: 1,
      hint: "Start at zero and count by fours, once for each row.",
      explanation: "Each row adds four pots. The counts go 4, 8, 12. Adding 3 + 4 would only give seven.",
    },
    {
      guide: "sproutling", place: "cistern", topic: "wings",
      story: "There are twelve pots, but the silver lilies only open in the shade. Can we put a third of the pots down here by the cool water?",
      lesson: "To find one third, make three equal groups and take one group. A third of nine is three because 9 ÷ 3 = 3.",
      question: "How many of the twelve pots belong in the shade?",
      choices: ["4 pots", "3 pots", "8 pots"], correct: 0,
      hint: "How many pots were in one of Pip’s three equal rows?",
      explanation: "One row is one third of the garden. That’s 12 ÷ 3 = 4 pots. Eight stay upstairs.",
    },
    {
      guide: "barnaby", place: "cottage", topic: "wings",
      story: "The moths have arrived at my kitchen window. My little ferry can take two pots at a time. Can I bring the rest up to the cottage before midnight?",
      lesson: "Subtract the pots staying behind. Then divide the ones you’re moving by the boat’s capacity. Six pots at two per trip take three trips.",
      question: "Four of the twelve pots stay in the shade. How many trips does Barnaby need for the rest if he takes two pots each time?",
      choices: ["6 trips", "2 trips", "4 trips"], correct: 2,
      hint: "First count just the pots that leave the glasshouse.",
      explanation: "There are 12 − 4 = 8 pots to move. Four trips take all eight, since 4 × 2 = 8.",
    },
  ],
  ending: "The last pot lands on the sill as the clock strikes twelve. The moths brush silver dust onto Barnaby’s whiskers. He leaves it there until breakfast.",
};
