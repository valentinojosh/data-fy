const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const {chromium} = require(process.env.PLAYWRIGHT_PACKAGE || 'playwright');

const args = process.argv.slice(2);
const [url = 'http://127.0.0.1:8765', directory = 'demo-captures'] = args.filter(arg => !arg.startsWith('--'));
const origin = new URL(url);
const output = path.resolve(directory);
const verifyOnly = args.includes('--verify-only');
const recordVideo = !verifyOnly && args.includes('--record-video');
assert.equal(origin.protocol, 'http:');
assert.equal(origin.hostname, '127.0.0.1');
assert.equal(origin.href, origin.origin + '/');

const banner = 'Demonstration — Fictional Account Data';
const desktopSize = {width: 1440, height: 900};
const mobileSize = {width: 390, height: 844};
const network = {requests: 0, dashboardResponses: 0, blocked: [], pageErrors: []};
const views = ['Top Genres', 'Top Artists', 'Top Tracks', 'Listening Summary'];
const measuredControls = {};
const measuredGauges = [];
const verifiedDailyDurations = [];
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

async function screenshot(page, name, options = {}) {
    if (!verifyOnly) {
        await checkLayout(page);
        await page.screenshot({path: path.join(output, name), animations: 'disabled', ...options});
    }
}

async function changeScenario(page, scenario, account) {
    const result = page.waitForResponse(response => response.url().endsWith('/api/demo/' + scenario + '/data'));
    await page.getByLabel('Account scenario').selectOption(scenario);
    assert.equal((await result).status(), 200);
    await page.getByText(account, {exact: true}).waitFor();
}

async function verifyDailyDuration(page, scenario, expected) {
    const daily = page.locator('.estimate-daily');
    if (expected === null) {
        assert.equal(await daily.count(), 0);
    } else {
        await page.getByText('Estimated daily listening: ' + expected, {exact: true}).waitFor();
        assert.equal(await daily.evaluate(line => line.previousElementSibling?.className), 'estimate-hours');
    }
    verifiedDailyDurations.push({scenario, duration: expected});
}

async function measureControls(page, scenario, view) {
    await page.evaluate(() => window.scrollTo(0, 0));
    assert.equal(await page.evaluate(() => scrollY), 0);
    const controls = [
        ['Fictional account label', page.locator('.demo-account span')],
        ['Account name', page.locator('.demo-account strong')],
        ['Scenario selector', page.getByLabel('Account scenario')],
        ['Customize', heading(page, 'Customize')],
        ...views.map(name => [name, button(page, name)])
    ];
    const positions = {};
    for (const [name, locator] of controls) {
        const box = await locator.boundingBox();
        assert.ok(box, scenario + ': missing ' + name);
        positions[name] = {x: box.x, y: box.y};
    }
    const existing = measuredControls[scenario] ??= {};
    for (const [name, prior] of Object.entries(existing['Top Genres'] ?? positions)) {
        assert.ok(Math.abs(prior.x - positions[name].x) <= 2 && Math.abs(prior.y - positions[name].y) <= 2,
            [scenario, view, name, 'moved from', JSON.stringify(prior), 'to', JSON.stringify(positions[name])].join(' '));
    }
    existing[view] = positions;
}

async function checkAllViews(page, scenario) {
    for (const view of views) {
        await button(page, view).click();
        await heading(page, view).waitFor();
        await measureControls(page, scenario, view);
    }
    await button(page, 'Top Genres').click();
}

