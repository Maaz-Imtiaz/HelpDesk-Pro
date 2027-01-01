# HelpDesk Pro — QA Assignment

## Overview

**Product:** HelpDesk Pro  
**Tagline:** Manage requests. Resolve issues. Keep everyone connected.

HelpDesk Pro is an internal IT support desk application used by a medium-sized company. Employees submit IT support tickets, Support Agents work on tickets assigned to them, and Administrators manage users, categories, assignments, and reports.

This assignment is designed for beginner-level QA practice. You will test the application manually and also test its REST APIs using Swagger UI and Postman.

---

## Business Scenario

A company uses HelpDesk Pro to manage internal IT requests such as laptop issues, software problems, network access, email issues, and account access requests.

There are three roles:

| Role | What they do |
|---|---|
| **Admin** | Manages the whole support operation: users, categories, assignments, all tickets, and reports. |
| **Support Agent** | Works on tickets assigned to them, updates status, and communicates through comments. |
| **Employee** | Creates support tickets, tracks their own tickets, and adds comments while tickets are active. |

---

## What You Need to Do

### 1. Explore the application
- Sign in using the demo accounts provided by your instructor.
- Explore every module available to each role.
- Identify the main workflows (for example: create ticket → assign → work → resolve → close).

### 2. Prepare test scenarios
Write test scenarios for each module:
- Authentication and role access
- Dashboard
- Ticket management
- Comments and activity history
- User management (Admin)
- Category management (Admin)
- Reports (Admin)

### 3. Write test cases
For each module, write test cases that include:
- **Positive test cases** (valid/expected behavior)
- **Negative test cases** (invalid input, unauthorized actions, missing data)
- **Boundary test cases** (minimum/maximum lengths, empty states, pagination boundaries, date ranges)

Each test case should include:
- Test Case ID
- Module / Feature
- Title
- Preconditions
- Test Steps
- Test Data
- Expected Result
- Actual Result
- Status (Pass / Fail / Blocked)
- Notes / Evidence

### 4. Execute test cases
- Execute your test cases in the application.
- Record the actual result and mark each case as **Pass**, **Fail**, or **Blocked**.
- Capture screenshots or short notes as evidence for failures.

### 5. Report defects
For every defect you find, create a bug report with:
- Defect ID
- Title
- Module
- Environment (browser, OS, URL/build)
- Preconditions
- Steps to Reproduce
- Test Data
- Expected Result
- Actual Result
- Severity (Critical / High / Medium / Low)
- Priority (High / Medium / Low)
- Evidence (screenshot/video/log)
- Status

### 6. Test the API (Swagger UI and Postman)
Use the Swagger UI at `/api-docs` and Postman to test the REST APIs.

You should test:
- Login (`POST /api/v1/auth/login`) and use the returned token as a Bearer token.
- Protected endpoints without a token (expect 401).
- Endpoints with the wrong role (expect 403).
- Valid requests (expect 200/201 and correct response body).
- Invalid payloads (expect 400/422 as documented).
- Unknown records (expect 404).
- Duplicate/conflict cases (expect 409 where applicable).
- Ticket list filters, sorting, pagination, and query combinations.
- Report endpoints and CSV export.

Create and submit a **Postman collection** that includes your API requests.

### 7. Areas to pay attention to

Use your judgement and test like a real user. Consider:
- Form validation (required fields, min/max lengths, empty/whitespace values)
- Role-based access (can a user see or do something they should not?)
- Ticket workflow rules (status transitions, assignment rules, comments rules)
- Data consistency (dashboard counts vs ticket lists vs reports)
- Search, filters, sorting, and pagination working together
- Error messages and edge cases
- UI behavior on different screen sizes

### 8. Submit your work
Submit:
1. Test scenarios document
2. Test cases with execution results
3. Defect/bug reports
4. Postman collection (exported JSON)
5. Final test summary including:
   - Total test cases
   - Passed / Failed / Blocked
   - Number of defects by severity
   - Key risks or observations
   - Recommendation (ready / not ready / ready with known issues)

---

## Notes

- Use only the demo accounts and test data provided by your instructor.
- Do not use real personal information.
- If you find something unclear, document your assumption in your test notes.
- Focus on clear reproduction steps and evidence — a good bug report is easy for a developer to reproduce.
