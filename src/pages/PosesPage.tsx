import { Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { Link, useLocation, useNavigationType, useSearchParams } from "react-router";
import { CATEGORIES } from "../content/schema";
import { Page } from "../Page";
import { usePoseContent } from "../poses/content";
import { categoryLabel, DIFFICULTY_LABELS, DIFFICULTY_NOTE } from "../poses/labels";
import { PoseImage } from "../poses/PoseImage";
import { filterPoses } from "../poses/search";

const DIFFICULTIES = [1, 2, 3] as const;

export function PosesPage() {
  const { poses } = usePoseContent();
  const [params, setParams] = useSearchParams();
  const location = useLocation();
  const navigationType = useNavigationType();
  const search = useRef<HTMLInputElement>(null);

  // The filters live in the URL. A value that is not a filter is ignored.
  const query = params.get("q") ?? "";
  const difficulty = DIFFICULTIES.find((level) => String(level) === params.get("difficulty"));
  const category = CATEGORIES.find((name) => name === params.get("category"));
  const shown = filterPoses(poses, { query, difficulty, category });

  // The browser owns the text while someone types. A link to this page, such as the Poses tab, changes it here.
  useEffect(() => {
    if (search.current && navigationType !== "REPLACE") search.current.value = query;
  }, [location.key, navigationType, query]);

  function update(changes: { q?: string; difficulty?: string; category?: string }) {
    const values = { q: search.current?.value ?? "", difficulty: String(difficulty ?? ""), category, ...changes };
    const filled = Object.entries(values).filter((entry): entry is [string, string] => Boolean(entry[1]?.trim()));
    setParams(filled, { replace: true, preventScrollReset: true });
  }

  function clear() {
    if (search.current) {
      search.current.value = "";
      search.current.focus();
    }
    setParams({}, { replace: true, preventScrollReset: true });
  }

  return (
    <Page heading="Poses" className="library">
      <search className="search-field">
        <Search size={20} strokeWidth={1.75} aria-hidden />
        <input
          ref={search}
          type="search"
          aria-label="Search poses"
          placeholder="Search poses"
          autoComplete="off"
          defaultValue={query}
          onChange={(event) => update({ q: event.target.value })}
        />
      </search>
      <div className="filters">
        <div role="group" aria-label="Difficulty" className="chip-row">
          <FilterChip
            label="All"
            selected={!difficulty && !category}
            onClick={() => update({ difficulty: "", category: "" })}
          />
          {DIFFICULTIES.map((level) => (
            <FilterChip
              key={level}
              label={DIFFICULTY_LABELS[level]}
              selected={level === difficulty}
              onClick={() => update({ difficulty: level === difficulty ? "" : String(level) })}
            />
          ))}
        </div>
        <div role="group" aria-label="Category" className="chip-row">
          {CATEGORIES.filter((name) => poses.some((pose) => pose.categories.includes(name))).map((name) => (
            <FilterChip
              key={name}
              label={categoryLabel(name)}
              selected={name === category}
              onClick={() => update({ category: name === category ? "" : name })}
            />
          ))}
        </div>
      </div>
      <p className="note">{DIFFICULTY_NOTE}</p>
      <p role="status" className="strong">
        {shown.length === 1 ? "1 pose" : `${shown.length} poses`}
      </p>
      {shown.length > 0 ? (
        <ul className="pose-grid">
          {shown.map((pose) => (
            <li key={pose.id}>
              <Link
                to={`/poses/${pose.id}`}
                state={{ library: `/poses${location.search}`, depth: 1 }}
                className="pose-tile"
              >
                <PoseImage pose={pose} kind="thumbnail" />
                <span className="pose-tile-text">
                  <span className="strong">{pose.name}</span>
                  <span lang="sa-Latn" className="sanskrit">
                    {pose.sanskritName}
                  </span>
                  <span className="chip">{DIFFICULTY_LABELS[pose.difficulty]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="card empty">
          <p>{query.trim() ? `No poses match "${query.trim()}".` : "No poses match these filters."}</p>
          <button type="button" className="button button-ghost" onClick={clear}>
            Clear filters
          </button>
        </div>
      )}
    </Page>
  );
}

function FilterChip({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className="chip chip-filter" aria-pressed={selected} onClick={onClick}>
      {label}
    </button>
  );
}
