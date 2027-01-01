// What check-docs.mjs looks for in the docs, each a function of texts: no file is read here but by the type checker.
import ts from 'typescript';

/** The names a text does not have as a whole word. */
export function unnamed(names, text) {
  const words = new Set(text.match(/[\w$]+/g));

  return names.filter(name => !words.has(name));
}

/** The names a package exports of its own: one it only hands on from a package it depends on is for that one's README. */
export function ownNames(exported, dependencies) {
  return Object.keys(exported).filter(name => !dependencies.some(dependency => name in dependency && dependency[name] === exported[name]));
}

/**
 * The names of code a doc gives that no source has: a renamed or a removed function, field or option. A name is told by its
 * camel case, in a doc only within backticks (`plain`: anywhere, for a text without markup). The start of several
 * (`canSocketIn...`, `HandWraps*`) is none.
 */
export function unknownNames(text, words, { plain = false } = {}) {
  const parts = plain ? [text] : [...text.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)].map(match => match[1]);
  const names = parts.flatMap(part => part.match(/(?<![\w$/.-])[a-z][a-z0-9]*[A-Z]\w*\b(?!\.\.\.|\*)/g) ?? []);

  return [...new Set(names)].filter(name => !words.has(name));
}

/** GitHub's anchor of a heading. */
function anchorOf(heading) {
  return heading
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

const withoutCode = text => text.replace(/^ *```[\s\S]*?^ *```/gm, '');

/** The anchors of a Markdown file's headings. */
export function anchorsOf(text) {
  return new Set(withoutCode(text).split('\n').filter(line => /^#{1,6} /.test(line)).map(line => anchorOf(line.replace(/^#+ /, ''))));
}

const OWN = /^https:\/\/github\.com\/rajtik76\/poe2-toolkit\/(?:blob|tree)\/main\//;

/**
 * The links of a doc that lead nowhere: to a file or a heading of this repository that is not there, by a relative path or
 * by its address on GitHub. `read(path)` gives a file's text, '' for a folder, `null` for neither.
 */
export function brokenLinks(file, text, read) {
  const links = [...withoutCode(text).matchAll(/\]\(([^)\s]+)\)/g)].map(match => match[1]);

  return links.filter(link => {
    // Another site's, and a badge's, which leads nowhere on purpose.
    if ((/^[a-z]+:/.test(link) && !OWN.test(link)) || link === '#') {
      return false;
    }

    const [path, anchor] = link.replace(OWN, '/').split('#');
    const target = path === '' ? file : new URL(path, `file:///${file}`).pathname.slice(1).replace(/\/$/, '');
    const found = read(target);

    if (found === null) {
      return true;
    }

    // A folder shows its README. A line of a source file (`#L12`) is not looked at.
    const shown = found === '' ? read(`${target}/README.md`) : target.endsWith('.md') ? found : null;

    return anchor !== undefined && shown !== null && !anchorsOf(shown).has(anchor);
  });
}

/** The TypeScript examples of a doc, each with the line its code starts at. */
export function examplesOf(text) {
  return [...text.matchAll(/^ *```(tsx?)\n([\s\S]*?)^ *```/gm)].map(({ index, 1: language, 2: code }) => ({
    language,
    code,
    line: text.slice(0, index).split('\n').length + 1,
  }));
}

/**
 * What a part of a program leaves to its reader, not an error of it: a name it does not declare (2304, 2552, 18004), and a
 * parameter that has no type because of that (7006, 7031).
 */
const LEFT_OUT = new Set([2304, 2552, 18004, 7006, 7031]);

/** The type errors of examples (`{ file, line, language, code }`), as they compile in a file of that folder: "file:line: message". */
export function exampleErrors(examples, root) {
  const options = {
    target: ts.ScriptTarget.ES2023,
    module: ts.ModuleKind.NodeNext,
    moduleResolution: ts.ModuleResolutionKind.NodeNext,
    moduleDetection: ts.ModuleDetectionKind.Force,
    jsx: ts.JsxEmit.ReactJSX,
    lib: ['lib.es2023.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'],
    types: ['node', 'react'],
    strict: true,
    noEmit: true,
    skipLibCheck: true,
  };
  const sources = new Map(examples.map(example => [`${root}/${example.file}.${example.line}.${example.language === 'tsx' ? 'tsx' : 'mts'}`, example]));
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile, getSourceFile } = host;

  host.getCurrentDirectory = () => root;
  host.fileExists = name => sources.has(name) || fileExists(name);
  host.readFile = name => sources.get(name)?.code ?? readFile(name);
  host.getSourceFile = (name, version, ...rest) =>
    sources.has(name) ? ts.createSourceFile(name, sources.get(name).code, version, true) : getSourceFile(name, version, ...rest);

  const program = ts.createProgram([...sources.keys()], options, host);

  return [...sources].flatMap(([name, { file, line }]) => {
    const source = program.getSourceFile(name);

    return [...program.getSyntacticDiagnostics(source), ...program.getSemanticDiagnostics(source)]
      .filter(({ code }) => !LEFT_OUT.has(code))
      .map(({ start, messageText }) => `${file}:${line + source.getLineAndCharacterOfPosition(start).line}: ${ts.flattenDiagnosticMessageText(messageText, ' ')}`);
  });
}
