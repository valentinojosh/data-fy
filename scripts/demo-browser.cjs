const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8765');
const output = path.resolve(process.argv[3] || 'demo-captures');
const verifyOnly = process.argv.includes('--verify-only');
assert.equal(origin.protocol, 'http:');
assert.equal(origin.hostname, '127.0.0.1');
assert.equal(origin.href, origin.origin + '/');

const banner = 'Demonstration — Fictional Account Data';
const desktopSize = {width: 1440, height: 900};
const mobileSize = {width: 390, height: 844};
const network = {requests: 0, dashboardResponses: 0, blocked: [], pageErrors: []};
let driverVersion;
const heading = (page, name) => page.getByRole('heading', {name, exact: true});
const button = (page, name) => page.getByRole('button', {name, exact: true});

async function localContext(browser, viewport, extra = {}) {
    const context = await browser.newContext({
        viewport, deviceScaleFactor: 1, serviceWorkers: 'block', reducedMotion: 'reduce', ...extra
    });
    await context.route('**/*', route => {
        const url = new URL(route.request().url());
        if (url.origin !== origin.origin) {
            network.blocked.push(url.origin);
            return route.abort('blockedbyclient');
        }
        return route.continue();
    });
    context.on('request', () => network.requests++);
    context.on('response', response => {
        if (new URL(response.url()).pathname.startsWith('/api/demo/') && response.ok()) {
            network.dashboardResponses++;
        }
    });
    context.on('page', page => {
        page.setDefaultTimeout(8000);
        page.on('pageerror', failure => network.pageErrors.push(String(failure)));
    });
    return context;
}

async function enter(page) {
    const home = await page.goto(origin.href);
    assert.equal(home.status(), 200);
    assert.match(home.headers()['content-security-policy'], /connect-src 'self'/);
    await page.getByText(banner, {exact: true}).waitFor();
    const result = page.waitForResponse(response => response.url().endsWith('/api/demo/established/data'));
    await page.getByRole('link', {name: 'Open demonstration'}).click();
    const response = await result;
    assert.equal(response.status(), 200);
    assert.equal(response.headers()['cache-control'], 'no-store');
    assert.equal(response.request().headers().authorization, undefined);
    const dashboard = await response.json();
    assert.equal(dashboard.topSixGenres.Instrumental, 72);
    assert.ok(Math.abs(dashboard.minutes - 21247.2) < 0.02);
    await heading(page, 'Top Genres').waitFor();
    await page.locator('.apexcharts-svg').waitFor();
    await assertVisibleBanner(page);
}

async function assertVisibleBanner(page) {
    const label = page.getByText(banner, {exact: true});
    const box = await label.boundingBox();
    assert.ok(box && box.y >= 0 && box.y + box.height <= page.viewportSize().height);
}

async function checkLayout(page) {
    const layout = await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map(img => img.decode().catch(() => {})));
        return {
            horizontalOverflow: document.documentElement.scrollWidth > window.innerWidth + 1,
            ganacheLoaded: Array.from(document.fonts).some(font => font.family === 'Ganache' && font.status === 'loaded'),
            missingArt: Array.from(document.querySelectorAll('.media-artwork')).some(img => img.naturalWidth === 0)
        };
    });
    assert.deepEqual(layout, {horizontalOverflow: false, ganacheLoaded: true, missingArt: false});
    await assertVisibleBanner(page);
}

async function screenshot(page, name) {
    if (!verifyOnly) {
        await checkLayout(page);
        await page.screenshot({path: path.join(output, name), animations: 'disabled'});
    }
}

async function changeScenario(page, scenario, account) {
    const result = page.waitForResponse(response => response.url().endsWith('/api/demo/' + scenario + '/data'));
    await page.getByLabel('Account scenario').selectOption(scenario);
    assert.equal((await result).status(), 200);
    await page.getByText(account, {exact: true}).waitFor();
}

