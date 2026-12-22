#!/usr/bin/env python3
"""G10 CapCut/timing byte-identity check (Round 38, R37 baseline).
Extracts the 5 locked regions with the same method as prior rounds
(naive brace-match for functions; for+if span for the HOLD loop inside
buildWindows) and md5s them. Compares live builds vs a freeze dir.
Usage: python3 g10-verify.py <freeze-dir> [live-admin] [live-team]
Exit 0 = all 5 regions identical to freeze (buildWindows excluded here —
it is the authorized v2.3 change; check its md5 separately).
Round 38-fix (2026-11-28, user authorized): createCapCutDraft is ALSO an
authorized change now — M29 brand-video base audio (has_audio/volume) +
motion-only cover fallback + M30 Fade Out unmapped note. PASS iff it is the
authorized hash V2_CREATECAPCUTDRAFT below, NOT the freeze hash.
"""
import hashlib, sys, os

def bm(s, start):
    i = s.index('{', start); depth = 0
    for j in range(i, len(s)):
        if s[j] == '{': depth += 1
        elif s[j] == '}':
            depth -= 1
            if depth == 0: return s[start:j+1]
    raise ValueError('unbalanced braces')

def md5(x): return hashlib.md5(x.encode()).hexdigest()

def regions(build_dir):
    idx = open(os.path.join(build_dir, 'index.html')).read()
    main = open(os.path.join(build_dir, 'main.js')).read()
    out = {}
    out['buildWindows'] = md5(bm(idx, idx.index('function buildWindows')))
    i = idx.index('/* FIX 2026-11-26 (WAPCut-style HOLD — editor showed')
    k = idx.index('  for(var _hi=0;_hi<wins.length;_hi++){', i)
    ret = idx.index('  return wins;', i)
    out['HOLD-loop'] = md5(idx[k:ret])
    out['extendLastWindowToAudio'] = md5(bm(idx, idx.index('function extendLastWindowToAudio')))
    out['placeImageFile'] = md5(bm(idx, idx.index('function placeImageFile')))
    out['createCapCutDraft'] = md5(bm(main, main.index('function createCapCutDraft')))
    out['preflight(capcutVerifySceneTiming)'] = md5(bm(main, main.index('function capcutVerifySceneTiming')))
    return out

