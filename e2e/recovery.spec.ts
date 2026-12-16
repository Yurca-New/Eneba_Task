import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

async function startCheckout(page: Page) {
    await page.goto('/product/elden-ring');
    await page.getByTestId('offer-b').click();
    await page.getByTestId('add-to-cart').click();
    await page.getByTestId('checkout').click();
    await page.getByTestId('register-link').click();
    await page.getByLabel('Name', { exact: true }).fill('Test buyer');
    await page.getByLabel('Email', { exact: true }).fill(randomUUID() + '@example.test');
    await page.getByLabel('Password', { exact: true }).fill(randomUUID());
    await page.getByTestId('submit-auth').click();
    await expect(page.getByTestId('order-total')).toHaveText('€21.49');
}

test('reloading after a lost response restores the paid order without another charge', async ({ page }) => {
    await startCheckout(page);
    let orderId: number | undefined;
    await page.route(
        '**/api/checkout',
        async (route) => {
            const result = await route.fetch();
            orderId = (await result.json()).id;
            await route.abort('connectionreset');
        },
        { times: 1 },
    );
    await page.getByTestId('pay-success').click();
    await expect(page.getByTestId('payment-error')).toBeVisible();
    expect(orderId).toBeTruthy();
    await page.reload();
    await expect(page).toHaveURL(new RegExp('/orders/' + orderId + '$'));
    await expect(page.getByTestId('game-key')).toHaveCount(1);
    await page.goto('/orders');
    await expect(page.getByTestId('open-order')).toHaveCount(1);
    await page.goto('/cart');
    await expect(page.getByText('Your cart is empty')).toBeVisible();
});

test('a request lost before delivery can be retried after a reload', async ({ page }) => {
    await startCheckout(page);
    await page.route('**/api/checkout', (route) => route.abort('connectionreset'), { times: 1 });
    await page.getByTestId('pay-success').click();
    await expect(page.getByTestId('payment-error')).toBeVisible();
    await page.reload();
    await expect(page.getByTestId('pay-success')).toHaveText('Retry payment');
    await page.getByTestId('pay-success').click();
    await expect(page.getByTestId('game-key')).toHaveCount(1);
});

test('signing out in a second tab closes an open receipt', async ({ page, context }) => {
    await startCheckout(page);
    await page.getByTestId('pay-success').click();
    await expect(page.getByTestId('game-key')).toHaveCount(1);
    const second = await context.newPage();
    await second.goto('/orders');
    await second.getByRole('button', { name: 'Log out' }).click();
    await expect(second).toHaveURL(/\/$/);
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByTestId('game-key')).toHaveCount(0);
});

test('mobile price validation preserves the filters and enables a correction', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/store');
    await expect(page.locator('.card')).toHaveCount(8);
    await page.getByRole('button', { name: 'Sort and filter' }).click();
    const modal = page.getByRole('dialog');
    await modal.getByLabel('Platform', { exact: true }).selectOption('Steam');
    await modal.getByLabel('Region', { exact: true }).selectOption('Europe');
    await modal.getByLabel('Minimum price').fill('21');
    await modal.getByLabel('Maximum price').fill('20');
    await modal.getByRole('button', { name: 'Apply filters' }).click();
    await expect(modal.getByRole('alert')).toBeVisible();
    await expect(modal.getByLabel('Platform', { exact: true })).toHaveValue('Steam');
    await modal.getByLabel('Minimum price').fill('19.99');
    await modal.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.locator('.card')).toHaveCount(1);
    await expect(page.getByTestId('card-elden-ring')).toBeVisible();
});

test('sold-out offers stay visible and a cart cannot contain a duplicate offer', async ({ page }) => {
    await page.goto('/product/portal-2');
    await expect(page.getByRole('heading', { name: 'Sold out' })).toBeVisible();
    await expect(page.getByTestId('add-to-cart')).toHaveCount(0);
    for (let i = 0; i < 2; i++) {
        await page.goto('/product/elden-ring');
        await page.getByTestId('offer-b').click();
        await page.getByTestId('add-to-cart').click();
        await expect(page.getByTestId('order-total')).toHaveText('€21.49');
    }
    await page.getByRole('button', { name: 'Remove Elden Ring' }).click();
    await page.reload();
    await expect(page.getByText('Your cart is empty')).toBeVisible();
});
