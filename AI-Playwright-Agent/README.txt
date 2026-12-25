An AI-powered test automation project that combines OpenAI and Playwright to inspect websites, generate test scenarios, create automated tests, execute them, and analyse failures.

Project Overview

------------------------------------------------------------------------

The objective is to build an intelligent test automation agent capable
of understanding website structures and assisting with the complete
testing lifecycle.

The agent can inspect a website, identify interactive elements, use AI
to propose test scenarios, generate Playwright scripts, and execute
approved tests.

Current test environment: https://www.saucedemo.com/

Features Implemented

------------------------------------------------------------------------

1. Browser Automation

------------------------------------------------------------------------

-   Chromium browser integration using Playwright.
-   Automatic website navigation.
-   Browser page inspection.
-   Screenshot capture.
-   Headed and headless execution.

2. Website Inspection

------------------------------------------------------------------------

-   Automatic identification of buttons, inputs, links, textareas and
    dropdowns.
-   Extraction of element IDs, names, placeholders and accessible names.
-   Structured JSON representation of inspected websites.

3. AI Test Case Generation

------------------------------------------------------------------------

-   Integration with the OpenAI API.
-   AI-generated test scenarios based on website inspection.
-   Test objectives, priorities, steps and expected results.
-   JSON output for generated test cases.

4. AI Test Planning

------------------------------------------------------------------------

-   AI-based selection and prioritisation of test scenarios.
-   Classification into ready, needs test data and manual review.
-   Validation of test IDs and scenario information.
-   Execution-order planning.

5. Autonomous Playwright Test Generation

------------------------------------------------------------------------

-   Generation of Playwright test scripts from approved test plans.
-   Automatic creation of selectors and assertions.
-   Validation against discovered website elements.
-   Generation of executable TypeScript test files.

6. AI Test Execution Engine

------------------------------------------------------------------------

-   Execution of approved automated test scenarios.
-   Individual test result tracking.
-   Execution duration measurement.
-   Failure screenshot capture.
-   JSON execution reports.

7. AI Failure Analysis

------------------------------------------------------------------------

-   Analysis of failed test executions using OpenAI.
-   Failure classification: application defect, test automation issue,
    environment issue or unknown.
-   AI-generated root cause analysis.

8. Screenshot-Based Visual Failure Analysis

------------------------------------------------------------------------

-   Capturing screenshots of failed tests.
-   Sending screenshot evidence to OpenAI for visual analysis.
-   Analysing visual evidence alongside execution errors.
-   Generating structured visual failure reports.

9. Interactive Element Discovery

------------------------------------------------------------------------

-   Automatic discovery of interactive website elements.
-   CSS selector generation.
-   Detection of visibility and enabled state.
-   Identification of available actions, including fill, clear, check,
    uncheck and click.
-   Risk classification for discovered elements.
-   Identification of actions requiring approval.

10. AI Interaction Planning

------------------------------------------------------------------------

-   AI analysis of discovered interactive elements.
-   Selection of suitable low-risk interactions.
-   Synthetic test data generation.
-   Validation of proposed selectors and actions.
-   Exclusion of high-risk actions requiring approval.

11. AI-Generated Interaction Tests

------------------------------------------------------------------------

-   Automatic conversion of AI interaction plans into Playwright
    scripts.
-   Assertions after text entry and clearing.
-   Synthetic username and password testing.
-   Validation before test generation.
-   Successful execution of generated interaction tests.

Technology Stack

------------------------------------------------------------------------

-   TypeScript: Main programming language.
-   Playwright: Browser automation and testing.
-   OpenAI API: AI reasoning and test generation.
-   Node.js: Runtime environment.
-   tsx: TypeScript execution.
-   Chromium: Browser testing.
-   JSON: Test plans, inspection data and reports.
-   GitHub Actions: CI pipeline experience from a separate System
    Monitor project; not yet integrated into this agent.

Project Architecture

------------------------------------------------------------------------

