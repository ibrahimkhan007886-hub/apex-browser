# ONE-OFF correction 2026-11-28 (Worker 2, Round 36): patch.py line 79 wrote the
# header button with DOUBLE-backslash Python escapes (\\u2014 / \\u2b07), so the
# live index.html files got LITERAL "\u2014" / "\u2b07" text in the button markup —
# HTML does not interpret \u escapes, so the button would have rendered as
# "\u2b07 Exports" instead of "⬇ Exports". This script replaces those two literal
# sequences with the real UTF-8 characters (— U+2014, ⬇ U+2B07) in patch.py
# (so a future re-run is correct) and in both already-patched live builds.
# Fail-closed: each sequence must occur exactly once per file.
import sys

BS = chr(92)


def fix(path, pairs):
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    for old, new, label in pairs:
        n = src.count(old)
        if n == 0:
            assert new in src, "%s: neither escape nor fixed char for %s" % (path, label)
            print("ALREADY FIXED", path, label)
            continue
        assert n == 1, "%s: %s occurs %d times (want 1)" % (path, label, n)
        src = src.replace(old, new)
    with open(path, "w", encoding="utf-8") as f:
        f.write(src)
    print("FIXED", path)


def fix_button_line(path):
    # Only the hdrExports BUTTON markup line: \u2014 / \u2b07 are valid JS escapes
    # elsewhere in the file (144x in script strings) and must NOT be touched.
    with open(path, "r", encoding="utf-8") as f:
        src = f.read()
    lines = src.split("\n")
    hits = [k for k, ln in enumerate(lines) if 'id="hdrExports"' in ln and "<button" in ln]
    assert len(hits) == 1, "%s: hdrExports button lines=%d (want 1)" % (path, len(hits))
    k = hits[0]
    ln = lines[k]
    assert ln.count(BS + "u2014") == 1 and ln.count(BS + "u2b07") == 1, "%s: escapes not as expected in: %r" % (path, ln)
    lines[k] = ln.replace(BS + "u2014", "\u2014").replace(BS + "u2b07", "\u2b07")
    with open(path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    print("FIXED", path, "button line")


fix("/home/hatch/workspace/apex-agents/export-circle/patch.py", [
    (BS + BS + "u2014", "\u2014", "patch.py em-dash escape"),
    (BS + BS + "u2b07", "\u2b07", "patch.py down-arrow escape"),
])
for build in ("apex-admin-build", "apex-team-build"):
    fix_button_line("/home/hatch/workspace/your_files/%s/index.html" % build)
print("ESCAPE FIX OK")
