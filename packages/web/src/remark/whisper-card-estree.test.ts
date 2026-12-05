import assert from "node:assert/strict";
import { test as registerTest } from "node:test";
import { escapePath } from "@docusaurus/utils";
import type { Expression, ObjectExpression } from "estree";
import { whisperCardEntriesToEstree, type WhisperCardEstreeEntry } from "./whisper-card-estree.ts";

/** `node:test` returns a promise; registration is synchronous, so the caller ignores it. */
function test(name: string, body: () => void): void {
  void registerTest(name, body);
}

const workspacePath = "/repo/packages/contents/pages/whispers";
const mdxFilePath = "/repo/packages/contents/pages/whispers/index.mdx";
const imageLoaderPrefix = "!img-loader!";
const coverPath = "/repo/packages/contents/pages/anime/your-lie-in-april/cover.webp";

test("remark estree require()s about images and keeps href free of baseUrl", () => {
  const entries: readonly WhisperCardEstreeEntry[] = [
    {
      date: "2026-12-04 12:00:00",
      anchorId: "20261204-120000",
      bodySource: { indexRelativePath: "2026/20261204-120000/index.md" },
      about: [
        {
          label: "Your Lie in April",
          href: "/pages/anime#your-lie-in-april",
          imageAbsolutePath: coverPath,
          imageWidth: 640,
          imageHeight: 360,
        },
        {
          label: "About",
          href: "/pages",
        },
      ],
    },
    {
      date: "2026-12-01 00:00:00",
      anchorId: "20261201-000000",
    },
  ];

  const expression = whisperCardEntriesToEstree(
    entries,
    mdxFilePath,
    workspacePath,
    imageLoaderPrefix,
  );
  const objects = arrayObjects(expression);
  assert.equal(objects.length, 2);

  const withAbout = objects[0];
  const withoutAbout = objects[1];
  assert.ok(withAbout);
  assert.ok(withoutAbout);
  assert.equal(literal(withAbout, "date"), "2026-12-04 12:00:00");
  assert.equal(literal(withAbout, "anchorId"), "20261204-120000");
  assert.equal(
    requireArgument(propertyExpression(withAbout, "body")),
    escapePath("./2026/20261204-120000/index.md"),
  );

  const about = propertyExpression(withAbout, "about");
  assert.equal(about.type, "ArrayExpression");
  const links = arrayObjects(about);
  const anime = links[0];
  const home = links[1];
  assert.ok(anime);
  assert.ok(home);
  assert.equal(literal(anime, "label"), "Your Lie in April");
  assert.equal(literal(anime, "href"), "/pages/anime#your-lie-in-april");
  const image = propertyExpression(anime, "image");
  assert.equal(image.type, "ObjectExpression");
  assert.equal(
    requireArgument(propertyExpression(image, "src")),
    `${imageLoaderPrefix}${escapePath("../anime/your-lie-in-april/cover.webp")}`,
  );
  assert.equal(numberLiteral(image, "width"), 640);
  assert.equal(numberLiteral(image, "height"), 360);
  assert.equal(literal(home, "label"), "About");
  assert.equal(literal(home, "href"), "/pages");
  assert.equal(findProperty(home, "image"), undefined);
  assert.equal(findProperty(withoutAbout, "about"), undefined);
  assert.equal(JSON.stringify(expression).includes("baseUrl"), false);
});

function arrayObjects(expression: Expression): ObjectExpression[] {
  assert.equal(expression.type, "ArrayExpression");
  return expression.elements.map((element) => {
    assert.ok(element);
    assert.equal(element.type, "ObjectExpression");
    return element;
  });
}

function findProperty(object: ObjectExpression, name: string): Expression | undefined {
  for (const item of object.properties) {
    if (item.type !== "Property" || item.computed || item.key.type !== "Identifier") {
      continue;
    }
    if (item.key.name !== name) {
      continue;
    }
    if (!isExpression(item.value)) {
      return undefined;
    }
    return item.value;
  }
  return undefined;
}

function propertyExpression(object: ObjectExpression, name: string): Expression {
  const value = findProperty(object, name);
  assert.ok(value, name);
  return value;
}

function literal(object: ObjectExpression, name: string): string {
  const value = propertyExpression(object, name);
  if (value.type !== "Literal" || typeof value.value !== "string") {
    assert.fail(`${name} is not a string literal`);
  }
  return value.value;
}

function numberLiteral(object: ObjectExpression, name: string): number {
  const value = propertyExpression(object, name);
  if (value.type !== "Literal" || typeof value.value !== "number") {
    assert.fail(`${name} is not a number literal`);
  }
  return value.value;
}

function requireArgument(expression: Expression): string {
  if (expression.type !== "MemberExpression" || expression.object.type !== "CallExpression") {
    assert.fail("expected require().default");
  }
  const callee = expression.object.callee;
  if (callee.type !== "Identifier" || callee.name !== "require") {
    assert.fail("expected require");
  }
  const argument = expression.object.arguments[0];
  if (argument === undefined || argument.type !== "Literal" || typeof argument.value !== "string") {
    assert.fail("expected a string require argument");
  }
  return argument.value;
}

function isExpression(value: { type: string }): value is Expression {
  return (
    value.type !== "ObjectPattern" &&
    value.type !== "ArrayPattern" &&
    value.type !== "RestElement" &&
    value.type !== "AssignmentPattern"
  );
}
