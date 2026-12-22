/* Genereaza supabase/apply_all.sql prin concatenarea, in ordine, a migratiilor
   pe care README.md le recomanda pentru o baza de date noua. Fiecare fisier
   isi pastreaza propriul begin;...commit; (tranzactii separate, secventiale),
   deci rezultatul poate fi lipit si rulat dintr-o singura data in SQL Editor.

   Sursa de adevar ramane fiecare fisier individual - README.md explica de ce
   ordinea asta (nu alfabetica simpla) conteaza. Acesta e doar o comoditate,
   ca sa nu mai existe loc pentru "am rulat unele fisiere, nu toate, in ordine
   gresita, in alt tab" - vezi tasks/lessons.md L07.

   Adauga o migratie noua in FILES de mai jos, apoi ruleaza:
     node scripts/build-apply-all.js
*/

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT_FILE = path.join(ROOT, "supabase", "apply_all.sql");

// Ordinea recomandata pentru o baza de date noua, per supabase/README.md.
// Cele patru migrari 20260813_* si cele doua 20260824_* lipsesc INTENTIONAT:
// sunt istorice si 00000000_baseline_schema.sql contine deja coloanele lor.
// Raman in supabase/ doar pentru o baza veche care trebuie adusa la zi.
const FILES = [
  "00000000_baseline_schema.sql",
  "20260903_01_verse_answer_key.sql",
  "20260903_02_server_verified_events.sql",
  "20260903_03_grant_authenticated.sql",
  "20260903_04_fix_score_race_condition.sql",
  "20260904_05_lock_down_anon_execute.sql",
  "20260907_01_backfill_event_page_index.sql",
  "20260907_02_fix_completed_page_count_baseline.sql",
  "20261024_01_streak_day_starts_at_03.sql",
  "20261029_01_chapter_pages.sql",
  "20261110_01_epistle_answer_key.sql",
  "20261110_02_reading_categories.sql",
  "20261110_03_citim_catalog_epistles.sql",
  "20261111_01_events_scores_fk_cascade.sql",
  "20261111_02_account_display_names.sql",
  "20261117_01_revoke_internal_function_execute.sql",
  "20261117_02_revoke_validate_citim_event_insert.sql",
  "20261119_01_harden_names_and_table_grants.sql",
  "20261119_02_event_rate_limit.sql",
  "20261125_01_epistle_options.sql",
  "20261126_01_epistle_curated_answers.sql",
  "20261127_01_samuel_fixes.sql",
  "20261216_01_points_today.sql",
  "20261219_01_quiz_progress.sql",
  "20261219_02_quiz_mistakes.sql",
  "20261219_03_quiz_reviews.sql",
  "20261221_01_reading_state.sql",
  "20261222_01_quiz_points.sql",
  "20261222_02_names_with_diacritics.sql",
];

function main() {
  // Folosim / și în comentarii, ca bundle-ul să fie identic pe Windows și CI.
  const relFiles = FILES.map((f) => `supabase/${f}`);

  const header = [
    "-- APLICARE COMBINATA - GENERAT AUTOMAT de scripts/build-apply-all.js, nu edita direct.",
    "-- Regenereaza cu: node scripts/build-apply-all.js",
    "--",
    "-- Concatenarea, in ordine, a fisierelor de mai jos. Fiecare are propriul",
    "-- begin;...commit; (tranzactii separate, secventiale), deci scriptul poate",
    "-- fi lipit si rulat dintr-o singura data in SQL Editor.",
    "--",
    "-- Sursa de adevar ramane fiecare fisier individual din supabase/ - README.md",
    "-- descrie de ce ordinea asta si nu alfabetica simpla. Fisierul asta e doar o",
    "-- comoditate ca sa nu mai existe loc pentru \"am rulat unele, nu toate, in",
    "-- ordine gresita, in alt proiect\" - vezi tasks/lessons.md L07.",
    "--",
    "-- Pentru o baza noua sau pentru proiectul anterior activarii categoriilor.",
    "-- Dupa activarea categoriilor se aplica doar migrarile incrementale noi.",
    "-- Garda de mai jos refuza reaplicarea istoricului pe o baza cu categorii.",
    "--",
    "-- Inainte sa rulezi: confirma ca esti pe proiectul corect (bara de adrese a",
    "-- dashboard-ului trebuie sa contina codul din SUPABASE_URL din js/config.js).",
    "--",
    "-- Fisiere incluse, in aceasta ordine:",
    ...relFiles.map((f) => `--   ${f}`),
    "",
    "",
  ].join("\n");

  const parts = [header, [
    "do $category_bundle_guard$",
    "begin",
    "  if to_regclass('public.reading_profiles') is not null then",
    "    raise exception 'Reading categories are already enabled. Apply only incremental migrations; replaying the historical bundle would replace route-aware cycle rules.';",
    "  end if;",
    "end;",
    "$category_bundle_guard$;",
    "",
  ].join("\n")];
  for (const rel of relFiles) {
    const filePath = path.join(ROOT, rel);
    if (!fs.existsSync(filePath)) {
      console.error(`Lipseste: ${rel}`);
      process.exit(1);
    }
    const content = fs.readFileSync(filePath, "utf8").replace(/\r\n/g, "\n").trimEnd();
    parts.push("-- " + "=".repeat(76));
    parts.push(`-- ${rel}`);
    parts.push("-- " + "=".repeat(76));
    parts.push("");
    parts.push(content);
    parts.push("");
    parts.push("");
  }

  const output = parts.join("\n");
  if (process.argv.includes("--check")) {
    const existing = fs.existsSync(OUT_FILE)
      ? fs.readFileSync(OUT_FILE, "utf8").replace(/\r\n/g, "\n")
      : "";
    if (existing !== output) {
      console.error("supabase/apply_all.sql nu este actualizat. Ruleaza node scripts/build-apply-all.js.");
      process.exit(1);
    }
    console.log("apply_all.sql corespunde migratiilor sursa.");
    return;
  }
  fs.writeFileSync(OUT_FILE, output, "utf8");
  console.log(`Scris ${path.relative(ROOT, OUT_FILE)}: ${relFiles.length} fisiere combinate.`);
}

main();
