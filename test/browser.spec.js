import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
const FAKE = 'http://127.0.0.1:8790';
const as = (who, extra = '') => fetch(`${FAKE}/as?who=${who}${extra}`), seen = async () => (await fetch(`${FAKE}/seen`)).json();
let errors; test.beforeEach(({ page }) => { errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/401|429/.test(m.text()) && errors.push(m.text())); });
test.afterEach(() => expect(errors).toEqual([]));
const fits = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
const accessible = async page => { await page.waitForTimeout(1200); const r = await new AxeBuilder({ page }).analyze(); expect(r.violations.map(v => `${v.id}: ${v.nodes.map(n => n.target).join(' ')}`)).toEqual([]); };
async function connect(page, who, extra) { await as(who, extra); await page.goto('/'); await page.getByRole('link', { name: 'Connect Hevy' }).click(); }
async function answer(page, sex = "Men's results") { await page.getByRole('radio', { name: /Read my weigh-ins/ }).check(); await page.getByRole('radio', { name: sex, exact: true }).check(); await page.getByRole('button', { name: 'Show my lights' }).click(); }

for (const [who, title] of [['sam', 'Three white lights. Carry on.'], ['ana', 'You are losing more strength than usual.'], ['jo', 'Not enough logged yet. No lights.']])
  test(`made-up lifter: ${who}`, async ({ page }) => { await page.goto('/'); await fits(page); await accessible(page); await page.goto('/?sample=' + who); await expect(page.locator('h1')).toHaveText(title); await fits(page); await accessible(page); });

test('connect, agree, three white lights, move the date, change unit, disconnect', async ({ page, context }) => {
  await connect(page, 'sam'); await expect(page.locator('h1')).toHaveText('Two questions first'); await fits(page); await accessible(page);
  expect((await seen()).weights).toBe(0); // body weight is not touched before the person agrees
  await page.getByRole('button', { name: 'Show my lights' }).click(); await expect(page.getByRole('alert')).toContainText('Choose where');
  await answer(page); await expect(page.locator('h1')).toHaveText('Three white lights. Carry on.'); expect((await seen()).weights).toBeGreaterThan(0);
  await expect(page.locator('body')).not.toContainText('PRIVATE'); await fits(page);
  const before = await page.locator('#startText').textContent(); await page.locator('#start').focus(); await page.keyboard.press('ArrowUp'); await expect(page.locator('#startText')).not.toHaveText(before); await expect(page.locator('#start')).toBeFocused();
  const other = page.locator('.unit [aria-pressed=false]'), unit = await other.textContent(); await other.click(); await expect(page.locator('tbody tr').first()).toContainText(unit);
  expect(await page.evaluate(() => document.cookie)).toBe(''); await page.getByRole('button', { name: 'Disconnect' }).click(); await expect(page.getByRole('link', { name: 'Connect Hevy' })).toBeVisible();
  expect((await context.cookies()).filter(c => c.name.startsWith('cc_'))).toEqual([]); expect((await page.request.get('/api/workouts')).status()).toBe(401);
});
test('typed weights never read body weight, and bad numbers are explained', async ({ page }) => {
  await connect(page, 'sam'); await page.getByRole('radio', { name: /type two weights/ }).check(); await page.getByRole('radio', { name: "Men's results", exact: true }).check();
  const go = page.getByRole('button', { name: 'Show my lights' }); await page.getByLabel('Unit').selectOption('lb'); await go.click(); await expect(page.locator('.err')).toContainText('Type both weights in lb');
  await page.getByLabel('Weight before').fill('195'); await page.getByLabel('Weight now').fill('182'); await page.getByLabel('Weeks between').fill('3'); await go.click(); await expect(page.locator('.err')).toContainText('8 to 77');
  await page.getByLabel('Weeks between').fill('16'); await go.click(); await expect(page.locator('.verdict')).toBeVisible(); await expect(page.locator('main')).toContainText('You typed 195 lb before and 182 lb now'); expect((await seen()).weights).toBe(0); await fits(page);
});
test('a long history is cut short, and a busy Hevy is tried again', async ({ page }) => {
  test.setTimeout(60000); await connect(page, 'long', '&busy'); await expect(page.locator('h1')).toHaveText('Two questions first', { timeout: 40000 }); const n = await seen(); expect(n.busy).toBeGreaterThanOrEqual(2); expect(n.workouts).toBeLessThan(45);
});
test('oldest-first pages give the same answer', async ({ page }) => { test.setTimeout(60000); await connect(page, 'backwards'); await answer(page); await expect(page.locator('h1')).toHaveText('Three white lights. Carry on.'); expect((await seen()).workouts).toBeLessThan(45); });
test('no weigh-ins, an empty log and a refusal all get a plain answer', async ({ page }) => {
  await connect(page, 'noweight'); await answer(page); await expect(page.locator('.err')).toContainText('no weigh-ins');
  await page.context().clearCookies(); await connect(page, 'empty'); await expect(page.locator('h1')).toHaveText('Your Hevy log is empty');
  await page.context().clearCookies(); await connect(page, 'refuse'); await expect(page.getByRole('alert')).toContainText('nothing was read'); await expect(page).toHaveURL('/');
});
test('a user name cannot inject code', async ({ page }) => { await connect(page, 'sam'); await expect(page.locator('h1')).toHaveText('Two questions first'); await page.goto('/'); await expect(page.getByRole('button', { name: 'Check sam<b>' })).toBeVisible(); });
test('the privacy page is readable', async ({ page }) => { await page.goto('/privacy.html'); await fits(page); await accessible(page); });
