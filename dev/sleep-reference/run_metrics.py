import asyncio, json, sys
from playwright.async_api import async_playwright
CASES = json.loads(sys.argv[1])
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page()
        errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
        await pg.goto("http://localhost:8770/harness.html")
        for c in CASES:
            r = await pg.evaluate("(c) => runCase(c[0], c[1], c[2], c[3], c[4] ?? 1)", c)
            print(json.dumps(r, ensure_ascii=False), flush=True)
        if errs: print("ERRORS", errs)
        await b.close()
asyncio.run(main())