KNOWN_R38_FREEZE = {
    'buildWindows': 'fc10e34a783d6c08b21069cb7cbd9d9f',  # R47 (coordinator-pinned 2026-11-29): KNOWN tracks the CURRENT round's freeze — G10 is run with the R47 freeze as argv[1], whose buildWindows IS the authorized V7. V6 a53d88b1… was R45 (3-style split rule, MAXW 7); V7 changes MAXW 7->5, he/she/and target start+7->start+MAXW, NEW capital-word fallback ("I" excluded), rule3SplitAll loop, splitNoPunctUnit "I" exclusion, rule key r37->r35. The v2.3 hash 91011c28… is superseded; v2.3 behaviour is UNCHANGED for every non-rule-3 style.
    'HOLD-loop': '33bdced6b23ff8c6e15364e86cf445cf',
    'extendLastWindowToAudio': '1aa6189893f9d40c2e02d045496c7973',
    'placeImageFile': 'b67663f9c55a061b5b36643868050ab7',
    'createCapCutDraft': 'e8774a8850d57973920cd23e5d0ab64b',
    'preflight(capcutVerifySceneTiming)': '50b0eac6a74be57f131091ec15923528',
}
# (Round 38-fix: the freeze baseline is now the r38-fix freeze, whose
# buildWindows is already the v2.3 hash 91011c28… and whose createCapCutDraft
# is already the fix hash e8774a88… — the old KNOWN value 0d9e72e9… was the
# pre-fix r38 hash and made the sanity check fail on a correct freeze.
# Corrected by the R39 test worker 2026-11-28; live-vs-freeze comparison
# itself was already PASS for all 6 regions before this fix.)
# (Round 45: buildWindows is now the authorized V6 hash a53d88b1… — 3-style
# split rule (inkstickman + history + psychstickman): CLOSEW ternary 3/5,
# rule3Split() comma + he/she/and fallback, backward merge for 3 styles,
# status refresh on same-rule switch. V5 b7c288d0… was R44 Ink-only. The v2.3
# hash 91011c28… is superseded; v2.3 behaviour is UNCHANGED for every
# non-rule-3 style. Live-vs-freeze comparison was already PASS for all
# 6 regions before this pin update.)
# (Round 47: buildWindows is now the authorized V7 hash fc10e34a… — timecode
# rule v3 (user-locked 2026-11-29 15:17 PST): MAXW 7->5 for the 3 rule-3
# styles, he/she/and target start+MAXW, NEW capital-word fallback ("I"
# excluded), rule3SplitAll() loop, splitNoPunctUnit "I" exclusion, rule key
# r37->r35. V6 a53d88b1… was R45. v2.3 behaviour UNCHANGED for every
# non-rule-3 style. The checklist premise "buildWindows untouched → V6 stays"
# was wrong — G10 brace-matches the whole function, so V7 is required.)
V2_BUILDWINDOWS = '91011c28db5cb7097beb983fd323d46b'  # v2.3 (Round 38 M17): MIN 5s / close 5s / MAX 8s + SPLITW=3 comma halves + 8s fallback recursion; r37 hash beda296e… superseded
V6_BUILDWINDOWS = 'a53d88b10aeb19710efa17de7bbae4a9'  # R45 FINAL (2026-11-29, user-ordered split rule 14:01/14:04/14:05 PST): tcRule3() 3 styles, CLOSEW=_rule3?3:5 (dot-break), rule3Split() first-comma-after-3s + he/she/and-at-7s fallback (NO "her"), backward merge for 3 styles, status refresh on same-rule switch; V5 b7c288d0… was R44 Ink-only; v2.3 behaviour UNCHANGED for every non-rule-3 style
# (Round 49: buildWindows is now the authorized V8 hash c6c7fe75… — Spanish
# split words on BOTH rules (v3 + v2.3, closed lists only) + forced
# largest-gap split at each style's own MAX (5s v3 / 8s v2.3, queue loop in
# rule3SplitAll, comma-fail falls through to Steps 2-3-4, closeSent force-caps
# via forceCap) + rule-set change (v3: inkstickman/psychstickman/military/
# pixar/relationship; history MOVED OUT to v2.3). V7 fc10e34a… was R47.
# HOLD loop / extendLastWindowToAudio / placeImageFile / createCapCutDraft /
# preflight are UNCHANGED — timing code untouched, G10 lock holds.)
V8_BUILDWINDOWS = 'ab860c498e0d50fd49c7e0dbeb7759fa'  # R49 FINAL (2026-11-30, user-ordered Spanish split words + forced split + rule-set change): tcRule3 5 styles (inkstickman, psychstickman, military, pixar, relationship; history OUT to v2.3), 14 Spanish literal appends (SUBJ3/VERB3/HANG3/STARTERS2/CONJ2C/PRON2C/SUBJ2C/VERB2C/HANG2C/SUB/COORD/PRON/PRED/SUBJ), forcedSplit(s,maxW) + forceCap(pieces,maxW) helpers, comma-fail fall-through, rule3SplitAll queue loop (re-splits ANY piece > MAXW, first halves included), closeSent force-cap at 8s + force-cap of rule-3 pieces; V7 fc10e34a… was R47 (MAXW 5, 3 styles, fail-closed); v2.3 behaviour UNCHANGED for every non-rule-3 style except Spanish lists + forced cap. REVISED 2026-11-30 (probe adjudication, 2nd): (a) forcedSplit pick() now compares gaps ROUNDED to 10ms (Math.round(gap*100)) — with even-spaced synthetic timings the raw gaps differed only by float noise (~1e-13), so "largest gap" was decided by noise instead of the distance tie-break the design intends; real Groq gaps differ by >>10ms so real-transcript behaviour is unchanged. (b) PRECEDENCE FIX: Step 4 forced split REMOVED from rule3Split (it preempted commaSplitSentence in closeSent — R47 LONG split at the comma [3.80, 4.55] via commaSplitSentence because rule3Split returned null; R49 forced [4.90, 3.45] instead). rule3Split now returns null when no clean split qualifies (R47 behaviour); the guarantee lives in closeSent, which force-caps any rule-3 piece still > MAXW and any whole sentence still > MAXW via the v2.3 branch. Previous V8 abcf8b58… (pre-precedence-fix) and c6c7fe75… (pre-rounding) superseded same-day.
V2_CREATECAPCUTDRAFT = 'e8774a8850d57973920cd23e5d0ab64b'  # Round 38-fix (M29+M30, 2026-11-28, user authorized): brand-video base audio (has_audio _baseAud + segment volume _baseVol, gated on args.brandVideo) + motion-only cover fallback (1-frame grab, else cover '') + Fade Out honest unmapped note; r38-freeze hash 0d9e72e9… superseded. Diff vs freeze is exactly 24 added / 5 removed lines, all inside createCapCutDraft.

