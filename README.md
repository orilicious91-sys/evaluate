# Evaluate

A study app with no multiple choice. You write what you know on a blank page, and it is graded by meaning. It starts with 13 kinematics questions.

This is its own app. It shares nothing with Time tree or Picture atlas.

## Put it online

1. Create a **public** repository named `evaluate` and add all the files of this folder to it.
2. In the repository: Settings, then Pages. Under "Deploy from a branch", choose `main` and `/ (root)`, then Save.
3. After a minute or two the app is at `https://YOURNAME.github.io/evaluate/`. Open it on the phone and the laptop, and install it from the browser menu.

The repository is public because GitHub Pages needs that on a free account. It holds only the app, never your answers.

## Update it

Upload the new files over the old ones (Add file, Upload files). `layers.bin`, `words.bin` and `vocab.json` have not changed since version one. Your answers are not in this repository, so nothing is lost.

## Sync phone and laptop

Your answers live in a **second, private** repository named `evaluate-data`. Open the Sync screen in the app and follow its three steps. Make a key that can reach only that one repository. A key lasts a year at most from that link; when it runs out, make a new one and connect again. Nothing is lost.

To add the phone, open Sync on the laptop, show the QR code and scan it with the phone. The code holds the key, so show it to nobody else.

## Why it cannot mix with the other apps

All GitHub Pages sites of one account share the same browser storage, so apps that use the same names can overwrite each other. This one:

- has its own install identity (`id` in `manifest.webmanifest`). Two apps with the same `id` are one app to the browser, and opening one rewrites the other;
- starts every storage name with `evaluate`;
- only clears offline copies that carry its own name;
- marks its data file with its own name, and refuses a file marked by another app;
- refuses a repository that already holds something else, and refuses a public one.

## Definitions on other websites

In the Glossary, a word can be linked to one or more pages, each for one category or for everywhere. The app contacts Wikipedia only when you search, or on each word of "Link my words, one by one". It sends the word and, if you chose one, the category name. Sentences from Wikipedia are under CC BY-SA 4.0 and are shown with a link to their page. For the other sites, only the address is kept. Marking uses the meaning you write, never the text of a website.

## Key points and required words

Every answer is compared with the text of each key point first, then with your other wordings and those of the glossary. When two key points of a question look alike, tap the word that makes one of them different: without it, that point is never given. After a wrong mark, "I didn’t say this" does the same.

The Embeddings screen can test an embedding on your own questions: full answers must reach every point, a point must not tick its neighbours, your other wordings must be recognised, and your mistakes refused.

## The files

| File | What it does |
| --- | --- |
| `index.html`, `app.css` | The page and its look |
| `app.js` | The screens: exam hall, questions, later list, sync |
| `store.js` | Saves on the device and syncs with the private repository |
| `engine.js` | Turns a sentence into 384 numbers that hold its meaning (the embedding) |
| `glossary.js` | Your dictionary: finds synonyms, words that must not be mixed up, and writes extra phrases from them |
| `look.js` | Definitions on other websites: searches Wikipedia, and builds the links to Merriam-Webster, Britannica, Larousse and Wiktionary |
| `grade.js` | Compares those numbers with each key point (cosine similarity) |
| `lab.js` | The embedding workshop: builds the vectors, reads the formulas, runs the test |
| `lab.json`, `lab.bin` | 87 marked answers, used to score an embedding |
| `qrcode.js` | Draws the QR code |
| `vocab.json`, `words.bin`, `layers.bin` | The language model, about 38 MB, fetched once per device |
| `starter.json` | The kinematics questions |
| `sw.js`, `manifest.webmanifest` | Installing and working offline |

To learn how it works, start with `grade.js`, the heart of the app. Then read `FORMULAS` and `parts` near the top of `lab.js`: that is where cosine and the others are computed.
