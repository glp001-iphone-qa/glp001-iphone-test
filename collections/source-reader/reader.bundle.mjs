// collections/source-reader/source-lock.mjs
var SOURCES = Object.freeze({
  sggs: Object.freeze({
    collectionId: "sggs",
    editionId: "shabados-5.0.0-next.0-SGGS-SSA2",
    path: "../source-data/sggs/manifest.json",
    bytes: 1116397,
    sha256: "04da157b5e7ba85ce0fe35aae983baba3284bc75990be374e556ab3c52da5def",
    title: "Sri Guru Granth Sahib Ji",
    locator: "Ang"
  }),
  dasam: Object.freeze({
    collectionId: "dasam",
    editionId: "shabados-5.0.0-next.0-SDGR-DGDG",
    path: "../source-data/dasam/manifest.json",
    bytes: 1101376,
    sha256: "2ba6005655429eeb07b4477d4bf9a18b4f62e86224107d72793ec5f2bd441ad6",
    title: "Sri Dasam Granth",
    locator: "Page"
  })
});

// collections/source-reader/core.mjs
var encoder = new TextEncoder();
var decoder = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
var manifests = /* @__PURE__ */ new WeakMap();
var units = /* @__PURE__ */ new WeakMap();
var MANIFEST_LIMIT = 4 * 1024 * 1024;
var CHUNK_LIMIT = 128 * 1024;
var HASH = /^[a-f0-9]{64}$/;
var ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
var EDITIONS = Object.freeze({ sggs: ["SGGS", "SSA2"], dasam: ["SDGR", "DGDG"] });
var PROGRESS_KEYS = ["schema", "collectionId", "editionId", "unitId", "unitSha256", "lineId", "page", "updatedAt"];
function need(condition, code) {
  if (!condition) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}
function keys(value, expected, code = "SOURCE_SCHEMA") {
  need(value !== null && typeof value === "object" && !Array.isArray(value), code);
  const actual = Object.keys(value);
  need(actual.length === expected.length && actual.every((key) => expected.includes(key)), code);
}
function integer(value, max = 1e6) {
  return Number.isSafeInteger(value) && value > 0 && value <= max;
}
function identifier(value) {
  return typeof value === "string" && ID.test(value);
}
function text(value, limit = 4096) {
  if (typeof value !== "string" || value.length === 0 || encoder.encode(value).byteLength > limit) return false;
  for (const character of value) {
    const code = character.codePointAt(0);
    if (code >= 55296 && code <= 57343) return false;
  }
  return true;
}
function metadataName(value, names) {
  keys(value, names);
  need(names.every((key) => text(value[key])), "SOURCE_NAME");
}
function same(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}
function freeze(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze);
    Object.freeze(value);
  }
  return value;
}
function inputBytes(input, limit) {
  need(input instanceof Uint8Array || input instanceof ArrayBuffer, "SOURCE_BYTES");
  const raw = input instanceof ArrayBuffer ? new Uint8Array(input.slice(0)) : new Uint8Array(input);
  need(raw.byteLength > 0 && raw.byteLength <= limit, "SOURCE_SIZE");
  return raw;
}
async function sha256(raw) {
  need(globalThis.crypto?.subtle, "SOURCE_CRYPTO");
  return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256", raw)), (value) => value.toString(16).padStart(2, "0")).join("");
}
function parse(raw) {
  let value, decoded;
  try {
    decoded = decoder.decode(raw);
    value = JSON.parse(decoded);
  } catch {
    need(false, "SOURCE_JSON");
  }
  let canonical;
  try {
    canonical = JSON.stringify(value) + "\n";
  } catch {
    need(false, "SOURCE_JSON");
  }
  need(decoded === canonical, "SOURCE_CANONICAL_JSON");
  return value;
}
function manifestState(manifest2) {
  const state2 = manifests.get(manifest2);
  need(state2, "SOURCE_UNVERIFIED_MANIFEST");
  return state2;
}
function verifiedUnit(manifest2, unit) {
  manifestState(manifest2);
  const state2 = units.get(unit);
  need(state2?.manifest === manifest2, "SOURCE_UNVERIFIED_UNIT");
  return state2.descriptor;
}
async function verifyManifest(input, binding2) {
  need(binding2 && typeof binding2 === "object" && Object.hasOwn(EDITIONS, binding2.collectionId) && typeof binding2.editionId === "string" && HASH.test(binding2.sha256) && integer(binding2.bytes, MANIFEST_LIMIT), "SOURCE_BINDING");
  const raw = inputBytes(input, MANIFEST_LIMIT);
  need(raw.byteLength === binding2.bytes, "SOURCE_MANIFEST_SIZE");
  const manifestSha256 = await sha256(raw);
  need(manifestSha256 === binding2.sha256, "SOURCE_MANIFEST_DIGEST");
  const manifest2 = parse(raw);
  keys(manifest2, ["schema", "status", "locatorStatus", "collectionId", "editionId", "name", "source", "counts", "sections", "authors", "units", "chunks"]);
  need(manifest2.schema === "glp.sikh-reader.manifest.v1" && manifest2.status === "NAMED_DIGITAL_EDITION_ORIGINAL_ONLY" && manifest2.locatorStatus === "SOURCE_REPORTED" && manifest2.collectionId === binding2.collectionId && manifest2.editionId === binding2.editionId, "SOURCE_IDENTITY");
  metadataName(manifest2.name, ["Latn", "Guru"]);
  const source = manifest2.source;
  keys(source, ["packageName", "packageVersion", "reportedGitHead", "archiveSha256", "databaseSha256", "noticeSha256", "sourceId", "assetId"]);
  const pair = EDITIONS[manifest2.collectionId];
  need(source.packageName === "@shabados/database" && typeof source.packageVersion === "string" && /^[0-9]+\.[0-9]+\.[0-9]+(?:-[A-Za-z0-9.-]+)?$/.test(source.packageVersion) && typeof source.reportedGitHead === "string" && /^[a-f0-9]{40}$/.test(source.reportedGitHead) && [source.archiveSha256, source.databaseSha256, source.noticeSha256].every((value) => typeof value === "string" && HASH.test(value)) && source.sourceId === pair[0] && source.assetId === pair[1] && manifest2.editionId === `shabados-${source.packageVersion}-${source.sourceId}-${source.assetId}`, "SOURCE_PROVENANCE");
  keys(manifest2.counts, ["units", "lines", "pages"]);
  need(Object.values(manifest2.counts).every((value) => integer(value)), "SOURCE_COUNTS");
  need(Array.isArray(manifest2.sections) && manifest2.sections.length > 0 && Array.isArray(manifest2.authors) && manifest2.authors.length > 0 && Array.isArray(manifest2.units) && manifest2.units.length === manifest2.counts.units && Array.isArray(manifest2.chunks) && manifest2.chunks.length > 0, "SOURCE_COUNTS");
  const sections = /* @__PURE__ */ new Map(), authors = /* @__PURE__ */ new Map(), byUnit = /* @__PURE__ */ new Map(), byChunk = /* @__PURE__ */ new Map(), byPage = /* @__PURE__ */ new Map();
  for (const [index, section] of manifest2.sections.entries()) {
    keys(section, ["id", "order", "name"]);
    need(identifier(section.id) && section.order === index + 1 && !sections.has(section.id), "SOURCE_SECTION");
    metadataName(section.name, ["Latn"]);
    sections.set(section.id, section);
  }
  for (const author of manifest2.authors) {
    keys(author, ["id", "name"]);
    need(identifier(author.id) && !authors.has(author.id), "SOURCE_AUTHOR");
    metadataName(author.name, ["Guru", "Latn"]);
    authors.set(author.id, author);
  }
  let lineCount = 0, previousSection = 0, sectionOrder = 0;
  for (const descriptor of manifest2.units) {
    keys(descriptor, ["id", "sectionId", "sectionOrder", "authorId", "lineCount", "pages", "sha256", "chunkId"]);
    const section = sections.get(descriptor.sectionId);
    need(identifier(descriptor.id) && !byUnit.has(descriptor.id) && section && authors.has(descriptor.authorId) && integer(descriptor.lineCount) && typeof descriptor.sha256 === "string" && HASH.test(descriptor.sha256) && typeof descriptor.chunkId === "string" && /^c[0-9]{4}$/.test(descriptor.chunkId), "SOURCE_UNIT_DESCRIPTOR");
    if (section.order !== previousSection) {
      need(section.order === previousSection + 1, "SOURCE_UNIT_ORDER");
      previousSection = section.order;
      sectionOrder = 0;
    }
    need(descriptor.sectionOrder === ++sectionOrder, "SOURCE_UNIT_ORDER");
    need(Array.isArray(descriptor.pages) && descriptor.pages.length > 0 && descriptor.pages.length <= descriptor.lineCount, "SOURCE_UNIT_PAGES");
    let previousPage = 0;
    for (const page of descriptor.pages) {
      need(integer(page, manifest2.counts.pages) && page > previousPage, "SOURCE_UNIT_PAGES");
      previousPage = page;
      if (!byPage.has(page)) byPage.set(page, []);
      byPage.get(page).push(descriptor);
    }
    lineCount += descriptor.lineCount;
    byUnit.set(descriptor.id, descriptor);
  }
  need(lineCount === manifest2.counts.lines && previousSection === manifest2.sections.length && byPage.size === manifest2.counts.pages, "SOURCE_COVERAGE");
  for (let page = 1; page <= manifest2.counts.pages; page++) need(byPage.has(page), "SOURCE_COVERAGE");
  let unitIndex = 0;
  for (const [index, descriptor] of manifest2.chunks.entries()) {
    keys(descriptor, ["id", "path", "bytes", "sha256", "unitIds"]);
    need(descriptor.id === `c${String(index + 1).padStart(4, "0")}` && descriptor.path === `chunks/${descriptor.id}.json` && integer(descriptor.bytes, CHUNK_LIMIT) && typeof descriptor.sha256 === "string" && HASH.test(descriptor.sha256) && Array.isArray(descriptor.unitIds) && descriptor.unitIds.length > 0, "SOURCE_CHUNK_DESCRIPTOR");
    for (const id of descriptor.unitIds) {
      const unit = manifest2.units[unitIndex++];
      need(unit && unit.id === id && unit.chunkId === descriptor.id, "SOURCE_CHUNK_COVERAGE");
    }
    byChunk.set(descriptor.id, descriptor);
  }
  need(unitIndex === manifest2.units.length, "SOURCE_CHUNK_COVERAGE");
  for (const list2 of byPage.values()) Object.freeze(list2);
  freeze(manifest2);
  manifests.set(manifest2, { byUnit, byChunk, byPage, lineOwners: /* @__PURE__ */ new Map(), manifestSha256 });
  return manifest2;
}
async function verifyChunk(input, descriptor, manifest2) {
  const state2 = manifestState(manifest2);
  need(descriptor && state2.byChunk.get(descriptor.id) === descriptor, "SOURCE_UNVERIFIED_DESCRIPTOR");
  const raw = inputBytes(input, CHUNK_LIMIT);
  need(raw.byteLength === descriptor.bytes, "SOURCE_CHUNK_SIZE");
  need(await sha256(raw) === descriptor.sha256, "SOURCE_CHUNK_DIGEST");
  const chunk = parse(raw);
  keys(chunk, ["schema", "collectionId", "editionId", "id", "units"]);
  need(chunk.schema === "glp.sikh-reader.chunk.v1" && chunk.collectionId === manifest2.collectionId && chunk.editionId === manifest2.editionId && chunk.id === descriptor.id, "SOURCE_CHUNK_IDENTITY");
  need(Array.isArray(chunk.units) && chunk.units.length === descriptor.unitIds.length, "SOURCE_CHUNK_COVERAGE");
  const lineOwners = /* @__PURE__ */ new Map(), digests = [];
  for (const [index, unit] of chunk.units.entries()) {
    keys(unit, ["id", "sectionId", "sectionOrder", "authorId", "lines"]);
    const expected = state2.byUnit.get(descriptor.unitIds[index]);
    need(unit.id === expected.id && unit.sectionId === expected.sectionId && unit.sectionOrder === expected.sectionOrder && unit.authorId === expected.authorId, "SOURCE_UNIT_BINDING");
    need(Array.isArray(unit.lines) && unit.lines.length === expected.lineCount, "SOURCE_COMPLETE_UNIT");
    const pages = /* @__PURE__ */ new Set();
    for (const [lineIndex, line] of unit.lines.entries()) {
      keys(line, ["id", "order", "page", "printedLine", "text"]);
      need(identifier(line.id) && !lineOwners.has(line.id) && line.order === lineIndex + 1 && integer(line.page, manifest2.counts.pages) && expected.pages.includes(line.page) && (line.printedLine === null || integer(line.printedLine)) && text(line.text, 65536), "SOURCE_LINE");
      lineOwners.set(line.id, unit.id);
      pages.add(line.page);
    }
    need(same([...pages].sort((a, b) => a - b), expected.pages), "SOURCE_UNIT_PAGES");
    digests.push([encoder.encode(JSON.stringify(unit)), expected.sha256]);
  }
  await Promise.all(digests.map(async ([rawUnit, expected]) => need(await sha256(rawUnit) === expected, "SOURCE_UNIT_DIGEST")));
  for (const [id, owner] of lineOwners) need(!state2.lineOwners.has(id) || state2.lineOwners.get(id) === owner, "SOURCE_DUPLICATE_LINE");
  freeze(chunk);
  for (const unit of chunk.units) units.set(unit, { manifest: manifest2, descriptor: state2.byUnit.get(unit.id) });
  for (const [id, owner] of lineOwners) state2.lineOwners.set(id, owner);
  return chunk;
}
function unitsForPage(manifest2, page) {
  const state2 = manifestState(manifest2);
  need(integer(page, manifest2.counts.pages) && state2.byPage.has(page), "SOURCE_ROUTE_PAGE");
  return state2.byPage.get(page);
}
function routeShape(route2) {
  need(route2 && typeof route2 === "object" && !Array.isArray(route2) && Object.hasOwn(route2, "page") && Object.keys(route2).every((key) => ["page", "unitId", "lineId"].includes(key)), "SOURCE_ROUTE");
  const unitId = route2.unitId ?? null, lineId = route2.lineId ?? null;
  need(integer(route2.page) && (unitId === null || identifier(unitId)) && (lineId === null || identifier(lineId)) && (lineId === null || unitId !== null), "SOURCE_ROUTE");
  return { page: route2.page, unitId, lineId };
}
function checkedRoute(manifest2, value) {
  const state2 = manifestState(manifest2), route2 = routeShape(value);
  unitsForPage(manifest2, route2.page);
  if (route2.unitId !== null) need(state2.byUnit.get(route2.unitId)?.pages.includes(route2.page), "SOURCE_ROUTE_UNIT");
  return Object.freeze(route2);
}
function parseRoute(search, manifest2) {
  manifestState(manifest2);
  need(typeof search === "string" && search.length <= 512 && !search.includes("#"), "SOURCE_ROUTE");
  if (search === "" || search === "?") return checkedRoute(manifest2, { page: 1 });
  need(search.startsWith("?") && !/%(?![0-9a-fA-F]{2})/.test(search), "SOURCE_ROUTE");
  try {
    decodeURIComponent(search);
  } catch {
    need(false, "SOURCE_ROUTE");
  }
  need(search.slice(1).split("&").every((part) => part.length > 0 && part.includes("=")), "SOURCE_ROUTE");
  const params = new URLSearchParams(search), seen = /* @__PURE__ */ new Set();
  for (const [key] of params) {
    need(["page", "unit", "line"].includes(key) && !seen.has(key), "SOURCE_ROUTE");
    seen.add(key);
  }
  need(params.has("page") && /^[1-9][0-9]{0,5}$/.test(params.get("page")), "SOURCE_ROUTE_PAGE");
  return checkedRoute(manifest2, { page: Number(params.get("page")), unitId: params.get("unit"), lineId: params.get("line") });
}
function formatRoute(value) {
  const route2 = routeShape(value), params = new URLSearchParams({ page: String(route2.page) });
  if (route2.unitId !== null) params.set("unit", route2.unitId);
  if (route2.lineId !== null) params.set("line", route2.lineId);
  return `?${params}`;
}
function lineForRoute(manifest2, value, unit) {
  const route2 = checkedRoute(manifest2, value);
  if (route2.unitId === null) return null;
  const descriptor = verifiedUnit(manifest2, unit);
  need(descriptor.id === route2.unitId, "SOURCE_ROUTE_UNIT");
  if (route2.lineId === null) return null;
  const line = unit.lines.find((item) => item.id === route2.lineId);
  need(line && line.page === route2.page, "SOURCE_ROUTE_LINE");
  return line;
}
function verifiedSourceIdentity(manifest2, unit) {
  const state2 = manifestState(manifest2), descriptor = verifiedUnit(manifest2, unit);
  return Object.freeze({
    collectionId: manifest2.collectionId,
    editionId: manifest2.editionId,
    manifestSha256: state2.manifestSha256,
    unitId: descriptor.id,
    unitSha256: descriptor.sha256
  });
}
function progressKey(manifest2) {
  manifestState(manifest2);
  return `glp001.sikh-source-place.v1:${manifest2.collectionId}:${manifest2.editionId}`;
}
function progressUnit(record, manifest2) {
  const state2 = manifestState(manifest2);
  keys(record, PROGRESS_KEYS, "SOURCE_PROGRESS_SCHEMA");
  need(record.schema === "glp.sikh-reader.progress.v1" && record.collectionId === manifest2.collectionId && record.editionId === manifest2.editionId && identifier(record.unitId) && identifier(record.lineId) && typeof record.unitSha256 === "string" && HASH.test(record.unitSha256), "SOURCE_PROGRESS_BINDING");
  const descriptor = state2.byUnit.get(record.unitId);
  need(descriptor && descriptor.sha256 === record.unitSha256 && integer(record.page, manifest2.counts.pages) && descriptor.pages.includes(record.page), "SOURCE_PROGRESS_BINDING");
  need(typeof record.updatedAt === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(record.updatedAt) && Number.isFinite(Date.parse(record.updatedAt)) && new Date(record.updatedAt).toISOString() === record.updatedAt, "SOURCE_PROGRESS_DATE");
  return descriptor;
}
function validateProgress(record, manifest2, unit) {
  const descriptor = progressUnit(record, manifest2);
  need(verifiedUnit(manifest2, unit) === descriptor, "SOURCE_PROGRESS_UNIT");
  const line = unit.lines.find((item) => item.id === record.lineId);
  need(line && line.page === record.page, "SOURCE_PROGRESS_LINE");
  return Object.freeze({ ...record });
}
function makeProgress(manifest2, unit, line, nowISO) {
  const descriptor = verifiedUnit(manifest2, unit);
  need(line && unit.lines.some((item) => item === line), "SOURCE_PROGRESS_LINE");
  return validateProgress({
    schema: "glp.sikh-reader.progress.v1",
    collectionId: manifest2.collectionId,
    editionId: manifest2.editionId,
    unitId: unit.id,
    unitSha256: descriptor.sha256,
    lineId: line.id,
    page: line.page,
    updatedAt: nowISO
  }, manifest2, unit);
}