AI-Playwright-Agent/ | |– src/ | |– agent/ | | |– aiClient.ts | |–
analyzer/ | | |– failureAnalyzer.ts | | |– visualFailureAnalyzer.ts | |
|– controlledFailureDemo.ts | |– browser/ | | |– browserManager.ts | |
|– pageInspector.ts | | |– interactionDiscovery.ts | |– executor/ | | |–
testExecutor.ts | |– generator/ | | |– testCaseGenerator.ts | | |–
testPlanner.ts | | |– playwrightTestGenerator.ts | | |–
autonomousTestGenerator.ts | | |– interactionTestGenerator.ts | | |–
interactionPlanner.ts | | |– aiInteractionTestGenerator.ts | |– index.ts
| |– testAI.ts | |– generateTestCases.ts | |– discoverInteractions.ts |
|– planInteractions.ts | |– tests/ | |– browser.spec.ts | |–
sauceDemo.autonomous.spec.ts | |– sauceDemo.interactions.spec.ts | |–
sauceDemo.ai-interactions.spec.ts | |– generated-tests/ |– artifacts/ |–
config/ |– playwright.config.ts |– tsconfig.json |– package.json |–
.gitignore |– README.md

The architecture reflects the implemented modules. Generated output
files may vary depending on which commands have been run.

Installation

------------------------------------------------------------------------

Prerequisites

------------------------------------------------------------------------

-   Node.js
-   npm
-   Git
-   OpenAI API key

1. Clone the repository

    git clone YOUR_GITHUB_REPOSITORY_URL
    cd AI-Playwright-Agent

2. Install dependencies

    npm install

3. Install Playwright Chromium

    npx playwright install chromium

4. Configure environment variables

Create a .env file in the project root:

    OPENAI_API_KEY=your_openai_api_key
    OPENAI_MODEL=your_supported_model_id
    BASE_URL=https://www.saucedemo.com/

Never commit your .env file or expose your API key.

Available Commands

------------------------------------------------------------------------

-   npm run dev: Start the application.
-   npm run build: Compile TypeScript.
-   npm run test:ai: Test OpenAI API connection.
-   npm run test:generate: Generate AI test cases.
-   npm run test:plan: Generate an AI test plan.
-   npm run test:execute: Execute approved tests.
-   npm run test:analyze: Analyse execution failures.
-   npm run test:visual: Perform visual failure analysis.
-   npm run test:visual:demo: Run controlled failure demonstration.
-   npm run test:autonomous:generate: Generate autonomous Playwright
    tests.
-   npm run test:interaction:generate: Generate interaction tests using
    synthetic data.
-   npm run test:interaction:discover: Discover interactive website
    elements.
-   npm run test:interaction:plan: Generate an AI interaction plan.
-   npm run test:interaction:generate:ai: Generate Playwright tests from
    the AI interaction plan.

Run individual Playwright tests:

    npx playwright test tests/sauceDemo.autonomous.spec.ts --headed
    npx playwright test tests/sauceDemo.ai-interactions.spec.ts --headed

Open the HTML report:

    npx playwright show-report

Current Test Results

------------------------------------------------------------------------

-   OpenAI API connection: Successful.
-   SauceDemo browser inspection: Successful.
-   AI test case generation: 13 scenarios generated.
-   AI test planning: Successful.
-   Approved test execution: 4 passed.
-   AI failure analysis: Successful.
-   Visual failure analysis: Successful.
-   Autonomous test generation: 4 passed.
-   Username and password interaction tests: 2 passed.
-   Interactive element discovery: 3 elements discovered.
-   AI interaction planning: Successful.
-   AI-generated interaction tests: 2 passed.

Latest verified interaction test execution: 2 passed, 0 failed.

Safety and Validation

------------------------------------------------------------------------

-   AI-generated selectors are checked against discovered elements.
-   Proposed actions are checked against available element actions.
-   High-risk elements are excluded from the current interaction plan.
-   Login and form submission are not performed during the current
    synthetic interaction tests.
-   Test values are synthetic.
-   AI-generated plans are validated before test code generation.

These controls are part of the current implementation and are not yet a
complete security framework.

Development Roadmap

------------------------------------------------------------------------

The project is actively under development.

[ ] URL-driven autonomous testing for different websites. [ ] Dynamic
website understanding and interaction discovery. [ ] AI-based
interaction planning for more element types. [ ] Support for dropdowns,
checkboxes and radio buttons. [ ] Autonomous test generation for
multiple websites. [ ] Improved locator strategies and fallback
selectors. [ ] Test data management. [ ] More advanced failure diagnosis
and reporting. [ ] Integration with CI/CD pipelines. [ ] Test execution
dashboards and reporting.

Project Status

------------------------------------------------------------------------

Current stage: AI-powered website inspection, test planning, test
generation and execution are working with SauceDemo.

The next development objective is to make the agent URL-driven so that
it can inspect and test different websites without requiring
project-specific source-code changes.

------------------------------------------------------------------------

Author: Muhammad Arslan Majid

Project: AI Playwright Test Automation Agent