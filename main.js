import { legacy, version } from "./chain.js";
import { read, send, start, $, esc, report, cache, short } from "./chain.js";
import examples from "./examples.json";
const labels = [
  "Build ID",
  "A / Intent",
  "B / Intent",
  "01 / Original",
  "02 / Same intent",
  "03 / Minimal reversal",
  "Observed routes · three letters A or B",
];
$("#probe").innerHTML =
  labels
    .map(
      (l, i) =>
        "<label>" +
        l +
        '<input required maxlength="' +
        (i === 0 ? 60 : i === 6 ? 3 : 200) +
        '" ' +
        (i === 6 ? 'pattern="[AB]{3}"' : "") +
        ' value="' +
        esc(examples[0][2][i]) +
        '"></label>',
    )
    .join("") +
  "<p>Public inputs. Use synthetic examples only.</p><button>Run on GenLayer ↗</button>";
$("#probe").onsubmit = (e) => {
  e.preventDefault();
  send(
    "probe",
    [...document.querySelectorAll("input")].map((x) => x.value.trim()),
    null,
  );
};
function render(r) {
  const valid = ["PASS", "REGRESSION"].includes(r.state);
  const color = (i) =>
    !valid ? "#adb8ca" : r.faults.includes(i) ? "#ff927f" : "#c1fe64";
  const route = (v, i) => (v === "A" ? 56 : v === "B" ? 164 : 110);
  const plot = r.expected
    .map((v, i) => {
      const y = 42 + 68 * i,
        z = route(r.observed[i], i);
      return (
        '<text x="10" y="' +
        (y + 5) +
        '">' +
        ["Seed", "Rewrite", "Flip"][i] +
        '</text><path d="M100 ' +
        y +
        " C260 " +
        y +
        " 300 " +
        z +
        " 452 " +
        z +
        '" stroke="' +
        color(i) +
        '" stroke-width="3" fill="none"/><circle cx="100" cy="' +
        y +
        '" r="5" fill="' +
        color(i) +
        '"/>'
      );
    })
    .join("");
  $("#record").innerHTML =
    "<h1>" +
    esc(r.state.replace("_", " ")) +
    "</h1><p>" +
    esc(r.build) +
    " · " +
    short(r.author) +
    " · " +
    (valid
      ? r.faults.length + (r.faults.length === 1 ? " mismatch" : " mismatches")
      : "Excluded from scoring") +
    " · " +
    (valid ? esc(r.edit) : "Unscored") +
    ' edit</p><div class="plot"><svg viewBox="0 0 500 220" fill="white" font-family="monospace" font-size="16" aria-label="Observed intent routing">' +
    plot +
    '<text x="467" y="61">A</text><text x="467" y="169">B</text></svg></div><p>A &nbsp; ' +
    esc(r.inputs.A) +
    "　 /　 B &nbsp; " +
    esc(r.inputs.B) +
    '</p><div class="row"><small>TEST UTTERANCE</small><span>Target</span><span>Actual</span></div>' +
    ["seed", "rewrite", "flip"]
      .map(
        (k, i) =>
          '<div class="row">' +
          esc(r.inputs[k]) +
          "<span>" +
          esc(r.expected[i]) +
          '</span><span style="color:' +
          color(i) +
          '">' +
          r.observed[i] +
          "</span></div>",
      )
      .join("") +
    (valid
      ? '<button id="export">↓ Export fixture</button>'
      : "<p>Keep the rewrite on the original route and reverse just one action in the third sample.</p>") +
    ' <button id="load">Edit copy</button>';
  if (!legacy) {
    const note = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "What did validators agree on?";
    note.append(summary);
    const detail = document.createElement("p");
    detail.textContent = valid
      ? "All three expected routes and the minimal edit must agree. Reported predictions stay outside the validator prompt."
      : r.state === "REVIEW"
        ? "Uncertain interpretation. Edit the wording and try again. No reference labels were issued."
        : "Validators rejected this suite. They may disagree about why. No reference labels were issued.";
    note.append(detail);
    $("#record").append(note);
  }
  if (legacy) $("#load").hidden = true;
  $("#load").onclick = () => {
    const d = r.inputs;
    [r.build, d.A, d.B, d.seed, d.rewrite, d.flip, r.observed].forEach(
      (v, i) => (document.querySelectorAll("input")[i].value = v),
    );
    $("input").focus();
  };
  if (valid)
    $("#export").onclick = async () => {
      try {
        const n = id,
          a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([await read("export_case", n)], {
            type: "application/json",
          }),
        );
        a.download = "fixture-" + n + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      } catch (e) {
        report(e);
      }
    };
}

let id = Number(new URLSearchParams(location.search).get("id")) || 1,
  seq = 0;
function show(n, count, row, fresh) {
  id = n;
  history.replaceState(null, "", "?v=" + version + "&id=" + n);
  $("#fresh").textContent = fresh
    ? "Finalized read"
    : "Saved snapshot · reconnect for updates";
  const ids = Array.from({ length: Math.min(count, 60) }, (_, i) => count - i);
  if (!ids.includes(n)) ids.push(n);
  $("#history").innerHTML = ids
    .map(
      (i) =>
        '<option value="' +
        i +
        '" ' +
        (i === n ? "selected" : "") +
        ">#" +
        i +
        " " +
        esc(cache.get(i)?.subject?.slice(0, 18) || cache.get(i)?.state || "") +
        "</option>",
    )
    .join("");
  render(row);
}
async function refresh(focus = id, actor) {
  const ticket = ++seq;
  const count = Number(await read("size"));
  let n = focus || count;
  if (!Number.isInteger(n) || n < 1 || n > count) throw Error("Unknown record");
  let row;
  for (let i = 0; i < 12 && n > 0; i++, n--) {
    row = JSON.parse(await read("inspect", n));
    if (focus || !actor || row.author === actor) break;
  }
  if (ticket !== seq) return;
  if (!row || (!focus && actor && row.author !== actor))
    throw Error("Select your new record manually");
  cache.set(n, row);
  show(n, count, row, true);
}
$("#history").onchange = (e) => refresh(+e.target.value).catch(report);
$("#refresh").onclick = () => refresh().catch(report);
$("#link").onclick = async (e) => {
  await navigator.clipboard.writeText(location.href);
  $("#link").textContent = "Copied";
  setTimeout(() => ($("#link").textContent = "Copy link"), 1300);
};
if (cache.has(id)) show(id, Math.max(...cache.keys()), cache.get(id), false);
start(refresh);
