# Contribute to MilkFlint4

Thank you for your help. You do not need to write code. A clear report is a large help.

## Find the correct place

| You have | Go to |
| --- | --- |
| A bug in MilkFlint4 on a Flint 4 (GL-BE14000) | [Bug report](https://github.com/REFFIXX/MilkFlint4/issues/new?template=bug-report.yml) |
| An idea | [Feature request](https://github.com/REFFIXX/MilkFlint4/issues/new?template=feature-request.yml) |
| A question, or help with your setup | [Wiki](https://github.com/REFFIXX/MilkFlint4/wiki), then [Q&A](https://github.com/REFFIXX/MilkFlint4/discussions/categories/q-a) |
| A problem with MilkUI on a different OpenWrt router | [MilkUI issues](https://github.com/REFFIXX/MilkUI/issues) |
| A problem on a Flint 2 | [MilkFlint2 issues](https://github.com/REFFIXX/MilkFlint2/issues) |

## Report a bug

Before you write the report:

1. Install the [latest release](https://github.com/REFFIXX/MilkFlint4/releases/latest), if you can. Then try again.
2. Search the [open and closed issues](https://github.com/REFFIXX/MilkFlint4/issues?q=is%3Aissue). If your problem is there, add your details to that issue.
3. Write one report for each problem.

Give us these details:
- **The version.** It is on **System → About This Router**.
- **The steps.** Start from a page that we can open. Write each click and each value.
- **What happened, and what you expected.** Copy the exact error text.
- **What changed before the problem.** Examples are an upgrade, a new setting, or a new package.
- **The report from the router.** Open **Speed & Latency → Network Diagnostics** and select **Download redacted report**. For other problems, copy the related lines from **System → Logs**.

**Remove private data before you post.** Issues are public. The redacted report hides IP addresses and MAC addresses. It can still contain other names. Read it first. Remove passwords, keys, tokens, Wi-Fi names, and device names. Also look at your screenshots.

This report is too short to use:

> Wi-Fi does not work after the update.

This report is useful:

> - **Version:** 3.2.11, upgraded from 3.2.10 with Keep settings on.
> - **Steps:** 1. Open Networks & Radios. 2. Set the 5 GHz channel to 100. 3. Save.
> - **Actual:** The 5 GHz network does not come back after 15 minutes. The 2.4 GHz network works.
> - **Expected:** The 5 GHz network comes back after the radar check.
> - **Log:** (the lines from the Wi-Fi log at that time)

## Suggest a feature

Tell us what you want to do and what stops you today. The problem is more useful to us than a finished design. Write one idea in each request.

## What happens next

A maintainer reads the report and can ask you for more details. The issue shows the decision and the progress. We cannot promise a date.

## Maintainers and collaborators

If you have write access to this repository, you and your agents follow the [maintainer workflow](docs/MAINTAINER-WORKFLOW.md).
