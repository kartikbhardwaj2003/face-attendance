# scripts/attendance_summary.py
import csv, collections, pathlib, datetime
p = pathlib.Path("data/attendance.csv")
if not p.exists():
    print("No attendance file found.")
    raise SystemExit
cnt = collections.Counter()
rows = []
with p.open(encoding="utf-8") as f:
    r = csv.DictReader(f)
    for row in r:
        cnt[row['name']] += 1
        rows.append(row)
print("Total records:", len(rows))
print("Counts per person:")
for name, c in cnt.most_common():
    print(f"  {name}: {c}")
# show last 5 entries
print("\\nLast 5 entries:")
for r in rows[-5:]:
    print(r)
