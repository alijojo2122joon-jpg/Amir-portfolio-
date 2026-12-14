"""Merge matching CSVs and send blank or repeated IDs to a review file."""
import argparse
import csv
from pathlib import Path

def audit(paths, key):
    headers, seen, clean, review = None, set(), [], []
    for path in paths:
        with path.open(encoding="utf-8-sig", newline="") as handle:
            rows = csv.DictReader(handle, strict=True)
            if not rows.fieldnames or key not in rows.fieldnames:
                raise ValueError(f"{path.name}: missing {key!r} column")
            if len(set(rows.fieldnames)) != len(rows.fieldnames):
                raise ValueError(f"{path.name}: column names must be unique")
            if headers is None:
                headers = rows.fieldnames
                if set(headers) & {"review_reason", "source_file", "source_line"}:
                    raise ValueError("Input contains reserved review column names")
            if headers != rows.fieldnames:
                raise ValueError(f"{path.name}: headers do not match the first CSV")
            for row in rows:
                if None in row or None in row.values():
                    raise ValueError(f"{path.name}:{rows.line_num}: incorrect number of fields")
                record_key = row[key].strip()
                if not record_key or record_key in seen:
                    review.append(dict(row, review_reason="duplicate_id" if record_key else "missing_id",
                                       source_file=path.name, source_line=rows.line_num))
                else:
                    row[key] = record_key
                    seen.add(record_key)
                    clean.append(row)
    return headers, clean, review

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("inputs", nargs="*", type=Path, default=[Path("batch_a.csv"), Path("batch_b.csv")])
    parser.add_argument("--key", default="id")
    parser.add_argument("--out", type=Path, default=Path("audit_output"))
    args = parser.parse_args()
    try:
        headers, clean, review = audit(args.inputs, args.key)
        args.out.mkdir(parents=True, exist_ok=True)
        outputs = [(args.out / "clean.csv", headers, clean),
                   (args.out / "review.csv", headers + ["review_reason", "source_file", "source_line"], review)]
        if any(path.exists() for path, _, _ in outputs):
            raise ValueError("Output already exists; choose an unused --out folder")
        for path, fields, records in outputs:
            with path.open("x", encoding="utf-8", newline="") as handle:
                writer = csv.DictWriter(handle, fieldnames=fields)
                writer.writeheader()
                writer.writerows(records)
    except (OSError, UnicodeError, csv.Error, ValueError) as error:
        parser.exit(2, f"Error: {error}\n")
    print(f"{len(clean)} clean records · {len(review)} flagged · {args.out}")

if __name__ == "__main__":
    main()
