# Resume Builder

A free, open-source alternative to paid online resume builders. Pick a style, fill in a form and save your resume as a PDF, with no account, no watermark and no paywall at the end.

**Use it here: https://kodalibre.github.io/resume-builder/**

## What it does

- Shows a live preview next to the form, where you can also click any text and edit it
- Undoes and redoes any change
- Offers three styles (General, Finance, Tech), with or without a photo, that you can switch between at any time without losing data
- Fills in the form from the PDF of your LinkedIn profile
- Prints on A4
- Saves PDFs with real, selectable text, so applicant tracking systems can read them
- Works with a keyboard, on mobile, and in light or dark mode

## Your data stays with you

There is no server behind the app. What you type is saved in your own browser and is never uploaded. This also means that clearing your browser data deletes your resume, so save a PDF when you finish.

A LinkedIn PDF is also read in your browser and never uploaded.

## How to use it

1. Open the [app](https://kodalibre.github.io/resume-builder/) and choose a style.
2. Fill in the form, or choose **Load example** to see a finished resume. **Change style** takes you back to the styles.
3. Choose **Save as PDF**, then pick "Save as PDF" as the printer in your browser's print dialog. Leave the scale and margins on their default settings.

If the PDF shows a date or web address at the edge of the page, turn off "Headers and footers" in the print dialog.

### Fill in from LinkedIn

1. On a computer, open your own LinkedIn profile.
2. Below your name, choose **Resources** or **More**, then **Save to PDF**.
3. In the app, choose **Fill in from LinkedIn** and select that file.

Then check every field. The app works out what each line of the PDF means, so some may be missing or in the wrong place. LinkedIn only puts your top skills in the file, and sections such as certifications are not imported.

## Run it locally

The app is plain HTML, CSS and JavaScript, with nothing to install or build.

```sh
git clone https://github.com/kodalibre/resume-builder.git
```

Then open `index.html` in an up-to-date browser. **Fill in from LinkedIn** needs a local web server, because browsers don't load the PDF reader from a local file. Any static server works, for example `npx serve`.

## Contribute

Bug reports and ideas are welcome in the [issues](https://github.com/kodalibre/resume-builder/issues). For anything larger than a small fix, please open an issue before you start.

To send a change, fork the repository, create a branch and open a pull request.

| File | Contents |
| --- | --- |
| `index.html` | Page structure and form |
| `css/app.css` | App interface, light and dark mode |
| `css/resume.css` | Resume styles and print rules |
| `js/app.js` | Data, screens, form, preview and saving |
| `js/styles.js` | List of resume styles |
| `js/linkedin.js` | Reads a LinkedIn PDF |
| `js/example.js` | The sample resume |
| `lib/pdfjs/` | [PDF.js](https://mozilla.github.io/pdf.js/) 6.5.438 (legacy build, Apache 2.0), loaded only for the LinkedIn import |

To add a resume style, add an entry to `js/styles.js`, which says whether it has a photo and a sidebar, and a matching `.style-<id>` block to `css/resume.css`. The picker shows it automatically. The interface follows the [kodalibre design](https://github.com/kodalibre/kodalibre.github.io/blob/main/DESIGN.md).

A few rules keep the project simple and safe:

- No frameworks, build step or requests to other sites. PDF.js is the only dependency, and it is stored in this repository.
- Never commit a real LinkedIn PDF or data from one.
- When you change a CSS or JavaScript file, raise the `?v=` number on every file in `index.html`. Otherwise browsers can mix old and new files.
- Insert user input as text, never as HTML.
- Keep every control labelled and usable with a keyboard.
- If you change a style, save it as a PDF with a one-page and a multi-page resume, and check that the text can be selected.

Cover letters, AI writing help and translations are out of scope for version 1.

## License

[MIT](LICENSE)
