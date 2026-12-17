# Resume Builder

A free, open-source alternative to paid online resume builders. Fill in a form, pick a template and save your resume as a PDF, with no account, no watermark and no paywall at the end.

**Use it here: https://kodalibre.github.io/resume-builder/**

## What it does

- Shows a live preview next to the form
- Offers three templates (Classic, Modern, Compact) that you can switch between at any time without losing data
- Prints on A4 or US Letter
- Saves PDFs with real, selectable text, so applicant tracking systems can read them
- Works with a keyboard, on mobile, and in light or dark mode

## Your data stays with you

There is no server behind the app. What you type is saved in your own browser and is never uploaded. This also means that clearing your browser data deletes your resume, so use **Export data** to keep a backup.

## How to use it

1. Open the [app](https://kodalibre.github.io/resume-builder/) and fill in the form, or choose **Load example** to see a finished resume.
2. Choose a template and a paper size above the preview.
3. Choose **Save as PDF**, then pick "Save as PDF" as the printer in your browser's print dialog. Leave the scale and margins on their default settings.

If the PDF shows a date or web address at the edge of the page, turn off "Headers and footers" in the print dialog.

To move your resume to another device, choose **Export data**, then open the app on the other device and choose **Import data**.

## Run it locally

The app is plain HTML, CSS and JavaScript, with nothing to install or build.

```sh
git clone https://github.com/kodalibre/resume-builder.git
```

Then open `index.html` in an up-to-date browser.

## Contribute

Bug reports and ideas are welcome in the [issues](https://github.com/kodalibre/resume-builder/issues). For anything larger than a small fix, please open an issue before you start.

To send a change, fork the repository, create a branch and open a pull request.

| File | Contents |
| --- | --- |
| `index.html` | Page structure and form |
| `css/app.css` | App interface, light and dark mode |
| `css/resume.css` | Resume templates and print rules |
| `js/app.js` | Data, form, preview, saving, import and export |
| `js/example.js` | The sample resume |

A few rules keep the project simple and safe:

- No frameworks, dependencies, build step or network requests.
- Insert user input as text, never as HTML.
- Keep every control labelled and usable with a keyboard.
- If you change a template, save it as a PDF in both paper sizes, with a one-page and a multi-page resume, and check that the text can be selected.

Photo upload, cover letters, AI writing help and translations are out of scope for version 1.

## License

[MIT](LICENSE)
