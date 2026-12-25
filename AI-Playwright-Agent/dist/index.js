"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const browserManager_js_1 = require("./browser/browserManager.js");
async function startAgent() {
    const browserManager = new browserManager_js_1.BrowserManager();
    try {
        console.log('\nAI PLAYWRIGHT AGENT STARTING...\n');
        await browserManager.launch();
        await browserManager.navigate(process.env.BASE_URL ?? 'https://www.saucedemo.com/');
        console.log('\n--- BASIC PAGE INFORMATION ---');
        const pageInfo = await browserManager.inspectPage();
        console.log('URL:', pageInfo.url);
        console.log('Title:', pageInfo.title);
        console.log('\n--- INTERACTIVE ELEMENT INSPECTION ---');
        const inspection = await browserManager.inspectInteractiveElements();
        console.log('Total elements:', inspection.totalElements);
        console.log(JSON.stringify(inspection.elements, null, 2));
        const screenshot = await browserManager.takeScreenshot();
        console.log('\nScreenshot saved:', screenshot);
    }
    catch (error) {
        console.error('Agent execution failed:', error);
        process.exitCode = 1;
    }
    finally {
        await browserManager.close();
    }
}
startAgent();
//# sourceMappingURL=index.js.map