async function verifyDesktop(browser) {
    const context = await localContext(browser, desktopSize);
    const page = await context.newPage();
    await enter(page);
    await checkLayout(page);
    await screenshot(page, 'data-fy-top-genres.png');

    await button(page, 'Top Artists').click();
    await page.getByText('1. Luma Wren', {exact: true}).waitFor();
    await screenshot(page, 'data-fy-top-artists.png');
    await button(page, '6 months').focus();
    await page.keyboard.press('Enter');
    await page.getByText('1. Sora Flint', {exact: true}).waitFor();
    assert.equal(await button(page, '6 months').getAttribute('aria-pressed'), 'true');

    await button(page, 'Top Tracks').click();
    await page.getByRole('rowheader', {name: /^1\. Signs of Spring/}).waitFor();
    await screenshot(page, 'data-fy-top-tracks.png');
    await button(page, '1 year').click();
    await page.getByRole('rowheader', {name: /^1\. A Window Left Open/}).waitFor();

    await button(page, 'Listening Summary').click();
    await page.getByText('21,247', {exact: true}).waitFor();
    await page.getByText('About 354.1 hours', {exact: true}).waitFor();
    await heading(page, 'Recommended tracks').waitFor();
    await button(page, 'Learn something').click();
    await page.getByText('Try a lesson in a language you want to practice.', {exact: true}).waitFor();
    await screenshot(page, 'data-fy-listening-summary.png');

    await changeScenario(page, 'sparse', 'Iona Rill');
    await button(page, 'Top Artists').click();
    assert.equal(await page.getByRole('row').count(), 1);
    await changeScenario(page, 'empty', 'Tavi Dune');
    await page.getByText('No genres to rank yet.', {exact: true}).waitFor();
    await button(page, 'Listening Summary').click();
    await page.getByText('Not enough ranked tracks to calculate an estimate.', {exact: true}).waitFor();
    await changeScenario(page, 'partial', 'Lin Vale');
    await page.getByText('Genre rankings are unavailable.', {exact: true}).waitFor();
    await button(page, 'Top Tracks').click();
    await button(page, '6 months').click();
    await page.getByText('Track rankings are unavailable.', {exact: true}).waitFor();
    await button(page, '4 weeks').click();
    await page.getByRole('rowheader', {name: /^1\. Signs of Spring/}).waitFor();

    await page.goto(origin.origin + '/dash?scenario=zero');
    await button(page, 'Listening Summary').click();
    await page.getByText('About 0 hours', {exact: true}).waitFor();

    await page.goto(origin.origin + '/dash?scenario=malformed');
    await button(page, 'Listening Summary').click();
    await page.getByText('The listening estimate is unavailable.', {exact: true}).waitFor();

    await page.goto(origin.origin + '/dash?scenario=denied');
    await heading(page, 'Access unavailable').waitFor();
    await screenshot(page, 'data-fy-oauth-error.png');
    await page.getByRole('link', {name: 'Go home'}).click();
    await page.getByRole('link', {name: 'Open demonstration'}).waitFor();

    const pathPattern = '**/api/demo/established/data';
    await page.route(pathPattern, route => route.fulfill({json: []}));
    await page.getByRole('link', {name: 'Open demonstration'}).click();
    await heading(page, 'Dashboard unavailable').waitFor();
    await page.getByText('The dashboard received an unexpected response.', {exact: true}).waitFor();
    await page.unroute(pathPattern);
    await button(page, 'Try again').click();
    await heading(page, 'Top Genres').waitFor();

    await page.route('**/demo-art/0.svg', route => route.fulfill({status: 404, body: ''}));
    await button(page, 'Top Artists').click();
    await page.locator('.media-placeholder').waitFor();
    await page.unroute('**/demo-art/0.svg');

    await button(page, 'Exit demonstration').click();
    await page.getByRole('link', {name: 'Open demonstration'}).waitFor();
    assert.deepEqual(await page.evaluate(() => [localStorage.length, sessionStorage.length]), [0, 0]);
    await context.close();
}

async function verifyMobile(browser) {
    const context = await localContext(browser, mobileSize, {isMobile: true, hasTouch: true});
    const page = await context.newPage();
    await enter(page);
    await checkLayout(page);
    await screenshot(page, 'data-fy-mobile-dashboard.png');
    await button(page, 'Listening Summary').click();
    await page.getByText('About 354.1 hours', {exact: true}).waitFor();
    await button(page, 'Faith-based learning').click();
    await page.getByText('Set aside a few minutes for reading or reflection.', {exact: true}).waitFor();
    await checkLayout(page);
    await context.close();
}

async function record(browser) {
    const videoDir = path.join(output, '.recording');
    const context = await localContext(browser, desktopSize, {
        recordVideo: {dir: videoDir, size: {width: 1280, height: 800}}
    });
    const page = await context.newPage();
    try {
        await page.goto(origin.href);
        await assertVisibleBanner(page);
        await page.waitForTimeout(2200);
        await page.getByRole('link', {name: 'Open demonstration'}).click();
        await page.locator('.apexcharts-svg').waitFor();
        await page.waitForTimeout(3400);
        await button(page, 'Top Artists').click();
        await page.waitForTimeout(2300);
        await button(page, '6 months').click();
        await page.getByText('1. Sora Flint', {exact: true}).waitFor();
        await page.waitForTimeout(3000);
        await button(page, 'Top Tracks').click();
        await page.waitForTimeout(2600);
        await button(page, 'Listening Summary').click();
        await page.getByText('About 354.1 hours', {exact: true}).waitFor();
        await page.waitForTimeout(4000);
        await button(page, 'Learn something').click();
        await page.waitForTimeout(4900);
        await assertVisibleBanner(page);
    } finally {
        await context.close();
    }
    const video = page.video();
    await video.saveAs(path.join(output, 'data-fy-demonstration.webm'));
    await video.delete();
    await fs.rmdir(videoDir);
}

(async () => {
    await fs.mkdir(output, {recursive: true});
    const browser = await chromium.launch({channel: 'msedge', headless: true, args: ['--disable-background-networking']});
    driverVersion = browser.version();
    try {
        await verifyDesktop(browser);
        await verifyMobile(browser);
        if (!verifyOnly) {
            await record(browser);
        }
        assert.deepEqual(network.blocked, []);
        assert.deepEqual(network.pageErrors, []);
        assert.ok(network.dashboardResponses >= 9);
        const evidence = {browser: driverVersion, desktopSize, mobileSize, verifyOnly, ...network};
        await fs.writeFile(path.join(output, 'browser-verification.json'), JSON.stringify(evidence, null, 2));
        console.log(JSON.stringify(evidence, null, 2));
    } finally {
        await browser.close();
    }
})().catch(failure => {
    console.error(failure);
    process.exitCode = 1;
});
