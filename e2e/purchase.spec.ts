import { test, expect, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const account = () => ({ email: randomUUID() + '@example.test', password: randomUUID() });
async function authenticate(page: Page, user: ReturnType<typeof account>, register: boolean) {
    if (register) {
        await page.getByTestId('register-link').click();
        await page.getByLabel('Name', { exact: true }).fill('Test buyer');
    }
    await page.getByLabel('Email', { exact: true }).fill(user.email);
    await page.getByLabel('Password', { exact: true }).fill(user.password);
    await page.getByTestId('submit-auth').click();
}

async function registerAtCheckout(page: Page) {
    await page.getByTestId('checkout').click();
    await expect(page).toHaveURL(/\/login$/);
    const user = account();
    await authenticate(page, user, true);
    await expect(page).toHaveURL(/\/checkout$/);
    return user;
}

test('two games from home, exact seller, persistent receipt after a new session', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto('/');
    await page.getByTestId('card-elden-ring').click();
    await page.getByTestId('offer-b').click();
    await page.getByTestId('add-to-cart').click();
    await page.reload();
    await expect(page.getByTestId('order-total')).toHaveText('€21.49');
    await page.getByRole('link', { name: 'KeyArcade home' }).click();
    await page.getByTestId('card-cyberpunk-2077').click();
    await page.getByTestId('add-to-cart').click();
    const user = await registerAtCheckout(page);
    await expect(page.getByTestId('order-total')).toHaveText('€39.48');
    await page.getByTestId('pay-success').click();
    await expect(page).toHaveURL(/\/orders\/\d+$/);
    await expect(page.getByTestId('order-total')).toHaveText('€39.48');
    const keys = page.getByTestId('game-key');
    await expect(keys).toHaveCount(2);
    const values = await keys.allTextContents();
    expect(new Set(values).size === 2 && values.every((v) => v.startsWith('DEMO-'))).toBe(true);
    await page.reload();
    await expect(keys).toHaveCount(2);
    expect((await keys.allTextContents()).join() === values.join()).toBe(true);
    await page.getByRole('button', { name: 'Log out' }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.goto('/orders');
    await authenticate(page, user, false);
    await page.getByTestId('open-order').click();
    await expect(keys).toHaveCount(2);
    expect((await keys.allTextContents()).join() === values.join()).toBe(true);
    await page.goto('/cart');
    await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('mobile typo search, decline then successful payment for seller B', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.getByTestId('mobile-search').click();
    await page.getByTestId('search-input').press('Escape');
    await expect(page.getByTestId('search-input')).toBeHidden();
    await page.getByTestId('mobile-search').click();
    await page.getByTestId('search-input').fill('eldn ring');
    await page.getByTestId('search-input').press('Enter');
    await page.getByTestId('card-elden-ring').click();
    await page.getByTestId('offer-b').click();
    await page.getByTestId('add-to-cart').click();
    await expect(page.getByTestId('order-total')).toHaveText('€21.49');
    await registerAtCheckout(page);
    await page.getByTestId('pay-decline').click();
    await expect(page.getByTestId('payment-error')).toContainText('declined');
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(page.getByTestId('order-total')).toHaveText('€21.49');
    await page.getByTestId('pay-success').click();
    await expect(page.getByTestId('game-key')).toHaveCount(1);
    await expect(page.getByTestId('order-total')).toHaveText('€21.49');
    await expect(page.getByText(/Nova Keys/)).toBeVisible();
    await page.goto('/orders');
    await expect(page.getByTestId('open-order')).toHaveCount(1);
});

test('independent section retry and deep-link filters', async ({ page }) => {
    await page.route('**/api/home/banner', (route) => route.fulfill({ status: 503, body: '{}' }), {
        times: 1,
    });
    await page.goto('/');
    await expect(page.getByTestId('card-elden-ring')).toBeVisible();
    await page.getByText('Try again').click();
    await expect(page.getByRole('heading', { name: 'Cyberpunk 2077' })).toBeVisible();
    await page.goto('/store');
    await expect(page.locator('.card')).toHaveCount(8);
    await page.getByLabel('Platform', { exact: true }).selectOption('Steam');
    await page.getByLabel('Region', { exact: true }).selectOption('Europe');
    await page.getByLabel('Maximum price').fill('20');
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.locator('.card')).toHaveCount(2);
    await page.reload();
    await expect(page.getByTestId('card-elden-ring')).toBeVisible();
    await expect(page.getByLabel('Platform', { exact: true })).toHaveValue('Steam');
    await page.getByText('Reset', { exact: true }).click();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.locator('.card')).toHaveCount(4);
    await page.goBack();
    await expect(page.locator('.card')).toHaveCount(8);
});

test('public screens fit narrow and mid-sized viewports, even without artwork', async ({ page }) => {
    await page.route('**/*.jpg', (route) => route.abort());
    for (const width of [360, 390, 768, 1280]) {
        await page.setViewportSize({ width, height: 844 });
        for (const path of ['/', '/store', '/product/ghost-of-tsushima-directors-cut', '/register']) {
            await page.goto(path);
            await expect(page.locator('h1')).toBeVisible();
            await expect(page.getByRole('alert')).toHaveCount(0);
            expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
                width,
            );
        }
    }
});