async function verifyGauge(page, minutes, color) {
    const gauge = page.getByRole('meter', {name: 'Listening awareness gauge'});
    const shape = gauge.locator('.apexcharts-radialbar-slice-0');
    await shape.waitFor({state: 'attached'});
    const [max, value, valueText, drawn] = await Promise.all([
        gauge.getAttribute('aria-valuemax'),
        gauge.getAttribute('aria-valuenow'),
        gauge.getAttribute('aria-valuetext'),
        shape.evaluate(arc => ({
            angle: Number(arc.getAttribute('data:angle')),
            series: Number(arc.getAttribute('data:value')),
            color: getComputedStyle(arc).stroke,
            length: arc.getTotalLength()
        }))
    ]);
    assert.equal(max, '25000');
    assert.equal(valueText, new Intl.NumberFormat('en', {maximumFractionDigits: 0}).format(minutes) +
        ' estimated minutes on a 25,000-minute reference');
    assert.ok(Math.abs(Number(value) - Math.min(minutes, 25000)) < 0.02);
    const percent = Math.min(minutes / 25000, 1) * 100;
    assert.ok(Math.abs(drawn.series - percent) < 0.02);
    assert.equal(drawn.angle, Math.round(percent * 1.8));
    assert.equal(drawn.color, color);
    assert.ok(minutes ? drawn.length > 0 : drawn.length < 1);
    measuredGauges.push({minutes, ...drawn});
}

async function verifyGaugeBoundaries(browser) {
    const context = await localContext(browser, desktopSize);
    const page = await context.newPage();
    const fixtureUrl = origin.origin + '/api/demo/established/data';
    const fixture = await (await page.request.get(fixtureUrl)).json();
    let estimate;
    // Inject individual fictional amounts into the actual UI to exercise the SVG boundaries.
    await page.route(fixtureUrl, route => route.fulfill({json: {...fixture, minutes: estimate}}));
    for (const [minutes, color, daily] of [
        [2500, 'rgb(43, 146, 76)', '7 minutes'], [5000, 'rgb(55, 151, 77)', '14 minutes'],
        [12500, 'rgb(190, 146, 15)', '34 minutes'], [17500, 'rgb(223, 116, 40)', '48 minutes'],
        [20000, 'rgb(211, 68, 49)', '55 minutes'], [25000, 'rgb(156, 35, 46)', '1 hour 8 minutes'],
        [50000, 'rgb(156, 35, 46)', '2 hours 17 minutes']
    ]) {
        estimate = minutes;
        await page.goto(origin.origin + '/dash?scenario=established');
        await button(page, 'Listening Summary').click();
        await verifyGauge(page, minutes, color);
        await verifyDailyDuration(page, 'injected annual minutes ' + minutes, daily);
        await page.getByText(new Intl.NumberFormat('en').format(minutes), {exact:true}).waitFor();
    }
    await context.close();
}

