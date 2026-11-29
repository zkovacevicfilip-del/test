# Test rozsahů pro opravu jen vybraných aktů (video-kit/tools/fix_ranges.py, series/fix.sh, 29. 11. 2026).
#   python3 fix-ranges.py <cesta k fix_ranges.py>
# Akt dostane rezervu 1 s na obě strany, nepřeteče přes začátek ani konec videa, překrývající se rozsahy se spojí, neznámý akt = chyba.
import importlib.util, sys
spec = importlib.util.spec_from_file_location("fr", sys.argv[1]); fr = importlib.util.module_from_spec(spec); spec.loader.exec_module(fr)
tl = {"fps": 30, "frames": 600, "acts": [{"id": "hook", "start": 0, "end": 5}, {"id": "cube", "start": 5, "end": 10}, {"id": "air", "start": 10, "end": 15}, {"id": "cta", "start": 15, "end": 20}]}
bad = []
if fr.ranges(tl, ["hook"]) != [[0, 181]]: bad.append(f"začátek: {fr.ranges(tl, ['hook'])}")
if fr.ranges(tl, ["cta"]) != [[420, 600]]: bad.append(f"konec: {fr.ranges(tl, ['cta'])}")
if fr.ranges(tl, ["air", "cube"]) != [[120, 481]]: bad.append(f"spojení: {fr.ranges(tl, ['air', 'cube'])}")
if fr.ranges(tl, ["hook", "cta"]) != [[0, 181], [420, 600]]: bad.append(f"dva rozsahy: {fr.ranges(tl, ['hook', 'cta'])}")
try: fr.ranges(tl, ["nope"]); bad.append("neznámý akt prošel")
except SystemExit: pass
print("; ".join(bad) if bad else "rezerva 1 s, nepřeteče, spojí se, neznámý akt odmítnut"); sys.exit(1 if bad else 0)