def main():
    freeze = sys.argv[1]
    admin = sys.argv[2] if len(sys.argv) > 2 else '/home/hatch/workspace/your_files/apex-admin-build'
    team = sys.argv[3] if len(sys.argv) > 3 else '/home/hatch/workspace/your_files/apex-team-build'
    fr = regions(os.path.join(freeze, 'admin'))
    frt = regions(os.path.join(freeze, 'team'))
    fails = 0
    for label, d in [('live-admin', admin), ('live-team', team)]:
        r = regions(d)
        print('---', label)
        for k, v in r.items():
            fz = fr[k] if 'admin' in label else frt[k]
            # buildWindows is the AUTHORIZED R49 change: PASS iff it is the v8 hash.
            # createCapCutDraft is the AUTHORIZED Round 38-fix change: PASS iff it
            # is the fix hash (M29 base audio + cover fallback + M30 fadeout note).
            if k == 'buildWindows':
                ok = (v == V8_BUILDWINDOWS)
            elif k == 'createCapCutDraft':
                ok = (v == V2_CREATECAPCUTDRAFT)
            else:
                ok = (v == fz)
            print(('PASS ' if ok else 'FAIL ') + k + ' ' + v + (' (== freeze)' if v == fz else (' (== v8 authorized)' if k == 'buildWindows' and v == V8_BUILDWINDOWS else (' (== R38-fix authorized)' if k == 'createCapCutDraft' and v == V2_CREATECAPCUTDRAFT else ' (!= freeze ' + fz + ')'))))
            if not ok: fails += 1
    print('--- known r38-freeze hashes (sanity)')
    for k, v in KNOWN_R38_FREEZE.items():
        print(('PASS ' if fr[k] == v else 'FAIL ') + k + ' freeze=' + fr[k] + ' known-r38-freeze=' + v)
        if fr[k] != v: fails += 1
    print('--- buildWindows v8 (authorized change)')
    for label, d in [('live-admin', admin), ('live-team', team)]:
        v = regions(d)['buildWindows']
        ok = v == V8_BUILDWINDOWS
        print(('PASS ' if ok else 'FAIL ') + label + ' buildWindows=' + v)
        if not ok: fails += 1
    print('--- createCapCutDraft R38-fix (authorized change)')
    for label, d in [('live-admin', admin), ('live-team', team)]:
        v = regions(d)['createCapCutDraft']
        ok = v == V2_CREATECAPCUTDRAFT
        print(('PASS ' if ok else 'FAIL ') + label + ' createCapCutDraft=' + v)
        if not ok: fails += 1
    print(('GO — all G10 regions as expected' if fails == 0 else 'NO-GO — %d mismatch(es)' % fails))
    sys.exit(1 if fails else 0)

if __name__ == '__main__':
    main()