async function verifyDesktop(browser) {
    const context = await localContext(browser, desktopSize);
    const page = await context.newPage();
    await enter(page);
    await checkLayout(page);
    await measureControls(page, 'established', 'Top Genres');
    await screenshot(page, 'data-fy-top-genres.png');

    await button(page, 'Top Artists').click();
    await page.getByText('1. Luma Wren', {exact: true}).waitFor();
    assert.equal(await page.locator('a:has(.media-artwork)').count(), 0);
    await measureControls(page, 'established', 'Top Artists');
    await screenshot(page, 'data-fy-top-artists.png');
    await button(page, '6 months').focus();
    await page.keyboard.press('Enter');
    await page.getByText('1. Sora Flint', {exact: true}).waitFor();
    assert.equal(await button(page, '6 months').getAttribute('aria-pressed'), 'true');

    await button(page, 'Top Tracks').click();
    await page.getByRole('rowheader', {name: /^1\. Signs of Spring/}).waitFor();
    assert.equal(await page.locator('a:has(.media-artwork)').count(), 0);
    await measureControls(page, 'established', 'Top Tracks');
    await screenshot(page, 'data-fy-top-tracks.png');
    await button(page, '1 year').click();
    await page.getByRole('rowheader', {name: /^1\. A Window Left Open/}).waitFor();

    await button(page, 'Listening Summary').click();
    await page.getByText('21,247', {exact: true}).waitFor();
    await page.getByText('About 354.1 hours', {exact: true}).waitFor();
    await verifyDailyDuration(page, 'established', '58 minutes');
    assert.equal(await page.locator('.estimate-panel .panel-note').count(), 0);
    assert.equal(await page.getByText('An approximation from ranked track lengths, scaled to a year. Actual playback time may differ.', {exact: true}).count(), 0);
    assert.equal(await page.getByText('The gauge uses a 25,000-minute reference.', {exact: true}).count(), 0);
    await heading(page, 'Listening-based recommendations').waitFor();
    assert.equal(await button(page, 'Learn something').getAttribute('aria-pressed'), 'true');
    await page.getByText('Try a lesson in a language you want to practice.', {exact: true}).waitFor();
    await verifyGauge(page, 21247.2, 'rgb(195, 57, 51)');
    await measureControls(page, 'established', 'Listening Summary');
    await screenshot(page, 'data-fy-listening-summary.png', {fullPage: true});
    await button(page, 'Take a media break').click();
    await page.getByText('Read a few pages, take a quiet walk, or stretch.', {exact:true}).waitFor();
    await button(page, 'Learn something').click();
    assert.equal(await button(page, 'Learn something').getAttribute('aria-pressed'), 'true');

    await changeScenario(page, 'sparse', 'Iona Rill');
    await checkAllViews(page, 'sparse');
    await button(page, 'Top Artists').click();
    assert.equal(await page.getByRole('row').count(), 1);
    await button(page, 'Listening Summary').click();
    await page.getByText('125', {exact: true}).waitFor();
    await verifyDailyDuration(page, 'sparse', '0 minutes');
    await changeScenario(page, 'empty', 'Tavi Dune');
    await checkAllViews(page, 'empty');
    await page.getByText('No genres to rank yet.', {exact: true}).waitFor();
    await button(page, 'Listening Summary').click();
    await page.getByText('Not enough ranked tracks to calculate an estimate.', {exact: true}).waitFor();
    await verifyDailyDuration(page, 'empty', null);
    await changeScenario(page, 'partial', 'Lin Vale');
    await checkAllViews(page, 'partial');
    await page.getByText('Genre rankings are unavailable.', {exact: true}).waitFor();
    await button(page, 'Top Tracks').click();
    await button(page, '6 months').click();
    await page.getByText('Track rankings are unavailable.', {exact: true}).waitFor();
    await button(page, '4 weeks').click();
    await page.getByRole('rowheader', {name: /^1\. Signs of Spring/}).waitFor();

    await page.goto(origin.origin + '/dash?scenario=zero');
    await button(page, 'Listening Summary').click();
    await page.getByText('About 0 hours', {exact: true}).waitFor();
    await verifyDailyDuration(page, 'zero', '0 minutes');
    await verifyGauge(page, 0, 'rgb(31, 140, 75)');

    await page.goto(origin.origin + '/dash?scenario=malformed');
    await button(page, 'Listening Summary').click();
    await page.getByText('The listening estimate is unavailable.', {exact: true}).waitFor();
    await verifyDailyDuration(page, 'unavailable', null);
    assert.equal(await page.getByRole('meter').count(), 0);

    const oauthCalls = [];
    page.on('request', request => {
        if (['/api/login', '/api/token'].includes(new URL(request.url()).pathname)) {
            oauthCalls.push(new URL(request.url()).pathname);
        }
    });
    await page.goto(origin.origin + '/auth-callback?code=fictional-verification');
    await heading(page, 'Access unavailable').waitFor();
    assert.deepEqual(oauthCalls, []);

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
    await verifyDailyDuration(page, 'mobile established', '58 minutes');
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
        assert.equal(await button(page, 'Learn something').getAttribute('aria-pressed'), 'true');
        await button(page, 'Take a media break').click();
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
        await verifyGaugeBoundaries(browser);
        if (recordVideo) {
            await record(browser);
        }
        assert.deepEqual(network.blocked, []);
        assert.deepEqual(network.pageErrors, []);
        assert.ok(network.dashboardResponses >= 9);
        const evidence = {browser: driverVersion, desktopSize, mobileSize, verifyOnly, recordVideo, ...network,
            measuredControls, measuredGauges, verifiedDailyDurations, demoCallbackBlocked: true};
        await fs.writeFile(path.join(output, 'browser-verification.json'), JSON.stringify(evidence, null, 2));
        console.log(JSON.stringify(evidence, null, 2));
    } finally {
        await browser.close();
    }
})().catch(failure => {
    console.error(failure);
    process.exitCode = 1;
});
