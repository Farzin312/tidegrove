import { readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";

export const ui = {
  adventure: "src/components/world/starfall/Starfall.tsx",
  trial: "src/components/world/starfall/TrialPanel.tsx",
  pier: "src/components/world/starfall/PierStory.tsx",
  ledger: "src/components/world/starfall/FerryLedger.tsx",
  letter: "src/components/world/starfall/NellsLetter.tsx",
  tree: "src/components/world/starfall/RememberingTree.tsx",
  cottage: "src/components/world/starfall/RootCottage.tsx",
  works: "src/components/world/starfall/FerryWorks.tsx",
  chest: "src/components/world/starfall/SkiffChest.tsx",
  notes: "src/components/world/starfall/FieldNotes.tsx",
};

/** Read narrative that lives inside components without loading the client or evaluating JSX. */
export function readStoryCopy(root: string) {
  function component(path: string, name: string) {
    const source = ts.createSourceFile(path, readFileSync(join(root, path), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    return requireOne(source, (node): node is ts.FunctionDeclaration =>
      ts.isFunctionDeclaration(node) && node.name?.text === name, name);
  }

  const letter = component(ui.letter, "NellsLetter");
  const letterBody = element(letter, "details");
  const originMessages = requireOne(letter.getSourceFile(), (node): node is ts.VariableDeclaration =>
    ts.isVariableDeclaration(node) && node.name.getText() === "messages", "origin messages").initializer;
  if (!originMessages || !ts.isObjectLiteralExpression(originMessages)) throw new Error("Expected Nell’s origin messages");
  const origins = Object.fromEntries(originMessages.properties.map(property => {
    if (!ts.isPropertyAssignment(property) || !ts.isStringLiteral(property.initializer)) {
      throw new Error("Expected a literal in Nell’s origin messages");
    }
    return [property.name.getText(), property.initializer.text];
  }));
  const letterParagraphs = letterBody.children.filter(child => isElement(child, "p"));
  const letterText = letterParagraphs.filter(node => !node.children.some(ts.isJsxExpression)).map(node => prose(node));
  const letterPostscript = conditional(letter, condition => condition.includes("shared.length"), "letter postscript");
  const latest = conditional(letter, condition => condition === "latest", "latest discovery");
  const latestParagraph = requireOne(letter, (node): node is ts.JsxElement =>
    isElement(node, "p") && node.children.some(child => ts.isJsxExpression(child) && child.expression === latest),
    "latest discovery paragraph");
  const tea = requireOne(letter, (node): node is ts.BinaryExpression =>
    ts.isBinaryExpression(node) && node.left.getText() === "last" &&
    node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken, "last shared pear");
  const teaPlaceholders = {
    "GUESTS[last.keepsake!.guest!].name": "{guest}",
    "last.title.toLowerCase()": "{pear}",
  };

  const home = component(ui.ledger, "Homecoming");
  const resolution = component(ui.trial, "Resolution");
  const seals = conditional(resolution, condition => condition === "battle.guardian?.solved === 1", "Bellkeeper seals");
  if (!ts.isConditionalExpression(seals.whenFalse)) throw new Error("Expected three Bellkeeper seal scenes");
  const works = component(ui.works, "FerryWorks");
  const worksResult = component(ui.works, "WorksResult");
  const mechanism = conditional(worksResult, condition => condition === 'works.route === "gears"',
    "ferry works mechanism text", node => ts.isJsxExpression(node.parent) && isElement(node.parent.parent, "p"));
  const chest = component(ui.chest, "SkiffChest");
  const opened = conditional(chest, condition => condition === "opened", "open chest scene", node => ts.isJsxFragment(node.whenTrue));
  const pier = component(ui.pier, "LedgerChoice");

  return {
    keeper: {
      opening: prose(element(pier, "strong")),
      silence: prose(element(pier, "small")),
      seals: [seals.whenTrue, seals.whenFalse.whenTrue, seals.whenFalse.whenFalse].map(node => prose(node)),
    },
    homecoming: {
      title: prose(element(home, "h3")),
      ending: loneTextParagraph(home),
    },
    works: {
      title: prose(element(works, "h2")),
      opening: staticParagraphs(works).find(line => line.startsWith("“")) ?? missing(works, "Ferry Works opening"),
      rooms: elements(works, "li").map(node => prose(node)),
      ending: staticParagraphs(worksResult).find(line => line.includes("“")) ?? missing(worksResult, "Ferry Works ending"),
      mechanisms: [prose(mechanism.whenTrue), prose(mechanism.whenFalse)],
      compass: staticParagraphs(opened.whenTrue)[0] ?? missing(chest, "compass scene"),
    },
    letter: {
      title: prose(element(letterBody, "summary")),
      origins,
      opening: letterText[0] ?? missing(letter, "letter salutation"),
      latest: prose(latestParagraph, { [latest.getText()]: prose(latest.whenTrue, { "latest.title": "{lesson}" }) }),
      fallback: prose(latestParagraph, { [latest.getText()]: prose(latest.whenFalse) }),
      home: letterText[1] ?? missing(letter, "places Nell remembers"),
      key: letterText[2] ?? missing(letter, "the key and the last blank line"),
      tea: prose(element(tea.right, "p", true), teaPlaceholders),
      closing: letterText.at(-1) ?? missing(letter, "letter closing"),
      shared: prose(element(letterPostscript.whenTrue, "p", true)),
      grown: prose(element(letterPostscript.whenFalse, "p")),
    },
  };
}

function descendants<T extends ts.Node>(node: ts.Node, matches: (node: ts.Node) => node is T) {
  const found: T[] = [];
  function visit(child: ts.Node) {
    if (matches(child)) found.push(child);
    child.forEachChild(visit);
  }
  visit(node);
  return found;
}

function missing(node: ts.Node, label: string): never {
  throw new Error(`Cannot locate ${label} in ${node.getSourceFile().fileName}`);
}

function requireOne<T extends ts.Node>(node: ts.Node, matches: (node: ts.Node) => node is T, label: string) {
  const found = descendants(node, matches);
  return found.length === 1 ? found[0] : missing(node, label);
}

function conditional(root: ts.Node, filter: (condition: string) => boolean, label: string,
  shape: (node: ts.ConditionalExpression) => boolean = () => true) {
  return requireOne(root, (node): node is ts.ConditionalExpression =>
    ts.isConditionalExpression(node) && filter(node.condition.getText()) && shape(node), label);
}

function isElement(node: ts.Node, tag: string): node is ts.JsxElement {
  return ts.isJsxElement(node) && node.openingElement.tagName.getText() === tag;
}

function elements(root: ts.Node, tag: string) {
  return descendants(root, (node): node is ts.JsxElement => isElement(node, tag));
}

function element(root: ts.Node, tag: string, includeRoot = false) {
  return includeRoot && isElement(root, tag) ? root :
    requireOne(root, (node): node is ts.JsxElement => isElement(node, tag), `<${tag}>`);
}

function staticParagraphs(root: ts.Node) {
  return elements(root, "p").filter(node => node.children.every(ts.isJsxText)).map(node => prose(node));
}

function loneTextParagraph(root: ts.Node) {
  const lines = staticParagraphs(root);
  const ending = lines.find(line => !line.endsWith("?"));
  return ending ?? missing(root, "homecoming ending");
}

function prose(node: ts.Node, placeholders: Record<string, string> = {}) {
  function read(part: ts.Node): string {
    if (ts.isJsxText(part) || ts.isStringLiteral(part)) return part.text;
    if (ts.isJsxElement(part)) return part.children.map(read).join("");
    if (ts.isJsxExpression(part) && part.expression) return read(part.expression);
    if (Object.hasOwn(placeholders, part.getText())) return placeholders[part.getText()];
    if (ts.isBinaryExpression(part) && part.operatorToken.kind === ts.SyntaxKind.PlusToken) {
      return read(part.left) + read(part.right);
    }
    return missing(node, "supported narrative text for " + part.getText());
  }
  return read(node).replace(/\s+/g, " ").trim();
}
