# Evaluate

A study app with no multiple choice. You write what you know on a blank page, and it is marked by ideas, with dictionaries and no AI. It starts with 13 kinematics questions.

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

## Exam pages

Exam is a list of pages. Each category is a page, and a subcategory is a page inside it. The back button goes back one page.

## Meanings, categories and examples

A word has one or more meanings, each with its own category and an example sentence. After marking, you see the meaning of the question's category. When a word has several meanings, only the one that fits the question is used for marking. Examples are never used for marking.

## Definitions in documents

"Read a document" opens a PDF, Word (.docx), PowerPoint (.pptx), Excel (.xlsx), text, Markdown, CSV or web page file. It is read on the device and never sent or kept. Only the definitions you tick are added, with the sentence they come from, the page number, and an example found in the document. Scanned pages cannot be read.

## How answers are marked, without AI

Each key point is cut into ideas. "A computer that provides services" gives computer, provide, services. The app looks for each idea in one sentence of the answer: the same word, a word the dictionaries tie to it (WordNet for English, a thesaurus for French, a bilingual list), a synonym of your glossary, or a word you accepted before. It also checks for "not", for opposites, for words you must not mix up, and for roles the wrong way round.

- All ideas found: the point is given, and the app shows which word stood for which idea.
- Some found, or a doubt: the point is **yours to decide**. You can say that an idea is not needed, that one of your words says it, or count the whole sentence. What you answer is kept with the question.
- Hardly any found: missing. "I did say this" opens the same choices.

For a question like "What is a server?", an answer that is not the definition of the key point is compared with the definitions of your websites, and you decide if it is another correct one. Rules cannot understand a sentence; they compare words. In tests on questions they had never seen, the points they gave by themselves were right, and they asked about 4 key points in 10.

Embeddings, which are a small AI model, mark only if you choose one on the Embeddings page.

## Websites for definitions

Under Questions, "Websites for definitions" sets the websites of a category: as many as you like, from the list or by address. The pages inside use them too, unless they have their own. Wikipedia, Wiktionary and the built-in WordNet are read by the app, Merriam-Webster too with a free key. The other sites do not let apps read them, so the app opens a search on that site, and you paste the sentence or the whole page. A site is contacted when you search, on each word of "Link my words, one by one", and after you answer a "What is" question that the rules could not settle. Only the word is sent, with the name of the category to Wikipedia, never your answer. A definition you accept keeps a link to its page. In the Glossary, a word can also be linked to pages, each for one category or for everywhere. Sentences from Wikipedia and Wiktionary are under CC BY-SA 4.0.

## Key points

Ideas can be tapped off in the editor, and each idea lists the words it accepts. **Other correct definitions** hold other full ways to say the point: your own words, definitions found on your websites, or copied text. Any one of them is enough.

Each key point can also have **Context** and **Additional information**. They are never needed for the mark. After marking, the app shows which of them your answer said. "Not a key point" under a missed point moves it there and marks the answer again.

Sentences found in neither the key points nor the full answer are listed after marking as "Details you added". Each one can be kept as additional information, become a key point (it counts from the next try, so it never raises a mark already given), be added to the full answer, or be ignored. The app cannot tell whether a detail is true.

## The files

| File | What it does |
| --- | --- |
| `index.html`, `app.css` | The page and its look |
| `app.js` | The screens: exam hall, questions, later list, sync |
| `store.js` | Saves on the device and syncs with the private repository |
| `engine.js` | Turns a sentence into 384 numbers that hold its meaning (the embedding) |
| `glossary.js` | Your dictionary: finds synonyms, words that must not be mixed up, and writes extra phrases from them |
| `doc.js`, `pdf.js`, `pdf.worker.js` | Read documents and find definitions in them |
| `look.js` | Definitions on other websites: searches Wikipedia, and builds the links to Merriam-Webster, Britannica, Larousse and Wiktionary |
| `words.js`, `dict-*.txt`, `gloss-en.txt` | The dictionaries, and what words have to do with each other |
| `ideas.js` | Cuts key points into ideas and looks for them in an answer |
| `grade.js` | Compares those numbers with each key point (cosine similarity) |
| `lab.js` | The embedding workshop: builds the vectors, reads the formulas, runs the test |
| `lab.json`, `lab.bin` | 87 marked answers, used to score an embedding |
| `qrcode.js` | Draws the QR code |
| `vocab.json`, `words.bin`, `layers.bin` | The language model, about 38 MB, fetched once per device |
| `starter.json` | The kinematics questions |
| `sw.js`, `manifest.webmanifest` | Installing and working offline |

To learn how it works, start with `grade.js`, the heart of the app. Then read `FORMULAS` and `parts` near the top of `lab.js`: that is where cosine and the others are computed.
