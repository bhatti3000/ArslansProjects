// debug-search-field.js
const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: false });
  const page = await browser.newPage();
  
  await page.goto('https://www.global.jdsports.com/');
  console.log('Page loaded');
  
  // Handle cookies first
  await page.waitForTimeout(3000);
  const cookieBtn = page.locator('button:has-text("Accept"), button:has-text("Accept All")').first();
  if (await cookieBtn.count() > 0) {
    await cookieBtn.click();
    console.log('Clicked cookie button');
    await page.waitForTimeout(2000);
  }
  
  // Take screenshot
  await page.screenshot({ path: 'before-search.png' });
  console.log('Screenshot saved: before-search.png');
  
  // Find ALL input fields
  console.log('\n=== ALL INPUT FIELDS ===');
  const allInputs = await page.locator('input, textarea, [contenteditable="true"]').all();
  console.log(`Found ${allInputs.length} input elements`);
  
  for (let i = 0; i < allInputs.length; i++) {
    try {
      const tagName = await allInputs[i].evaluate(el => el.tagName);
      const placeholder = await allInputs[i].getAttribute('placeholder');
      const ariaLabel = await allInputs[i].getAttribute('aria-label');
      const type = await allInputs[i].getAttribute('type');
      const className = await allInputs[i].getAttribute('class');
      const id = await allInputs[i].getAttribute('id');
      const name = await allInputs[i].getAttribute('name');
      
      console.log(`Input ${i} [${tagName}]:`);
      console.log(`  type="${type}", placeholder="${placeholder}"`);
      console.log(`  aria-label="${ariaLabel}", id="${id}"`);
      console.log(`  name="${name}", class="${className}"`);
      
      // Try to click and type in each input to see which one works
      if (placeholder && placeholder.toLowerCase().includes('search')) {
        console.log('  ⭐ This looks like a search field!');
        await allInputs[i].click();
        await allInputs[i].fill('TEST NIKE');
        await page.waitForTimeout(1000);
        await page.screenshot({ path: `search-test-${i}.png` });
        await allInputs[i].clear();
      }
    } catch (e) {
      console.log(`  Error inspecting input ${i}: ${e.message}`);
    }
  }
  
  // Also check for search buttons
  console.log('\n=== SEARCH BUTTONS ===');
  const searchButtons = await page.locator('button, [role="button"]').all();
  for (let i = 0; i < searchButtons.length; i++) {
    try {
      const text = await searchButtons[i].innerText();
      const ariaLabel = await searchButtons[i].getAttribute('aria-label');
      if (text.includes('Search') || (ariaLabel && ariaLabel.includes('earch'))) {
        console.log(`Search button ${i}: text="${text}", aria-label="${ariaLabel}"`);
      }
    } catch (e) {}
  }
  
  await page.waitForTimeout(5000);
  await browser.close();
})();