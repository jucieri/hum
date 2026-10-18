"""Run the Sleep v10 structural checks (checks.js) in headless Chromium.
Usage: python3 run_checks.py  (serves nothing itself; expects `python3 -m http.server 8770` in this folder)"""
import asyncio, json, sys
from playwright.async_api import async_playwright
SEEDS = [427, 11, 222, 1234, 3333, 4567, 5555, 7001, 8080, 9999]
# Fresh starts with each of the three star motifs, plus late starts at 25 and 45 minutes.
CASES = [(s, 0, 3000, i % 3) for i, s in enumerate(SEEDS)] + [(s, 1500, 1500, 0) for s in SEEDS] + [(s, 2700, 1500, 0) for s in SEEDS]
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto("http://localhost:8770/harness.html")
        ok = True
        for seed, off, sec, motif in CASES:
            r = await pg.evaluate("(c) => runChecks(c[0], { ageOffset: c[1], seconds: c[2], motif: c[3] })", [seed, off, sec, motif])
            ok &= r['pass']
            print(json.dumps({'seed': seed, 'ageOffset': off, 'motif': motif, 'pass': r['pass'], 'stats': r['stats'], 'failures': r['failures'][:3]}, ensure_ascii=False), flush=True)
        print('ALL PASS' if ok and not errs else 'FAIL', errs)
        await b.close()
asyncio.run(main())
