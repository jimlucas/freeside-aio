# Freeside AIO

An opt-in back-office workspace for Freeside. It runs in the authenticated Freeside web application and uses the existing account, billing, provisioning, and ticketing handlers. Staff can switch views from the billing home page. The preference is local to the browser and Freeside installation path.

## Install

The source reference is [jimlucas/Freeside at e39a27e](https://github.com/jimlucas/Freeside/tree/e39a27e1b41ec0f99784283a1c3cc784c5781637), from `master`. The source identifies itself as `5.0~git`. Run the compatibility check on your deployed Freeside tree before applying the overlay, especially for a 3.93 installation or a locally customized build.

With Python 3.8 or later, run the following as an account that can write the Freeside Mason document root.

```sh
python3 install.py --check /path/to/freeside/document-root
python3 install.py /path/to/freeside/document-root
```

Open Billing Main and select **Open Freeside Workspace**. The overlay uses the installation's existing session, configuration, database, and base URL. A second web service and database migrations are unnecessary. AIO supports current Chromium and Firefox browsers.

The installer adds references in `elements/menu.html` and `search/cust_main.html` and installs the assets in `aio/` under the document root. Existing edit/process components and Apache configuration stay in place. The integration can be reapplied after a Freeside update. If a staging installation uses the same component directory as production, use a separate document-root copy to validate first.

To revert, run `python3 install.py --remove /path/to/freeside/document-root`. This removes the two insertions and leaves the unused assets on disk. If the deployed source uses an Apache or Mason cache that retains updated templates, reload it using your normal deployment procedure.

## Staff workflows

| Area | Workflow |
| --- | --- |
| Workspace | Billing Main groups the shortcuts the signed-in user can already access. **Browse modules** opens the Freeside menu tree. **Find a page** or **Ctrl/Command+K** searches its labels, descriptions, and categories. |
| Customers | Use the existing quick search or Advanced Customer Reports. Account pages expose contacts, billing profiles, packages, services, tickets, notes, and payment history according to the current employee's permissions. |
| Billing and payments | Open the customer account for **Bill now**, saved payment methods, and account-specific payment actions. Billing and Payments shortcuts expose permitted invoice reports, batches, and billing events. The configured card and ACH processors handle transactions. |
| Templates | Open Invoice Templates and Invoice Configurations for invoice formats and Message Templates for customer communications. The existing editors and rendering rules apply. |
| Notices | Run Advanced Customer Reports, check recipients on the current results page, and select **Compose notice**. Select the message template and contact types in Freeside's composer, preview the rendered message, then submit when ready. The original whole-result-set notice actions remain available in the report. Freeside performs substitutions per customer during the send, and its preview uses the first matching recipient. |
| Ticketing | For internal RT, open Ticketing Main to reach the configured queues and workflows. External RT follows its configured URL and uses its own screens. |
| Administration | Use Settings, Employees, Employee Groups and Access Control, System Log, and the other entries made available by Freeside. Groups, agent visibility, and permissions remain those of the signed-in employee. |

## Verification

The compatibility checker verifies the source insertion points. The browser UI consumes the menu Freeside already constructs for the signed-in employee. It does not make ACL decisions or receive stored payment details.

Before wider use, verify against a staging Freeside instance with a restricted employee and an administrator, two agent-scoped test customers, an RT queue, an invoice preview, a notice preview with a customer substitution, and your processor's test mode. Forms, popup windows, document exports, and existing integrations use native Freeside components. AIO provides navigation and presentation around them, with a new selected-recipient control on the advanced customer results page.