// collections/source-reader/lesson-data.mjs
var LESSONS = [
  {
    "id": "lesson.sggs.dmp.r1",
    "revision": 1,
    "collectionId": "sggs",
    "editionId": "shabados-5.0.0-next.0-SGGS-SSA2",
    "manifestSha256": "04da157b5e7ba85ce0fe35aae983baba3284bc75990be374e556ab3c52da5def",
    "unitId": "DMP",
    "unitSha256": "ae2d9ba49508ddb5b05c818c55925fa7e51c9067aa62a26f00730c4babcd6566",
    "lineIds": [
      "0NVY",
      "RBP6",
      "J92N",
      "K0U6",
      "BL70",
      "GJW9",
      "ZERL",
      "9MN2",
      "MK1Q",
      "H0PC"
    ],
    "title": {
      "en": "Japji opening · invocation, heading, Salok and Pauri 1",
      "pa": "ਜਪੁਜੀ ਦਾ ਆਰੰਭ · ਮੰਗਲ, ਸਿਰਲੇਖ, ਸਲੋਕ ਅਤੇ ਪਉੜੀ ੧"
    },
    "coverage": {
      "en": "COMPLETE_DRAFT",
      "pa": "COMPLETE_DRAFT"
    },
    "review": {
      "status": "AI_ASSISTED_DRAFT",
      "secondReview": "PENDING"
    },
    "sections": [
      {
        "id": "opening-invocation",
        "title": {
          "en": "Opening invocation · commonly called Mool Mantar",
          "pa": "ਆਰੰਭਿਕ ਮੰਗਲ · ਆਮ ਤੌਰ ਤੇ ਮੂਲ ਮੰਤਰ ਕਿਹਾ ਜਾਂਦਾ ਹੈ"
        },
        "lineIds": [
          "0NVY"
        ],
        "simple": [
          {
            "en": "The opening turns attention to the One, whose Name is true: creative, without fear or hostility, beyond the limits of time and birth, and not dependent on another origin. It ends with the Guru’s grace. Read these descriptions together before asking what they might mean for your own conduct.",
            "pa": "ਆਰੰਭ ਉਸ ਇਕ ਹਸਤੀ ਵੱਲ ਧਿਆਨ ਲਿਆਉਂਦਾ ਹੈ ਜਿਸ ਦਾ ਨਾਮ ਸੱਚਾ ਹੈ: ਰਚਨਹਾਰ, ਡਰ ਅਤੇ ਵੈਰ ਤੋਂ ਰਹਿਤ, ਸਮੇਂ ਤੇ ਜਨਮ ਦੀਆਂ ਹੱਦਾਂ ਤੋਂ ਪਰੇ ਅਤੇ ਕਿਸੇ ਹੋਰ ਮੂਲ ਉੱਤੇ ਨਿਰਭਰ ਨਹੀਂ। ਅੰਤ ਵਿਚ ਗੁਰੂ ਦੀ ਕਿਰਪਾ ਦਾ ਜ਼ਿਕਰ ਹੈ। ਆਪਣੇ ਵਰਤਾਓ ਲਈ ਸੇਧ ਕੱਢਣ ਤੋਂ ਪਹਿਲਾਂ ਇਨ੍ਹਾਂ ਗੁਣਾਂ ਨੂੰ ਇਕੱਠੇ ਪੜ੍ਹੀਏ।",
            "lineIds": [
              "0NVY"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "The sequence does not introduce a different being for each quality. The descriptions gather around ੴ. Fearlessness and freedom from enmity belong in the same reading: creative power is not being described through rivalry. These are statements about the Divine; applying them to a human decision is a further act of reflection.",
            "pa": "ਹਰ ਗੁਣ ਨਾਲ ਕੋਈ ਵੱਖਰੀ ਹਸਤੀ ਪੇਸ਼ ਨਹੀਂ ਹੁੰਦੀ। ਸਾਰੇ ਵਰਣਨ ੴ ਨਾਲ ਜੁੜਦੇ ਹਨ। ਨਿਰਭਉ ਅਤੇ ਨਿਰਵੈਰ ਨੂੰ ਇਕੱਠੇ ਪੜ੍ਹਨ ਨਾਲ ਰਚਨਹਾਰ ਦੀ ਸਮਰੱਥਾ ਨੂੰ ਵਿਰੋਧ ਜਾਂ ਦੁਸ਼ਮਣੀ ਦੇ ਢੰਗ ਨਾਲ ਸਮਝਣ ਤੋਂ ਬਚਦੇ ਹਾਂ। ਪਹਿਲਾਂ ਇਹ ਪ੍ਰਭੂ ਦਾ ਵਰਣਨ ਹੈ; ਇਸ ਤੋਂ ਮਨੁੱਖੀ ਫ਼ੈਸਲੇ ਲਈ ਸੇਧ ਲੈਣਾ ਮਨਨ ਦਾ ਅਗਲਾ ਕਦਮ ਹੈ।",
            "lineIds": [
              "0NVY"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "Notice the movement from truth and creating to time, birth and grace. ਅਕਾਲ ਮੂਰਤਿ, ਅਜੂਨੀ and ਸੈਭੰ resist treating the One as simply another short-lived creature. ਗੁਰ ਪ੍ਰਸਾਦਿ keeps the Guru’s grace within the account of understanding. A summary that ends with personal effort alone would leave out that ending.",
            "pa": "ਸੱਚ ਅਤੇ ਰਚਨਾ ਤੋਂ ਬਾਅਦ ਸਮੇਂ, ਜਨਮ ਅਤੇ ਕਿਰਪਾ ਵੱਲ ਆਉਂਦੀ ਲੜੀ ਵੇਖੋ। ਅਕਾਲ ਮੂਰਤਿ, ਅਜੂਨੀ ਅਤੇ ਸੈਭੰ ਇਕ ਹਸਤੀ ਨੂੰ ਹੋਰ ਨਾਸਵੰਤ ਜੀਵਾਂ ਵਰਗਾ ਮੰਨਣ ਤੋਂ ਰੋਕਦੇ ਹਨ। ਗੁਰ ਪ੍ਰਸਾਦਿ ਸਮਝ ਅਤੇ ਪਛਾਣ ਦੇ ਸੰਦਰਭ ਵਿਚ ਗੁਰੂ ਦੀ ਕਿਰਪਾ ਨੂੰ ਰੱਖਦਾ ਹੈ। ਜੇ ਸਾਰ ਕੇਵਲ ਆਪਣੇ ਜਤਨ ਉੱਤੇ ਮੁਕਾ ਦਿੱਤਾ ਜਾਵੇ ਤਾਂ ਅਖ਼ੀਰਲਾ ਸੰਬੰਧ ਛੁੱਟ ਜਾਵੇਗਾ।",
            "lineIds": [
              "0NVY"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "deep": [
          {
            "en": "English words such as God, Reality and Being each guide attention differently. None is a complete replacement for the connected source wording. Ask which part of the original supports a proposed explanation and which part the English term leaves unclear. This is a way to examine an explanation, not to claim that vocabulary exhausts the One.",
            "pa": "God, Reality ਅਤੇ Being ਵਰਗੇ ਅੰਗਰੇਜ਼ੀ ਲਫ਼ਜ਼ ਧਿਆਨ ਦੇ ਵੱਖਰੇ ਪੱਖ ਖੋਲ੍ਹਦੇ ਹਨ। ਕੋਈ ਇਕ ਲਫ਼ਜ਼ ਮੂਲ ਦੀ ਪੂਰੀ ਲੜੀ ਦੀ ਥਾਂ ਨਹੀਂ ਲੈਂਦਾ। ਪੁੱਛੋ ਕਿ ਦਿੱਤੀ ਵਿਆਖਿਆ ਨੂੰ ਮੂਲ ਦਾ ਕਿਹੜਾ ਹਿੱਸਾ ਆਸਰਾ ਦਿੰਦਾ ਹੈ ਅਤੇ ਅੰਗਰੇਜ਼ੀ ਲਫ਼ਜ਼ ਕਿਹੜੀ ਗੱਲ ਅਸਪਸ਼ਟ ਛੱਡਦਾ ਹੈ। ਇਸ ਤਰ੍ਹਾਂ ਅਸੀਂ ਆਪਣੀ ਵਿਆਖਿਆ ਪਰਖਦੇ ਹਾਂ; ਇਕ ਹਸਤੀ ਨੂੰ ਲਫ਼ਜ਼ਾਂ ਵਿਚ ਪੂਰਾ ਬੰਨ੍ਹ ਲੈਣ ਦਾ ਦਾਅਵਾ ਨਹੀਂ ਕਰਦੇ।",
            "lineIds": [
              "0NVY"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "Read the descriptions as a connected examination of how we imagine the One. If creative power is separated from ਨਿਰਵੈਰੁ, we may picture a rival defending a territory. If permanence is separated from ਕਰਤਾ, we may imagine something unrelated to creation. Keeping the descriptions together challenges those partial pictures. The label Mool Mantar identifies this opening row here without settling its recitation scope for every tradition.",
            "pa": "ਇਨ੍ਹਾਂ ਵਰਣਨਾਂ ਨੂੰ ਇਕੱਠੇ ਪੜ੍ਹ ਕੇ ਪਰਖੀਏ ਕਿ ਅਸੀਂ ਇਕ ਹਸਤੀ ਦੀ ਕਿਹੋ ਜਿਹੀ ਤਸਵੀਰ ਬਣਾਉਂਦੇ ਹਾਂ। ਜੇ ਰਚਨਹਾਰ ਦੀ ਸਮਰੱਥਾ ਨੂੰ ਨਿਰਵੈਰੁ ਤੋਂ ਵੱਖ ਕਰ ਦਈਏ ਤਾਂ ਕਿਸੇ ਖੇਤਰ ਲਈ ਲੜਦਾ ਵਿਰੋਧੀ ਮਨ ਵਿਚ ਆ ਸਕਦਾ ਹੈ। ਜੇ ਸਦਾ ਕਾਇਮ ਹੋਣ ਨੂੰ ਕਰਤਾ ਤੋਂ ਵੱਖ ਕਰੀਏ ਤਾਂ ਰਚਨਾ ਨਾਲ ਬੇਸੰਬੰਧ ਹਸਤੀ ਦੀ ਕਲਪਨਾ ਬਣ ਸਕਦੀ ਹੈ। ਗੁਣਾਂ ਨੂੰ ਇਕੱਠੇ ਪੜ੍ਹਨਾ ਅਜਿਹੀਆਂ ਅਧੂਰੀਆਂ ਤਸਵੀਰਾਂ ਨੂੰ ਪਰਖਦਾ ਹੈ। ਇੱਥੇ ਮੂਲ ਮੰਤਰ ਇਸ ਆਰੰਭਿਕ ਤੁਕ ਦਾ ਲੇਬਲ ਹੈ; ਹਰ ਪਰੰਪਰਾ ਵਿਚ ਇਸ ਦੀ ਪਾਠ-ਹੱਦ ਦਾ ਫ਼ੈਸਲਾ ਨਹੀਂ।",
            "lineIds": [
              "0NVY"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      },
      {
        "id": "jap-heading",
        "title": {
          "en": "Jap · the composition heading",
          "pa": "ਜਪੁ · ਬਾਣੀ ਦਾ ਸਿਰਲੇਖ"
        },
        "lineIds": [
          "RBP6"
        ],
        "simple": [
          {
            "en": "ਜਪੁ is the heading that introduces the composition. Give this short row its place between the opening invocation and the Salok. It is a heading, not an additional numbered Pauri.",
            "pa": "ਜਪੁ ਬਾਣੀ ਦਾ ਸਿਰਲੇਖ ਹੈ। ਇਸ ਛੋਟੀ ਤੁਕ ਨੂੰ ਆਰੰਭਿਕ ਮੰਗਲ ਅਤੇ ਸਲੋਕ ਦੇ ਵਿਚਕਾਰ ਉਸ ਦੀ ਥਾਂ ਤੇ ਪੜ੍ਹੋ। ਇਹ ਸਿਰਲੇਖ ਹੈ, ਗਿਣਤੀ ਵਾਲੀ ਕੋਈ ਵਾਧੂ ਪਉੜੀ ਨਹੀਂ।",
            "lineIds": [
              "RBP6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "The short title marks a change from the invocation to the composition that follows. It does not continue the list of Divine descriptions, and it does not itself pose the later question of truthful living. Recognising a heading lets us attend to these different kinds of speech without treating every row as the same kind of statement.",
            "pa": "ਇਹ ਛੋਟਾ ਸਿਰਲੇਖ ਆਰੰਭਿਕ ਮੰਗਲ ਤੋਂ ਅੱਗੇ ਆਉਂਦੀ ਬਾਣੀ ਵੱਲ ਮੋੜ ਦੱਸਦਾ ਹੈ। ਇਹ ਪ੍ਰਭੂ ਦੇ ਗੁਣਾਂ ਦੀ ਸੂਚੀ ਨੂੰ ਅੱਗੇ ਨਹੀਂ ਤੋਰਦਾ ਅਤੇ ਨਾ ਆਪ ਸਚਿਆਰੇ ਜੀਵਨ ਦਾ ਅਗਲਾ ਸਵਾਲ ਪੁੱਛਦਾ ਹੈ। ਸਿਰਲੇਖ ਨੂੰ ਪਛਾਣ ਕੇ ਅਸੀਂ ਹਰ ਤੁਕ ਨੂੰ ਇਕੋ ਕਿਸਮ ਦਾ ਬਿਆਨ ਮੰਨਣ ਦੀ ਥਾਂ ਇਨ੍ਹਾਂ ਵੱਖਰੇ ਬੋਲ-ਰੂਪਾਂ ਵੱਲ ਧਿਆਨ ਦੇ ਸਕਦੇ ਹਾਂ।",
            "lineIds": [
              "RBP6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "deep": [
          {
            "en": "Read ਜਪੁ as an invitation toward remembrance and sustained attention. The composition gives that attention content through descriptions, questions and responses. A study exercise is to return to the title and ask whether those parts are remaining connected in memory or becoming isolated sayings. The exercise is an application; the heading alone does not prescribe a complete recitation method.",
            "pa": "ਜਪੁ ਨੂੰ ਯਾਦ ਅਤੇ ਟਿਕੇ ਹੋਏ ਧਿਆਨ ਵੱਲ ਸੱਦਾ ਸਮਝ ਕੇ ਪੜ੍ਹੋ। ਬਾਣੀ ਵਰਣਨਾਂ, ਸਵਾਲਾਂ ਅਤੇ ਜਵਾਬਾਂ ਰਾਹੀਂ ਉਸ ਧਿਆਨ ਨੂੰ ਵਿਸ਼ਾ ਦਿੰਦੀ ਹੈ। ਅਧਿਐਨ ਦਾ ਇਕ ਅਭਿਆਸ ਹੈ ਕਿ ਸਿਰਲੇਖ ਵੱਲ ਮੁੜ ਕੇ ਪੁੱਛੀਏ: ਕੀ ਇਹ ਹਿੱਸੇ ਯਾਦ ਵਿਚ ਜੁੜੇ ਰਹਿੰਦੇ ਹਨ ਜਾਂ ਵੱਖ-ਵੱਖ ਕਥਨ ਬਣ ਜਾਂਦੇ ਹਨ? ਇਹ ਅਮਲੀ ਮਨਨ ਹੈ; ਸਿਰਲੇਖ ਇਕੱਲਾ ਪਾਠ ਕਰਨ ਦੀ ਪੂਰੀ ਵਿਧੀ ਨਹੀਂ ਦੱਸਦਾ।",
            "lineIds": [
              "RBP6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      },
      {
        "id": "opening-salok",
        "title": {
          "en": "Opening Salok · truth across time",
          "pa": "ਆਰੰਭਿਕ ਸਲੋਕ · ਸਮੇਂ ਦੇ ਪਾਰ ਸੱਚ"
        },
        "lineIds": [
          "J92N",
          "K0U6"
        ],
        "simple": [
          {
            "en": "The Salok affirms the True One at the beginning, through the ages, in the present and in what is to come. The repeated ਸਚੁ holds the whole movement together. Read it as an affirmation of the Divine’s enduring reality before moving to the question of a truthful human life.",
            "pa": "ਸਲੋਕ ਮੁੱਢ, ਜੁਗਾਂ, ਵਰਤਮਾਨ ਅਤੇ ਆਉਣ ਵਾਲੇ ਸਮੇਂ ਵਿਚ ਸੱਚੀ ਹਸਤੀ ਨੂੰ ਯਾਦ ਕਰਦਾ ਹੈ। ਵਾਰ-ਵਾਰ ਆਉਂਦਾ ਸਚੁ ਇਸ ਸਾਰੀ ਲੜੀ ਨੂੰ ਜੋੜਦਾ ਹੈ। ਸਚਿਆਰੇ ਮਨੁੱਖੀ ਜੀਵਨ ਦੇ ਸਵਾਲ ਵੱਲ ਜਾਣ ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਨੂੰ ਪ੍ਰਭੂ ਦੀ ਸਦਾ ਕਾਇਮ ਹਸਤੀ ਦੇ ਬਿਆਨ ਵਜੋਂ ਪੜ੍ਹੋ।",
            "lineIds": [
              "J92N",
              "K0U6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "ਆਦਿ and ਜੁਗਾਦਿ widen the view beyond one moment or one person’s lifetime. ਸਚੁ is repeated with both. In this setting, truth concerns the One being affirmed; reducing it to the correctness of an ordinary statement would narrow the passage.",
            "pa": "ਆਦਿ ਅਤੇ ਜੁਗਾਦਿ ਧਿਆਨ ਨੂੰ ਇਕ ਪਲ ਜਾਂ ਕਿਸੇ ਇਕ ਮਨੁੱਖ ਦੀ ਉਮਰ ਤੋਂ ਪਾਰ ਲੈ ਜਾਂਦੇ ਹਨ। ਦੋਹਾਂ ਨਾਲ ਸਚੁ ਆਉਂਦਾ ਹੈ। ਇਸ ਸੰਦਰਭ ਵਿਚ ਸੱਚ ਉਸ ਇਕ ਹਸਤੀ ਨਾਲ ਜੁੜਿਆ ਹੈ ਜਿਸ ਦਾ ਬਿਆਨ ਹੋ ਰਿਹਾ ਹੈ; ਇਸ ਨੂੰ ਕੇਵਲ ਕਿਸੇ ਆਮ ਵਾਕ ਦੇ ਸਹੀ ਹੋਣ ਤੱਕ ਘਟਾ ਦੇਣਾ ਪਾਠ ਦਾ ਘੇਰਾ ਛੋਟਾ ਕਰ ਦੇਵੇਗਾ।",
            "lineIds": [
              "J92N"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "ਹੈ ਭੀ and ਹੋਸੀ ਭੀ carry the affirmation into now and what lies ahead. The repeated ਭੀ connects these times with the preceding line. What is affirmed at the beginning is not confined to a remote past. The present and future remain within the same statement of enduring truth, voiced with ਨਾਨਕ in the source.",
            "pa": "ਹੈ ਭੀ ਅਤੇ ਹੋਸੀ ਭੀ ਇਸ ਬਿਆਨ ਨੂੰ ਹੁਣ ਅਤੇ ਅੱਗੇ ਦੇ ਸਮੇਂ ਨਾਲ ਜੋੜਦੇ ਹਨ। ਭੀ ਦੀ ਦੁਹਰਾਈ ਇਹ ਸੰਬੰਧ ਪਿਛਲੀ ਤੁਕ ਨਾਲ ਵੀ ਬਣਾਉਂਦੀ ਹੈ। ਮੁੱਢ ਵੇਲੇ ਜਿਸ ਹਸਤੀ ਦਾ ਬਿਆਨ ਹੈ, ਉਹ ਕੇਵਲ ਦੂਰਲੇ ਅਤੀਤ ਤੱਕ ਸੀਮਿਤ ਨਹੀਂ। ਵਰਤਮਾਨ ਅਤੇ ਭਵਿੱਖ ਵੀ ਸਦਾ ਕਾਇਮ ਸੱਚ ਦੇ ਉਸੇ ਬਿਆਨ ਵਿਚ ਹਨ, ਜਿਸ ਨਾਲ ਮੂਲ ਵਿਚ ਨਾਨਕ ਆਉਂਦਾ ਹੈ।",
            "lineIds": [
              "K0U6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "deep": [
          {
            "en": "The repeated ਸਚੁ gives continuity to the movement through beginning, ages, present and future. A person’s circumstances and understanding can change; the Salok does not make the Divine’s enduring reality depend on those changes. This offers a basis for reflecting on trust amid change. It is an affirmation across time, not a dated account of how creation developed.",
            "pa": "ਸਚੁ ਦੀ ਦੁਹਰਾਈ ਮੁੱਢ, ਜੁਗਾਂ, ਵਰਤਮਾਨ ਅਤੇ ਭਵਿੱਖ ਦੀ ਲੜੀ ਨੂੰ ਇਕੱਠਾ ਰੱਖਦੀ ਹੈ। ਮਨੁੱਖ ਦੇ ਹਾਲ ਅਤੇ ਸਮਝ ਬਦਲ ਸਕਦੇ ਹਨ; ਸਲੋਕ ਪ੍ਰਭੂ ਦੀ ਸਦਾ ਕਾਇਮ ਹਸਤੀ ਨੂੰ ਇਨ੍ਹਾਂ ਬਦਲਾਵਾਂ ਉੱਤੇ ਨਿਰਭਰ ਨਹੀਂ ਬਣਾਉਂਦਾ। ਇਸ ਤੋਂ ਬਦਲਦੇ ਹਾਲਾਂ ਵਿਚ ਭਰੋਸੇ ਬਾਰੇ ਮਨਨ ਦਾ ਆਧਾਰ ਮਿਲਦਾ ਹੈ। ਇਹ ਸਮੇਂ ਦੇ ਪਾਰ ਹਸਤੀ ਦਾ ਬਿਆਨ ਹੈ, ਸ੍ਰਿਸ਼ਟੀ ਕਿਵੇਂ ਬਣੀ ਉਸ ਦੀ ਤਾਰੀਖ਼ਾਂ ਵਾਲੀ ਕਹਾਣੀ ਨਹੀਂ।",
            "lineIds": [
              "J92N",
              "K0U6"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      },
      {
        "id": "pauri-1",
        "title": {
          "en": "Pauri 1 · the question and the response",
          "pa": "ਪਉੜੀ ੧ · ਸਵਾਲ ਅਤੇ ਜਵਾਬ"
        },
        "lineIds": [
          "BL70",
          "GJW9",
          "ZERL",
          "9MN2",
          "MK1Q",
          "H0PC"
        ],
        "simple": [
          {
            "en": "Sahib Singh reads ਸੋਚੈ as purification; Sant Singh Khalsa’s English reads it as thinking. Keep the difference visible. Quantity alone does not resolve the question.",
            "pa": "ਸਾਹਿਬ ਸਿੰਘ ਸੋਚੈ ਨੂੰ ਸੁੱਚ-ਪਵਿੱਤਰਤਾ ਨਾਲ ਪੜ੍ਹਦੇ ਹਨ; ਸੰਤ ਸਿੰਘ ਖ਼ਾਲਸਾ ਦੀ ਅੰਗਰੇਜ਼ੀ ਇਸ ਨੂੰ ਸੋਚ-ਵਿਚਾਰ ਨਾਲ ਪੜ੍ਹਦੀ ਹੈ। ਫ਼ਰਕ ਕਾਇਮ ਰੱਖੋ। ਕੇਵਲ ਵੱਡੀ ਗਿਣਤੀ ਨਾਲ ਗੱਲ ਨਹੀਂ ਬਣਦੀ।",
            "lineIds": [
              "BL70"
            ],
            "sourceIds": [
              "original",
              "darpan-1",
              "srigranth-1",
              "srigranth-credits"
            ]
          },
          {
            "en": "Silence, accumulating possessions and collecting clever strategies are also tested. Outward quiet does not automatically establish inward quiet, more possessions do not end wanting, and cleverness does not give the final answer. Read these limits together rather than treating one isolated line as the whole Pauri.",
            "pa": "ਚੁੱਪ, ਪਦਾਰਥਾਂ ਦੇ ਢੇਰ ਅਤੇ ਚਤੁਰਾਈਆਂ ਵੀ ਪਰਖ ਹੇਠ ਆਉਂਦੇ ਹਨ। ਬਾਹਰਲੀ ਚੁੱਪ ਨਾਲ ਮਨ ਦਾ ਟਿਕਾਉ ਆਪਣੇ ਆਪ ਨਹੀਂ ਬਣਦਾ, ਹੋਰ ਪਦਾਰਥ ਜੋੜਨ ਨਾਲ ਚਾਹ ਮੁੱਕਣੀ ਪੱਕੀ ਨਹੀਂ ਅਤੇ ਚਤੁਰਾਈ ਅੰਤਿਮ ਜਵਾਬ ਨਹੀਂ ਦਿੰਦੀ। ਇਕੱਲੀ ਤੁਕ ਨੂੰ ਪੂਰੀ ਪਉੜੀ ਬਣਾਉਣ ਦੀ ਥਾਂ ਇਨ੍ਹਾਂ ਹੱਦਾਂ ਨੂੰ ਇਕੱਠੇ ਪੜ੍ਹੋ।",
            "lineIds": [
              "GJW9",
              "ZERL",
              "9MN2"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The Pauri asks how to become ਸਚਿਆਰਾ and how the barrier of falsehood can break. Its response is ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ: living in accord with the Divine’s Hukam and will. The question concerns a truthful way of being; the response gives life a direction rather than supplying another countable achievement.",
            "pa": "ਪਉੜੀ ਪੁੱਛਦੀ ਹੈ ਕਿ ਸਚਿਆਰਾ ਕਿਵੇਂ ਹੋਈਏ ਅਤੇ ਕੂੜ ਦੀ ਪਾਲਿ ਕਿਵੇਂ ਟੁੱਟੇ। ਜਵਾਬ ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਹੈ: ਪ੍ਰਭੂ ਦੇ ਹੁਕਮ ਅਤੇ ਰਜ਼ਾ ਅਨੁਸਾਰ ਜੀਵਨ ਤੋਰਨਾ। ਸਵਾਲ ਸੱਚੇ ਹੋ ਕੇ ਜੀਉਣ ਬਾਰੇ ਹੈ; ਜਵਾਬ ਜੀਵਨ ਨੂੰ ਦਿਸ਼ਾ ਦਿੰਦਾ ਹੈ, ਗਿਣਤੀ ਵਾਲੀ ਇਕ ਹੋਰ ਪ੍ਰਾਪਤੀ ਨਹੀਂ।",
            "lineIds": [
              "MK1Q",
              "H0PC"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "The first row brings ਨ ਹੋਵਈ beside ਲਖ ਵਾਰ. Repetition and scale do not by themselves resolve what the line seeks. Preserve the distinct written forms ਸੋਚੈ, ਸੋਚਿ and ਸੋਚੀ when examining the wording. A modern one-word gloss should not erase that wording or hide the interpretive question identified in Deep study.",
            "pa": "ਪਹਿਲੀ ਤੁਕ ਵਿਚ ਨ ਹੋਵਈ ਦੇ ਨਾਲ ਲਖ ਵਾਰ ਆਉਂਦਾ ਹੈ। ਦੁਹਰਾਈ ਅਤੇ ਵੱਡੀ ਗਿਣਤੀ ਆਪਣੇ ਆਪ ਉਸ ਮਸਲੇ ਦਾ ਹੱਲ ਨਹੀਂ ਬਣ ਜਾਂਦੀਆਂ ਜਿਸ ਵੱਲ ਤੁਕ ਇਸ਼ਾਰਾ ਕਰਦੀ ਹੈ। ਲਿਖਤ ਪਰਖਣ ਵੇਲੇ ਸੋਚੈ, ਸੋਚਿ ਅਤੇ ਸੋਚੀ ਦੇ ਵੱਖਰੇ ਰੂਪ ਸੰਭਾਲੋ। ਇਕ ਆਧੁਨਿਕ ਲਫ਼ਜ਼ ਦਾ ਅਰਥ ਮੂਲ ਲਿਖਤ ਜਾਂ ਡੂੰਘੇ ਅਧਿਐਨ ਵਿਚ ਦੱਸੇ ਅਰਥ-ਸਵਾਲ ਨੂੰ ਓਹਲੇ ਨਾ ਕਰੇ।",
            "lineIds": [
              "BL70"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "In the silence row, the repeated ਚੁਪ forms invite attention to the difference between keeping quiet and the quiet being sought. The accompanying ਲਿਵ ਤਾਰ intensifies the attempted concentration. Our explanation treats this as a warning against assuming that a visible discipline guarantees its inward aim; it does not dismiss every use of silence.",
            "pa": "ਚੁੱਪ ਵਾਲੀ ਤੁਕ ਵਿਚ ਚੁਪ ਦੇ ਦੁਹਰਾਏ ਰੂਪ ਚੁੱਪ ਕਰ ਕੇ ਬੈਠਣ ਅਤੇ ਲੋੜੀਂਦੇ ਅੰਦਰਲੇ ਟਿਕਾਉ ਵਿਚ ਫ਼ਰਕ ਵੱਲ ਧਿਆਨ ਲਿਆਉਂਦੇ ਹਨ। ਨਾਲ ਆਉਂਦਾ ਲਿਵ ਤਾਰ ਧਿਆਨ ਜੋੜਨ ਦੇ ਜਤਨ ਨੂੰ ਹੋਰ ਤੀਬਰ ਕਰਦਾ ਹੈ। ਸਾਡੀ ਵਿਆਖਿਆ ਬਾਹਰ ਦਿਸਦੀ ਸਾਧਨਾ ਨੂੰ ਅੰਦਰਲੇ ਮਕਸਦ ਦੀ ਪੱਕੀ ਗਾਰੰਟੀ ਮੰਨਣ ਤੋਂ ਸਾਵਧਾਨ ਕਰਦੀ ਹੈ; ਚੁੱਪ ਦੀ ਹਰ ਵਰਤੋਂ ਨੂੰ ਰੱਦ ਨਹੀਂ ਕਰਦੀ।",
            "lineIds": [
              "GJW9"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The next pair places hunger beside enormous stores, then cleverness beside what will actually accompany us. Quantity runs through both images. Their placement in this Pauri makes the learner examine whether acquiring more can answer the deeper question. This is not an instruction to neglect food, education or ordinary responsibilities.",
            "pa": "ਅਗਲੀ ਜੋੜੀ ਵਿਚ ਭੁੱਖ ਦੇ ਸਾਹਮਣੇ ਵੱਡੇ ਭੰਡਾਰ ਅਤੇ ਫਿਰ ਚਤੁਰਾਈ ਦੇ ਸਾਹਮਣੇ ਨਾਲ ਨਿਭਣ ਵਾਲੀ ਗੱਲ ਰੱਖੀ ਗਈ ਹੈ। ਦੋਹਾਂ ਚਿੱਤਰਾਂ ਵਿਚ ਵੱਡੀ ਗਿਣਤੀ ਆਉਂਦੀ ਹੈ। ਪਉੜੀ ਵਿਚ ਇਨ੍ਹਾਂ ਦੀ ਥਾਂ ਪੜ੍ਹਨ ਵਾਲੇ ਨੂੰ ਪਰਖਣ ਲਈ ਕਹਿੰਦੀ ਹੈ ਕਿ ਹੋਰ ਇਕੱਠਾ ਕਰਨਾ ਕੀ ਡੂੰਘੇ ਸਵਾਲ ਦਾ ਜਵਾਬ ਹੈ। ਇਸ ਨੂੰ ਭੋਜਨ, ਪੜ੍ਹਾਈ ਜਾਂ ਰੋਜ਼ਾਨਾ ਜ਼ਿੰਮੇਵਾਰੀ ਅਣਡਿੱਠੀ ਕਰਨ ਦੀ ਹਦਾਇਤ ਨਾ ਬਣਾਈਏ।",
            "lineIds": [
              "ZERL",
              "9MN2"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The paired ਕਿਵ questions set the aim: becoming truthful and breaking the barrier of falsehood. ਪਾਲਿ gives falsehood the image of a wall or enclosure. The response, ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ, directs how life is lived in the Divine will. It answers the question with a way of proceeding, rather than another quantity to accumulate.",
            "pa": "ਕਿਵ ਨਾਲ ਆਉਂਦੇ ਦੋ ਸਵਾਲ ਮਕਸਦ ਖੋਲ੍ਹਦੇ ਹਨ: ਸਚਿਆਰਾ ਹੋਣਾ ਅਤੇ ਕੂੜ ਦੀ ਪਾਲਿ ਟੁੱਟਣੀ। ਪਾਲਿ ਕੂੜ ਲਈ ਕੰਧ ਜਾਂ ਘੇਰੇ ਦਾ ਚਿੱਤਰ ਦਿੰਦਾ ਹੈ। ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਜੀਵਨ ਨੂੰ ਪ੍ਰਭੂ ਦੀ ਰਜ਼ਾ ਅਨੁਸਾਰ ਤੋਰਨ ਵੱਲ ਲੈ ਜਾਂਦਾ ਹੈ। ਜਵਾਬ ਹੋਰ ਕੁਝ ਗਿਣਤੀ ਵਿਚ ਜੋੜਨ ਦੀ ਥਾਂ ਜੀਉਣ ਦੀ ਦਿਸ਼ਾ ਦਿੰਦਾ ਹੈ।",
            "lineIds": [
              "MK1Q",
              "H0PC"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "Sahib Singh understands ਲਿਖਿਆ ਨਾਲਿ as the Divine principle accompanying life from its beginning.",
            "pa": "ਸਾਹਿਬ ਸਿੰਘ ਲਿਖਿਆ ਨਾਲਿ ਨੂੰ ਜੀਵਨ ਦੇ ਮੁੱਢ ਤੋਂ ਨਾਲ ਚਲੇ ਆਉਂਦੇ ਰੱਬੀ ਅਸੂਲ ਵਜੋਂ ਸਮਝਾਉਂਦੇ ਹਨ।",
            "lineIds": [
              "H0PC"
            ],
            "sourceIds": [
              "original",
              "darpan-1"
            ]
          }
        ],
        "deep": [
          {
            "en": "For ਸੋਚੈ, compare Sahib Singh’s purification reading with Sant Singh Khalsa’s thinking reading.",
            "pa": "ਸੋਚੈ ਲਈ ਸਾਹਿਬ ਸਿੰਘ ਦੀ ਸੁੱਚ-ਪਵਿੱਤਰਤਾ ਵਾਲੀ ਪੜ੍ਹਤ ਅਤੇ ਸੰਤ ਸਿੰਘ ਖ਼ਾਲਸਾ ਦੀ ਸੋਚ-ਵਿਚਾਰ ਵਾਲੀ ਪੜ੍ਹਤ ਦੀ ਤੁਲਨਾ ਕਰੋ।",
            "lineIds": [
              "BL70"
            ],
            "sourceIds": [
              "original",
              "darpan-1",
              "srigranth-1",
              "srigranth-credits"
            ]
          },
          {
            "en": "The first row holds an attempted action beside an emphatic refusal of its sufficiency. The conditional ਜੇ tests even the case of very great repetition. This gives us a demanding question for practice: am I assuming that the number of repetitions settles the result? The scale of effort and the attainment sought are different questions.",
            "pa": "ਪਹਿਲੀ ਤੁਕ ਇਕ ਕੀਤੇ ਜਾਂਦੇ ਜਤਨ ਦੇ ਨਾਲ ਉਸ ਦੇ ਆਪਣੇ ਆਪ ਕਾਫ਼ੀ ਹੋਣ ਦਾ ਸਪਸ਼ਟ ਇਨਕਾਰ ਰੱਖਦੀ ਹੈ। ਜੇ ਦੀ ਸ਼ਰਤ ਬਹੁਤ ਵੱਡੀ ਦੁਹਰਾਈ ਨੂੰ ਵੀ ਪਰਖਦੀ ਹੈ। ਅਭਿਆਸ ਲਈ ਇਹ ਔਖਾ ਸਵਾਲ ਬਣਦਾ ਹੈ: ਕੀ ਮੈਂ ਮੰਨ ਰਿਹਾ ਹਾਂ ਕਿ ਦੁਹਰਾਈ ਦੀ ਗਿਣਤੀ ਹੀ ਨਤੀਜਾ ਪੱਕਾ ਕਰ ਦਿੰਦੀ ਹੈ? ਜਤਨ ਕਿੰਨਾ ਹੈ ਅਤੇ ਮੰਗੀ ਹੋਈ ਪ੍ਰਾਪਤੀ ਕੀ ਹੈ—ਇਹ ਵੱਖਰੇ ਸਵਾਲ ਹਨ।",
            "lineIds": [
              "BL70"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The sequence challenges claims of sufficiency. It need not be turned into a blanket rejection of attentiveness, learning or caring for bodily needs. Notice how an action can be useful while still failing to establish a truthful life on its own. This is an interpretive distinction drawn from the sequence, not an extra command inserted into any one row.",
            "pa": "ਇਹ ਲੜੀ ਆਪਣੇ ਆਪ ਕਾਫ਼ੀ ਹੋਣ ਦੇ ਦਾਅਵੇ ਨੂੰ ਪਰਖਦੀ ਹੈ। ਇਸ ਨੂੰ ਧਿਆਨ, ਸਿੱਖਣ ਜਾਂ ਸਰੀਰਕ ਲੋੜਾਂ ਦੀ ਸੰਭਾਲ ਦੇ ਸਮੁੱਚੇ ਇਨਕਾਰ ਵਿਚ ਬਦਲਣਾ ਜ਼ਰੂਰੀ ਨਹੀਂ। ਕੋਈ ਕੰਮ ਲਾਭਕਾਰੀ ਹੋ ਸਕਦਾ ਹੈ, ਪਰ ਇਕੱਲਾ ਹੀ ਸਚਿਆਰਾ ਜੀਵਨ ਸਾਬਤ ਨਾ ਕਰੇ। ਇਹ ਲੜੀ ਤੋਂ ਕੱਢਿਆ ਵਿਆਖਿਆਤਮਕ ਫ਼ਰਕ ਹੈ, ਕਿਸੇ ਮੂਲ ਤੁਕ ਵਿਚ ਜੋੜਿਆ ਵਾਧੂ ਹੁਕਮ ਨਹੀਂ।",
            "lineIds": [
              "GJW9",
              "ZERL",
              "9MN2"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "Keep the question and response together when considering action. Walking in Hukam should not be reduced to inactivity or unquestioning obedience to a human authority. Those conclusions would require additional arguments; these rows do not supply them. A responsible reading asks how one’s conduct can become more truthful while remaining open to correction and grace.",
            "pa": "ਅਮਲ ਬਾਰੇ ਸੋਚਦਿਆਂ ਸਵਾਲ ਅਤੇ ਜਵਾਬ ਨੂੰ ਇਕੱਠਾ ਰੱਖੋ। ਹੁਕਮ ਵਿਚ ਚਲਣ ਨੂੰ ਨਿਸ਼ਕਿਰਿਆ ਹੋ ਜਾਣ ਜਾਂ ਕਿਸੇ ਮਨੁੱਖੀ ਹਕੂਮਤ ਦੀ ਬਿਨਾਂ ਸਵਾਲ ਮੰਨਣ ਤੱਕ ਨਾ ਘਟਾਓ। ਅਜਿਹੇ ਨਤੀਜਿਆਂ ਲਈ ਵੱਖਰੇ ਤਰਕ ਚਾਹੀਦੇ ਹਨ; ਇਹ ਤੁਕਾਂ ਉਹ ਤਰਕ ਨਹੀਂ ਦਿੰਦੀਆਂ। ਜ਼ਿੰਮੇਵਾਰ ਪੜ੍ਹਤ ਪੁੱਛਦੀ ਹੈ ਕਿ ਸੁਧਾਰ ਅਤੇ ਕਿਰਪਾ ਲਈ ਖੁੱਲ੍ਹੇ ਰਹਿੰਦੇ ਹੋਏ ਵਰਤਾਓ ਹੋਰ ਸੱਚਾ ਕਿਵੇਂ ਬਣੇ।",
            "lineIds": [
              "MK1Q",
              "H0PC"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      }
    ],
    "sources": [
      {
        "id": "original",
        "label": "SGGS original · ShabadOS Database 5.0.0-next.0 · SSA2",
        "url": "https://www.shabados.com/docs/database/sources/",
        "locator": "Pinned SGGS/SSA2 source group DMP, Ang 1; exact line IDs are attached to each paragraph."
      },
      {
        "id": "darpan-1",
        "label": "Sahib Singh · Sri Guru Granth Darpan",
        "url": "https://www.gurugranthdarpan.net/0001.html",
        "locator": "Ang 1, Pauri 1: BL70 and H0PC."
      },
      {
        "id": "srigranth-1",
        "label": "Sant Singh Khalsa · SriGranth English",
        "url": "https://www.srigranth.org/servlet/gurbani.gurbani?Action=Page&Param=1",
        "locator": "Ang 1, Pauri 1, opening line."
      },
      {
        "id": "srigranth-credits",
        "label": "SriGranth · translator attribution",
        "url": "https://www.srigranth.org/guru_granth_sahib.html",
        "locator": "Sant Singh Khalsa entry: identification of the default English translator."
      }
    ],
    "reflection": {
      "en": "Choose one practice or habit you value. Write what you hope it changes, and one observable way your conduct could become more truthful. This is your reflection on the reading, not a test of spiritual attainment.",
      "pa": "ਆਪਣੀ ਪਸੰਦ ਦੀ ਕੋਈ ਰੀਤ ਜਾਂ ਆਦਤ ਚੁਣੋ। ਲਿਖੋ ਕਿ ਤੁਸੀਂ ਉਸ ਨਾਲ ਕੀ ਬਦਲਣਾ ਚਾਹੁੰਦੇ ਹੋ ਅਤੇ ਵਰਤਾਓ ਵਿਚ ਹੋਰ ਸੱਚੇ ਹੋਣ ਦਾ ਇਕ ਦਿਸਣਯੋਗ ਕਦਮ ਕੀ ਹੋ ਸਕਦਾ ਹੈ। ਇਹ ਪੜ੍ਹਤ ਉੱਤੇ ਤੁਹਾਡਾ ਮਨਨ ਹੈ, ਆਤਮਕ ਪ੍ਰਾਪਤੀ ਦੀ ਪਰਖ ਨਹੀਂ।"
    },
    "questions": [
      {
        "en": "Which rows describe the Divine, which row is a heading, and where does Pauri 1 ask its question?",
        "pa": "ਕਿਹੜੀਆਂ ਤੁਕਾਂ ਪ੍ਰਭੂ ਦਾ ਵਰਣਨ ਕਰਦੀਆਂ ਹਨ, ਕਿਹੜੀ ਸਿਰਲੇਖ ਹੈ ਅਤੇ ਪਹਿਲੀ ਪਉੜੀ ਆਪਣਾ ਸਵਾਲ ਕਿੱਥੇ ਪੁੱਛਦੀ ਹੈ?"
      },
      {
        "en": "What changes when the opening ਸੋਚੈ is read in the two ways identified in Deep study? What remains to be checked?",
        "pa": "ਡੂੰਘੇ ਅਧਿਐਨ ਵਿਚ ਦਿੱਤੀਆਂ ਦੋ ਪੜ੍ਹਤਾਂ ਨਾਲ ਆਰੰਭਿਕ ਸੋਚੈ ਦਾ ਭਾਵ ਕਿਵੇਂ ਬਦਲਦਾ ਹੈ? ਹੋਰ ਕੀ ਪਰਖਣਾ ਬਾਕੀ ਹੈ?"
      },
      {
        "en": "How does the final response change your reading of the first four lines? Separate what the source says from your own proposed application.",
        "pa": "ਅਖ਼ੀਰਲਾ ਜਵਾਬ ਪਹਿਲੀਆਂ ਚਾਰ ਤੁਕਾਂ ਦੀ ਤੁਹਾਡੀ ਪੜ੍ਹਤ ਨੂੰ ਕਿਵੇਂ ਬਦਲਦਾ ਹੈ? ਮੂਲ ਵਿਚ ਆਈ ਗੱਲ ਅਤੇ ਆਪਣੀ ਅਮਲੀ ਸੋਚ ਨੂੰ ਵੱਖਰਾ ਦੱਸੋ।"
      }
    ],
    "psychologyLink": {
      "title": {
        "en": "Separate psychology reading · intellectual humility",
        "pa": "ਵੱਖਰਾ ਮਨੋਵਿਗਿਆਨਕ ਅਧਿਐਨ · ਆਪਣੀ ਸਮਝ ਦੀਆਂ ਹੱਦਾਂ"
      },
      "path": "../../psychology/intellectual-humility.html",
      "note": {
        "en": "The linked article considers how people respond to uncertainty and correction. Assess its claims through psychology evidence, separately from this Gurbani study. It does not define the Divine or decide between the interpretations above.",
        "pa": "ਜੁੜਿਆ ਲੇਖ ਅਨਿਸ਼ਚਿਤਤਾ ਅਤੇ ਸੁਧਾਰ ਨੂੰ ਲੋਕ ਕਿਵੇਂ ਲੈਂਦੇ ਹਨ, ਇਹ ਵਿਚਾਰਦਾ ਹੈ। ਉਸ ਦੇ ਦਾਅਵੇ ਇਸ ਗੁਰਬਾਣੀ ਅਧਿਐਨ ਤੋਂ ਵੱਖਰੇ ਮਨੋਵਿਗਿਆਨਕ ਸਬੂਤ ਨਾਲ ਪਰਖੋ। ਉਹ ਪ੍ਰਭੂ ਦੀ ਪਰਿਭਾਸ਼ਾ ਜਾਂ ਉਪਰਲੀਆਂ ਪੜ੍ਹਤਾਂ ਵਿਚ ਫ਼ੈਸਲਾ ਨਹੀਂ ਦਿੰਦਾ।"
      }
    }
  },
  {
    "id": "lesson.sggs.lll.r1",
    "revision": 1,
    "collectionId": "sggs",
    "editionId": "shabados-5.0.0-next.0-SGGS-SSA2",
    "manifestSha256": "04da157b5e7ba85ce0fe35aae983baba3284bc75990be374e556ab3c52da5def",
    "unitId": "LLL",
    "unitSha256": "55bd7530247d2464e0cde6eac490588557c8f1676d3e618737d7006dce4d6eab",
    "lineIds": [
      "60LK",
      "UVSL",
      "GLXS",
      "P2VG",
      "MX4P",
      "FKUU"
    ],
    "title": {
      "en": "Pauri 2 · Hukam and understanding",
      "pa": "ਪਉੜੀ ੨ · ਹੁਕਮ ਅਤੇ ਉਸ ਦੀ ਸੂਝ"
    },
    "coverage": {
      "en": "COMPLETE_DRAFT",
      "pa": "COMPLETE_DRAFT"
    },
    "review": {
      "status": "AI_ASSISTED_DRAFT",
      "secondReview": "PENDING"
    },
    "sections": [
      {
        "id": "forms-and-life",
        "title": {
          "en": "Forms, living beings and the limits of description",
          "pa": "ਆਕਾਰ, ਜੀਵ ਅਤੇ ਬਿਆਨ ਦੀ ਹੱਦ"
        },
        "lineIds": [
          "60LK",
          "UVSL"
        ],
        "simple": [
          {
            "en": "Forms and living beings arise within Hukam, and honour is also received within it. Yet the opening row says Hukam cannot be fully stated. The Pauri places life within the Divine’s order while keeping our account of that order limited.",
            "pa": "ਆਕਾਰ ਅਤੇ ਜੀਵ ਹੁਕਮ ਵਿਚ ਹੋਂਦ ਵਿਚ ਆਉਂਦੇ ਹਨ ਅਤੇ ਵਡਿਆਈ ਵੀ ਇਸੇ ਅੰਦਰ ਮਿਲਦੀ ਹੈ। ਪਰ ਆਰੰਭਿਕ ਤੁਕ ਹੁਕਮ ਨੂੰ ਪੂਰਾ ਕਹਿ ਸਕਣ ਦੀ ਹੱਦ ਵੀ ਦੱਸਦੀ ਹੈ। ਪਉੜੀ ਜੀਵਨ ਨੂੰ ਪ੍ਰਭੂ ਦੇ ਹੁਕਮ ਵਿਚ ਰੱਖਦੀ ਹੈ ਅਤੇ ਸਾਡੇ ਬਿਆਨ ਦੀ ਸੀਮਾ ਨੂੰ ਵੀ ਸੰਭਾਲਦੀ ਹੈ।",
            "lineIds": [
              "60LK",
              "UVSL"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "The first row joins a statement about forms coming into being with a limit on describing Hukam. Keep both halves. Calling Hukam only a command can sound like a single spoken instruction; calling it only an order can sound impersonal. This draft retains the original term because either English gloss leaves part of the question open.",
            "pa": "ਪਹਿਲੀ ਤੁਕ ਆਕਾਰਾਂ ਦੇ ਬਣਨ ਦੀ ਗੱਲ ਨਾਲ ਹੁਕਮ ਦੇ ਬਿਆਨ ਦੀ ਹੱਦ ਜੋੜਦੀ ਹੈ। ਦੋਵੇਂ ਹਿੱਸੇ ਇਕੱਠੇ ਰੱਖੋ। ਅੰਗਰੇਜ਼ੀ ਵਿਚ ਕੇਵਲ command ਆਖਣ ਨਾਲ ਇਕ ਵਾਰ ਦਿੱਤੀ ਹਦਾਇਤ ਦਾ ਭਾਵ ਆ ਸਕਦਾ ਹੈ; ਕੇਵਲ order ਆਖਣ ਨਾਲ ਨਿਰਾ ਬੇ-ਸ਼ਖ਼ਸੀ ਪ੍ਰਬੰਧ ਲੱਗ ਸਕਦਾ ਹੈ। ਇਹ ਮਸੌਦਾ ਹੁਕਮ ਦਾ ਮੂਲ ਲਫ਼ਜ਼ ਰੱਖਦਾ ਹੈ, ਕਿਉਂਕਿ ਕੋਈ ਇਕ ਅੰਗਰੇਜ਼ੀ ਲਫ਼ਜ਼ ਸਾਰੀ ਗੱਲ ਨਹੀਂ ਖੋਲ੍ਹਦਾ।",
            "lineIds": [
              "60LK"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The second row names ਜੀਅ and then ਵਡਿਆਈ. Living beings and received honour belong to the same repeated pattern of Hukam. Notice ਮਿਲੈ: the wording presents honour as received. It does not give the reader a score, a social rank to award, or a way of proving spiritual superiority.",
            "pa": "ਦੂਜੀ ਤੁਕ ਵਿਚ ਜੀਅ ਤੋਂ ਬਾਅਦ ਵਡਿਆਈ ਆਉਂਦੀ ਹੈ। ਜੀਵ ਅਤੇ ਮਿਲਣ ਵਾਲੀ ਵਡਿਆਈ ਹੁਕਮ ਦੀ ਇਸੇ ਦੁਹਰਾਈ ਨਾਲ ਜੁੜਦੇ ਹਨ। ਮਿਲੈ ਵੱਲ ਧਿਆਨ ਦਿਓ: ਲਿਖਤ ਵਿਚ ਵਡਿਆਈ ਮਿਲਣ ਦੀ ਗੱਲ ਹੈ। ਪੜ੍ਹਨ ਵਾਲੇ ਨੂੰ ਕੋਈ ਅੰਕ, ਦੂਜਿਆਂ ਨੂੰ ਦੇਣ ਲਈ ਸਮਾਜਕ ਦਰਜਾ ਜਾਂ ਆਪਣੀ ਆਤਮਕ ਉੱਚਤਾ ਸਾਬਤ ਕਰਨ ਦੀ ਕਸਵੱਟੀ ਨਹੀਂ ਦਿੱਤੀ ਗਈ।",
            "lineIds": [
              "UVSL"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "deep": [
          {
            "en": "These two rows hold belonging and limited understanding together. Acknowledging that life is within Hukam does not mean that our explanation of every event is complete. Read the limit in the first row as a reason to be careful with confident claims about why a particular life has unfolded as it has. That caution concerns our interpretation; it does not remove the original affirmation.",
            "pa": "ਇਨ੍ਹਾਂ ਦੋ ਤੁਕਾਂ ਵਿਚ ਹੁਕਮ ਅੰਦਰ ਹੋਣਾ ਅਤੇ ਸੀਮਿਤ ਸਮਝ ਇਕੱਠੇ ਆਉਂਦੇ ਹਨ। ਜੀਵਨ ਹੁਕਮ ਵਿਚ ਹੈ, ਇਹ ਮੰਨਣ ਨਾਲ ਹਰ ਘਟਨਾ ਬਾਰੇ ਸਾਡੀ ਵਿਆਖਿਆ ਪੂਰੀ ਨਹੀਂ ਹੋ ਜਾਂਦੀ। ਪਹਿਲੀ ਤੁਕ ਦੀ ਹੱਦ ਯਾਦ ਰੱਖ ਕੇ ਕਿਸੇ ਖ਼ਾਸ ਜੀਵਨ ਦੇ ਇਉਂ ਬਣਨ ਦਾ ਕਾਰਨ ਦੱਸਦਿਆਂ ਆਪਣੇ ਪੱਕੇ ਦਾਅਵਿਆਂ ਨੂੰ ਪਰਖੀਏ। ਇਹ ਸਾਵਧਾਨੀ ਸਾਡੀ ਵਿਆਖਿਆ ਬਾਰੇ ਹੈ; ਮੂਲ ਬਿਆਨ ਨੂੰ ਹਟਾਉਂਦੀ ਨਹੀਂ।",
            "lineIds": [
              "60LK",
              "UVSL"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      },
      {
        "id": "different-conditions",
        "title": {
          "en": "Contrasting conditions, blessing and wandering",
          "pa": "ਵੱਖਰੇ ਹਾਲ, ਬਖ਼ਸ਼ਿਸ਼ ਅਤੇ ਭਟਕਣਾ"
        },
        "lineIds": [
          "GLXS",
          "P2VG"
        ],
        "simple": [
          {
            "en": "High and low, pain and pleasure, blessing and continued wandering all appear within the Pauri’s account of Hukam. Life is not described as one uniform experience. These contrasts do not tell us the personal history of every individual we meet.",
            "pa": "ਉਤਮੁ ਅਤੇ ਨੀਚੁ, ਦੁੱਖ ਅਤੇ ਸੁੱਖ, ਬਖ਼ਸ਼ਿਸ਼ ਅਤੇ ਲਗਾਤਾਰ ਭਟਕਣਾ—ਇਹ ਸਭ ਪਉੜੀ ਦੇ ਹੁਕਮ ਵਾਲੇ ਬਿਆਨ ਵਿਚ ਆਉਂਦੇ ਹਨ। ਜੀਵਨ ਨੂੰ ਸਭ ਲਈ ਇਕੋ ਜਿਹਾ ਅਨੁਭਵ ਨਹੀਂ ਦੱਸਿਆ ਗਿਆ। ਇਨ੍ਹਾਂ ਜੋੜੀਆਂ ਨਾਲ ਸਾਨੂੰ ਮਿਲਦੇ ਹਰ ਮਨੁੱਖ ਦਾ ਨਿੱਜੀ ਇਤਿਹਾਸ ਪਤਾ ਨਹੀਂ ਲੱਗ ਜਾਂਦਾ।",
            "lineIds": [
              "GLXS",
              "P2VG"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "ਉਤਮੁ ਨੀਚੁ names high and low. SriGranth reads ਹੁਕਮਿ ਲਿਖਿ ਦੁਖ ਸੁਖ ਪਾਈਅਹਿ as experiencing pain and pleasure under the Divine’s written command. Caste or wealth is not established here as a measure of worth.",
            "pa": "ਉਤਮੁ ਨੀਚੁ ਉੱਚੇ-ਨੀਵੇਂ ਹਾਲ ਦੱਸਦਾ ਹੈ। ਸ੍ਰੀਗ੍ਰੰਥ ਹੁਕਮਿ ਲਿਖਿ ਦੁਖ ਸੁਖ ਪਾਈਅਹਿ ਨੂੰ ਪ੍ਰਭੂ ਦੇ ਲਿਖੇ ਹੁਕਮ ਅਨੁਸਾਰ ਦੁੱਖ-ਸੁੱਖ ਮਿਲਣ ਵਜੋਂ ਪੜ੍ਹਦਾ ਹੈ। ਇੱਥੇ ਜਾਤ ਜਾਂ ਧਨ ਨੂੰ ਕਿਸੇ ਦੀ ਕਦਰ ਦੀ ਕਸਵੱਟੀ ਨਹੀਂ ਬਣਾਇਆ ਗਿਆ।",
            "lineIds": [
              "GLXS"
            ],
            "sourceIds": [
              "original",
              "srigranth-1",
              "srigranth-credits"
            ]
          },
          {
            "en": "ਬਖਸੀਸ names blessing. Sahib Singh reads ਸਦਾ ਭਵਾਈਅਹਿ, the contrasting continual wandering, as repeated birth and death.",
            "pa": "ਬਖਸੀਸ ਵਿਚ ਬਖ਼ਸ਼ੀ ਦਾਤ ਦਾ ਜ਼ਿਕਰ ਹੈ। ਸਾਹਿਬ ਸਿੰਘ ਇਸ ਦੇ ਸਾਹਮਣੇ ਆਉਂਦੇ ਸਦਾ ਭਵਾਈਅਹਿ ਨੂੰ ਜਨਮ-ਮਰਨ ਦੇ ਗੇੜ ਵਜੋਂ ਸਮਝਾਉਂਦੇ ਹਨ।",
            "lineIds": [
              "P2VG"
            ],
            "sourceIds": [
              "original",
              "darpan-1"
            ]
          }
        ],
        "deep": [
          {
            "en": "The contrasts keep blessing and wandering, pain and pleasure within the discussion of Hukam. They ask us to consider a life whose conditions we do not wholly author. Yet naming suffering within Hukam gives us no evidence that a particular person deserves harm. Excusing abuse or withholding compassion would add a conclusion these rows do not establish. This is a limit on our interpretation, not an extra sentence in Gurbani: acknowledge the reach of Hukam without claiming to know another person’s hidden moral account.",
            "pa": "ਇਹ ਫ਼ਰਕ ਬਖ਼ਸ਼ਿਸ਼ ਅਤੇ ਭਟਕਣ, ਦੁੱਖ ਅਤੇ ਸੁੱਖ ਨੂੰ ਹੁਕਮ ਦੀ ਵਿਚਾਰ ਵਿਚ ਰੱਖਦੇ ਹਨ। ਸਾਨੂੰ ਅਜਿਹੇ ਜੀਵਨ ਬਾਰੇ ਸੋਚਣਾ ਪੈਂਦਾ ਹੈ ਜਿਸ ਦੇ ਸਾਰੇ ਹਾਲ ਅਸੀਂ ਆਪ ਨਹੀਂ ਬਣਾਉਂਦੇ। ਪਰ ਹੁਕਮ ਵਿਚ ਦੁੱਖ ਦਾ ਜ਼ਿਕਰ ਹੋਣ ਨਾਲ ਇਹ ਸਬੂਤ ਨਹੀਂ ਮਿਲਦਾ ਕਿ ਕੋਈ ਖ਼ਾਸ ਮਨੁੱਖ ਹਾਨੀ ਦਾ ਹੱਕਦਾਰ ਹੈ। ਜ਼ੁਲਮ ਨੂੰ ਠੀਕ ਠਹਿਰਾਉਣਾ ਜਾਂ ਦਇਆ ਰੋਕਣਾ ਉਹ ਨਤੀਜਾ ਜੋੜੇਗਾ ਜੋ ਇਹ ਤੁਕਾਂ ਸਥਾਪਿਤ ਨਹੀਂ ਕਰਦੀਆਂ। ਇਹ ਸਾਡੀ ਵਿਆਖਿਆ ਦੀ ਹੱਦ ਹੈ, ਗੁਰਬਾਣੀ ਦੀ ਵਾਧੂ ਤੁਕ ਨਹੀਂ: ਹੁਕਮ ਦਾ ਘੇਰਾ ਮੰਨਦਿਆਂ ਕਿਸੇ ਹੋਰ ਦੇ ਅਣਜਾਣ ਕਰਮ-ਲੇਖ ਦਾ ਗਿਆਨ ਹੋਣ ਦਾ ਦਾਅਵਾ ਨਾ ਕਰੀਏ।",
            "lineIds": [
              "GLXS",
              "P2VG"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      },
      {
        "id": "understanding-and-haumai",
        "title": {
          "en": "Within Hukam · understanding and Haumai",
          "pa": "ਹੁਕਮ ਅੰਦਰ · ਸਮਝ ਅਤੇ ਹਉਮੈ"
        },
        "lineIds": [
          "MX4P",
          "FKUU"
        ],
        "simple": [
          {
            "en": "The fifth row includes everyone within Hukam and leaves no one outside. The last row then asks what happens if Hukam is understood: Haumai no longer governs the claim being voiced. Being within Hukam and consciously understanding it are related but different statements.",
            "pa": "ਪੰਜਵੀਂ ਤੁਕ ਹਰੇਕ ਨੂੰ ਹੁਕਮ ਅੰਦਰ ਰੱਖਦੀ ਹੈ ਅਤੇ ਕਿਸੇ ਨੂੰ ਬਾਹਰ ਨਹੀਂ ਛੱਡਦੀ। ਅਖ਼ੀਰਲੀ ਤੁਕ ਫਿਰ ਹੁਕਮ ਬੁੱਝਣ ਦੀ ਗੱਲ ਕਰਦੀ ਹੈ: ਹਉਮੈ ਵਾਲੇ ਕਹਿਣ ਦਾ ਰੂਪ ਬਦਲਦਾ ਹੈ। ਹੁਕਮ ਅੰਦਰ ਹੋਣਾ ਅਤੇ ਉਸ ਨੂੰ ਸੂਝ ਨਾਲ ਸਮਝਣਾ ਆਪਸ ਵਿਚ ਜੁੜੀਆਂ ਪਰ ਵੱਖਰੀਆਂ ਗੱਲਾਂ ਹਨ।",
            "lineIds": [
              "MX4P",
              "FKUU"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "detailed": [
          {
            "en": "ਅੰਦਰਿ and ਬਾਹਰਿ form a deliberate pair, as do ਸਭੁ ਕੋ and ਨ ਕੋਇ. The sentence offers no exempt group standing beyond Hukam. This is the Pauri’s statement of scope. It should be read before assuming that one’s own status, learning or devotion places one outside the condition being described.",
            "pa": "ਅੰਦਰਿ ਅਤੇ ਬਾਹਰਿ ਇਕ ਜੋੜੀ ਬਣਾਉਂਦੇ ਹਨ; ਇਸੇ ਤਰ੍ਹਾਂ ਸਭੁ ਕੋ ਅਤੇ ਨ ਕੋਇ ਵੀ। ਵਾਕ ਕਿਸੇ ਅਜਿਹੇ ਵੱਖਰੇ ਸਮੂਹ ਦੀ ਛੋਟ ਨਹੀਂ ਦਿੰਦਾ ਜੋ ਹੁਕਮ ਤੋਂ ਬਾਹਰ ਖੜ੍ਹਾ ਹੋਵੇ। ਇਹ ਪਉੜੀ ਦਾ ਘੇਰਾ ਦੱਸਣ ਵਾਲਾ ਬਿਆਨ ਹੈ। ਆਪਣਾ ਦਰਜਾ, ਗਿਆਨ ਜਾਂ ਭਗਤੀ ਆਪਣੇ ਆਪ ਨੂੰ ਇਸ ਹਾਲ ਤੋਂ ਬਾਹਰ ਕਰ ਦਿੰਦੀ ਹੈ, ਇਹ ਮੰਨਣ ਤੋਂ ਪਹਿਲਾਂ ਇਸ ਤੁਕ ਨੂੰ ਪੜ੍ਹੀਏ।",
            "lineIds": [
              "MX4P"
            ],
            "sourceIds": [
              "original"
            ]
          },
          {
            "en": "The ending connects ਜੇ ਬੁਝੈ with ਤ … ਕਹੈ ਨ ਕੋਇ. Understanding is related to a changed manner of speaking from Haumai. In this draft, Haumai is discussed as self-centred assertion, not simply the grammatical use of ‘I’. Reciting a definition and undergoing the understanding named by the row are not automatically the same.",
            "pa": "ਅੰਤ ਵਿਚ ਜੇ ਬੁਝੈ ਨੂੰ ਤ … ਕਹੈ ਨ ਕੋਇ ਨਾਲ ਜੋੜਿਆ ਗਿਆ ਹੈ। ਸਮਝ ਦਾ ਸੰਬੰਧ ਹਉਮੈ ਨਾਲ ਭਰੇ ਕਹਿਣ ਵਿਚ ਬਦਲਾਅ ਨਾਲ ਹੈ। ਇਸ ਮਸੌਦੇ ਵਿਚ ਹਉਮੈ ਨੂੰ ਆਪਣੇ ਆਪ ਨੂੰ ਕੇਂਦਰ ਬਣਾ ਕੇ ਕੀਤੇ ਦਾਅਵੇ ਵਜੋਂ ਵਿਚਾਰਿਆ ਗਿਆ ਹੈ, ਸਿਰਫ਼ ਵਿਆਕਰਨਕ ‘ਮੈਂ’ ਬੋਲਣ ਵਜੋਂ ਨਹੀਂ। ਪਰਿਭਾਸ਼ਾ ਦੁਹਰਾ ਦੇਣਾ ਅਤੇ ਤੁਕ ਵਿਚ ਆਉਂਦੀ ਸੂਝ ਹਾਸਲ ਹੋਣਾ ਆਪਣੇ ਆਪ ਇਕੋ ਗੱਲ ਨਹੀਂ।",
            "lineIds": [
              "FKUU"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ],
        "deep": [
          {
            "en": "The movement is from universal inclusion to the learner’s recognition. It challenges the claim to stand entirely on one’s own. It should not be turned into a demand to erase a person’s dignity, abandon ordinary identity, or stop asking for help. Those are interpretation limits stated by this lesson, not a new translation of ਹਉਮੈ. A useful reflection is to notice where a claim of total control or sole credit makes listening difficult; no exercise here is promised to eliminate Haumai.",
            "pa": "ਲੜੀ ਸਭ ਦੇ ਹੁਕਮ ਅੰਦਰ ਹੋਣ ਤੋਂ ਪੜ੍ਹਨ ਵਾਲੇ ਦੀ ਪਛਾਣ ਵੱਲ ਜਾਂਦੀ ਹੈ। ਆਪਣੇ ਬਲ ਉੱਤੇ ਪੂਰੀ ਤਰ੍ਹਾਂ ਵੱਖਰਾ ਖੜ੍ਹੇ ਹੋਣ ਦਾ ਦਾਅਵਾ ਪਰਖ ਹੇਠ ਆਉਂਦਾ ਹੈ। ਇਸ ਨੂੰ ਕਿਸੇ ਦਾ ਮਾਣ ਮਿਟਾਉਣ, ਆਮ ਪਛਾਣ ਛੱਡ ਦੇਣ ਜਾਂ ਮਦਦ ਮੰਗਣੋਂ ਰੋਕਣ ਦੀ ਮੰਗ ਨਾ ਬਣਾਓ। ਇਹ ਪਾਠ ਆਪਣੀ ਵਿਆਖਿਆ ਦੀਆਂ ਹੱਦਾਂ ਦੱਸ ਰਿਹਾ ਹੈ, ਹਉਮੈ ਦਾ ਨਵਾਂ ਸ਼ਾਬਦਿਕ ਅਨੁਵਾਦ ਨਹੀਂ। ਮਨਨ ਲਈ ਵੇਖ ਸਕਦੇ ਹਾਂ ਕਿ ਪੂਰੇ ਕਾਬੂ ਜਾਂ ਸਾਰੇ ਸਿਹਰੇ ਦਾ ਦਾਅਵਾ ਸੁਣਨ ਵਿਚ ਕਿੱਥੇ ਰੁਕਾਵਟ ਬਣਦਾ ਹੈ; ਇੱਥੇ ਕੋਈ ਅਭਿਆਸ ਹਉਮੈ ਮਿਟਾ ਦੇਣ ਦੀ ਗਾਰੰਟੀ ਨਹੀਂ ਦਿੰਦਾ।",
            "lineIds": [
              "MX4P",
              "FKUU"
            ],
            "sourceIds": [
              "original"
            ]
          }
        ]
      }
    ],
    "sources": [
      {
        "id": "original",
        "label": "SGGS original · ShabadOS Database 5.0.0-next.0 · SSA2",
        "url": "https://www.shabados.com/docs/database/sources/",
        "locator": "Pinned SGGS/SSA2 source group LLL, Ang 1; exact line IDs are attached to each paragraph."
      },
      {
        "id": "darpan-1",
        "label": "Sahib Singh · Sri Guru Granth Darpan",
        "url": "https://www.gurugranthdarpan.net/0001.html",
        "locator": "Ang 1, Pauri 2: P2VG."
      },
      {
        "id": "srigranth-1",
        "label": "Sant Singh Khalsa · SriGranth English",
        "url": "https://www.srigranth.org/servlet/gurbani.gurbani?Action=Page&Param=1",
        "locator": "Ang 1, Pauri 2: GLXS."
      },
      {
        "id": "srigranth-credits",
        "label": "SriGranth · translator attribution",
        "url": "https://www.srigranth.org/guru_granth_sahib.html",
        "locator": "Sant Singh Khalsa entry: default English translator."
      }
    ],
    "reflection": {
      "en": "Recall a situation in which you claimed complete control or all the credit. What were you overlooking? Consider one responsible action or one honest admission you can make. Keep this personal reflection distinct from a claim to know why another person suffers.",
      "pa": "ਕੋਈ ਹਾਲਤ ਯਾਦ ਕਰੋ ਜਿਸ ਵਿਚ ਤੁਸੀਂ ਪੂਰੇ ਕਾਬੂ ਜਾਂ ਸਾਰੇ ਸਿਹਰੇ ਦਾ ਦਾਅਵਾ ਕੀਤਾ ਸੀ। ਕੀ ਅਣਡਿੱਠਾ ਰਹਿ ਗਿਆ? ਇਕ ਜ਼ਿੰਮੇਵਾਰ ਕਦਮ ਜਾਂ ਇਕ ਸੱਚੀ ਮੰਨਤਾ ਬਾਰੇ ਸੋਚੋ। ਇਸ ਨਿੱਜੀ ਮਨਨ ਨੂੰ ਕਿਸੇ ਹੋਰ ਦੇ ਦੁੱਖ ਦਾ ਕਾਰਨ ਜਾਣ ਲੈਣ ਦੇ ਦਾਅਵੇ ਤੋਂ ਵੱਖਰਾ ਰੱਖੋ।"
    },
    "questions": [
      {
        "en": "What does the first row say both about forms arising and about the limits of describing Hukam?",
        "pa": "ਪਹਿਲੀ ਤੁਕ ਆਕਾਰਾਂ ਦੇ ਬਣਨ ਅਤੇ ਹੁਕਮ ਨੂੰ ਬਿਆਨ ਕਰਨ ਦੀ ਹੱਦ ਬਾਰੇ ਕੀ ਦੋ ਗੱਲਾਂ ਕਹਿੰਦੀ ਹੈ?"
      },
      {
        "en": "How is everyone being within Hukam different from understanding Hukam in the final row?",
        "pa": "ਸਭ ਦਾ ਹੁਕਮ ਅੰਦਰ ਹੋਣਾ ਅਤੇ ਅਖ਼ੀਰਲੀ ਤੁਕ ਵਿਚ ਹੁਕਮ ਨੂੰ ਬੁੱਝਣਾ ਕਿਵੇਂ ਵੱਖਰੀਆਂ ਗੱਲਾਂ ਹਨ?"
      },
      {
        "en": "Name one conclusion about suffering, status or personal worth that these six rows do not give you grounds to impose on someone.",
        "pa": "ਦੁੱਖ, ਦਰਜੇ ਜਾਂ ਕਿਸੇ ਦੀ ਕਦਰ ਬਾਰੇ ਅਜਿਹਾ ਇਕ ਨਤੀਜਾ ਦੱਸੋ ਜੋ ਇਨ੍ਹਾਂ ਛੇ ਤੁਕਾਂ ਦੇ ਆਧਾਰ ਤੇ ਤੁਸੀਂ ਕਿਸੇ ਉੱਤੇ ਨਹੀਂ ਥੋਪ ਸਕਦੇ।"
      }
    ],
    "psychologyLink": {
      "title": {
        "en": "Separate psychology reading · intellectual humility",
        "pa": "ਵੱਖਰਾ ਮਨੋਵਿਗਿਆਨਕ ਅਧਿਐਨ · ਆਪਣੀ ਸਮਝ ਦੀਆਂ ਹੱਦਾਂ"
      },
      "path": "../../psychology/intellectual-humility.html",
      "note": {
        "en": "A question about confidence and willingness to revise beliefs can be studied separately in psychology. That research is not a definition of Hukam or Haumai and does not establish the Pauri’s spiritual claims.",
        "pa": "ਆਪਣੇ ਯਕੀਨ ਅਤੇ ਰਾਏ ਬਦਲਣ ਲਈ ਤਿਆਰ ਹੋਣ ਦਾ ਸਵਾਲ ਮਨੋਵਿਗਿਆਨ ਵਿਚ ਵੱਖਰੇ ਤੌਰ ਤੇ ਪੜ੍ਹ ਸਕਦੇ ਹਾਂ। ਉਹ ਖੋਜ ਹੁਕਮ ਜਾਂ ਹਉਮੈ ਦੀ ਪਰਿਭਾਸ਼ਾ ਨਹੀਂ ਅਤੇ ਪਉੜੀ ਦੇ ਆਤਮਕ ਬਿਆਨ ਸਥਾਪਿਤ ਨਹੀਂ ਕਰਦੀ।"
      }
    }
  }
];

// collections/source-reader/lesson-core.mjs
var EDITION = "shabados-5.0.0-next.0-SGGS-SSA2";
var MANIFEST = "04da157b5e7ba85ce0fe35aae983baba3284bc75990be374e556ab3c52da5def";
var ADMISSIONS = Object.freeze({
  DMP: Object.freeze({
    id: "lesson.sggs.dmp.r1",
    sha256: "ae2d9ba49508ddb5b05c818c55925fa7e51c9067aa62a26f00730c4babcd6566",
    lines: Object.freeze(["0NVY", "RBP6", "J92N", "K0U6", "BL70", "GJW9", "ZERL", "9MN2", "MK1Q", "H0PC"]),
    sections: Object.freeze([["0NVY"], ["RBP6"], ["J92N", "K0U6"], ["BL70", "GJW9", "ZERL", "9MN2", "MK1Q", "H0PC"]].map(Object.freeze))
  }),
  LLL: Object.freeze({
    id: "lesson.sggs.lll.r1",
    sha256: "55bd7530247d2464e0cde6eac490588557c8f1676d3e618737d7006dce4d6eab",
    lines: Object.freeze(["60LK", "UVSL", "GLXS", "P2VG", "MX4P", "FKUU"])
  })
});
var SOURCE_URLS = /* @__PURE__ */ new Set([
  "https://www.shabados.com/docs/database/sources/",
  "https://www.gurugranthdarpan.net/0001.html",
  "https://www.srigranth.org/servlet/gurbani.gurbani?Action=Page&Param=1",
  "https://www.srigranth.org/guru_granth_sahib.html"
]);
var LEVELS = ["simple", "detailed", "deep"];
var ROOT_KEYS = [
  "id",
  "revision",
  "collectionId",
  "editionId",
  "manifestSha256",
  "unitId",
  "unitSha256",
  "lineIds",
  "title",
  "coverage",
  "review",
  "sections",
  "sources",
  "reflection",
  "questions",
  "psychologyLink"
];
function need2(condition, code) {
  if (!condition) {
    const error = new Error(code);
    error.code = code;
    throw error;
  }
}
function keys2(value, expected) {
  need2(value !== null && typeof value === "object" && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value)), "LESSON_SCHEMA");
  const actual = Object.keys(value);
  need2(actual.length === expected.length && actual.every((key) => expected.includes(key)), "LESSON_SCHEMA");
}
function text2(value, max = 8e3) {
  need2(typeof value === "string" && value.trim().length > 0 && value.length <= max, "LESSON_TEXT");
  need2(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/u.test(value), "LESSON_TEXT");
  for (const character of value) {
    const point = character.codePointAt(0);
    need2(point < 55296 || point > 57343, "LESSON_TEXT");
  }
}
function bilingual(value, max) {
  keys2(value, ["en", "pa"]);
  text2(value.en, max);
  text2(value.pa, max);
  need2(/[A-Za-z]/.test(value.en) && /[\u0A00-\u0A7F]/u.test(value.pa), "LESSON_LANGUAGES");
}
function same2(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}
function list(value, minimum, maximum) {
  need2(Array.isArray(value) && value.length >= minimum && value.length <= maximum, "LESSON_LIST");
}
function identifier2(value) {
  need2(typeof value === "string" && /^[a-z0-9][a-z0-9.-]{0,79}$/.test(value), "LESSON_ID");
}
function orderedSubset(value, owningIds) {
  list(value, 1, owningIds.length);
  need2(new Set(value).size === value.length && value.every((id) => owningIds.includes(id)) && same2(value, owningIds.filter((id) => value.includes(id))), "LESSON_LINE_BINDING");
}
function freeze2(value) {
  if (value && typeof value === "object") {
    Object.values(value).forEach(freeze2);
    Object.freeze(value);
  }
  return value;
}
function sourceAdmission(manifest2, unit) {
  const identity = verifiedSourceIdentity(manifest2, unit);
  const admitted = identity.collectionId === "sggs" && Object.hasOwn(ADMISSIONS, identity.unitId) && ADMISSIONS[identity.unitId];
  if (!admitted) return null;
  need2(identity.editionId === EDITION && identity.manifestSha256 === MANIFEST && identity.unitSha256 === admitted.sha256 && same2(unit.lines.map((line) => line.id), admitted.lines), "LESSON_SOURCE_BINDING");
  return { identity, admitted };
}
function validateLesson(lesson, manifest2, unit) {
  const match = sourceAdmission(manifest2, unit);
  need2(match, "LESSON_NOT_ADMITTED");
  const { identity, admitted } = match;
  keys2(lesson, ROOT_KEYS);
  need2(lesson.id === admitted.id && lesson.revision === 1 && Object.entries(identity).every(([key, value]) => lesson[key] === value) && same2(lesson.lineIds, admitted.lines), "LESSON_BINDING");
  bilingual(lesson.title, 600);
  keys2(lesson.coverage, ["en", "pa"]);
  need2(lesson.coverage.en === "COMPLETE_DRAFT" && lesson.coverage.pa === "COMPLETE_DRAFT", "LESSON_COVERAGE");
  keys2(lesson.review, ["status", "secondReview"]);
  need2(lesson.review.status === "AI_ASSISTED_DRAFT" && lesson.review.secondReview === "PENDING", "LESSON_REVIEW");
  list(lesson.sources, 1, 8);
  const sourceIds = /* @__PURE__ */ new Set();
  for (const source of lesson.sources) {
    keys2(source, ["id", "label", "url", "locator"]);
    identifier2(source.id);
    text2(source.label, 600);
    text2(source.locator, 1200);
    need2(!sourceIds.has(source.id) && SOURCE_URLS.has(source.url), "LESSON_SOURCE_REFERENCE");
    sourceIds.add(source.id);
  }
  need2(lesson.sources.some((source) => source.id === "original" && source.url === "https://www.shabados.com/docs/database/sources/"), "LESSON_PRIMARY_SOURCE");
  list(lesson.sections, 1, admitted.lines.length);
  const sectionIds = /* @__PURE__ */ new Set(), covered = [];
  for (const section of lesson.sections) {
    keys2(section, ["id", "title", "lineIds", ...LEVELS]);
    identifier2(section.id);
    need2(!sectionIds.has(section.id), "LESSON_SECTION");
    sectionIds.add(section.id);
    bilingual(section.title, 600);
    orderedSubset(section.lineIds, admitted.lines);
    covered.push(...section.lineIds);
    for (const level of LEVELS) {
      list(section[level], 1, 24);
      const levelLines = /* @__PURE__ */ new Set();
      for (const paragraph of section[level]) {
        keys2(paragraph, ["en", "pa", "lineIds", "sourceIds"]);
        bilingual({ en: paragraph.en, pa: paragraph.pa });
        orderedSubset(paragraph.lineIds, section.lineIds);
        paragraph.lineIds.forEach((id) => levelLines.add(id));
        list(paragraph.sourceIds, 1, sourceIds.size);
        need2(new Set(paragraph.sourceIds).size === paragraph.sourceIds.length && paragraph.sourceIds.every((id) => sourceIds.has(id)) && paragraph.sourceIds.includes("original"), "LESSON_PARAGRAPH_SOURCE");
      }
      need2(same2([...levelLines], section.lineIds), "LESSON_LEVEL_COVERAGE");
    }
  }
  need2(same2(covered, admitted.lines), "LESSON_COMPLETE_COVERAGE");
  if (admitted.sections) need2(same2(lesson.sections.map((section) => section.lineIds), admitted.sections), "LESSON_SECTION_BOUNDARIES");
  bilingual(lesson.reflection, 4e3);
  list(lesson.questions, 1, 8);
  lesson.questions.forEach((question) => bilingual(question, 2e3));
  keys2(lesson.psychologyLink, ["title", "path", "note"]);
  bilingual(lesson.psychologyLink.title, 600);
  bilingual(lesson.psychologyLink.note, 4e3);
  need2(lesson.psychologyLink.path === "../../psychology/intellectual-humility.html", "LESSON_PSYCHOLOGY_PATH");
  return freeze2(lesson);
}
function lessonForUnit(manifest2, unit) {
  const match = sourceAdmission(manifest2, unit);
  if (!match) return null;
  need2(Array.isArray(LESSONS) && LESSONS.length === 2 && same2(LESSONS.map((lesson2) => lesson2.id), ["lesson.sggs.dmp.r1", "lesson.sggs.lll.r1"]), "LESSON_REGISTRY");
  const lesson = LESSONS.find((value) => value.id === match.admitted.id);
  return validateLesson(lesson, manifest2, unit);
}

// collections/source-reader/learning.mjs
var COPY = Object.freeze({
  en: Object.freeze({
    optional: "Optional study",
    language: "Language",
    level: "Study level",
    simple: "Simple",
    detailed: "Detailed",
    deep: "Deep study",
    review: "AI-assisted draft · Claude review pending",
    introduction: "Read these explanatory notes alongside the original above and the named sources below. Row numbers refer to positions within this complete source group.",
    rows: (count) => `All ${count} source rows`,
    row: (number) => `Row ${number}`,
    goToRow: (number, page) => `Read original source row ${number}, Ang ${page}`,
    sourceRows: "Original rows",
    witnesses: "Sources",
    reflection: "Personal reflection",
    questions: "Questions to consider",
    reflectionNote: "Consider these prompts in your own life as you reread the original.",
    psychology: "Optional psychology · open access",
    sources: "Named sources and locations",
    announcement: (language, depth) => `${language} · ${depth}`
  }),
  pa: Object.freeze({
    optional: "ਚੋਣਵਾਂ ਅਧਿਐਨ",
    language: "ਭਾਸ਼ਾ",
    level: "ਅਧਿਐਨ ਦਾ ਪੱਧਰ",
    simple: "ਸਰਲ",
    detailed: "ਵਿਸਥਾਰ",
    deep: "ਡੂੰਘਾ ਅਧਿਐਨ",
    review: "ਏਆਈ ਦੀ ਸਹਾਇਤਾ ਨਾਲ ਤਿਆਰ ਖਰੜਾ · Claude ਦੀ ਸਮੀਖਿਆ ਬਾਕੀ ਹੈ",
    introduction: "ਇਹ ਵਿਆਖਿਆਤਮਕ ਨੋਟ ਉੱਪਰ ਦਿੱਤੇ ਮੂਲ ਪਾਠ ਅਤੇ ਹੇਠਾਂ ਦਿੱਤੇ ਹਵਾਲਿਆਂ ਨਾਲ ਪੜ੍ਹੋ। ਕਤਾਰਾਂ ਦੇ ਨੰਬਰ ਇਸ ਪੂਰੇ ਪਾਠ ਦੇ ਅੰਦਰ ਉਨ੍ਹਾਂ ਦੀ ਥਾਂ ਦੱਸਦੇ ਹਨ।",
    rows: (count) => `ਸਰੋਤ ਦੀਆਂ ਸਾਰੀਆਂ ${count} ਕਤਾਰਾਂ`,
    row: (number) => `ਕਤਾਰ ${number}`,
    goToRow: (number, page) => `ਮੂਲ ਪਾਠ ਦੀ ਕਤਾਰ ${number}, ਅੰਗ ${page} ਪੜ੍ਹੋ`,
    sourceRows: "ਮੂਲ ਕਤਾਰਾਂ",
    witnesses: "ਹਵਾਲੇ",
    reflection: "ਨਿੱਜੀ ਮਨਨ",
    questions: "ਵਿਚਾਰਨ ਲਈ ਸਵਾਲ",
    reflectionNote: "ਮੂਲ ਪਾਠ ਮੁੜ ਪੜ੍ਹਦਿਆਂ ਇਨ੍ਹਾਂ ਸਵਾਲਾਂ ਨੂੰ ਆਪਣੇ ਜੀਵਨ ਦੇ ਸੰਦਰਭ ਵਿੱਚ ਵਿਚਾਰੋ।",
    psychology: "ਚੋਣਵਾਂ ਮਨੋਵਿਗਿਆਨ · ਖੁੱਲ੍ਹਾ ਅਧਿਐਨ",
    sources: "ਨਾਮ ਸਮੇਤ ਸਰੋਤ ਅਤੇ ਹਵਾਲੇ",
    announcement: (language, depth) => `${language} · ${depth}`
  })
});
function node(tag, className, text3) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text3 !== void 0) element.textContent = text3;
  return element;
}
function button(text3, action) {
  const element = node("button", "", text3);
  element.type = "button";
  element.addEventListener("click", action);
  return element;
}
function witnessLink(source) {
  const link = node("a", "source-learning-witness", source.label);
  link.lang = "en";
  link.href = source.url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  link.dataset.learningSourceId = source.id;
  return link;
}
function originalRows(article, unit) {
  const originals = [...article.querySelectorAll(".source-lines [data-source-line-id]")];
  if (originals.length !== unit.lines.length) throw Error("Study original unavailable");
  const rows = /* @__PURE__ */ new Map();
  unit.lines.forEach((line, index) => {
    const original = originals[index];
    if (original.dataset.sourceLineId !== line.id || original.dataset.sourcePage !== String(line.page) || original.textContent !== line.text) throw Error("Study original mismatch");
    rows.set(line.id, { original, number: index + 1, page: line.page });
  });
  return rows;
}
function buildPanel(lesson, unit, rows) {
  let language = "en", depth = "simple";
  const panel = node("details", "source-learning");
  panel.dataset.lessonId = lesson.id;
  panel.dataset.lessonUnit = unit.id;
  panel.dataset.lessonRevision = String(lesson.revision);
  panel.dataset.contentKind = "editorial";
  const summary = node("summary", "source-learning-summary");
  const kicker = node("span", "source-learning-kicker");
  const title = node("span", "source-learning-title");
  const coverage = node("span", "source-learning-coverage");
  summary.append(kicker, title, coverage);
  const review = node("p", "source-learning-review");
  review.dataset.reviewStatus = lesson.review.status;
  review.dataset.secondReview = lesson.review.secondReview;
  const introduction = node("p", "source-learning-introduction");
  const controls2 = node("div", "source-learning-controls");
  const languages = node("fieldset", "source-learning-language");
  const languageLegend = node("legend");
  const levels = node("fieldset", "source-learning-levels");
  const levelLegend = node("legend");
  const content = node("div", "source-learning-content");
  content.id = `source-learning-${unit.id}-content`;
  content.dataset.contentKind = "editorial";
  const announcement = node("p", "source-learning-announcement");
  announcement.setAttribute("role", "status");
  announcement.setAttribute("aria-live", "polite");
  announcement.setAttribute("aria-atomic", "true");
  languages.append(languageLegend);
  levels.append(levelLegend);
  const languageButtons = /* @__PURE__ */ new Map(), levelButtons = /* @__PURE__ */ new Map();
  for (const [value, label] of [["en", "English"], ["pa", "ਪੰਜਾਬੀ"]]) {
    const choice = button(label, () => {
      language = value;
      render(true);
    });
    choice.lang = value === "pa" ? "pa-Guru" : "en";
    choice.dataset.learningLanguage = value;
    choice.setAttribute("aria-controls", content.id);
    languages.append(choice);
    languageButtons.set(value, choice);
  }
  for (const value of ["simple", "detailed", "deep"]) {
    const choice = button("", () => {
      depth = value;
      render(true);
    });
    choice.dataset.learningDepth = value;
    choice.setAttribute("aria-controls", content.id);
    levels.append(choice);
    levelButtons.set(value, choice);
  }
  controls2.append(languages, levels);
  panel.append(summary, review, introduction, controls2, announcement, content);
  const sources = new Map(lesson.sources.map((source) => [source.id, source]));
  function references(paragraph, copy) {
    const refs = node("div", "source-learning-references");
    const originals = node("div", "source-learning-row-links");
    originals.append(node("span", "source-learning-reference-label", copy.sourceRows + ":"));
    for (const id of paragraph.lineIds) {
      const row = rows.get(id);
      if (!row) throw Error("Study row unavailable");
      const go = button(copy.row(row.number), () => {
        if (!row.original.isConnected) return;
        row.original.scrollIntoView({ block: "start" });
        row.original.focus({ preventScroll: true });
      });
      go.dataset.learningLineId = id;
      go.setAttribute("aria-label", copy.goToRow(row.number, row.page));
      originals.append(go);
    }
    refs.append(originals);
    if (paragraph.sourceIds.length) {
      const witnesses = node("div", "source-learning-witnesses");
      witnesses.append(node("span", "source-learning-reference-label", copy.witnesses + ":"));
      for (const id of paragraph.sourceIds) witnesses.append(witnessLink(sources.get(id)));
      refs.append(witnesses);
    }
    return refs;
  }
  function render(announce = false) {
    const copy = COPY[language];
    panel.lang = language === "pa" ? "pa-Guru" : "en";
    panel.dataset.learningLanguage = language;
    panel.dataset.learningDepth = depth;
    kicker.textContent = copy.optional;
    title.textContent = lesson.title[language];
    coverage.textContent = copy.rows(unit.lines.length);
    review.textContent = copy.review;
    introduction.textContent = copy.introduction;
    languageLegend.textContent = copy.language;
    levelLegend.textContent = copy.level;
    for (const [value, choice] of languageButtons) choice.setAttribute("aria-pressed", String(language === value));
    for (const [value, choice] of levelButtons) {
      choice.textContent = copy[value];
      choice.setAttribute("aria-pressed", String(depth === value));
    }
    const fragment = document.createDocumentFragment();
    for (const section of lesson.sections) {
      const block = node("section", "source-learning-section");
      block.dataset.learningSection = section.id;
      block.append(node("h3", "", section.title[language]));
      for (const paragraph of section[depth]) {
        const passage = node("div", "source-learning-paragraph");
        passage.append(node("p", "source-learning-explanation", paragraph[language]), references(paragraph, copy));
        block.append(passage);
      }
      fragment.append(block);
    }
    const reflection = node("section", "source-learning-reflection");
    reflection.append(node("h3", "", copy.reflection), node("p", "", lesson.reflection[language]));
    if (lesson.questions.length) {
      reflection.append(node("h4", "", copy.questions));
      const questions = node("ul");
      for (const question of lesson.questions) questions.append(node("li", "", question[language]));
      reflection.append(questions);
    }
    reflection.append(node("p", "source-learning-note", copy.reflectionNote));
    fragment.append(reflection);
    const psychology = node("section", "source-learning-psychology");
    psychology.append(node("h3", "", copy.psychology), node("p", "", lesson.psychologyLink.note[language]));
    const psychologyLink = node("a", "", lesson.psychologyLink.title[language]);
    psychologyLink.href = lesson.psychologyLink.path;
    psychology.append(psychologyLink);
    fragment.append(psychology);
    const bibliography = node("section", "source-learning-sources");
    bibliography.append(node("h3", "", copy.sources));
    const list2 = node("ul");
    for (const source of lesson.sources) {
      const item = node("li");
      const locator = node("p", "source-learning-locator", source.locator);
      locator.lang = "en";
      item.append(witnessLink(source), locator);
      list2.append(item);
    }
    bibliography.append(list2);
    fragment.append(bibliography);
    content.replaceChildren(fragment);
    if (announce) announcement.textContent = copy.announcement(language === "pa" ? "ਪੰਜਾਬੀ" : "English", copy[depth]);
  }
  render();
  return panel;
}
function appendLearning({ article, manifest: manifest2, unit }) {
  if (manifest2.collectionId !== "sggs") return;
  try {
    const lesson = lessonForUnit(manifest2, unit);
    if (!lesson) return;
    const panel = buildPanel(lesson, unit, originalRows(article, unit));
    article.append(panel);
  } catch {
    const unavailable = node("p", "source-learning-unavailable", "Study notes are unavailable for this source group. You can keep reading the verified original text.");
    unavailable.setAttribute("role", "status");
    article.append(unavailable);
  }
}

// collections/source-reader/reader.mjs
var $ = (id) => document.getElementById(id);
var root = document.documentElement;
var binding = SOURCES[root.dataset.collection];
var status = $("source-status"), groups = $("source-groups");
var pageInput = $("source-page"), sectionInput = $("source-section");
var previous = $("source-previous"), next = $("source-next");
var save = $("source-save-place"), resume = $("source-resume");
var progressStatus = $("source-progress-status");
var controls = [...document.querySelectorAll("[data-source-control]")];
var manifest, route, sequence = 0, progressSequence = 0, loadedUnits = [], savedRecord = null;
var chunkCache = /* @__PURE__ */ new Map();
function state(value, message) {
  root.dataset.sourceState = value;
  status.textContent = message;
  groups.setAttribute("aria-busy", String(value === "loading"));
  for (const control of controls) control.disabled = !manifest || value === "loading";
  save.disabled = value !== "ready";
  resume.disabled = !savedRecord || value === "loading";
  previous.disabled = value !== "ready" || route.page <= 1;
  next.disabled = value !== "ready" || route.page >= manifest.counts.pages;
}
async function readBounded(url, expectedBytes) {
  const response = await fetch(url, { credentials: "omit", cache: "no-store", redirect: "error" });
  if (!response.ok || response.redirected) throw Error("Source unavailable");
  const advertised = response.headers.get("content-length");
  const encoding = response.headers.get("content-encoding");
  if ((!encoding || encoding === "identity") && advertised !== null && (!/^\d+$/.test(advertised) || Number(advertised) !== expectedBytes)) throw Error("Source length mismatch");
  const reader = response.body?.getReader();
  if (!reader) throw Error("Source stream unavailable");
  const bytes = new Uint8Array(expectedBytes);
  let offset = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (offset + value.length > expectedBytes) throw Error("Source exceeds bound");
      bytes.set(value, offset);
      offset += value.length;
    }
  } catch (error) {
    await reader.cancel().catch(() => {
    });
    throw error;
  } finally {
    reader.releaseLock();
  }
  if (offset !== expectedBytes) throw Error("Source incomplete");
  return bytes;
}
async function chunkFor(descriptor) {
  if (chunkCache.has(descriptor.chunkId)) return chunkCache.get(descriptor.chunkId);
  const info = manifest.chunks.find((chunk) => chunk.id === descriptor.chunkId);
  const base = new URL(binding.path, import.meta.url);
  const request = readBounded(new URL(info.path, base), info.bytes).then((bytes) => verifyChunk(bytes, info, manifest));
  chunkCache.set(info.id, request);
  try {
    const chunk = await request;
    while (chunkCache.size > 12) chunkCache.delete(chunkCache.keys().next().value);
    return chunk;
  } catch (error) {
    if (chunkCache.get(info.id) === request) chunkCache.delete(info.id);
    throw error;
  }
}
async function unitFor(descriptor) {
  const chunk = await chunkFor(descriptor);
  const unit = chunk.units.find((value) => value.id === descriptor.id);
  if (!unit) throw Error("Owning source group unavailable");
  return unit;
}
function node2(tag, className, text3) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text3 !== void 0) element.textContent = text3;
  return element;
}
function renderUnit(unit, requestedPage) {
  const descriptor = manifest.units.find((value) => value.id === unit.id);
  const section = manifest.sections.find((value) => value.id === unit.sectionId);
  const article = node2("article", "source-group");
  article.dataset.groupId = unit.id;
  const heading = node2("h2", "group-heading", section.name.Latn);
  article.append(heading);
  const first = descriptor.pages[0], last = descriptor.pages.at(-1);
  article.append(node2("p", "group-context", `${binding.locator} ${first}${first === last ? "" : "–" + last} · Complete source group · ${unit.lines.length} lines`));
  if (descriptor.pages.length > 1) article.append(node2("p", "group-boundary", "This source group continues across page boundaries. All of its lines are shown together."));
  const text3 = node2("div", "source-lines");
  for (const line of unit.lines) {
    const row = node2("div", "source-line");
    row.dataset.requestedPage = String(line.page === requestedPage);
    const original = node2("p", "gurmukhi", line.text);
    original.lang = "pa-Guru";
    original.tabIndex = -1;
    original.dataset.sourceLineId = line.id;
    original.dataset.sourcePage = String(line.page);
    const locator = node2("span", "line-locator", `${binding.locator} ${line.page}${line.printedLine === null ? "" : " · line " + line.printedLine}`);
    row.append(original, locator);
    text3.append(row);
  }
  article.append(text3);
  appendLearning({ article, manifest, unit });
  const attribution = manifest.authors.find((value) => value.id === unit.authorId);
  if (attribution) {
    const detail = node2("details", "source-attribution");
    detail.dataset.sourceAuthorId = unit.authorId;
    detail.append(node2("summary", "", "Source attribution"));
    detail.append(node2("p", "", `${attribution.name.Latn} — as recorded by this digital source. This metadata is not a separate historical authorship finding.`));
    article.append(detail);
  }
  return article;
}
function refuse(message) {
  groups.replaceChildren();
  loadedUnits = [];
  route = null;
  $("source-page-label").textContent = "Reading unavailable";
  state("refused", message);
}
async function show(search, { scroll = false } = {}) {
  const current = ++sequence;
  groups.replaceChildren();
  loadedUnits = [];
  route = null;
  state("loading", "Checking the complete source groups for this reading…");
  try {
    const requested = parseRoute(search, manifest);
    const descriptors = unitsForPage(manifest, requested.page);
    const units2 = await Promise.all(descriptors.map(unitFor));
    if (current !== sequence) return;
    const focusUnit = requested.unitId ? units2.find((unit) => unit.id === requested.unitId) : null;
    if (focusUnit) lineForRoute(manifest, requested, focusUnit);
    const fragment = document.createDocumentFragment();
    for (const unit of units2) fragment.append(renderUnit(unit, requested.page));
    groups.replaceChildren(fragment);
    loadedUnits = units2;
    route = requested;
    pageInput.value = String(route.page);
    sectionInput.value = (focusUnit || units2[0]).sectionId;
    $("source-page-label").textContent = `${binding.locator} ${route.page} of ${manifest.counts.pages}`;
    document.title = `${binding.locator} ${route.page} · ${binding.title} · Gurbani Learning Library`;
    state("ready", `${units2.length} complete source ${units2.length === 1 ? "group" : "groups"}. Page labels follow the named digital edition.`);
    if (scroll || requested.lineId || requested.unitId) {
      const anchor = requested.lineId ? [...groups.querySelectorAll("[data-source-line-id]")].find((element) => element.dataset.sourceLineId === requested.lineId) : [...groups.querySelectorAll("[data-source-line-id]")].find((element) => Number(element.dataset.sourcePage) === route.page && (!requested.unitId || element.closest("[data-group-id]").dataset.groupId === requested.unitId));
      if (anchor) {
        anchor.scrollIntoView({ block: "start" });
        anchor.focus({ preventScroll: true });
      }
    }
  } catch {
    if (current !== sequence) return;
    refuse("This reading could not be verified. Check the page number and your connection, then choose Go. No partial source text is shown.");
  }
}
async function navigate(search) {
  try {
    const requested = parseRoute(search, manifest);
    const nextURL = new URL(location.href);
    nextURL.search = formatRoute(requested);
    nextURL.hash = "";
    if (nextURL.href !== location.href) history.pushState(null, "", nextURL);
    await show(nextURL.search, { scroll: true });
  } catch {
    ++sequence;
    refuse("That page or source location is not available in this edition. Enter a valid page number and choose Go.");
  }
}
async function loadSavedPlace() {
  const current = ++progressSequence;
  savedRecord = null;
  resume.disabled = true;
  try {
    const raw = localStorage.getItem(progressKey(manifest));
    if (raw === null) {
      progressStatus.textContent = "Save a place when you want to return to a line on this device.";
      return;
    }
    if (raw.length > 4096) throw Error("Saved record exceeds bound");
    const record = JSON.parse(raw), descriptor = progressUnit(record, manifest);
    const unit = await unitFor(descriptor);
    validateProgress(record, manifest, unit);
    if (current !== progressSequence) return;
    savedRecord = record;
    progressStatus.textContent = `Saved place: ${binding.locator} ${record.page}. Resume opens the same source line.`;
    resume.disabled = root.dataset.sourceState === "loading";
  } catch {
    if (current !== progressSequence) return;
    progressStatus.textContent = "The saved place cannot be matched to this edition. It has been kept unchanged. You can continue reading or explicitly save a new place.";
  }
}
$("source-page-form").addEventListener("submit", (event) => {
  event.preventDefault();
  if (manifest) void navigate("?page=" + encodeURIComponent(pageInput.value));
});
previous.addEventListener("click", () => {
  if (route) void navigate("?page=" + (route.page - 1));
});
next.addEventListener("click", () => {
  if (route) void navigate("?page=" + (route.page + 1));
});
sectionInput.addEventListener("change", () => {
  if (!manifest) return;
  const unit = manifest.units.find((value) => value.sectionId === sectionInput.value);
  if (unit) void navigate(formatRoute({ page: unit.pages[0], unitId: unit.id, lineId: null }));
});
window.addEventListener("popstate", () => {
  if (manifest) void show(location.search, { scroll: true });
});
save.addEventListener("click", () => {
  if (!route || root.dataset.sourceState !== "ready") return;
  try {
    const elements = [...groups.querySelectorAll("[data-source-line-id]")];
    const top = Math.max(0, $("source-reading-actions").getBoundingClientRect().bottom);
    const visible = elements.find((element) => {
      const rect = element.getBoundingClientRect();
      return rect.bottom > top && rect.top < innerHeight;
    });
    const anchor = visible || elements.find((element) => element.dataset.sourceLineId === route.lineId) || elements.find((element) => Number(element.dataset.sourcePage) === route.page);
    const unit = loadedUnits.find((value) => value.id === anchor.closest("[data-group-id]").dataset.groupId);
    const line = unit.lines.find((value) => value.id === anchor.dataset.sourceLineId);
    const record = makeProgress(manifest, unit, line, (/* @__PURE__ */ new Date()).toISOString());
    localStorage.setItem(progressKey(manifest), JSON.stringify(record));
    ++progressSequence;
    savedRecord = record;
    resume.disabled = false;
    progressStatus.textContent = `Place saved at ${binding.locator} ${record.page} on this device.`;
  } catch {
    progressStatus.textContent = "Your place could not be saved on this device. Reading is still available.";
  }
});
resume.addEventListener("click", async () => {
  if (!savedRecord || !manifest) return;
  const record = savedRecord, navigationAtStart = sequence, progressAtStart = progressSequence;
  const stillCurrent = () => navigationAtStart === sequence && progressAtStart === progressSequence && savedRecord === record;
  try {
    const unit = await unitFor(progressUnit(record, manifest));
    validateProgress(record, manifest, unit);
    if (!stillCurrent()) return;
    await navigate(formatRoute({ page: record.page, unitId: record.unitId, lineId: record.lineId }));
  } catch {
    if (!stillCurrent()) return;
    savedRecord = null;
    resume.disabled = true;
    progressStatus.textContent = "This saved source line is unavailable. The stored record has been kept unchanged.";
  }
});
function syncPreviewAppearance() {
  const dark = window.GLP_APPEARANCE.get() === 'amrit';
  root.dataset.theme = dark ? 'dark' : 'light';
  $('source-theme').setAttribute('aria-pressed', String(dark));
  $('source-theme').textContent = dark ? 'Day appearance' : 'Night appearance';
}
$('source-theme').addEventListener('click', () => {
  window.GLP_APPEARANCE.set(window.GLP_APPEARANCE.get() === 'amrit' ? 'day' : 'amrit');
});
window.addEventListener('glp:appearance', syncPreviewAppearance);
syncPreviewAppearance();
$("source-size").addEventListener("change", (event) => {
  root.dataset.size = event.target.value;
});
async function start() {
  state("loading", "Opening the named digital edition…");
  try {
    if (!binding) throw Error("Unknown collection");
    manifest = await verifyManifest(await readBounded(new URL(binding.path, import.meta.url), binding.bytes), binding);
    for (const section of manifest.sections) {
      const option = node2("option", "", section.name.Latn);
      option.value = section.id;
      sectionInput.append(option);
    }
    pageInput.setAttribute("aria-label", binding.locator + " number");
    await show(location.search);
    await loadSavedPlace();
  } catch {
    refuse("This edition could not be opened and checked. Reconnect and reload to try again. No source text has been displayed.");
  }
}
void start();
