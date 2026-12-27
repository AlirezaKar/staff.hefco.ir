const { chromium } = require('playwright');
const fs = require('node:fs/promises');

async function main() {
  const browser = await chromium.launch({ channel: 'chrome' });
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    locale: 'en-US',
    recordVideo: { dir: 'recordings', size: { width: 1440, height: 900 } },
  });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto('http://127.0.0.1:8080/');
    await page.locator('#login-username').fill('samira');
    await page.locator('#login-password').fill('demo1234');
    await page.locator('button.auth-submit').click();
    await page.waitForURL('http://127.0.0.1:8080/');
    const pause = (ms = 2000) => page.waitForTimeout(ms);
    const screenshot = name => page.screenshot({
      path: 'preview/' + name + '.png',
      animations: 'disabled',
    });

    await fs.mkdir('preview', { recursive: true });
    await pause(3600);
    await screenshot('dashboard');
    await page.locator('a[href="/tasks"]').first().click();
    const pending = page.getByText('Approve contractor onboarding', { exact: true });
    await pending.waitFor();
    await pause(3900);
    await screenshot('task-board');
    await pending.click();
    const approve = page.getByRole('button', { name: /^approve$/i });
    await approve.waitFor();
    await pause(4500);
    await screenshot('task-review');
    const approvalResponse = page.waitForResponse(response =>
      response.request().method() === 'POST' && response.url().includes('/approve/')
    );
    await approve.click();
    if (!(await approvalResponse).ok()) throw new Error('Task approval failed');
    await approve.waitFor({ state: 'hidden' });
    await pause(4500);
    await page.locator('a[href="/tasks"]').first().click();
    await pending.waitFor();
    await pause(3500);
    await context.close();
    await page.video().saveAs('recordings/walkthrough.webm');
  } finally {
    await browser.close();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
